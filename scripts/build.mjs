// public/ -> dist/ with the build stamp filled in (cache name + ?v= on files).
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const stamp = (process.env.GITHUB_SHA || `local${Date.now()}`).slice(0, 10);
fs.rmSync(path.join(root, "dist"), { recursive: true, force: true });
fs.cpSync(path.join(root, "public"), path.join(root, "dist"), { recursive: true });
let n = 0;
for (const f of ["index.html", "app.js", "sw.js"]) {
  const p = path.join(root, "dist", f);
  const text = fs.readFileSync(p, "utf8");
  if (!text.includes("__BUILD__")) throw new Error(`${f}: build stamp is missing`);
  fs.writeFileSync(p, text.replaceAll("__BUILD__", stamp));
  n++;
}
console.log(`dist ready (${stamp}, ${n} files stamped)`);
