const { chromium } = await import(process.env.PLAYWRIGHT_MODULE ?? "playwright");
import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";

const browser = await chromium.launch({ headless: true });
const context = await browser.newContext({ offline: true, locale: "pt-BR", viewport: { width: 1440, height: 1000 } });
const page = await context.newPage();
page.setDefaultTimeout(10000);
const checks = [], errors = [], requests = [], captures = [];
page.on("pageerror", (e) => errors.push(String(e)));
page.on("console", (e) => { if (e.type() === "error") errors.push(e.text()); });
page.on("request", (r) => { if (/^https?:|wss?:/.test(r.url())) requests.push(r.url()); });
const check = (name, pass) => { checks.push({ name, pass: Boolean(pass) }); };
const nav = (name) => page.getByRole("navigation", { name: "Navegação principal" }).getByRole("button", { name: new RegExp("^" + name) }).click();
const themes = async (theme) => {
  if (await page.locator("html").getAttribute("data-theme") !== theme)
    await page.getByRole("button", { name: theme === "dark" ? "Ativar modo escuro" : "Ativar modo claro", exact: true }).click();
};
const capture = async (name) => {
  const path = `docs/prints-verdelo/${name}.png`;
  await page.screenshot({ path }); captures.push(path);
};
await mkdir("docs/prints-verdelo", { recursive: true });
await page.emulateMedia({ reducedMotion: "reduce" });
await page.goto("file://" + resolve("DEMO-ABRIR-AQUI.html"));
await page.locator("h1").first().waitFor();
await page.evaluate(() => document.fonts.ready);
check("abre no vidro escuro da referência", await page.locator("html").getAttribute("data-theme") === "dark");
check("fundo fotográfico incorporado", await page.locator(".vd-fundo .vd-cena").evaluate(e => getComputedStyle(e).backgroundImage.includes("data:image/jpeg;base64,")));
check("fotografia desfocada incorporada", await page.locator(".vd-janela .vd-cena").evaluate(e => getComputedStyle(e).backgroundImage.includes("data:image/jpeg;base64,")));
check("menu ativo visível sem movimento", await page.locator(".vd-navpill").evaluate(e => getComputedStyle(e).opacity === "1"));
const views = { conversas: "Conversas", prospeccao: "Prospecção", kanban: "Funil de leads", scripts: "Scripts", painel: "Painel de growth" };
for (const [width, height] of [[1440, 1000], [1280, 800]]) {
  await page.setViewportSize({ width, height });
  for (const theme of ["dark", "light"]) {
    await themes(theme);
    for (const [key, label] of Object.entries(views)) {
      await nav(label);
      await page.evaluate(() => document.querySelector(".main")?.scrollTo(0, 0));
      await capture(`${width}-${theme}-${key}`);
      check(`${key}/${width}/${theme}: sem overflow da página`, await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      check(`${key}/${width}/${theme}: selo fictício visível`, await page.getByText(/dados fictícios/i).first().isVisible());
      check(`${key}/${width}/${theme}: menu ativo`, await page.locator(".vd-navpill").evaluate(e => +getComputedStyle(e).opacity > .9));
    }
  }
}
await page.setViewportSize({ width: 1440, height: 1000 });
await themes("dark");
await nav("Painel de growth");
const summary = () => page.locator(".dashboard-summary > div strong").first().innerText();
check("anel e painel contam os mesmos leads", await page.locator(".vc-donut-center strong").innerText() === await summary());
check("legenda soma o total do painel", await page.locator(".vc-origin-list strong").evaluateAll(es => es.reduce((n,e)=>n+Number(e.textContent),0)) === Number(await summary()));
await page.locator(".vc-origin-list button").first().click();
check("origem pode ser destacada", await page.locator(".vc-origin-list button").first().getAttribute("aria-pressed") === "true");
await page.getByRole("button", { name: /^Contatos \d+/ }).click();
check("série do gráfico muda", (await page.locator(".activity-switch button.active").first().innerText()).includes("Contatos"));
await page.getByText("Ver valores por dia", { exact: true }).click();
check("valores do gráfico acessíveis", await page.locator(".activity-data table").isVisible());
await page.getByText("Ver valores por dia", { exact: true }).click();
await page.getByRole("textbox", { name: "Buscar lead", exact: true }).fill("SEM-RESULTADO-FICTICIO");
check("recorte vazio zera anel", await page.locator(".vc-donut-center strong").innerText() === "0");
check("recorte vazio explica recuperação", await page.locator(".vc-origin-empty").isVisible());
await capture("1440-dark-painel-vazio");
await page.getByRole("button", { name: "Limpar", exact: true }).click();
await page.getByRole("button", { name: "Aparência do sistema", exact: true }).click();
await page.getByLabel("Intensidade do vidro").fill("75");
check("intensidade atualiza vidro", await page.evaluate(() => document.documentElement.style.getPropertyValue("--vd-frost")) === "0.75");
await capture("1440-dark-aparencia");
await page.getByRole("button", { name: "Vidro claro", exact: false }).click();
await capture("1440-light-aparencia");
await page.getByRole("button", { name: "Pronto", exact: true }).click();
await page.reload();
await page.locator("h1").first().waitFor();
check("preferência visual persiste", await page.locator("html").getAttribute("data-theme") === "light" && await page.evaluate(() => document.documentElement.style.getPropertyValue("--vd-frost")) === "0.75");
await page.getByRole("button", { name: "Aparência do sistema", exact: true }).click();
await page.getByRole("button", { name: "Padrão Verdelo", exact: true }).click();
await page.getByRole("button", { name: "Pronto", exact: true }).click();
await page.emulateMedia({ reducedMotion: "no-preference" });
await nav("Funil de leads"); await nav("Scripts"); await nav("Painel de growth");
check("cliques rápidos respeitam último destino", await page.locator(".view-painel").count() === 1);
await page.waitForTimeout(1800);
check("números finais estáveis depois da animação", await summary() === "60");
await capture("1440-dark-painel-animado");
await page.getByRole("button", { name: "Recolher menu", exact: true }).click();
await page.waitForTimeout(500);
check("menu recolhido mantém navegação", await page.locator(".shell.sidebar-collapsed").count() === 1);
await capture("1440-dark-menu-recolhido");
await page.emulateMedia({ reducedMotion: "reduce" });
await nav("Prospecção");
check("reduced motion não anima menu", await page.locator(".vd-navpill").evaluate(e => e.getAnimations().length === 0));
await page.setViewportSize({ width: 1280, height: 720 });
await capture("1280x720-dark-prospeccao");
check("notebook 720p mantém controles inferiores", await page.getByRole("button", { name: "Aparência do sistema", exact: true }).evaluate(e => e.getBoundingClientRect().bottom <= innerHeight));
check("nenhuma chamada de rede", requests.length === 0);
check("nenhum erro no console", errors.length === 0);
const result = { checks, errors, requests, captures };
await writeFile("docs/testes-verdelo.json", JSON.stringify(result, null, 2));
await browser.close();
console.log(JSON.stringify({ checks: checks.length, failures: checks.filter(c => !c.pass), errors, requests, captures: captures.length }, null, 2));
if (checks.some(c => !c.pass) || errors.length || requests.length) process.exitCode = 1;
