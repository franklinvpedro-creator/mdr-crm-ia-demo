// Autor: Pedro. Roteiro de interface dos scripts: importar, validação barrando promessa,
// aprovação do gestor, uso na conversa com S, variável sem dado segurando o Enter,
// cadência reordenada arrastando e ações da Prospecção. Offline, sem rede.
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE ?? "playwright");
import { writeFile } from "node:fs/promises";
import { resolve } from "node:path";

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
page.on("request", (r) => /^https?:|wss?:/.test(r.url()) && requests.push(r.url()));
const check = (n, b) => {
  checks.push([n, Boolean(b)]);
  if (!b) throw new Error(n);
};
const ir = (nome) =>
  page.getByRole("navigation", { name: "Navegação principal" }).getByRole("button", { name: new RegExp("^" + nome) }).click();
const status = () => page.getByRole("status").innerText();

try {
  await page.goto("file://" + resolve("DEMO-ABRIR-AQUI.html"));
  await page.getByRole("navigation", { name: "Navegação principal" }).getByRole("button", { name: /^Conversas/ }).click();
  await page.waitForSelector('[data-testid="tela-conversas"]');

  // 1. Importa o arquivo de exemplo.
  await ir("Scripts");
  await page.getByTestId("tela-scripts").waitFor();
  await page.getByRole("button", { name: "Subir scripts" }).click();
  await page.getByTestId("arquivo-scripts").setInputFiles(resolve("docs/exemplos/scripts-exemplo.md"));
  const resumo = await page.getByTestId("resumo-importacao").innerText();
  check("prévia da importação conta scripts e pendências", /4 scripts lidos, 1 com pendência/.test(resumo));
  await page.getByRole("button", { name: /^Importar 4 scripts/ }).click();
  check("importação avisa e oferece desfazer", /4 scripts importados/.test(await status()));
  check("importados entram em validação", (await page.locator(".sc-card .pill", { hasText: "Em validação" }).count()) >= 4);

  // 2. A validação barra a promessa.
  await page.locator(".sc-card", { hasText: "Abertura com resultado rápido" }).locator(".sc-card-b").click();
  const editor = page.getByTestId("editor-script");
  await editor.waitFor();
  check("bloqueio de promessa aparece no checklist", (await editor.locator(".sc-ck-g.bloq").innerText()).includes("Promessa"));
  check("bloqueio de urgência falsa aparece", (await editor.locator(".sc-ck-g.bloq").innerText()).includes("Urgência"));
  check("aprovar fica bloqueado", await editor.getByRole("button", { name: "Aprovar" }).isDisabled());
  // Corrigir o texto ao vivo libera a aprovação.
  const corpo = editor.getByRole("textbox", { name: "Corpo do script" });
  await corpo.fill("Oi, {{nome}}! Sou a {{meu_nome}}, do MDR. O que mais pesa na sua rotina hoje?");
  check("checklist atualiza ao vivo", (await editor.locator(".sc-ck-g.bloq .sc-ck-vazio").count()) === 1);
  await editor.getByRole("button", { name: "Fechar editor" }).click();

  // 3. O gestor aprova.
  await page.locator(".sc-card", { hasText: "Pós-call: o que ficou claro" }).locator(".sc-card-b").click();
  await editor.waitFor();
  await editor.getByRole("textbox", { name: /Comentário para esta versão/ }).fill("Pode usar no pós-call.");
  await editor.getByRole("button", { name: "Aprovar" }).click();
  check("gestor aprova sem bloqueio", /Script aprovado/.test(await status()));
  // Importar filtra os pendentes; um aprovado deixa esse recorte, mas segue na biblioteca.
  await page.getByRole("combobox", { name: "Filtrar situação", exact: true }).selectOption("ativos");
  check("card aparece aprovado", (await page.locator(".sc-card", { hasText: "Pós-call: o que ficou claro" }).locator(".pill", { hasText: "Aprovado" }).count()) === 1);
  // A SDR não vê o botão de aprovar.
  await page.getByRole("radio", { name: /^SDR/ }).click();
  await page.locator(".sc-card", { hasText: "Objeção: tempo" }).locator(".sc-card-b").click();
  check("SDR não aprova", (await editor.getByRole("button", { name: "Aprovar" }).count()) === 0);
  await editor.getByRole("button", { name: "Fechar editor" }).click();
  await page.getByRole("radio", { name: "Gestor" }).click();

  // 4. A SDR usa o script na conversa com S.
  await ir("Conversas");
  await page.getByTestId("conversa-L-0012").click();
  await page.locator(".cv-stream").click({ position: { x: 20, y: 20 } });
  await page.keyboard.press("s");
  check("S abre a busca de scripts", await page.getByRole("dialog", { name: "Scripts aprovados" }).isVisible());
  check(
    "busca só traz aprovados",
    (await page.locator(".sp-list button", { hasText: "Abertura com resultado" }).count()) === 0,
  );
  await page.keyboard.type("Convite ao decisor");
  await page.keyboard.press("Enter");
  const campo = page.getByRole("textbox", { name: "Mensagem", exact: true });
  check("script entra preenchido com o lead", (await campo.inputValue()).startsWith("Luan, decisões assim"));
  check("mostra qual script e versão estão no campo", (await page.getByTestId("script-no-campo").innerText()).includes("v1"));

  // 5. Variável sem dado segura o Enter.
  const antes = await page.locator(".cv-msg.out").count();
  await campo.press("End");
  await campo.press("Enter");
  check("Enter não registra com variável vazia", (await page.locator(".cv-msg.out").count()) === antes);
  check("aviso aparece no próprio campo", (await page.getByTestId("aviso-variavel").getAttribute("class")).includes("bloq"));
  await page.keyboard.type("quinta");
  await campo.press("Enter");
  await page.keyboard.type("15h");
  await campo.press("Enter");
  check("depois de preencher, registra", (await page.locator(".cv-msg.out").count()) === antes + 1);
  check("mensagem registrada com o dia e a hora", (await page.locator(".cv-msg.out").last().innerText()).includes("quinta às 15h"));
  check("nada foi enviado", /Nada foi enviado/.test(await status()));

  // Aviso de linguagem antes de registrar.
  await campo.fill("Com a gente você vai faturar 40 mil por mês.");
  check("aviso de promessa aparece ao digitar", (await page.getByTestId("aviso-linguagem").innerText()).includes("Promessa"));
  const n2 = await page.locator(".cv-msg.out").count();
  await campo.press("Enter");
  check("promessa não é registrada", (await page.locator(".cv-msg.out").count()) === n2);
  await campo.fill("");

  // 6. A etapa da cadência muda de ordem arrastando.
  if (process.env.SO_FASE1 !== "1") {
    await ir("Scripts");
    await page.getByRole("tab", { name: /Cadências/ }).click();
    const etapas = () => page.locator('[data-testid="etapa-cadencia"]').evaluateAll((els) => els.map((e) => e.dataset.id));
    const ordem = await etapas();
    const de = page.locator('[data-testid="etapa-cadencia"]').nth(0).locator(".cd-grip");
    const para = page.locator('[data-testid="etapa-cadencia"]').nth(2);
    await de.dragTo(para);
    const nova = await etapas();
    check("arrastar muda a ordem da etapa", nova[0] !== ordem[0] && nova.includes(ordem[0]));
    check("arrastar avisa com desfazer", /Ordem da cadência/.test(await status()));
    await page.locator('[data-testid="etapa-cadencia"]').nth(0).locator(".cd-grip").focus();
    await page.keyboard.press("Alt+ArrowDown");
    check("Alt + seta também reordena", (await etapas())[1] === nova[0]);

    // 7. Prospecção: copiar, registrar envio e marcar respondeu.
    await ir("Prospecção");
    await page.getByTestId("tela-prospeccao").waitFor();
    const linha = page.locator('[data-testid^="fila-"]').first();
    const id = (await linha.getAttribute("data-testid")).replace("fila-", "");
    const feitoAntes = await page.getByTestId("feito-hoje").innerText();
    await linha.getByRole("button", { name: "Copiar" }).click();
    // A API de clipboard resolve depois do clique; aguarda sua confirmação, não o toast anterior.
    await page.getByRole("status").filter({ hasText: /copiado|Copie/i }).waitFor();
    check("copiar confirma", /copiado|Copie/i.test(await status()));
    await linha.getByRole("button", { name: "Registrar envio" }).click();
    check("registrar envio é simulação", /Nada foi enviado/.test(await status()));
    check("contador do dia anda", (await page.getByTestId("feito-hoje").innerText()) !== feitoAntes);
    await page.getByTestId(`fila-${id}`).getByRole("button", { name: "Respondeu" }).click();
    check("respondeu pausa a cadência", /pausada|respondeu/i.test(await status()));
    // Teclado: J e E.
    await page.locator("h1").click();
    await page.keyboard.press("j");
    check("J seleciona a próxima linha", (await page.locator('[data-testid^="fila-"].on').count()) === 1);

    // Relatório de scripts no Painel.
    await ir("Painel de growth");
    const rel = page.getByTestId("relatorio-scripts");
    await rel.scrollIntoViewIfNeeded();
    check("relatório de scripts no Painel", await rel.isVisible());
    check("amostra pequena abaixo de 20 usos", (await rel.innerText()).includes("amostra pequena"));
    check("comparação avisa que é indicativa", (await rel.innerText()).includes("Indicativo, não conclusivo."));
    // Playbook e modo treino.
    await ir("Scripts");
    await page.getByRole("tab", { name: /^Playbook/ }).click();
    check("objeção sem resposta oferece criar script", (await page.getByTestId("objecao-cidade pequena").innerText()).includes("Criar script") || (await page.getByTestId("objecao-tempo").innerText()).includes("Criar script"));
    await page.getByRole("button", { name: "Modo treino" }).click();
    for (const t of ["Os valores a gente apresenta na call. O que mais pesa na sua rotina hoje?", "O que mais pesa no plantão hoje?", "Que tal fazermos a call com seu marido quinta às 15h?"]) {
      await page.getByRole("textbox", { name: "Sua resposta" }).fill(t);
      await page.keyboard.press("Enter");
    }
    check("treino termina com checklist, sem nota", (await page.getByTestId("checklist-treino").innerText()).includes("Pontos fortes"));
    await page.getByRole("button", { name: "Concluir" }).click();

    // Aderência na conversa.
    await ir("Conversas");
    check("mensagens da SDR mostram a leitura do roteiro", (await page.getByTestId("aderencia").count()) > 0);
  }
} catch (e) {
  errors.push(String(e));
} finally {
  await writeFile("docs/testes-scripts.json", JSON.stringify({ checks, errors, requests }, null, 2));
  await browser.close();
  console.log(JSON.stringify({ checks: checks.length, failures: checks.filter((x) => !x[1]), errors, requests }, null, 2));
  if (errors.length || requests.length || checks.some((x) => !x[1])) process.exitCode = 1;
}
