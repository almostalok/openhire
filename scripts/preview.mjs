import { createServer, request } from "node:http";
import { once } from "node:events";

// Synthetic fixtures only. Keep the public API's origin check intact behind
// a loopback adapter and refuse cross-site writes or unexpected hostnames.
export async function preview(base, origin, exited) {
  const host = "127.0.0.1:3410";
  const server = createServer((req, res) => {
    if (
      req.headers.host !== host ||
      !req.url.startsWith("/") ||
      (req.method !== "GET" && req.headers.origin !== "http://" + host)
    ) {
      res.writeHead(403).end();
      return;
    }
    const headers = { host: new URL(base).host, origin };
    for (const name of ["cookie", "content-type", "x-open-hire", "accept"])
      if (req.headers[name]) headers[name] = req.headers[name];
    const upstream = request(
      base,
      { path: req.url, method: req.method, headers },
      (response) => {
        res.writeHead(response.statusCode, response.headers);
        response.pipe(res);
      },
    );
    upstream.on("error", () => res.writeHead(502).end());
    req.pipe(upstream);
  });
  server.listen(3410, "127.0.0.1");
  await once(server, "listening");
  console.log("Synthetic staging at http://" + host + " for up to 8 hours");
  let timer;
  try {
    await Promise.race([
      exited,
      once(process, "SIGINT"),
      once(process, "SIGTERM"),
      new Promise((resolve) => {
        timer = setTimeout(resolve, 8 * 3600000);
      }),
    ]);
  } finally {
    clearTimeout(timer);
    server.close();
    server.closeAllConnections();
  }
}
