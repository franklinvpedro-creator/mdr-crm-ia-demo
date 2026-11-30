const { chromium } = await import(process.env.PLAYWRIGHT_MODULE ?? "playwright");
import { writeFile } from "node:fs/promises";
import { resolve } from "node:path";

// Exercita o caminho real de interação: arrastar, revisar e só então registrar.
const browser = await chromium.launch({ headless: true });
const context = await browser.newContext({
  viewport: { width: 1440, height: 1000 },
  locale: "pt-BR",
  offline: true,
});
const page = await context.newPage();
const checks = [],
  errors = [],
  requests = [];
page.on("pageerror", (e) => errors.push(String(e)));
page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
page.on(
  "request",
  (r) => /^https?:|wss?:/.test(r.url()) && requests.push(r.url()),
);
const check = (name, ok) => {
  checks.push({ name, ok });
  if (!ok) throw new Error(name);
};
const url = "file://" + resolve("DEMO-ABRIR-AQUI.html");
try {
  await page.goto(url);
  // A demonstração abre no MDR OS; o funil fica no menu lateral.
  await page
    .getByRole("navigation")
    .getByRole("button", { name: /^Funil de leads/ })
    .click();
  await page.waitForSelector('[data-stage="novo"]');
  check(
    "Fila recolhida no início",
    await page
      .locator(".board-layout")
      .evaluate((e) => e.classList.contains("queue-closed")),
  );
  await page.getByRole("button", { name: /^Fila de hoje/ }).click();
  check("Fila abre pelo botão", await page.locator("#fila-hoje").isVisible());
  await page.getByRole("button", { name: /^Fila de hoje/ }).click();
  const original = page
    .locator('[data-stage="novo"] [data-testid^="card-"]')
    .first();
  const id = await original.getAttribute("data-testid");
  check(
    "Cartão habilitado para arrastar",
    (await original.getAttribute("draggable")) === "true",
  );
  const move = original.getByRole("button", { name: /^Mover / });
  await move.focus();
  await page.keyboard.press("Enter");
  check(
    "Mover funciona pelo teclado",
    await page.getByRole("dialog").isVisible(),
  );
  await page.keyboard.press("Escape");
  check(
    "Escape fecha sem mover",
    (await page
      .locator(`[data-stage="novo"] [data-testid="${id}"]`)
      .count()) === 1,
  );

  await original.dragTo(page.locator('[data-stage="contatado"]'), {
    targetPosition: { x: 90, y: 35 },
  });
  const dialog = page.getByRole("dialog");
  check("Arrastar abre revisão do destino", await dialog.isVisible());
  check(
    "Destino do drop preselecionado",
    (await dialog
      .getByRole("combobox", { name: "Etapa", exact: true })
      .inputValue()) === "contatado",
  );
  check(
    "Nada muda antes da confirmação",
    (await page
      .locator(`[data-stage="novo"] [data-testid="${id}"]`)
      .count()) === 1,
  );
  await dialog
    .getByRole("textbox", { name: "Motivo da SDR", exact: true })
    .fill(
      "Conversa revisada pela SDR; primeiro contato confirmado para demonstração.",
    );
  await dialog
    .getByRole("button", {
      name: /Salvar registro|Confirmar movimento|Mover lead/,
    })
    .click();
  check(
    "Card mudou após confirmação",
    (await page
      .locator(`[data-stage="contatado"] [data-testid="${id}"]`)
      .count()) === 1,
  );
  check(
    "Estado visual do drag limpo",
    (await page.locator(".is-dragging,.drop-target").count()) === 0,
  );

  const moved = page.locator(`[data-testid="${id}"]`);
  await moved.dragTo(page.locator('[data-stage="contatado"]'), {
    targetPosition: { x: 90, y: 35 },
  });
  check(
    "Soltar na mesma etapa não abre diálogo",
    (await page.getByRole("dialog").count()) === 0,
  );
  await moved.getByRole("button", { name: /^Mover / }).click();
  await page
    .getByRole("dialog")
    .getByRole("combobox", { name: "Etapa", exact: true })
    .selectOption("banco");
  await page
    .getByRole("dialog")
    .getByRole("textbox", { name: "Motivo da SDR", exact: true })
    .fill("Retomada arquivada no banco para novo contato futuro.");
  await page
    .getByRole("dialog")
    .getByRole("button", {
      name: /Salvar registro|Confirmar movimento|Mover lead/,
    })
    .click();
  await page.waitForFunction(() => document.querySelector(".bank")?.open);
  check(
    "Banco recebe card pelo fluxo acessível",
    (await page
      .locator(`[data-stage="banco"] [data-testid="${id}"]`)
      .count()) === 1,
  );
  check(
    "Todas as saídas têm área de drop",
    (await page.locator(".bank [data-stage]").count()) === 6,
  );
  const blocked = page
    .locator('[data-stage="nao_contatar"] [data-testid^="card-"]')
    .first();
  check(
    "Opt-out não pode arrastar",
    (await blocked.getAttribute("draggable")) === "false",
  );
  check(
    "Opt-out informa bloqueio no Mover",
    await blocked.getByRole("button", { name: /^Mover / }).isDisabled(),
  );

  await page.locator(".bank summary").click();
  const scrollLeft = () =>
    page
      .locator(".board-scroll")
      .evaluate((e) =>
        Math.max(e.scrollLeft, e.querySelector(".board")?.scrollLeft || 0),
      );
  const before = await scrollLeft();
  await page
    .getByRole("button", { name: "Etapas seguintes", exact: true })
    .click();
  await page.waitForTimeout(550);
  check("Seta desloca quadro horizontalmente", (await scrollLeft()) > before);
  await page
    .getByRole("button", { name: "Etapas anteriores", exact: true })
    .click();
  await page.waitForTimeout(550);
  check(
    "Seta permite voltar às etapas iniciais",
    (await scrollLeft()) < before + 100,
  );
  check("Nenhum erro de console", errors.length === 0);
  check("Nenhuma chamada de rede", requests.length === 0);
} finally {
  await writeFile(
    "docs/testes-kanban.json",
    JSON.stringify({ checks, errors, requests }, null, 2),
  );
  await browser.close();
}
console.log(`${checks.length} verificações do kanban passaram.`);
