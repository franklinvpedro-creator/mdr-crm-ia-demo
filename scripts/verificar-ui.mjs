const { chromium } = await import(process.env.PLAYWRIGHT_MODULE ?? "playwright");
import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
const root = resolve(".");
await mkdir("docs/prints", { recursive: true });
const browser = await chromium.launch({ headless: true });
const context = await browser.newContext({
  viewport: { width: 1440, height: 1050 },
  locale: "pt-BR",
  timezoneId: "America/Fortaleza",
  offline: true,
});
const page = await context.newPage();
await page.emulateMedia({ reducedMotion: "reduce" });
const errors = [],
  requests = [],
  checks = [];
page.on("pageerror", (e) => errors.push(String(e)));
page.on("console", (m) => {
  if (m.type() === "error") errors.push(m.text());
});
page.on("request", (r) => {
  if (/^https?:|wss?:/.test(r.url())) requests.push(r.url());
});
await page.goto("file://" + root + "/DEMO-ABRIR-AQUI.html");
await page.waitForSelector("h1");
await page.evaluate(() => document.fonts.ready);
checks.push([
  "abre no vidro escuro da referência Verdelo",
  (await page.getAttribute("html", "data-theme")) === "dark",
]);
const nav = {
  conversas: "Conversas",
  prospeccao: "Prospecção",
  kanban: "Funil de leads",
  scripts: "Scripts",
  cadencias: "Scripts",
  playbook: "Scripts",
  painel: "Painel de growth",
};
for (const width of [1440, 1280]) {
  await page.setViewportSize({ width, height: 1050 });
  for (const theme of ["light", "dark"]) {
    if ((await page.getAttribute("html", "data-theme")) !== theme)
      await page
        .getByRole("button", {
          name: theme === "dark" ? "Ativar modo escuro" : "Ativar modo claro",
          exact: true,
        })
        .click();
    for (const [key, label] of Object.entries(nav)) {
      await page
        .getByRole("navigation")
        .getByRole("button", { name: new RegExp("^" + label) })
        .click();
      if (key === "conversas")
        await page.getByTestId("conversa-L-0012").click();
      if (key === "scripts")
        await page.getByRole("tab", { name: /^Biblioteca/ }).click();
      if (key === "cadencias")
        await page.getByRole("tab", { name: /^Cadências/ }).click();
      if (key === "playbook" && (await page.getByRole("tab", { name: /^Playbook/ }).count()))
        await page.getByRole("tab", { name: /^Playbook/ }).click();
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.screenshot({
        path: `docs/prints/${width}-${theme}-${key}.png`,
        fullPage: true,
      });
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > innerWidth,
      );
      checks.push([`${key} ${width} ${theme} sem overflow`, !overflow]);
      checks.push([
        `${key} ${theme} selo`,
        await page
          .getByText(/dados fictícios/i)
          .first()
          .isVisible(),
      ]);
    }
  }
}
// Telas novas em detalhe: editor de script, busca rápida na conversa e importação de lista.
for (const theme of ["light", "dark"]) {
  await page.setViewportSize({ width: 1440, height: 1050 });
  if ((await page.getAttribute("html", "data-theme")) !== theme)
    await page.getByRole("button", { name: theme === "dark" ? "Ativar modo escuro" : "Ativar modo claro", exact: true }).click();
  await page.getByRole("navigation").getByRole("button", { name: /^Scripts/ }).click();
  await page.getByRole("tab", { name: /^Biblioteca/ }).click();
  await page.getByTestId("script-s-abertura-resultado").locator(".sc-card-b").click();
  await page.getByTestId("editor-script").waitFor();
  await page.screenshot({ path: `docs/prints/1440-${theme}-editor-script.png` });
  await page.getByRole("button", { name: "Fechar editor" }).click();
  await page.getByRole("navigation").getByRole("button", { name: /^Conversas/ }).click();
  await page.getByTestId("conversa-L-0012").click();
  await page.locator(".cv-stream").click({ position: { x: 20, y: 20 } });
  await page.keyboard.press("s");
  await page.screenshot({ path: `docs/prints/1440-${theme}-scripts-na-conversa.png` });
  await page.keyboard.press("Escape");
}
for (const width of [1024]) {
  await page.setViewportSize({ width, height: 900 });
  for (const label of ["Prospecção", "Scripts"]) {
    await page.getByRole("navigation").getByRole("button", { name: new RegExp("^" + label) }).click();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth);
    checks.push([`${label} 1024 sem overflow`, !overflow]);
  }
}
await writeFile(
  "docs/testes-ui.json",
  JSON.stringify({ checks, errors, requests }, null, 2),
);
await browser.close();
console.log(
  JSON.stringify(
    {
      checks: checks.length,
      failures: checks.filter((x) => !x[1]),
      errors,
      requests,
    },
    null,
    2,
  ),
);
if (errors.length || requests.length || checks.some((x) => !x[1]))
  process.exitCode = 1;
