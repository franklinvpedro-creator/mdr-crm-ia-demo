import { readFile, writeFile } from "node:fs/promises";
const html = await readFile("dist/index.html", "utf8");
await writeFile("DEMO-ABRIR-AQUI.html", html);
const alternativa = html.replace('<head>', '<head><meta name="mdr-visual" content="esmeralda">')
  .replace('<title>MDR · CRM de conversa · Demonstração</title>', '<title>MDR · Esmeralda · Segunda opção</title>');
if (alternativa === html) throw new Error("Não foi possível identificar o HTML para criar a segunda opção.");
await writeFile("DEMO-OPCAO-2-ESMERALDA.html", alternativa);
console.log("Arquivos offline criados: DEMO-ABRIR-AQUI.html e DEMO-OPCAO-2-ESMERALDA.html");
