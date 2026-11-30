const { chromium } = await import(process.env.PLAYWRIGHT_MODULE ?? "playwright");
import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
const browser = await chromium.launch({ headless: true });
const context = await browser.newContext({ offline: true, locale: "pt-BR" });
const page = await context.newPage();
const checks = [], errors = [], requests = [], captures = [];
page.on("pageerror", e => errors.push(String(e)));
page.on("console", e => { if (e.type() === "error") errors.push(e.text()); });
page.on("request", r => { if (/^(https?|wss?):/.test(r.url())) requests.push(r.url()); });
page.setDefaultTimeout(10000);
const check = (name, pass) => checks.push({ name, pass: Boolean(pass) });
const nav = name => page.getByRole("navigation", { name: "Navegação principal" }).getByRole("button", { name: new RegExp("^" + name) }).click();
await mkdir("docs/prints-opcoes", { recursive: true });
await page.emulateMedia({ reducedMotion: "reduce" });
const capture = async name => {
  const path = `docs/prints-opcoes/${name}.png`;
  await page.screenshot({ path }); captures.push(path);
};
const theme = async value => {
  if (await page.locator("html").getAttribute("data-theme") !== value)
    await page.getByRole("button", { name: value === "dark" ? "Ativar modo escuro" : "Ativar modo claro", exact: true }).click();
};
const views = { conversas: "Conversas", prospeccao: "Prospecção", kanban: "Funil de leads", scripts: "Scripts", painel: "Painel de growth" };
for (const [visual, file] of [["verdelo", "DEMO-ABRIR-AQUI.html"], ["esmeralda", "DEMO-OPCAO-2-ESMERALDA.html"]]) {
  await page.goto("file://" + resolve(file));
  await page.locator("h1").first().waitFor();
  await page.evaluate(() => document.fonts.ready);
  check(`${visual}: arquivo abre na opção certa`, await page.locator("html").getAttribute("data-visual") === visual);
  check(`${visual}: assinatura original Michroma`, await page.locator(".brand-mark").evaluate(e => getComputedStyle(e).fontFamily.includes("Michroma") && getComputedStyle(e).backgroundImage === "none"));
  check(`${visual}: somente MDR na assinatura`, await page.locator(".brand").innerText() === "MDR");
  for (const [width, height] of [[1440, 1000], [1280, 800]]) {
    await page.setViewportSize({ width, height });
    for (const t of ["dark", "light"]) {
      await theme(t);
      for (const [key, label] of Object.entries(views)) {
        await nav(label);
        await page.evaluate(() => document.querySelector(".main")?.scrollTo(0,0));
        await capture(`${visual}-${width}-${t}-${key}`);
        if (key === "painel") {
          await page.locator(".calls-chart").scrollIntoViewIfNeeded();
          await capture(`${visual}-${width}-${t}-calls`);
          await page.locator(".am-panel").scrollIntoViewIfNeeded();
          await capture(`${visual}-${width}-${t}-mapa`);
          await page.evaluate(() => document.querySelector(".main")?.scrollTo(0,0));
        }
        check(`${visual}/${width}/${t}/${key}: sem overflow externo`, await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
        check(`${visual}/${width}/${t}/${key}: dados fictícios identificados`, await page.getByText(/dados fictícios/i).first().isVisible());
        check(`${visual}/${width}/${t}/${key}: marca contida`, await page.locator(".brand-mark").evaluate(e => {
          const a=e.getBoundingClientRect(), b=e.closest(".sidebar").getBoundingClientRect(); return a.left >= b.left && a.right <= b.right;
        }));
        check(`${visual}/${width}/${t}/${key}: logo não encosta no controle`, await page.evaluate(() => {
          const a=document.querySelector(".brand").getBoundingClientRect(), b=document.querySelector(".sidebar-toggle").getBoundingClientRect();
          return a.right <= b.left || a.bottom <= b.top || b.bottom <= a.top;
        }));
      }
    }
  }
  await page.setViewportSize({ width: 1440, height: 1000 });
  await theme("dark"); await nav("Painel de growth");
  check(`${visual}: números do gráfico batem com total`, await page.locator(".vc-donut-center strong").innerText() === await page.locator(".dashboard-summary > div strong").first().innerText());
  await page.locator(".calls-chart").scrollIntoViewIfNeeded();
  const calls = page.getByRole("group", { name: "Presença do decisor" });
  await calls.getByRole("button", { name: "Com decisor", exact: true }).click();
  check(`${visual}: calls filtra decisor`, await calls.getByRole("button", { name: "Com decisor", exact: true }).getAttribute("aria-pressed") === "true");
  await page.locator(".calls-bar-row").nth(2).click();
  check(`${visual}: barra mostra status escolhido`, (await page.locator(".calls-detail > span").innerText()) === "No-show");
  await calls.getByRole("button", { name: "Todas", exact: true }).click();
  await page.locator(".am-panel").scrollIntoViewIfNeeded();
  await page.locator(".am-switch").getByRole("button", { name: /^Leads/ }).click();
  check(`${visual}: células somam entradas do gráfico`, await page.locator(".am-cell strong").evaluateAll(es=>es.reduce((n,e)=>n+Number(e.textContent),0))===60);
  await page.locator(".am-cell").first().click();
  check(`${visual}: dia selecionado`, await page.locator(".am-cell").first().getAttribute("aria-pressed")==="true");
  await page.locator(".am-cell").first().press("ArrowDown");
  check(`${visual}: teclado navega pelos dias`, await page.locator(".am-cell").nth(1).evaluate(e=>e===document.activeElement));
  await page.locator(".am-switch").getByRole("button", { name: /^Contatos/ }).click();
  await page.getByRole("textbox",{name:"Buscar lead",exact:true}).fill("SEM-RESULTADO-DEMO");
  check(`${visual}: call sem base mostra N/D`, await page.locator(".calls-orbit strong").innerText()==="N/D");
  check(`${visual}: mapa sem base mostra zeros`, await page.locator(".am-cell strong").evaluateAll(es=>es.every(e=>e.textContent==="0")));
  await page.getByRole("button", {name:"Limpar",exact:true}).click();
  await page.evaluate(()=>document.querySelector(".main")?.scrollTo(0,0));
  await page.getByRole("button", { name: "Aparência do sistema", exact: true }).click();
  await capture(`${visual}-aparencia`);
  const outra=visual === "verdelo" ? "Esmeralda" : "Vidro original";
  await page.getByRole("button", { name: new RegExp("^"+outra) }).click();
  check(`${visual}: seletor troca sem recarregar`, await page.locator("html").getAttribute("data-visual") !== visual);
  await page.getByRole("button", { name: "Pronto", exact: true }).click();
  check(`${visual}: filtro/dados preservados`, await page.locator(".vc-donut-center strong").innerText() === "60");
  await page.reload(); await page.locator("h1").first().waitFor();
  check(`${visual}: recarregar volta à opção do arquivo`, await page.locator("html").getAttribute("data-visual") === visual);
  await nav("Prospecção"); await page.setViewportSize({width:1280,height:720});
  await capture(`${visual}-1280x720`);
  check(`${visual}: controles inferiores no notebook`, await page.getByRole("button", {name:"Régua da operação",exact:true}).evaluate(e=>e.getBoundingClientRect().bottom < innerHeight));
  await page.emulateMedia({reducedMotion:"no-preference"});
  await nav("Painel de growth"); await page.waitForTimeout(1300);
  check(`${visual}: indicadores estáveis após animação`, await page.locator(".dashboard-summary > div strong").first().innerText()==="60");
  await page.locator(".calls-chart").scrollIntoViewIfNeeded();
  await page.waitForTimeout(1250);
  check(`${visual}: gráfico de calls revela ao rolar`, await page.locator(".calls-chart").getAttribute("data-revealed")==="true");
  await page.locator(".am-panel").scrollIntoViewIfNeeded(); await page.waitForTimeout(1100);
  check(`${visual}: mapa animado ao rolar`, await page.locator(".am-panel.am-enter").count()===1);
  await page.emulateMedia({reducedMotion:"reduce"});
}
check("sem erros no console", errors.length===0);
check("sem chamadas externas", requests.length===0);
await writeFile("docs/testes-opcoes.json",JSON.stringify({checks,errors,requests,captures},null,2));
await browser.close();
console.log(JSON.stringify({checks:checks.length,failures:checks.filter(c=>!c.pass),errors,requests,captures:captures.length},null,2));
if(checks.some(c=>!c.pass)) process.exitCode=1;
