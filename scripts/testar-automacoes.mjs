// Autor: Pedro. Roteiro de interface das automações de aquisição: passa por
// cada tela nova, sem erro no console e sem nenhuma requisição de rede.
// Também tira os prints docs/prints/automacoes-*.png.
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE ?? "playwright");
import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";

await mkdir("docs/prints", { recursive: true });
const browser = await chromium.launch({ headless: true });
const context = await browser.newContext({
  viewport: { width: 1440, height: 950 },
  locale: "pt-BR",
  timezoneId: "America/Fortaleza",
  offline: true,
});
const page = await context.newPage();
page.setDefaultTimeout(10000);
await page.emulateMedia({ reducedMotion: "reduce" });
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
const print = (nome) => page.screenshot({ path: `docs/prints/automacoes-${nome}.png`, fullPage: false });

try {
  await page.goto("file://" + resolve("DEMO-ABRIR-AQUI.html"));
  await page.getByRole("navigation", { name: "Navegação principal" }).getByRole("button", { name: /^Conversas/ }).click();
  await page.waitForSelector('[data-testid="tela-conversas"]');

  // Fase 2: rascunho na conversa do lead novo.
  await page.getByTestId("conversa-L-0061").click();
  check("rascunho da primeira mensagem aparece como sugestão", (await page.locator(".cv-qr").first().innerText()).startsWith("E aí, Bárbara, beleza?"));
  await print("rascunho-5min");
  // Fase 5: reagendar em 1 clique.
  await page.getByTestId("conversa-L-0046").click();
  check("lead que não vai poder ganha Reagendar", await page.getByTestId("sugestao-reagendar").isVisible());
  await print("reagendar");
  await page.getByTestId("sugestao-reagendar").getByRole("button").click();
  check("reagendar registra a call nova", /Call reagendada/.test(await status()));

  // Fase 3: Instagram.
  await ir("Instagram");
  await page.getByTestId("tela-instagram").waitFor();
  check("comentário fora dos 7 dias recusado com motivo", (await page.getByTestId("comentario-C-005").innerText()).includes("fora dos 7 dias"));
  check("live encerrada recusada", (await page.getByTestId("comentario-C-009").innerText()).includes("live encerrada"));
  check("segunda DM para a mesma pessoa recusada", (await page.getByTestId("comentario-C-004").innerText()).includes("já recebeu DM"));
  await print("instagram");
  await page.getByTestId("comentario-C-007").getByRole("button", { name: /Simular formulário/ }).click();
  check("formulário pelo link vira lead", /virou lead/.test(await status()));
  check("lead do anúncio entra como Tráfego", (await page.getByTestId("comentario-C-007").innerText()).includes("Já é lead: Tráfego"));

  // Fase 7: Conteúdo.
  await ir("Conteúdo");
  await page.getByTestId("tela-conteudo").waitFor();
  check("três anúncios sugeridos", (await page.locator('[data-testid^="anuncio-"]').count()) === 3);
  check("terceiro sem autorização fora", (await page.getByTestId("tela-conteudo").innerText()).includes("Vídeo de terceiro sem autorização"));
  await print("conteudo");
  await page.locator('[data-testid^="anuncio-"]').first().getByRole("button", { name: "Aprovar" }).click();
  check("aprovar marca sobe pausado", (await page.locator('[data-testid^="anuncio-"]').first().innerText()).includes("Aprovado: sobe pausado"));

  // Fases 2, 4, 5 e 6: Prospecção.
  await ir("Prospecção");
  await page.getByTestId("tela-prospeccao").waitFor();
  check("lead novo esperando no topo da fila", (await page.locator('[data-testid^="fila-"]').first().getAttribute("data-testid")) === "fila-L-0062");
  check("Quentes do Insta", (await page.getByTestId("quentes-insta").innerText()).includes("pts"));
  check("agenda com lembretes", (await page.getByTestId("agenda-calls").innerText()).includes("10 min antes"));
  await print("prospeccao");
  await page.getByTestId("base-parada").getByRole("radio", { name: /Sem resposta/ }).click();
  await page.getByTestId("base-parada").getByRole("button", { name: /Disparar/ }).click();
  check("disparo é simulação", /Nada foi enviado/.test(await status()));
  check("depois do disparo, ninguém recebe de novo hoje", (await page.getByTestId("base-parada").innerText()).includes("já recebeu hoje"));
  check("clique no e-mail vira tarefa", (await page.getByTestId("tarefas-email").locator("li").count()) === 2);
  await page.getByTestId("base-parada").scrollIntoViewIfNeeded();
  await print("base-parada");

  // Fase 1 e 2: Painel.
  await ir("Painel de growth");
  const aq = page.getByTestId("painel-aquisicao");
  await aq.scrollIntoViewIfNeeded();
  check("alerta de 5 minutos no Painel", (await page.getByTestId("alertas-5min").innerText()).includes("Caetano Rivalta"));
  check("eventos pro Meta só de Tráfego", (await page.getByTestId("eventos-meta").innerText()).includes("Pronto pra enviar"));
  await print("painel");

  // Fase 8: Biblioteca de objeções.
  await ir("Scripts");
  await page.getByRole("tab", { name: /Biblioteca de objeções/ }).click();
  await page.getByTestId("aba-biblioteca-objecoes").waitFor();
  await page.getByTestId("arquivo-call").setInputFiles(resolve("src/dados/transcricoes/call-02-perdida.txt"));
  await page.getByRole("button", { name: /Importar call/ }).click();
  check("call repetida não conta de novo", (await status()).includes("Essa call já está na biblioteca. Não contei de novo."));
  check("biblioteca mantém três calls depois da repetida", (await page.getByTestId("aba-biblioteca-objecoes").innerText()).includes("3 calls"));
  await page.getByTestId("arquivo-call").setInputFiles({
    name: "call-nova-ficticia.txt",
    mimeType: "text/plain",
    buffer: Buffer.from("Lead: Preciso pensar. Vou conferir minha agenda de plantões e te retorno na terça."),
  });
  await page.getByRole("button", { name: /Importar call/ }).click();
  check("importar call nova encontra objeção", /1 objeção encontrada/.test(await status()));
  check("call nova soma uma vez na biblioteca", (await page.getByTestId("objecao-call-7").innerText()).includes("Perdida 2"));
  await print("objecoes");

  // Fase 9: Indicações e Raio-X.
  await ir("Indicações");
  await page.getByTestId("tela-indicacoes").waitFor();
  check("ranking por embaixador", await page.getByTestId("embaixador-ana").isVisible());
  await page.getByPlaceholder("Ex.: Dra. Marta Calderon").fill("Dra. Marta Calderon");
  await page.getByRole("button", { name: /Gerar código/ }).click();
  check("novo código gerado", /Código marta criado/.test(await status()));
  await print("indicacoes");
  await ir("Instagram");
  await page.getByTestId("raiox").scrollIntoViewIfNeeded();
  check("Raio-X com convite para o formulário", (await page.getByTestId("raiox-cta").innerText()).includes("ref=raiox"));
  await print("raiox");
} catch (e) {
  errors.push(String(e));
} finally {
  await writeFile("docs/testes-automacoes.json", JSON.stringify({ checks, errors, requests }, null, 2));
  await browser.close();
  console.log(JSON.stringify({ checks: checks.length, failures: checks.filter((x) => !x[1]), errors, requests }, null, 2));
  if (errors.length || requests.length || checks.some((x) => !x[1])) process.exitCode = 1;
}
