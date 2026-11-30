// Autor: Pedro. Roteiro offline do MDR OS: dados ao vivo, escopo e aprendizado aprovado.
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE ?? "playwright");
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";

await mkdir("docs/prints", { recursive: true });
// Somente a base fictícia versionada. Não há acesso ao CRM nem a referências locais.
const sementes = [...JSON.parse(await readFile("src/dados/leads.json", "utf8")), ...JSON.parse(await readFile("src/dados/novos-agora.json", "utf8"))];
const dona = new Map(sementes.map((l) => [l.id, l.sdr_id]));
const checks = [], errors = [], requests = [];
const check = (nome, passou) => { checks.push([nome, Boolean(passou)]); if (!passou) throw new Error(nome); };
const browser = await chromium.launch({ headless: true });
const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, locale: "pt-BR", timezoneId: "America/Fortaleza", offline: true });
const observar = (page) => {
  page.setDefaultTimeout(10000);
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  page.on("request", (r) => { if (/^(?:https?|wss?):/.test(r.url())) requests.push(r.url()); });
};
const page = await context.newPage(); observar(page);
await page.emulateMedia({ reducedMotion: "reduce" });
const menu = () => page.getByRole("navigation", { name: "Navegação principal" });
const ir = (nome) => menu().getByRole("button", { name: new RegExp("^" + nome) }).click();
const respostas = () => page.getByTestId("mdros-resposta");
const ultima = () => respostas().last();
const perguntar = async (texto) => {
  const antes = await respostas().count();
  await page.getByTestId("mdros-pergunta").fill(texto);
  await page.getByTestId("mdros-pergunta").press("Enter");
  await page.waitForFunction((n) => document.querySelectorAll('[data-testid="mdros-resposta"]').length === n + 1, antes);
  return ultima();
};
const trocar = (id) => page.getByTestId("mdros-perfil").selectOption(id);
const fecharAviso = async () => { const b = page.getByRole("status").getByRole("button", { name: "Fechar", exact: true }); if (await b.count()) await b.click(); };
const print = async (nome) => { await fecharAviso(); await page.screenshot({ path: `docs/prints/mdr-os-${nome}.png`, fullPage: false }); };
const estrategia = (id) => page.locator(`[data-testid="mdros-estrategia"][data-estrategia-id="${id}"]`);
const abrirEstrategia = async (id) => {
  const card = estrategia(id);
  const secao = page.locator(".mdros-learning-section").filter({ has: card });
  if (!(await secao.evaluate((el) => el.open))) await secao.locator(":scope > summary").click();
  const detalhe = card.locator("details").first();
  if (!(await detalhe.evaluate((el) => el.open))) await detalhe.locator(":scope > summary").click();
  return card;
};
const aprovar = async (id) => { const card = await abrirEstrategia(id); await card.getByRole("button", { name: "Aprovar", exact: true }).click(); };
const desfazer = () => page.getByRole("status").getByRole("button", { name: "Desfazer", exact: true }).click();
const badge = async () => { const el = menu().getByRole("button", { name: /^Prospecção/ }).locator(".nav-badge"); return (await el.count()) ? Number(await el.innerText()) : 0; };
const total = async () => Number(await ultima().getAttribute("data-total"));

try {
  await page.goto("file://" + resolve("DEMO-OPCAO-2-ESMERALDA.html"));
  await page.getByTestId("tela-mdr-os").waitFor();
  check("MDR OS é a primeira aba e abre por padrão", (await menu().getByRole("button").first().innerText()).trim() === "MDR OS");
  check("Apresentação saiu da navegação", (await menu().getByRole("button", { name: /Apresentação/ }).count()) === 0);
  check("padrão é Caio, gestor", (await page.getByTestId("mdros-perfil").inputValue()) === "gestor-1");
  check("chat anuncia respostas com aria-live polite", (await page.getByTestId("mdros-conversa").getAttribute("aria-live")) === "polite");
  const aprendizadosIniciais = await page.getByTestId("mdros-aprendizados").innerText();
  const inicial = await badge();
  await perguntar("tem lead esperando há mais de 5 minutos?");
  check("resposta de novos esperando bate com badge da Prospecção", inicial > 0 && (await total()) === inicial);
  check("resposta tem regra recolhida e fonte do relógio", (await ultima().innerText()).includes("Dados do CRM em 12/11, 18:30") && !(await ultima().locator("details").evaluate((el) => el.open)));
  await print("gestor");

  await perguntar("como está o funil?");
  await ultima().getByRole("button", { name: "Painel", exact: true }).click();
  check("botão do funil leva ao Painel", await page.getByTestId("painel-aquisicao").count() > 0);
  await ir("MDR OS");
  check("histórico persiste ao mudar de aba", (await respostas().count()) === 2);
  const antesTeclado = await respostas().count();
  const campo = page.getByTestId("mdros-pergunta");
  await campo.fill("O que você sabe responder?"); await campo.press("Shift+Enter");
  check("Shift+Enter quebra a linha sem enviar", (await campo.inputValue()).includes("\n") && (await respostas().count()) === antesTeclado);
  await campo.press("Enter");
  check("Enter envia a pergunta imediatamente", (await respostas().count()) === antesTeclado + 1);
  await ultima().getByRole("button", { name: "Ajudou", exact: true }).click();
  check("feedback fica marcado", (await ultima().getByRole("button", { name: "Ajudou", exact: true }).getAttribute("aria-pressed")) === "true");
  await perguntar("Qual a previsão do tempo em Marte?");
  check("pergunta desconhecida recebe resposta honesta", (await ultima().innerText()).includes("Ainda não sei responder isso com os dados do CRM."));

  const decisor = "R1:objecao:1";
  await aprovar(decisor);
  check("aprovar estratégia coloca em Aprovadas", (await page.locator(`[data-testid="mdros-estrategia-aprovada"][data-estrategia-id="${decisor}"]`).count()) === 1);
  await perguntar("Como está o funil?");
  await desfazer();
  check("Desfazer remove aprovação e recupera sugestão", (await estrategia(decisor).count()) === 1 && (await page.locator(`[data-testid="mdros-estrategia-aprovada"][data-estrategia-id="${decisor}"]`).count()) === 0);
  await ultima().getByRole("button", { name: "Ajudou", exact: true }).click();
  check("Desfazer preserva pergunta posterior e permite avaliar", (await ultima().getByRole("button", { name: "Ajudou", exact: true }).getAttribute("aria-pressed")) === "true");
  await aprovar(decisor);
  await perguntar("Como respondo 'preciso falar com meu marido'?");
  const aprovada = page.locator(`[data-testid="mdros-estrategia-aprovada"][data-estrategia-id="${decisor}"]`);
  await aprovada.scrollIntoViewIfNeeded();
  await print("estrategia-aprovada");
  await page.getByTestId("mdros-aprendizados").evaluate((el) => { el.parentElement.scrollTop = 0; });
  await print("aprendizados");

  await trocar("sdr-1");
  check("Lia não vê o histórico visual nem os aprendizados do gestor", (await respostas().count()) === 0 && (await page.getByTestId("mdros-aprendizados").count()) === 0);
  check("SDR recebe aviso transparente sobre as perguntas", (await page.getByTestId("tela-mdr-os").innerText()).includes("Suas perguntas ficam salvas para melhorar scripts e treinos."));
  await perguntar("quem eu chamo agora?");
  const ids = await ultima().locator("[data-lead-id]").evaluateAll((els) => els.map((el) => el.getAttribute("data-lead-id")));
  check("fila da Lia só mostra leads dela", ids.length > 0 && ids.every((id) => dona.get(id) === "sdr-1"));
  check("Não contatar fica fora da sugestão de contato", !ids.includes("L-0008"));
  await perguntar("como a Nina está indo?");
  check("comparação individual é restrita ao gestor", (await ultima().innerText()).includes("Essa visão fica com o gestor. Quer ver os seus números?"));
  await perguntar("Como está L-0062?");
  check("lead de outra SDR informa apenas a dona", (await ultima().innerText()).includes("Esse lead é da Nina.") && !(await ultima().innerText()).includes("Caetano") && !(await ultima().innerText()).includes("BANT"));
  await perguntar("como respondo 'preciso falar com meu marido'");
  check("dica aprovada aparece no topo da resposta da Lia", await ultima().getByTestId("mdros-dica-aprovada").count() === 1 && (await ultima().evaluate((el) => el.querySelector('[data-testid="mdros-dica-aprovada"]').compareDocumentPosition(el.querySelector(".mdros-answer-summary")) & Node.DOCUMENT_POSITION_FOLLOWING)) > 0);
  check("combinado aprovado aparece para a SDR", await page.getByTestId("mdros-combinados").count() === 1);
  await print("sdr");

  await trocar("gestor-1");
  await perguntar("Tem lead esperando há mais de 5 minutos?");
  const antesContato = await total();
  await ir("Conversas");
  await page.getByTestId("conversa-L-0062").click();
  const mensagem = page.getByRole("textbox", { name: "Mensagem", exact: true });
  await mensagem.fill("E aí, Caetano, beleza? Aqui é a Nina, do MDR. O que você quer mudar na sua rotina?");
  await mensagem.press("Enter");
  check("primeiro contato foi registrado somente na demo", (await page.getByRole("status").innerText()).includes("Nada foi enviado"));
  await ir("MDR OS");
  await perguntar("Tem lead esperando há mais de 5 minutos?");
  check("resposta ao vivo diminui um após contato em outra aba", (await total()) === antesContato - 1 && (await badge()) === antesContato - 1);

  await perguntar("Quais objeções mais aparecem nas calls?");
  const antesCalls = Number((await ultima().locator(".mdros-answer-summary").innerText()).match(/nas (\d+) calls/)?.[1]);
  await ultima().getByRole("button", { name: "Biblioteca de objeções", exact: true }).click();
  check("atalho abre diretamente a biblioteca de objeções", await page.getByTestId("aba-biblioteca-objecoes").isVisible());
  await page.getByTestId("arquivo-call").setInputFiles({ name: "mdr-os-call-ficticia.txt", mimeType: "text/plain", buffer: Buffer.from("Lead: Preciso pensar. Minha agenda tem plantões no começo do mês e preciso organizar esse horário.") });
  await page.getByRole("button", { name: "Importar call", exact: true }).click();
  await ir("MDR OS"); await perguntar("Quais objeções mais aparecem nas calls?");
  const depoisCalls = Number((await ultima().locator(".mdros-answer-summary").innerText()).match(/nas (\d+) calls/)?.[1]);
  check("MDR OS enxerga a call importada na sessão", Number.isFinite(antesCalls) && depoisCalls === antesCalls + 1);

  const descartarId = "R1:minha_fila";
  const cardDescarte = await abrirEstrategia(descartarId);
  await cardDescarte.getByRole("button", { name: "Descartar", exact: true }).click();
  check("descartar exige motivo", await cardDescarte.getByRole("button", { name: "Confirmar descarte", exact: true }).isDisabled());
  await cardDescarte.getByLabel("Por que descartar?").fill("A orientação já foi combinada com o time nesta demonstração.");
  await cardDescarte.getByRole("button", { name: "Confirmar descarte", exact: true }).click();
  check("descarte tira a estratégia da fila", await estrategia(descartarId).count() === 0);
  await desfazer();
  check("Desfazer restaura estratégia descartada", await estrategia(descartarId).count() === 1);

  const padrao = await abrirEstrategia("R2:lacuna:acompanhamento");
  check("resposta padrão precisa ser escrita antes de aprovar", await padrao.getByRole("button", { name: "Aprovar", exact: true }).isDisabled());
  const orientacao = "Confirme o acompanhamento combinado na contratação com o time responsável antes de orientar o lead.";
  await padrao.getByTestId("mdros-resposta-padrao").fill(orientacao);
  await padrao.getByRole("button", { name: "Aprovar", exact: true }).click();
  await trocar("sdr-1");
  await perguntar("Como funciona o acompanhamento depois que fecha?");
  check("resposta padrão aprovada responde a lacuna com autoria e data", (await ultima().innerText()).includes("Resposta do gestor, 12/11.") && (await ultima().innerText()).includes(orientacao));
  await page.getByRole("button", { name: "Reiniciar demo", exact: true }).click();
  check("Reiniciar limpa chat e volta ao gestor", (await respostas().count()) === 0 && (await page.getByTestId("mdros-perfil").inputValue()) === "gestor-1");
  check("Reiniciar recupera memória inicial sem aprovações", (await page.getByTestId("mdros-aprendizados").innerText()) === aprendizadosIniciais && (await page.getByTestId("mdros-estrategia-aprovada").count()) === 0);
  await perguntar("Tem lead esperando há mais de 5 minutos?");
  check("Reiniciar restaura os leads iniciais", await total() === inicial);
  await perguntar("Quais objeções mais aparecem nas calls?");
  check("Reiniciar restaura calls iniciais", Number((await ultima().locator(".mdros-answer-summary").innerText()).match(/nas (\d+) calls/)?.[1]) === antesCalls);

  // Mesmo código nas duas entregas, sem servidor e sem internet.
  const segunda = await context.newPage(); observar(segunda);
  await segunda.emulateMedia({ reducedMotion: "reduce" });
  await segunda.goto("file://" + resolve("DEMO-ABRIR-AQUI.html"));
  await segunda.getByTestId("tela-mdr-os").waitFor();
  await segunda.getByTestId("mdros-pergunta").fill("Como está o funil?");
  await segunda.getByTestId("mdros-pergunta").press("Enter");
  check("HTML principal também abre e responde offline", await segunda.getByTestId("mdros-resposta").count() === 1);
  await segunda.close();

  await fecharAviso(); await page.setViewportSize({ width: 1280, height: 800 });
  const claro = page.getByRole("button", { name: "Ativar modo claro", exact: true });
  if (await claro.count()) await claro.click();
  await perguntar("Como está o funil?");
  check("modo claro em notebook sem rolagem horizontal da página", await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await page.screenshot({ path: "docs/prints/mdr-os-1280-claro.png", fullPage: false });
  check("sem erro no console", errors.length === 0);
  check("nenhuma requisição de rede", requests.length === 0);
} catch (erro) {
  errors.push(String(erro));
  await page.screenshot({ path: "docs/prints/mdr-os-falha.png", fullPage: false }).catch(() => {});
} finally {
  await writeFile("docs/testes-mdr-os.json", JSON.stringify({ checks, errors, requests }, null, 2));
  await browser.close();
  console.log(JSON.stringify({ checks: checks.length, failures: checks.filter((c) => !c[1]), errors, requests }, null, 2));
  if (errors.length || requests.length || checks.some((c) => !c[1])) process.exitCode = 1;
}
