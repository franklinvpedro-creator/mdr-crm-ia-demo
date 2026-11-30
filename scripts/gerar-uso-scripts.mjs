// Autor: Pedro. Gera src/dados/uso-scripts.json ligando mensagens de SDR já
// existentes em src/dados/leads.json a scripts da biblioteca. Determinístico:
// as mesmas regras sempre dão o mesmo arquivo. Não altera leads.json.
// A "aderência" representa a leitura que, no sistema real, a IA faz de cada
// mensagem: seguiu o roteiro, adaptou ou pulou um passo.
import { readFile, writeFile } from "node:fs/promises";

const leads = JSON.parse(await readFile("src/dados/leads.json", "utf8"));
const scripts = JSON.parse(await readFile("src/dados/scripts.json", "utf8"));
const versaoEm = (id, em) => {
  const s = scripts.find((x) => x.id === id);
  const vs = [...(s?.historico || [])].sort((a, b) => a.versao - b.versao);
  let v = vs[0]?.versao || 1;
  for (const h of vs) if (new Date(h.em) <= new Date(em)) v = h.versao;
  return v;
};
// Regra: [padrão do texto, script, aderência, observação da leitura]
const REGRAS = [
  [/^Oi! O que você quer mudar na sua rotina médica\?$/, "s-abertura-whatsapp", "seguiu", "Abriu com pergunta de dor, como o roteiro."],
  [/^Oi, \p{L}+! Sou a \p{L}+,? do MDR\. (O que|Qual)/u, "s-abertura-whatsapp", "adaptou", "Apresentou-se e perguntou da rotina, com outras palavras."],
  [/^(Oi, \p{L}+! Vi seu formulário\. O que|\p{L}+, (o que você (busca|precisa)|qual mudança|o que te faria))/u, "s-abertura-whatsapp", "adaptou", "Pergunta aberta de dor ou desejo, sem a apresentação."],
  [/^(\p{L}+, tudo bem\? O que te trouxe|\p{L}+, como você conheceu)/u, "s-abertura-whatsapp", "pulou", "Perguntou da origem, não da dor. O roteiro pede dor e desejo."],
  [/^Oi, \p{L}+! Sou a \p{L}+ do MDR, sobre o cadastro/u, "s-abertura-whatsapp", "pulou", "Apresentação sem pergunta. Faltou a pergunta de dor."],
  [/^Oi, \p{L}+! Vi que você fatura/u, "s-abertura-whatsapp", "pulou", "Começou pelo faturamento, não pela dor."],
  [/^(Uma ideia para planejar|Separei uma forma de mapear|Deixo uma ideia pra você)/, "s-followup-d1", "adaptou", "Follow-up com valor, como o D1 pede."],
  [/^Uma agenda particular começa/, "s-followup-d3", "adaptou", "Trouxe um ponto novo, no lugar do caso."],
  [/^e aí[\s,?]/i, "s-followup-d7-antigo", "pulou", "Cobrança sem valor. O roteiro atual pede uma pergunta de sim ou não."],
  [/^Vou encerrar esta sequência/, "s-followup-d14", "seguiu", "Encerramento respeitoso, com a porta aberta."],
  [/^(Vale conversar com quem decide|Quem decide isso junto)/, "s-convite-decisor", "adaptou", "Chamou quem decide junto."],
  [/^(Você marcou de .* Tem recurso|Sem pressa inventada\. O que acontece)/, "s-requalificacao", "adaptou", "Requalificou por urgência e recursos."],
  [/(valores são apresentados|inclusive os valores|Valores são apresentados)/i, "s-objecao-preco", "adaptou", "Deixou os valores para a call."],
];
const usos = [];
for (const l of leads)
  for (const e of l.eventos) {
    if (e.autor.papel !== "sdr" || !["mensagem", "audio"].includes(e.tipo)) continue;
    const r = REGRAS.find(([re]) => re.test(e.texto));
    if (!r) continue;
    let [, script_id, aderencia, observacao] = r;
    // "e aí?" é o texto da versão 1 do follow-up antigo, qualquer que seja a data.
    const versao = script_id === "s-followup-d7-antigo" ? 1 : versaoEm(script_id, e.em);
    // Texto da versão 1 usado depois da versão 2 aprovada: adaptou (sem nome e apresentação).
    if (script_id === "s-abertura-whatsapp" && versao === 2 && aderencia === "seguiu") {
      aderencia = "adaptou";
      observacao = "Usou a pergunta do roteiro, sem o nome e a apresentação da versão atual.";
    }
    usos.push({
      evento_id: e.id,
      lead_id: l.id,
      script_id,
      versao,
      editado: aderencia !== "seguiu",
      aderencia,
      observacao,
    });
  }
await writeFile("src/dados/uso-scripts.json", JSON.stringify(usos, null, 2) + "\n");
const porScript = {};
for (const u of usos) porScript[`${u.script_id} v${u.versao}`] = (porScript[`${u.script_id} v${u.versao}`] || 0) + 1;
console.log(usos.length, "usos ligados", porScript);
