import "reflect-metadata";
import { NestFactory } from "@nestjs/core";
import { Module } from "@nestjs/common";
import { NestExpressApplication } from "@nestjs/platform-express";
import { join } from "node:path";
import { Hiring } from "./routes";
import { createHash } from "node:crypto";
import { connect, closeDb, query } from "./db";
import { startJobs } from "./services";
@Module({ controllers: [Hiring] })
class App {}
async function start() {
  const live = process.env.OH_PUBLIC_DEPLOYMENT === "1";
  await connect();
  const app = await NestFactory.create<NestExpressApplication>(App, {
    logger: ["error", "warn"],
    rawBody: true,
  });
  const http = app.getHttpAdapter().getInstance();
  http.disable("x-powered-by");
  const render = live && process.env.RENDER === "true";
  if (live) http.set("trust proxy", render ? 1 : "loopback");
  http.get("/health/live", (_req: any, res: any) => res.json({ live: true }));
  http.use((req: any, res: any, next: () => void) => {
    if (live) {
      res.setHeader("Strict-Transport-Security", "max-age=31536000");
      res.setHeader(
        "Permissions-Policy",
        "camera=(), microphone=(), geolocation=()",
      );
      if (
        req.method === "POST" &&
        req.path !== "/api/billingEvent" &&
        req.headers.origin !== process.env.OH_PUBLIC_URL
      )
        return res.status(403).json({ message: "Invalid request origin." });
    }
    next();
  });
  http.get("/health/ready", async (_req: any, res: any) => {
    res.setHeader("Cache-Control", "no-store");
    try {
      await query("select 1");
      res.json({ ready: true });
    } catch {
      res.status(503).json({ ready: false });
    }
  });
  http.use(async (req: any, res: any, next: any) => {
    if (
      req.method !== "POST" ||
      !/^\/api\/(login|register|confirmMail|requestRecovery|recover|coach|assistant|document)\/?$/i.test(
        req.path,
      )
    )
      return next();
    const key = createHash("sha256")
      .update(req.ip + "|" + req.path.toLowerCase().replace(/\/$/, ""))
      .digest("hex");
    try {
      const [row] = await query(
        "insert into auth_limits values ($1,1,now()+interval '1 minute') on conflict(bucket) do update set hits=case when auth_limits.expires<=now() then 1 else auth_limits.hits+1 end,expires=case when auth_limits.expires<=now() then excluded.expires else auth_limits.expires end returning hits",
        [key],
      );
      if (row.hits > 20)
        return res
          .set("Retry-After", "60")
          .status(429)
          .json({ message: "Too many attempts. Try again in one minute." });
      next();
    } catch {
      res.status(503).json({ message: "Sign-in temporarily unavailable." });
    }
  });
  app.useBodyParser("json", { limit: "8mb" });
  app.use((req: any, res: any, next: () => void) => {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Referrer-Policy", "same-origin");
    res.setHeader("X-Frame-Options", "DENY");
    if (req.path.startsWith("/api/")) {
      res.setHeader("Cache-Control", "no-store");
      if (
        req.method !== "GET" &&
        req.path !== "/api/billingEvent" &&
        (!req.is("application/json") || req.headers["x-open-hire"] !== "web")
      )
        return res.status(403).end();
    }
    next();
  });
  app.useStaticAssets(join(process.cwd(), "out"), { index: "index.html" });
  const port = Number(process.env.PORT || 3210);
  await app.listen(port, render ? "0.0.0.0" : "127.0.0.1");
  console.log("Open Hire ready at " + (await app.getUrl()));
  const timer = process.env.OH_WORKER === "external" ? undefined : startJobs();
  async function stop() {
    clearInterval(timer);
    await app.close();
    await closeDb();
    process.exit();
  }
  process.once("SIGINT", stop);
  process.once("SIGTERM", stop);
}
start().catch((e) => {
  console.error(e);
  process.exit(1);
});
