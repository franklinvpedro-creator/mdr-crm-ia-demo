const { chromium } = await import(process.env.PLAYWRIGHT_MODULE ?? "playwright");
import { writeFile } from "node:fs/promises";
import { resolve } from "node:path";
// O que é próprio da tela Conversas: espera, evidência, copiloto, teclado.
const browser = await chromium.launch({ headless: true });
const context = await browser.newContext({
  viewport: { width: 1440, height: 900 },
  locale: "pt-BR",
  timezoneId: "America/Fortaleza",
  offline: true,
});
const page = await context.newPage();
page.setDefaultTimeout(10000);
const checks = [],
  errors = [],
  requests = [];
page.on("pageerror", (e) => errors.push(String(e)));
page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
page.on(
  "request",
  (r) => /^https?:|wss?:/.test(r.url()) && requests.push(r.url()),
);
const check = (n, b) => {
  checks.push([n, Boolean(b)]);
  if (!b) throw new Error(n);
};
const nome = () => page.getByTestId("nome-lead").innerText();
const linhas = () =>
  page.locator('[data-testid^="conversa-"]').evaluateAll((els) =>
    els.map((e) => e.getAttribute("data-testid").replace("conversa-", "")),
  );
const foraDoCampo = () => page.locator(".cv-stream").click({ position: { x: 20, y: 20 } });
try {
  await page.goto("file://" + resolve("DEMO-ABRIR-AQUI.html"));
  await page.getByRole("navigation", { name: "Navegação principal" }).getByRole("button", { name: /^Conversas/ }).click();
  await page.waitForSelector('[data-testid="tela-conversas"]');

  // Fila: quem espera há mais tempo vem primeiro (reunião de 13/11), com cronômetro colorido.
  const ordem = await linhas();
  const pos = (id) => ordem.indexOf(id);
  check("mais antigo primeiro entre as três ao vivo", pos("L-0021") >= 0 && pos("L-0021") < pos("L-0005") && pos("L-0005") < pos("L-0012"));
  check("espera verde até 5 min", (await page.locator('[data-testid="conversa-L-0012"] .cv-sla.ok').count()) === 1);
  check("espera âmbar até 15 min", (await page.locator('[data-testid="conversa-L-0005"] .cv-sla.atencao').count()) === 1);
  check("espera vermelha depois de 15 min", (await page.locator('[data-testid="conversa-L-0021"] .cv-sla.critico').count()) === 1);
  check(
    "menu mostra quantos esperam resposta",
    Number(await page.getByRole("button", { name: /^Conversas/ }).locator(".nav-badge").innerText()) > 0,
  );

  // Copiloto lê a última mensagem.
  check(
    "próximo passo cita o dia pedido",
    (await page.locator(".cv-hero-s").innerText()).includes("quinta à tarde"),
  );
  check(
    "primeira resposta sugerida confirma o dia",
    (await page.locator(".cv-qr").first().innerText()).startsWith("Combinado! Quinta à tarde"),
  );

  // Evidência: ver no copiloto acende a mensagem e o fato.
  await page.locator(".cv-bl-b:not([disabled])").first().click();
  check("trecho acende na conversa", (await page.locator(".cv-msg.focus").count()) === 1);
  check("fato acende no copiloto", (await page.locator(".cv-bl li.focus").count()) === 1);

  // Teclado: 1 usa a resposta, Enter registra sem enviar.
  await foraDoCampo();
  await page.keyboard.press("1");
  const campo = page.getByRole("textbox", { name: "Mensagem", exact: true });
  check("atalho 1 preenche o campo", (await campo.inputValue()).startsWith("Combinado!"));
  await campo.press("Enter");
  check("mensagem entra na conversa", (await page.locator(".cv-msg.out").last().innerText()).includes("Combinado!"));
  check("aviso diz que nada foi enviado", (await page.getByRole("status").innerText()).includes("Nada foi enviado"));
  check("lista não pula depois de agir", (await linhas())[0] === ordem[0]);
  check(
    "passo seguinte vira agendar",
    (await page.locator(".cv-hero-h").innerText()) === "Agendar a call",
  );
  check(
    "sugestão antiga da IA perde o destaque",
    (await page.getByRole("button", { name: "Aceitar", exact: true }).getAttribute("class")) === "",
  );

  // Navegação pela fila só com o teclado.
  await foraDoCampo();
  const fila = await linhas();
  const proxima = fila[fila.indexOf("L-0012") + 1];
  const nomeProxima = await page.locator(`[data-testid="conversa-${proxima}"] .cv-r1 b`).innerText();
  await page.keyboard.press("j");
  check("j abre a próxima conversa", (await nome()) === nomeProxima);
  await page.keyboard.press("k");
  check("k volta", (await nome()) === "Luan Pedraluz");
  await page.keyboard.press("e");
  check("e esconde eventos do CRM", (await page.locator(".cv-sys").count()) === 0);
  await page.keyboard.press("e");
  await page.keyboard.press("c");
  check("c fecha o copiloto", (await page.locator(".cv-cop").count()) === 0);
  await page.keyboard.press("c");
  check("c abre o copiloto", (await page.locator(".cv-cop").count()) === 1);
  await page.keyboard.press("?");
  check("? abre os atalhos", await page.getByRole("heading", { name: "Atalhos" }).isVisible());
  await page.keyboard.press("Escape");

  // Paleta de comandos.
  await page.keyboard.press("Control+k");
  await page.waitForFunction(() => document.activeElement?.closest(".cv-pal-in"));
  await page.keyboard.type("Ravi Campo");
  await page.keyboard.press("Enter");
  await page
    .waitForFunction(
      () => document.querySelector('[data-testid="nome-lead"]')?.textContent === "Ravi Campoverde",
      {},
      { timeout: 3000 },
    )
    .catch(() => {});
  check("paleta abre outra conversa", (await nome()) === "Ravi Campoverde");

  // Filtros e busca.
  await page.locator(".cv-chip.responder").click();
  check(
    "filtro Responder agora só traz quem espera",
    (await page.locator(".cv-row").count()) ===
      (await page.locator(".cv-row .cv-sla").count()),
  );
  await page.locator(".cv-chip.responder").click();
  await page.getByRole("textbox", { name: "Buscar conversa", exact: true }).fill("dermato");
  check(
    "busca por especialidade",
    (await page.locator(".cv-row").count()) > 0 &&
      (await page.locator(".cv-row").count()) < 60,
  );
  await page.getByRole("textbox", { name: "Buscar conversa", exact: true }).fill("");

  // Pedido para parar: nada sai da conversa.
  await page.getByTestId("conversa-L-0008").click();
  check("não contatar sem campo de mensagem", (await page.locator(".cv-composer").count()) === 0);
  check("não contatar sem respostas sugeridas", (await page.locator(".cv-qr").count()) === 0);

  // Ligação registrada vira evento na conversa.
  await page.getByTestId("conversa-L-0021").click();
  await page.getByRole("button", { name: "Registrar ligação", exact: true }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Salvar registro", exact: true }).click();
  check("ligação aparece na conversa", (await page.locator(".cv-sys.call").count()) > 0);
  check("ligação zera a espera", (await page.locator('[data-testid="conversa-L-0021"] .cv-sla').count()) === 0);
} catch (e) {
  errors.push(String(e));
} finally {
  await writeFile(
    "docs/testes-conversas.json",
    JSON.stringify({ checks, errors, requests }, null, 2),
  );
  await browser.close();
  console.log(
    JSON.stringify(
      { checks: checks.length, failures: checks.filter((x) => !x[1]), errors, requests },
      null,
      2,
    ),
  );
  if (errors.length || requests.length || checks.some((x) => !x[1])) process.exitCode = 1;
}
