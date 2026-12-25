import { copyFileSync } from "node:fs";
import { createRequire } from "node:module";
copyFileSync(
  createRequire(import.meta.url).resolve("pdfjs-dist/build/pdf.worker.min.mjs"),
  "public/pdf.worker.min.mjs",
);
