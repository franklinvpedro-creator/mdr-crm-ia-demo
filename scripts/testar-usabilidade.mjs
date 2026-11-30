const { chromium } = await import(process.env.PLAYWRIGHT_MODULE ?? "playwright");
import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";

const browser = await chromium.launch({ headless: true });
const context = await browser.newContext({
  viewport: { width: 1440, height: 1000 },
  locale: "pt-BR",
  timezoneId: "America/Fortaleza",
  offline: true,
});
const page = await context.newPage();
await page.emulateMedia({ reducedMotion: "reduce" });
page.setDefaultTimeout(10000);
const checks = [],
  errors = [],
  requests = [],
  captures = [];
page.on("pageerror", (e) => errors.push(String(e)));
page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
page.on(
  "request",
  (r) => /^https?:|wss?:/.test(r.url()) && requests.push(r.url()),
);
await mkdir("docs/prints", { recursive: true });
const url = "file://" + resolve("DEMO-ABRIR-AQUI.html");
const check = (name, pass) => {
  checks.push([name, Boolean(pass)]);
  if (!pass) throw new Error(name);
};
const nav = (name) =>
  page
    .getByRole("navigation", { name: "Navegação principal" })
    .getByRole("button", { name: new RegExp("^" + name) })
    .click();
const dialog = () => page.getByRole("dialog");
// A etapa e o nome do lead aberto ficam no copiloto e no topo da conversa.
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
const mover = async (destino) => {
  await menu("Mover etapa");
  await dialog()
    .getByRole("combobox", { name: "Etapa", exact: true })
    .selectOption(destino);
};
const salvar = () =>
  dialog()
    .getByRole("button", { name: "Salvar registro", exact: true })
    .click();
const cancelar = () =>
  dialog().getByRole("button", { name: "Cancelar", exact: true }).click();
const captura = async (nome) => {
  const path = `docs/prints/${nome}.png`;
  await page.screenshot({ path, fullPage: true });
  captures.push(path);
};
const iniciar = async () => {
  await page.goto(url);
  await page.waitForSelector("h1");
  await page.evaluate(() => document.fonts.ready);
};
const teste = async (name, fn) => {
  try {
    await iniciar();
    await fn();
  } catch (e) {
    errors.push(`${name}: ${String(e)}`);
    await captura(`usabilidade-falha-${name}`).catch(() => {});
  }
};

await teste("menu", async () => {
  await nav("Conversas");
  check(
    "conversas abre com menu recolhido",
    (await page.locator(".shell.sidebar-collapsed").count()) === 1,
  );
  await nav("Funil de leads");
  check(
    "funil abre com menu aberto",
    (await page.locator(".shell.sidebar-collapsed").count()) === 0,
  );
  await page
    .getByRole("button", { name: "Recolher menu", exact: true })
    .click();
  check(
    "menu recolhe sem ocultar navegação acessível",
    (await page.locator(".shell.sidebar-collapsed").count()) === 1,
  );
  await nav("Painel de growth");
  check(
    "navegação funciona com menu recolhido",
    (await page.locator("h1").innerText()) === "Painel de growth",
  );
  await nav("Funil de leads");
  if ((await page.getAttribute("html", "data-theme")) === "light")
    await page
      .getByRole("button", { name: "Ativar modo escuro", exact: true })
      .click();
  await captura("1440-dark-sidebar-collapsed");
  await page
    .getByRole("button", { name: "Expandir menu", exact: true })
    .click();
  check(
    "menu expande novamente",
    (await page.locator(".shell.sidebar-collapsed").count()) === 0,
  );
});

await teste("busca-painel", async () => {
  await nav("Painel de growth");
  const totalInicial = await page.locator(".dashboard-summary > div").first().locator("strong").innerText();
  await nav("Funil de leads");
  await page
    .getByRole("textbox", { name: "Buscar lead", exact: true })
    .fill("Breno Luzmar");
  await nav("Painel de growth");
  check(
    "busca herdada fica visível no painel",
    (await page
      .getByRole("textbox", { name: "Buscar lead", exact: true })
      .inputValue()) === "Breno Luzmar",
  );
  check(
    "painel reflete lead pesquisado",
    (await page
      .locator(".dashboard-summary > div")
      .first()
      .locator("strong")
      .innerText()) === "1",
  );
  await page.getByRole("button", { name: "Limpar", exact: true }).click();
  check(
    "limpar restaura base completa",
    (await page
      .locator(".dashboard-summary > div")
      .first()
      .locator("strong")
      .innerText()) === totalInicial,
  );
  await page.getByRole("group", { name: "Métrica do gráfico" }).getByRole("button", { name: /^Contatos \d+/ }).click();
  check(
    "gráfico troca de entradas para contatos",
    await page
      .locator(".activity-switch button[aria-pressed='true']")
      .innerText()
      .then((t) => t.startsWith("Contatos")),
  );
  await page.getByText("Ver valores por dia", { exact: true }).click();
  check(
    "tabela acessível do gráfico abre",
    await page.locator(".activity-data table").isVisible(),
  );
});

await teste("desfazer-reset", async () => {
  await escolher("L-0002");
  await menu("Editar ficha");
  await dialog()
    .getByRole("textbox", { name: "Nome", exact: true })
    .fill("Breno Demo Editado");
  await dialog()
    .getByRole("button", { name: "Salvar alterações", exact: true })
    .click();
  check("edição salva antes do reset", (await nome()) === "Breno Demo Editado");
  await page
    .getByRole("button", { name: "Reiniciar demo", exact: true })
    .click();
  await escolher("L-0002");
  check("reset restaura base", (await nome()) === "Breno Luzmar");
  await page.getByRole("button", { name: "Desfazer", exact: true }).click();
  check("desfazer reset recupera edição", (await nome()) === "Breno Demo Editado");
});

await teste("erros-inline", async () => {
  await escolher("L-0003");
  const antes = await etapa();
  await mover("respondido");
  await dialog()
    .getByRole("textbox", { name: "Motivo da SDR", exact: true })
    .fill("Conferência de movimento sem alterar a etapa.");
  await salvar();
  check(
    "destino igual mostra erro no formulário",
    (await dialog().getByRole("alert").innerText()).includes(
      "já está nesta etapa",
    ),
  );
  check(
    "erro preserva motivo digitado",
    (
      await dialog()
        .getByRole("textbox", { name: "Motivo da SDR", exact: true })
        .inputValue()
    ).includes("Conferência"),
  );
  await dialog()
    .getByRole("combobox", { name: "Etapa", exact: true })
    .selectOption("desqualificado");
  await salvar();
  check(
    "desqualificação exige requalificação com erro inline",
    /tentativa de requalificação/.test(
      await dialog().getByRole("alert").innerText(),
    ),
  );
  check("erro não move o lead", (await etapa()) === antes);
  await captura("1440-dark-modal-requalificacao");
  await cancelar();
});

await teste("movimento-agenda", async () => {
  await escolher("L-0013");
  const antes = await etapa();
  await mover("agendado");
  await salvar();
  check(
    "mover para agendado abre agenda",
    await dialog()
      .getByRole("heading", { name: "Agendar ou reagendar call", exact: true })
      .isVisible(),
  );
  check(
    "escolher agendado não altera etapa antes de salvar call",
    (await etapa()) === antes,
  );
  await cancelar();
  check("cancelar agenda mantém etapa", (await etapa()) === antes);
});

await teste("venda-sem-call", async () => {
  await escolher("L-0013");
  const antes = await etapa();
  await mover("vendido");
  await salvar();
  check(
    "venda sem call mostra orientação inline",
    /agende uma call/.test(await dialog().getByRole("alert").innerText()),
  );
  check("venda sem call não altera etapa", (await etapa()) === antes);
  await cancelar();
});

await teste("call-pagamento", async () => {
  await nav("Painel de growth");
  const recebido = async () =>
    Number(
      (await page.locator(".metric-featured strong").innerText())
        .replace(/[^0-9,-]/g, "")
        .replace(",", "."),
    );
  const caixaAntes = await recebido();
  await escolher("L-0010");
  await mover("call_feita");
  await salvar();
  check(
    "mover call feita pede comparecimento",
    await dialog()
      .getByRole("heading", { name: "Confirmar call realizada", exact: true })
      .isVisible(),
  );
  check(
    "comparecimento não muda sem confirmação",
    (await etapa()) === "Agendado",
  );
  await salvar();
  check(
    "confirmar comparecimento move etapa",
    (await etapa()) === "Call feita",
  );
  check(
    "confirmar comparecimento atualiza call",
    (await page.locator(".cv-callc .cv-ct span").innerText()) === "Realizada",
  );
  await mover("vendido");
  await salvar();
  check(
    "venda abre registro financeiro",
    await dialog()
      .getByRole("heading", { name: "Registrar sinal fictício", exact: true })
      .isVisible(),
  );
  const valor = dialog().getByRole("spinbutton", {
    name: "Valor fictício (R$)",
    exact: true,
  });
  check("valor começa vazio", (await valor.inputValue()) === "");
  await salvar();
  check(
    "valor vazio impede pagamento",
    (await valor.evaluate((el) => el.validity.valueMissing)) &&
      (await etapa()) === "Call feita",
  );
  await valor.fill("1250");
  await salvar();
  check(
    "pagamento confirmado move para vendido",
    (await etapa()) === "Vendido",
  );
  check(
    "pagamento registrado na conversa",
    (await page.locator(".cv-sys", { hasText: "Sinal de" }).last().innerText()).includes(
      "1.250",
    ),
  );
  await nav("Painel de growth");
  check(
    "recebido no painel cresce pelo sinal registrado",
    (await recebido()) === caixaAntes + 1250,
  );
});

await teste("motivo-perda", async () => {
  await escolher("L-0003");
  await mover("perdido");
  const motivo = dialog().getByRole("combobox", {
    name: "Motivo de perda",
    exact: true,
  });
  check(
    "perda começa sem motivo preselecionado",
    (await motivo.inputValue()) === "",
  );
  await dialog()
    .getByRole("textbox", { name: "Motivo da SDR", exact: true })
    .fill("Lead recusou após a conversa de qualificação.");
  await salvar();
  check(
    "perda exige seleção explícita do motivo",
    await motivo.evaluate((el) => el.validity.valueMissing),
  );
  check("perda não muda sem motivo", (await etapa()) === "Respondido");
  await cancelar();
});

await teste("arrastar", async () => {
  await nav("Funil de leads");
  const origem = page.getByTestId("card-L-0013");
  const destino = page.getByTestId("column-contatado");
  check(
    "card oferece arrastar nativo",
    (await origem.getAttribute("draggable")) === "true",
  );
  await origem.dragTo(destino.locator("header"), {
    sourcePosition: { x: 24, y: 24 },
  });
  check(
    "arrastar abre confirmação no destino",
    (await dialog()
      .getByRole("combobox", { name: "Etapa", exact: true })
      .inputValue()) === "contatado",
  );
  check(
    "arrastar não muda card antes da confirmação",
    (await page
      .getByTestId("column-novo")
      .getByTestId("card-L-0013")
      .count()) === 1,
  );
  await captura("1440-dark-drag-confirmacao");
  await dialog()
    .getByRole("textbox", { name: "Motivo da SDR", exact: true })
    .fill("Contato registrado pela SDR na demonstração.");
  await salvar();
  check(
    "confirmar arrasto coloca card na coluna escolhida",
    (await destino.getByTestId("card-L-0013").count()) === 1,
  );
  await captura("1440-dark-drag-concluido");
});

await teste("telas", async () => {
  const telas = [
    "Conversas",
    "Funil de leads",
    "Painel de growth",
  ];
  for (const width of [1280, 1440]) {
    await page.setViewportSize({ width, height: 1000 });
    for (const tema of ["light", "dark"]) {
      if ((await page.getAttribute("html", "data-theme")) !== tema)
        await page
          .getByRole("button", {
            name: tema === "light" ? "Ativar modo claro" : "Ativar modo escuro",
            exact: true,
          })
          .click();
      for (const tela of telas) {
        await nav(tela);
        check(
          `${tela} ${width} ${tema}: sem rolagem horizontal da página`,
          !(await page.evaluate(
            () => document.documentElement.scrollWidth > innerWidth + 1,
          )),
        );
        check(
          `${tela} ${width} ${tema}: selo permanece visível`,
          await page
            .getByText(/dados fictícios/i)
            .first()
            .isVisible(),
        );
      }
    }
  }
});

check("nenhuma chamada de rede", requests.length === 0);
await writeFile(
  "docs/testes-usabilidade.json",
  JSON.stringify({ checks, errors, requests, captures }, null, 2),
);
await browser.close();
console.log(
  JSON.stringify(
    {
      checks: checks.length,
      failures: checks.filter((c) => !c[1]),
      errors,
      requests,
      captures,
    },
    null,
    2,
  ),
);
if (errors.length || requests.length || checks.some((c) => !c[1]))
  process.exitCode = 1;
