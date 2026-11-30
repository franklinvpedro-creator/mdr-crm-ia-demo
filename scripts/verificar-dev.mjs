const { chromium } = await import(process.env.PLAYWRIGHT_MODULE ?? "playwright");
import { writeFile } from "node:fs/promises";
const b = await chromium.launch({ headless: true });
const p = await b.newPage({ viewport: { width: 1280, height: 900 } }),
  errors = [],
  externos = [];
p.on("pageerror", (e) => errors.push(String(e)));
p.on("console", (m) => m.type() === "error" && errors.push(m.text()));
p.on("request", (r) => {
  if (/^https?:/.test(r.url()) && !r.url().startsWith("http://127.0.0.1:5179/"))
    externos.push(r.url());
});
await p.goto("http://127.0.0.1:5179");
await p.waitForSelector("h1");
const titulo = await p.locator("h1").innerText();
await writeFile(
  "docs/teste-dev.json",
  JSON.stringify(
    {
      titulo,
      errors,
      externos,
      nota: "Servidor local do MVP; apenas carregamento de arquivos estáticos em localhost.",
    },
    null,
    2,
  ),
);
await b.close();
console.log(JSON.stringify({ titulo, errors, externos }));
if (errors.length || externos.length) process.exitCode = 1;
