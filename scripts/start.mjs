import { spawn } from "node:child_process";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const dev = process.argv[2] === "dev";
const children = [];
function run(...args) {
  const proc = spawn(process.execPath, args, {
    stdio: "inherit",
    env: { ...process.env, NEXT_TELEMETRY_DISABLED: "1" },
  });
  children.push(proc);
  proc.on("exit", (code) => {
    for (const other of children) if (other !== proc) other.kill();
    process.exitCode = code || 0;
  });
  return proc;
}
if (dev) {
  const compiled = spawn(
    process.execPath,
    [require.resolve("typescript/bin/tsc"), "-p", "api/tsconfig.json"],
    { stdio: "inherit" },
  );
  compiled.on("exit", (code) => {
    if (code) {
      process.exitCode = 1;
      return;
    }
    process.env.PORT = "3211";
    run("dist/api/main.js");
    run(
      require.resolve("next/dist/bin/next"),
      "dev",
      "--webpack",
      "-H",
      "127.0.0.1",
      "-p",
      "3210",
    );
  });
} else run("dist/api/main.js");
