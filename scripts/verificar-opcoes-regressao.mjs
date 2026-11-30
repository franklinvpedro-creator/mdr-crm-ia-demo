import { readFile, writeFile, mkdir, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { spawn } from "node:child_process";

// Reutiliza as regressões existentes sem modificar seus arquivos nem relatórios.
// Cada execução recebe o HTML e a pasta de resultados da própria opção.
const root = resolve(".");
const only = process.argv.find(arg => arg.startsWith("--somente="))?.slice("--somente=".length);
const temporary = await mkdtemp(join(tmpdir(), "mdr-opcoes-regressao-"));
const output = resolve("docs/regressao-opcoes");
await mkdir(output, { recursive: true });
const exec = (file) => new Promise((done) => {
  const child = spawn(process.execPath, [file], { cwd: root, stdio: ["ignore", "pipe", "pipe"] });
  let log = "";
  child.stdout.on("data", (chunk) => { log += chunk; });
  child.stderr.on("data", (chunk) => { log += chunk; });
  child.on("close", (exitCode) => done({ exitCode, log }));
});

const runs = [];
try {
  for (const [visual, html] of [["verdelo", "DEMO-ABRIR-AQUI.html"], ["esmeralda", "DEMO-OPCAO-2-ESMERALDA.html"]]) {
    const directory = join(output, visual);
    await mkdir(join(directory, "prints"), { recursive: true });
    const results = await Promise.all(["kanban", "usabilidade"].filter(suite => !only || only === `${visual}/${suite}`).map(async (suite) => {
      const relative = `docs/regressao-opcoes/${visual}`;
      let source = (await readFile(`scripts/testar-${suite}.mjs`, "utf8"))
        .replaceAll("DEMO-ABRIR-AQUI.html", html)
        .replaceAll("docs/prints", `${relative}/prints`)
        .replaceAll(`docs/testes-${suite}.json`, `${relative}/${suite}.json`);
      // Esmeralda abre no Painel. Esta suíte de interação começa em Conversas.
      if (visual === "esmeralda" && suite === "usabilidade") {
        source = source.replace('await page.evaluate(() => document.fonts.ready);', 'await page.evaluate(() => document.fonts.ready);\n  await nav("Conversas");');
      }
      const script = join(temporary, `${visual}-${suite}.mjs`);
      await writeFile(script, source);
      const execution = await exec(script);
      let report;
      try { report = JSON.parse(await readFile(join(directory, `${suite}.json`), "utf8")); }
      catch { report = { checks: [], errors: ["Relatório da suíte não foi gerado."], requests: [] }; }
      const checks = report.checks.map(c => Array.isArray(c) ? { name: c[0], pass: c[1] } : { name: c.name, pass: c.ok });
      return { visual, html, suite, ...execution, checks, errors: report.errors, requests: report.requests, report: `${relative}/${suite}.json` };
    }));
    runs.push(...results);
    for (const run of results) console.log(`${run.visual}/${run.suite}: ${run.checks.filter(c=>c.pass).length}/${run.checks.length}, saída ${run.exitCode}`);
  }
} finally {
  await rm(temporary, { recursive: true, force: true });
}
const summary = {
  generatedAt: new Date().toISOString(),
  browser: "Chromium headless; offline; sem requisições externas permitidas",
  total: runs.reduce((sum, run) => sum + run.checks.length, 0),
  passed: runs.reduce((sum, run) => sum + run.checks.filter(c => c.pass).length, 0),
  runs,
};
if (only) {
  const previous = JSON.parse(await readFile("docs/testes-opcoes-regressao.json", "utf8"));
  summary.runs = [...previous.runs.filter(run => `${run.visual}/${run.suite}` !== only), ...runs];
  summary.total = summary.runs.reduce((sum, run) => sum + run.checks.length, 0);
  summary.passed = summary.runs.reduce((sum, run) => sum + run.checks.filter(c=>c.pass).length, 0);
}
summary.harness = "A opção Esmeralda abre no Painel; a cópia da suíte de usabilidade navega para Conversas antes de cada cenário. Os testes originais não foram alterados.";
await writeFile("docs/testes-opcoes-regressao.json", JSON.stringify(summary, null, 2));
console.log(JSON.stringify({ total: summary.total, passed: summary.passed, errors: summary.runs.flatMap(r=>r.errors), requests: summary.runs.flatMap(r=>r.requests) }, null, 2));
if (summary.runs.some(r => r.exitCode !== 0 || r.errors.length || r.requests.length || r.checks.some(c=>!c.pass))) process.exitCode = 1;
