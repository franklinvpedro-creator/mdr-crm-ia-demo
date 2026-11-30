const { chromium } = await import(process.env.PLAYWRIGHT_MODULE ?? "playwright");
import { writeFile } from "node:fs/promises";
import { resolve } from "node:path";
// Fluxos de negócio na tela Conversas e no funil.
const browser = await chromium.launch({ headless: true });
const context = await browser.newContext({
  viewport: { width: 1440, height: 1000 },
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
  checks.push([n, b]);
  if (!b) throw new Error(n);
};
const url = "file://" + resolve("DEMO-ABRIR-AQUI.html");
await page.goto(url);
await page.getByRole("navigation", { name: "Navegação principal" }).getByRole("button", { name: /^Conversas/ }).click();
  await page.waitForSelector('[data-testid="tela-conversas"]');
const nav = (n) =>
  page
    .getByRole("navigation")
    .getByRole("button", { name: new RegExp("^" + n) })
    .click();
const etapa = () => page.getByTestId("etapa-atual").innerText();
const nome = () => page.getByTestId("nome-lead").innerText();
const escolher = async (id) => {
  if (!(await page.getByTestId("tela-conversas").count())) await nav("Conversas");
  await page.getByTestId(`conversa-${id}`).click();
};
const menu = async (item) => {
  await page.getByRole("button", { name: "Mais ações", exact: true }).click();
  await page.getByRole("menuitem", { name: item }).click();
};
const dialog = () => page.getByRole("dialog");
const salvar = () =>
  dialog().getByRole("button", { name: "Salvar registro", exact: true }).click();
try {
  check(
    "Conversas abre no lead mais quente",
    (await nome()) === "Luan Pedraluz",
  );
  // A demonstração pode iniciar no escuro; valida a persistência sem pressupor o tema inicial.
  if ((await page.getAttribute("html", "data-theme")) !== "dark")
    await page.getByRole("button", { name: "Ativar modo escuro", exact: true }).click();
  await page.reload();
  check(
    "tema lembrado",
    (await page.getAttribute("html", "data-theme")) === "dark",
  );
  await page
    .getByRole("button", { name: "Ativar modo claro", exact: true })
    .click();

  // Desqualificar exige requalificação antes.
  await escolher("L-0003");
  check(
    "sem botão de aceitar antes da requalificação",
    (await page.getByRole("button", { name: "Aceitar", exact: true }).count()) === 0,
  );
  check("etapa preservada", (await etapa()) === "Respondido");
  await page
    .getByRole("button", { name: "Registrar requalificação", exact: true })
    .first()
    .click();
  await dialog()
    .getByRole("textbox", { name: "Texto do registro", exact: true })
    .fill(
      "Explorei a dor e as possibilidades de investimento. Lead confirmou que não consegue agora.",
    );
  await salvar();
  await page.getByRole("button", { name: "Aceitar", exact: true }).click();
  check("desqualificação depois da tentativa", (await etapa()) === "Desqualificado");
  check(
    "evento da IA aceita aparece na conversa",
    (await page.locator(".cv-sys", { hasText: "aceito por" }).count()) > 0,
  );

  // Sugestão lida antes da nova mensagem: aceitar continua possível, mas avisado.
  await escolher("L-0012");
  check(
    "aviso de conversa nova depois da leitura",
    await page.getByText(/A conversa andou depois desta leitura/).isVisible(),
  );
  await page.getByRole("button", { name: "Aceitar", exact: true }).click();
  check("aceitar perda confirmada", (await etapa()) === "Perdido");

  // Edição da SDR prevalece sobre a IA.
  await escolher("L-0002");
  await menu("Editar ficha");
  await dialog().getByRole("textbox", { name: "Nome", exact: true }).fill("Breno Luzmar Demo");
  // Reunião de 13/11: a ficha abre em abas; o BANT fica na aba própria.
  await dialog().getByRole("tab", { name: "BANT", exact: true }).click();
  await dialog()
    .getByRole("textbox", { name: "Resumo", exact: true })
    .first()
    .fill("Reserva confirmada pela SDR fictícia.");
  await dialog().getByRole("button", { name: "Salvar alterações", exact: true }).click();
  check("edição do nome", (await nome()) === "Breno Luzmar Demo");
  check(
    "edição com precedência indicada",
    await page
      .getByText("Reserva confirmada pela SDR fictícia.", { exact: true })
      .first()
      .isVisible(),
  );
  check("selo de edição da SDR", (await page.locator(".cv-bt em.src:not(.ia)").count()) > 0);
  await menu("Mover etapa");
  await dialog().getByRole("combobox", { name: "Etapa", exact: true }).selectOption("respondido");
  await dialog()
    .getByRole("textbox", { name: "Motivo da SDR", exact: true })
    .fill("Retorno combinado para confirmar disponibilidade.");
  await salvar();
  check("retrocesso manual", (await etapa()) === "Respondido");

  // Call vencida: a SDR marca o comparecimento.
  await escolher("L-0010");
  const heroi = page.getByRole("button", { name: "Call realizada", exact: true });
  if (await heroi.count()) await heroi.first().click();
  else {
    await page.getByRole("button", { name: "Anexar e ações do CRM", exact: true }).click();
    await page.getByRole("menuitem", { name: "Call realizada" }).click();
  }
  check("marcar call realizada", (await etapa()) === "Call feita");

  // Pedido para parar bloqueia qualquer contato.
  await escolher("L-0008");
  check("opt-out mostra o bloqueio", await page.locator(".cv-blocked").isVisible());
  check(
    "opt-out desativa agendar",
    await page.getByRole("button", { name: "Agendar call", exact: true }).isDisabled(),
  );
  check(
    "opt-out sem campo de mensagem",
    (await page.getByRole("textbox", { name: "Mensagem", exact: true }).count()) === 0,
  );

  // Primeiro contato pelo campo da conversa move o card.
  await escolher("L-0013");
  const campo = page.getByRole("textbox", { name: "Mensagem", exact: true });
  await campo.fill("Oi! Qual mudança você quer construir na rotina médica?");
  await campo.press("Enter");
  check("primeiro contato move card", (await etapa()) === "Contatado");
  check(
    "mensagem aparece na conversa",
    await page
      .locator(".cv-msg.out")
      .last()
      .innerText()
      .then((t) => t.includes("Qual mudança você quer construir")),
  );
  await page.getByRole("button", { name: "Desfazer", exact: true }).first().click();
  check("desfazer volta a etapa", (await etapa()) === "Novo");

  await nav("Funil de leads");
  await page.getByRole("textbox", { name: "Buscar lead", exact: true }).fill("zzzzzz");
  check("filtro vazio", (await page.locator(".lead-card").count()) === 0);
  await page.getByRole("button", { name: "Limpar", exact: true }).click();
  await page.getByRole("button", { name: "Reiniciar demo", exact: true }).click();
  await escolher("L-0002");
  check("reset remove edições", (await nome()) === "Breno Luzmar");

} catch (e) {
  errors.push(String(e));
} finally {
  await writeFile(
    "docs/testes-fluxos.json",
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
}
