// Autor: Pedro. Roteiro de interface dos ajustes da reunião de 13/11 (CRM comercial):
// passa por cada item feito na demo, sem erro no console e sem requisição de rede.
// Tira os prints docs/prints/reuniao-*.png.
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE ?? "playwright");
import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";

await mkdir("docs/prints", { recursive: true });
const checks = [], errors = [], requests = [];
const check = (nome, passou) => { checks.push([nome, Boolean(passou)]); if (!passou) throw new Error(nome); };
const browser = await chromium.launch({ headless: true });
const context = await browser.newContext({ viewport: { width: 1440, height: 950 }, locale: "pt-BR", timezoneId: "America/Fortaleza", offline: true });
const page = await context.newPage();
page.setDefaultTimeout(10000);
page.on("pageerror", (e) => errors.push(String(e)));
page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
page.on("request", (r) => { if (/^(?:https?|wss?):/.test(r.url())) requests.push(r.url()); });
await page.emulateMedia({ reducedMotion: "reduce" });
const menu = () => page.getByRole("navigation", { name: "Navegação principal" });
const ir = (nome) => menu().getByRole("button", { name: new RegExp("^" + nome) }).click();
const fecharAviso = async () => { const b = page.getByRole("status").getByRole("button", { name: "Fechar", exact: true }); if (await b.count()) await b.click(); };
const desfazer = () => page.getByRole("status").getByRole("button", { name: "Desfazer", exact: true }).click();
const print = async (nome, alvo) => {
  await fecharAviso();
  if (alvo) await alvo.scrollIntoViewIfNeeded();
  await page.screenshot({ path: `docs/prints/reuniao-${nome}.png`, fullPage: false });
};
const texto = async (testid) => (await page.getByTestId(testid).innerText()).replace(/\s+/g, " ");

try {
  await page.goto("file://" + resolve("DEMO-OPCAO-2-ESMERALDA.html"));
  await menu().waitFor();

  /* ---------- Fase 1 e 2: régua, filtros e troca de SDR ---------- */
  await ir("Prospecção");
  const trocas = page.getByTestId("trocas-sdr");
  await trocas.waitFor();
  check("troca automática da carga inicial aparece (Lia → Nina)", /Lia → Nina/.test(await trocas.innerText()));
  check("capacidade das duas SDRs", (await page.getByTestId("capacidade-sdr-1").count()) === 1 && (await page.getByTestId("capacidade-sdr-2").count()) === 1);
  const acumulo = page.getByTestId("trocas-acumulo");
  check("acúmulo de antes da regra fica com o gestor", /atrasados/.test(await acumulo.innerText()));
  await print("trocas-sdr", trocas);
  await acumulo.getByRole("button", { name: /Redistribuir/ }).click();
  check("redistribuir o acúmulo some com o aviso", (await page.getByTestId("trocas-acumulo").count()) === 0);
  await desfazer();
  check("desfazer devolve o acúmulo", (await page.getByTestId("trocas-acumulo").count()) === 1);
  const manter = trocas.getByRole("button", { name: /Manter com a Lia/ }).first();
  await manter.click();
  check("manter com a Lia desfaz a troca", !/Lia → Nina/.test(await trocas.innerText()));
  await desfazer();

  /* ---------- Fase 3: SLA e plantão 3 + 2 ---------- */
  const plantao = page.getByTestId("plantao");
  check("plantão mostra os dois leads de depois das 17h", (await plantao.locator('[data-testid^="plantao-L-"]').count()) === 2);
  check("Caetano passou por todas e pela Nina, agora com a Lia", /oferecido à Nina\. Nina não assumiu em 3 min: oferecido à Lia/.test(await page.getByTestId("plantao-L-0062").innerText()));
  check("cronômetro do SLA no lead novo da fila", (await page.getByTestId("sla-novo").count()) >= 1);
  await print("plantao", plantao);
  await page.getByTestId("plantao-L-0062").getByRole("button", { name: "Lia assume" }).click();
  check("Lia assumiu: falta chamar", (await page.getByTestId("plantao-L-0062").getAttribute("data-estado")) === "assumido");
  await page.getByTestId("plantao-L-0062").getByRole("button", { name: "Abrir conversa" }).click();
  const msg = page.getByRole("textbox", { name: "Mensagem", exact: true });
  await msg.fill("E aí, Caetano, beleza? Aqui é a Lia, do MDR. O que mais pesa na sua rotina hoje?");
  await msg.press("Enter");
  check("primeiro contato registrado só na demo", /Nada foi enviado/.test(await page.getByRole("status").innerText()));
  await ir("Prospecção");
  check("Caetano atendido no prazo", (await page.getByTestId("plantao-L-0062").getAttribute("data-estado")) === "atendido");

  /* ---------- Fase 4: agenda do CRM, funil e calls ---------- */
  await ir("Prospecção");
  const agenda = page.getByTestId("agenda-closer");
  check("agenda do closer mostra ocupado e livre", /Breno Luzmar/.test(await agenda.innerText()) && /Livre/.test(await agenda.innerText()));
  check("até a call: menos de 24 h só lembretes", /Faltam menos de 24 h/.test(await page.getByTestId("agenda-calls").innerText()));
  await print("agenda-closer", agenda);

  await ir("Conversas");
  const chips = page.locator(".cv-chip");
  const rotulos = (await chips.allInnerTexts()).join(" | ");
  check("filtro Parados +24h", /Parados \+24h/.test(rotulos));
  check("filtro 7 dias sem chamar", /7 dias sem chamar/.test(rotulos));
  check("filtros Aguardando agendamento e Agendados", /Aguardando agendamento/.test(rotulos) && /Agendados/.test(rotulos));
  await page.locator(".cv-chip.agendados").click();
  check("Agendados lista as 3 calls futuras", (await page.locator('[data-testid^="conversa-L-"]').count()) === 3);
  await page.locator(".cv-chip.agendados").click();
  await page.getByTestId("conversa-L-0021").click();
  await page.getByRole("button", { name: "Agendar call" }).first().click();
  const dialogo = page.getByRole("dialog");
  check("agendar mostra os horários livres", (await dialogo.getByTestId("horarios-livres").getByRole("button").count()) >= 1);
  await dialogo.locator('input[type="datetime-local"]').fill("2026-11-13T10:30");
  await dialogo.getByRole("button", { name: /Salvar|Confirmar|Registrar|Agendar/ }).last().click();
  check("agenda bloqueia call em cima de outra", /Já tem call de Breno Luzmar/.test(await dialogo.innerText()));
  await print("agenda-conflito");
  await page.keyboard.press("Escape");

  await ir("Painel de growth");
  const op = page.getByTestId("painel-reuniao");
  await op.waitFor();
  check("painel tem calls por SDR", (await page.getByTestId("calls-por-sdr").locator("tbody tr").count()) === 3);
  check("call marcada sozinha pela presença (Mirela) pede resultado", (await page.getByTestId("resultado-L-0048-C1").count()) === 1);
  check("call sem presença fica para marcar (Jonas)", (await page.getByTestId("marcar-L-0010-C1").count()) === 1);
  await print("painel-operacao", op);

  /* ---------- Fase 5: sinal ---------- */
  check("resumo de sinais no painel", /3 sinais pagos/.test(await page.getByTestId("resumo-sinais").innerText()));
  check("Quésia desistiu e espera recuperação", (await page.getByTestId("sinal-L-0052").getAttribute("data-estado")) === "desistiu");
  await page.getByTestId("sinal-L-0052").getByRole("button", { name: "Recuperou", exact: true }).click();
  check("recuperar o sinal muda a situação", (await page.getByTestId("sinal-L-0052").getAttribute("data-estado")) === "recuperado");
  await desfazer();
  await page.getByTestId("sinal-L-0001").getByRole("button", { name: "Desistiu", exact: true }).click();
  const des = page.getByRole("dialog");
  await des.locator("textarea").fill("Achou caro depois de conversar em casa.");
  await des.locator("select").selectOption("preço");
  await des.getByRole("button", { name: "Salvar registro" }).click();
  check("desistência registrada com motivo", (await page.getByTestId("sinal-L-0001").getAttribute("data-estado")) === "desistiu");
  await desfazer();
  await print("sinais", page.getByTestId("lista-sinais"));
  await ir("Prospecção");
  check("recuperação de sinal entra na fila da SDR", /Recuperar sinal/.test(await page.getByTestId("fila-L-0052").innerText()));

  /* ---------- Fase 6: indicações em três categorias e pedidos por SDR ---------- */
  await ir("Painel");
  const porSdr = page.getByTestId("indicacao-por-sdr");
  await porSdr.waitFor();
  check("indicação por SDR: Nina pediu 3, 1 respondeu, 1 indicação obtida", /^Nina 8 3 1 1 0 4/.test(await texto("indicacao-sdr-2")));
  await print("indicacao-por-sdr", porSdr);
  await ir("Indicações");
  await page.getByTestId("tela-indicacoes").waitFor();
  check("três categorias: Embaixadores, Mentorados e Tools", (await page.getByTestId("ind-aba-mentorado").count()) === 1 && (await page.getByTestId("ind-aba-tools").count()) === 1);
  check("embaixador sem código aparece à parte", (await page.getByTestId("embaixador-sem-codigo").count()) === 1);
  await page.getByTestId("ri-lead").selectOption("L-0045");
  await page.getByTestId("ri-quem").selectOption("ref:emb_lis");
  await page.getByTestId("ri-registrar").click();
  check("registrar quem indicou: Dra. Lis ganha o indicado", /^Dra\. Lis Monteclaro Pediatria emb_lis 1 /.test(await texto("embaixador-lis")));
  await desfazer();
  check("desfazer devolve o indicado sem código", /^Indicação sem código Lead sem ref 2 /.test(await texto("embaixador-sem-codigo")));
  await page.getByTestId("ind-aba-mentorado").click();
  check("mentorado Téo lidera: 2 indicados, 1 venda", /^Dr\. Téo Brisamar .* 2 1 1 50%/.test(await (await page.getByTestId("ranking-mentorado").locator("tbody tr").first().innerText()).replace(/\s+/g, " ")));
  check("cliente da base que indicou (Amélia) entra em Mentorados", (await page.getByTestId("indicador-mentorado-L-0001").count()) === 1);
  await page.getByTestId("ind-aba-tools").click();
  check("Tools com os dois indicados", (await page.getByTestId("indicados-lista").locator("tbody tr").count()) === 2);
  await page.getByTestId("ind-aba-mentorado").click();
  await print("indicacoes-mentorados");
  await page.getByTestId("indicado-L-0053").getByRole("button", { name: "Ravi Valenovo" }).click();
  await page.getByText("Pedir indicação", { exact: true }).first().waitFor();
  check("copiloto sugere pedir indicação ao cliente", true);
  await page.getByRole("button", { name: "Mais ações" }).click();
  await page.getByTestId("pedir-indicacao").click();
  check("pedido registrado na conversa", /Pedido de indicação registrado/.test(await page.getByRole("status").innerText()));
  check("copiloto troca para Indicação pedida", (await page.getByText("Indicação pedida", { exact: true }).count()) >= 1);
  await print("pedido-indicacao");
  await ir("Painel");
  check("pedido conta no painel da Nina", /^Nina 8 4 /.test(await texto("indicacao-sdr-2")));

  /* ---------- Fase 7: ligações com resultado e Social Seller ---------- */
  check("ligações por SDR com resultado (Lia: 6, 3 atendidas, 4 min)", /^Lia 6 3 \(50%\) 4 min 0 2 1 2 1$/.test(await texto("ligacoes-sdr-1")));
  check("Social Seller no painel, bônus a definir", /^Duda 22 de 30 4 de 5 165 /.test(await texto("social-seller-resumo").then((t) => t.replace(/^.*?Bônus /, ""))) && /A definir/.test(await texto("social-seller-resumo")));
  await print("ligacoes-por-sdr", page.getByTestId("ligacoes-por-sdr"));
  await ir("Conversas");
  await page.getByTestId("conversa-L-0021").click();
  await page.getByRole("button", { name: "Registrar ligação", exact: true }).click();
  const dLig = page.getByRole("dialog");
  check("ligação tem os 5 resultados", (await dLig.getByTestId("resultado-ligacao").locator("input").count()) === 5);
  await dLig.getByText("Agendou call", { exact: true }).click();
  await print("ligacao-resultado");
  await dLig.getByRole("button", { name: "Salvar registro", exact: true }).click();
  check("ligação que agendou abre a agenda", /Agendar ou reagendar call/.test(await page.getByRole("dialog").innerText()));
  await page.getByRole("dialog").getByRole("button", { name: "Cancelar", exact: true }).click();
  check("conversa mostra o resultado da ligação", (await page.locator(".cv-sys.call", { hasText: "agendou call" }).count()) === 1);
  await desfazer();
  check("desfazer tira a ligação", (await page.locator(".cv-sys.call", { hasText: "agendou call" }).count()) === 0);
  await ir("Social Seller");
  const ss = page.getByTestId("social-seller");
  await ss.scrollIntoViewIfNeeded();
  check("Social Seller: meta do dia e roteiro de 4 passos", /22 de 30/.test(await texto("social-meta")) && (await page.getByTestId("social-roteiro").locator("li").count()) === 4);
  check("sem script aprovado do Direct, pede para criar", (await page.getByTestId("social-sem-script").count()) === 1);
  await page.getByTestId("social-perfil").fill("@dra.teste.demo");
  await page.getByTestId("social-resultado").selectOption("respondeu");
  await page.getByTestId("social-registrar").click();
  check("abordagem registrada sobe a meta do dia", /23 de 30/.test(await texto("social-meta")) && /@dra\.teste\.demo/.test(await texto("social-abordagens")));
  await desfazer();
  check("desfazer tira a abordagem", /22 de 30/.test(await texto("social-meta")));
  await print("social-seller", ss);
  await page.getByTestId("social-sem-script").getByRole("button", { name: /Criar script do Direct/ }).click();
  check("criar script abre o editor com o Direct do Social Seller", await page.locator("input").evaluateAll((els) => els.some((e) => e.value === "Direct do Social Seller")));
  await page.keyboard.press("Escape");
  await ir("Conversas");

  /* ---------- Fase 8: qualificação, origem, Instagram, ficha, provas, scripts A/B/C e aquisição ---------- */
  check("lead engajado no Instagram marcado na lista", (await page.getByTestId("instagram-L-0004").count()) === 1);
  await page.getByTestId("conversa-L-0002").click();
  check("respostas que não batem: prazo do Breno", /Prazo do formulário \(Nos próximos 3 meses\)/.test(await texto("incoerencias")));
  await print("incoerencias", page.getByTestId("incoerencias"));
  await page.getByTestId("conversa-L-0042").click();
  const orig = page.getByTestId("classificar-origem");
  await orig.locator("select").selectOption("Tráfego");
  await orig.getByRole("button", { name: "Classificar" }).click();
  check("origem classificada sai de Revisar origem", (await page.getByTestId("classificar-origem").count()) === 0 && /Origem classificada/.test(await page.getByRole("status").innerText()));
  await desfazer();
  check("desfazer devolve a origem desconhecida", (await page.getByTestId("classificar-origem").count()) === 1);
  await page.getByTestId("conversa-L-0044").click();
  check("prova social da especialidade na conversa", /Relato em vídeo sobre a rotina no consultório/.test(await texto("prova-sugerida")));
  await page.getByTestId("prova-sugerida").getByRole("button", { name: /Usar no WhatsApp/ }).click();
  check("prova usada fica registrada, sem envio", /Nada foi enviado/.test(await page.getByRole("status").innerText()) && /Já foi nesta conversa/.test(await texto("prova-sugerida")));
  await desfazer();
  await print("prova-social", page.getByTestId("prova-sugerida"));
  await page.getByTestId("conversa-L-0021").click();
  await page.getByRole("button", { name: "Agendar call" }).first().click();
  const ag = page.getByRole("dialog");
  await ag.getByTestId("horarios-livres").getByRole("button").first().click();
  await ag.getByRole("button", { name: "Salvar registro", exact: true }).click();
  check("agenda pede a resposta do decisor", /Responda se quem decide vai estar na call/.test(await ag.innerText()));
  await ag.getByText("Ainda não confirmou", { exact: true }).click();
  await print("agenda-decisor");
  await ag.getByRole("button", { name: "Salvar registro", exact: true }).click();
  check("call marcada com decisor pendente", /Call agendada/.test(await page.getByRole("status").innerText()));
  await desfazer();
  await page.getByTestId("conversa-L-0061").click();
  await page.getByRole("button", { name: "Mais ações" }).click();
  await page.getByRole("menuitem", { name: /Editar ficha/ }).click();
  const fi = page.getByRole("dialog");
  check("ficha abre em 7 abas", (await fi.getByRole("tab").count()) === 7);
  await fi.getByTestId("ficha-aba-formulario").click();
  check("formulário com situação de atendimento", (await fi.getByTestId("form-atendimento").inputValue()) === "plantao");
  await print("ficha-abas");
  await page.keyboard.press("Escape");
  await ir("Scripts");
  check("script com variante A na biblioteca", /Variante A/.test(await texto("variante-s-envio-bant")));
  await page.getByRole("tab", { name: /Provas sociais/ }).click();
  check("biblioteca de provas com autorização", (await page.getByTestId("provas-sociais").locator("tbody tr").count()) === 6 && /Pendente: não sai/.test(await texto("prova-PV-04")));
  await print("provas-sociais", page.getByTestId("provas-sociais"));
  await ir("Painel");
  check("operação por SDR nos últimos 7 dias", /^Lia \d+ \d+ \d+ min \d+% 0 sem perda$/.test(await texto("operacao-sdr-1")));
  check("variantes A/B/C no relatório de scripts", /Envio do BANT/.test(await texto("variantes-abc")) && /Qualificação rápida/.test(await texto("variantes-abc")));
  check("campanha e conteúdo com melhor resultado", /Melhor resultado/.test(await texto("por-campanha")));
  check("publicações com resultado no CRM", (await page.getByTestId("publicacao-P-01").count()) === 1);
  await print("aquisicao-campanha", page.getByTestId("por-campanha"));

  /* ---------- Fase 9: MDR OS responde os itens da reunião ---------- */
  await ir("MDR OS");
  await page.getByTestId("tela-mdr-os").waitFor();
  const perguntarOS = async (q) => {
    const antes = await page.getByTestId("mdros-resposta").count();
    await page.getByTestId("mdros-pergunta").fill(q);
    await page.getByTestId("mdros-pergunta").press("Enter");
    await page.waitForFunction((n) => document.querySelectorAll('[data-testid="mdros-resposta"]').length === n + 1, antes);
    return (await page.getByTestId("mdros-resposta").last().innerText()).replace(/\s+/g, " ");
  };
  check("MDR OS: ligações da Lia", /6 ligações registradas, 3 atendidas/.test(await perguntarOS("Quantas ligações a Lia fez?")));
  check("MDR OS: quem tem mais folga", /Nina tem mais folga/.test(await perguntarOS("Quem tem mais folga?")));
  check("MDR OS: horários livres do closer", /próximos horários livres na agenda/.test(await perguntarOS("Tem horário livre do closer amanhã?")));
  check("MDR OS: respostas que não batem", /2 leads têm respostas que não batem/.test(await perguntarOS("Quais leads têm respostas que não batem?")));
  await print("mdr-os-reuniao");
  await ir("Conversas");

  await page.getByRole("button", { name: "Régua da operação" }).click();
  check("régua mostra as regras da reunião", /8 follow-ups sem resposta ou 7 dias sem chamar/.test(await texto("regua-reuniao")));
  await page.keyboard.press("Escape");

  /* ---------- Fase 10: discador (aba Ligações) ---------- */
  await ir("Ligações");
  const disc = page.getByTestId("discador");
  await disc.waitFor();
  check("discador da Lia: 10 na fila, cadência de hoje primeiro", (await page.getByTestId("discador-fila").locator("li").count()) === 10 && /Ligação de retomada/.test(await texto("discador-L-0033")));
  check("fora da fila: base sem permissão e quem pediu para parar", /sem permissão de contato: 15, pediu para parar: 1/.test(await texto("discador-fora")));
  await print("discador-fila", disc);
  await page.getByTestId("discador-iniciar").click();
  await page.getByTestId("em-ligacao").waitFor({ timeout: 15000 });
  check("liga sem parar até alguém atender (Cecília)", /^5 discadas 1 atenderam 3 não atenderam 1 caixa postal/.test(await texto("discador-resumo")) && /Cecília Nuvem/.test(await texto("em-ligacao")));
  check("quem não atendeu ficou registrado sozinho", /Caixa postal/.test(await texto("discador-L-0022")) && /Não atendeu/.test(await texto("discador-L-0019")));
  check(
    "ficha de quem atende: BANT, objeção, prova e roteiro",
    /Pergunte na ligação: orçamento, quem decide, prazo/.test(await texto("ficha-bant")) &&
      /Nunca fiz mentoria/.test(await texto("ficha-objecoes")) &&
      /Print de depoimento da mentoria em grupo/.test(await texto("ficha-prova")) &&
      /Oi, Cecília, aqui é a Lia/.test(await texto("ficha-roteiro")),
  );
  check("menu mostra a ligação em andamento", /1 ligação em andamento/.test(await menu().getByRole("button", { name: /^Ligações/ }).getAttribute("aria-label")));
  await print("discador-atendeu", page.getByTestId("em-ligacao"));
  await page.getByTestId("ficha-agenda").getByRole("button").first().click();
  const agD = page.getByRole("dialog");
  check("a SDR marca a call: agenda do CRM abre", /Agendar ou reagendar call/.test(await agD.innerText()));
  await agD.getByText("Ainda não confirmou", { exact: true }).click();
  await agD.getByRole("button", { name: "Salvar registro", exact: true }).click();
  check(
    "call marcada e discador esperando a SDR continuar",
    /Call agendada/.test(await page.getByRole("status").innerText()) && (await disc.getAttribute("data-estado")) === "pausado" && /Call marcada para sexta-feira, 13\/11, 09:00/.test(await texto("discador-pos")),
  );
  await page.getByTestId("discador-continuar").click();
  await page.getByTestId("em-ligacao").waitFor({ timeout: 15000 });
  check("segue a fila até o próximo que atende (Túlio)", /Túlio Luznobre/.test(await texto("em-ligacao")));
  await page.getByTestId("discador-resultado").getByText("Conversou, sem agendar", { exact: true }).click();
  await page.getByTestId("discador-salvar").click();
  await page.getByTestId("discador-fim").waitFor({ timeout: 15000 });
  check("sessão encerrada: 10 ligações, 2 atendidas e 1 call", /10 ligações, 2 atendidas e 1 call marcada/.test(await texto("discador-fim")));
  check("ligações de hoje: 10 pelo discador da Lia", /10 pelo discador/.test(await texto("ligacoes-hoje-sdr-1")));
  await print("discador-fim", disc);
  await ir("Prospecção");
  check("ligação D2 do discador fecha o passo na fila do dia", /Ligação registrada/.test(await texto("fila-L-0019")));
  await ir("Ligações");
  await page.getByTestId("discador-desfazer").click();
  check("desfazer sessão tira as ligações do histórico", /Sessão do discador desfeita/.test(await page.getByRole("status").innerText()) && (await page.getByTestId("discador-fila").locator("li").count()) === 10);
  await page.getByRole("radiogroup", { name: "Discando como" }).getByRole("radio", { name: "Nina" }).click();
  await page.getByTestId("discador-iniciar").click();
  await page.getByTestId("em-ligacao").waitFor({ timeout: 15000 });
  check("Quésia: BANT completo, dá para marcar", /BANT completo/.test(await texto("ficha-bant")));
  await page.getByTestId("discador-parar").click();
  check("pediu para não ligar mais: vai para Não contatar", /não receber mais contato/.test(await page.getByRole("status").innerText()));
  await page.getByTestId("discador-fim").waitFor({ timeout: 15000 });
  await page.getByTestId("discador-desfazer").click();
  check("desfazer a sessão da Nina devolve a Quésia", (await page.getByTestId("discador-fila").locator("li").count()) === 2);

  /* ---------- Fase 10: aba Social Seller ---------- */
  await ir("Social Seller");
  const contagem = async () => {
    const out = [];
    for (const id of ["sem_resposta", "respondeu", "conversa", "lead", "call"]) out.push(await page.getByTestId(`social-coluna-${id}`).locator(".counter").innerText());
    return out.join(" ");
  };
  check("funil do Direct: 114 abordados, 26, 22, 2 com a SDR e 1 call", (await contagem()) === "114 26 22 2 1");
  check("conversas paradas há mais de 24 h", /39 perfis sem movimento/.test(await texto("social-parados")));
  await page.getByTestId("social-card-AB-160").getByRole("button", { name: /Respondeu/ }).click();
  await page.getByTestId("social-card-AB-160").getByRole("button", { name: /Virou conversa/ }).click();
  check("Social Seller registra resposta e conversa", (await contagem()) === "113 26 23 2 1");
  await page.getByTestId("social-card-AB-162").getByRole("button", { name: /Simular formulário/ }).click();
  check("formulário pelo link da Duda vira lead da SDR com mais folga", /virou lead da Nina/.test(await page.getByRole("status").innerText()) && /Com a Nina · Novo/.test(await texto("social-card-AB-162")));
  check("passou para a SDR aparece na lista", /Marina Brisamar Nina Novo Ainda não/.test(await texto("social-passou-AB-162")));
  await print("social-funil", page.getByTestId("social-funil"));
  await page.getByTestId("social-card-AB-162").getByRole("button", { name: "Abrir no CRM" }).click();
  await page.getByRole("button", { name: "Agendar call" }).first().click();
  const agS = page.getByRole("dialog");
  await agS.getByTestId("horarios-livres").getByRole("button").first().click();
  await agS.getByText("Decide sozinho", { exact: true }).click();
  await agS.getByRole("button", { name: "Salvar registro", exact: true }).click();
  check("a SDR marca a call do lead da Social Seller", /Call agendada/.test(await page.getByRole("status").innerText()));
  await ir("Social Seller");
  check("card vai para Call marcada", /Marina Brisamar/.test(await texto("social-coluna-call")) && (await contagem()) === "113 26 22 2 2");
} catch (e) {
  errors.push("Falhou: " + e.message);
  await page.screenshot({ path: "docs/prints/reuniao-falha.png" }).catch(() => {});
} finally {
  await browser.close();
}
const failures = checks.filter(([, ok]) => !ok).map(([n]) => n);
const resultado = { checks: checks.length, failures, errors, requests };
await writeFile("docs/testes-reuniao.json", JSON.stringify(resultado, null, 2));
console.log(JSON.stringify(resultado, null, 2));
process.exit(failures.length || errors.length || requests.length ? 1 : 0);
