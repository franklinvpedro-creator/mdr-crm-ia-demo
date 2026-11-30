/** Autor: Pedro. Exemplo DESLIGADO, exclusivo do futuro servidor. Não é importado pelo MVP.
 * Referência: https://platform.claude.com/docs/en/api/messages/create
 * Variáveis: ANTHROPIC_API_KEY e ANTHROPIC_MODEL. Nunca expor ao navegador.
 */
export function prepararRequisicao(
  env: Record<string, string | undefined>,
  promptSistema: string,
  entrada: unknown,
) {
  const key = env.ANTHROPIC_API_KEY,
    model = env.ANTHROPIC_MODEL;
  if (!key || !model) throw new Error("Configure chave e modelo no servidor.");
  return {
    url: "https://api.anthropic.com/v1/messages",
    opcoes: {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-api-key": key,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model,
        max_tokens: 6000,
        system: promptSistema,
        messages: [{ role: "user", content: JSON.stringify(entrada) }],
      }),
    },
  };
}
// Deliberadamente sem fetch, SDK, chave, modelo padrão ou execução no import.
// No servidor real: enviar a requisição preparada; tratar timeout/rate limit;
// extrair o bloco de texto; validar JSON contra ia/schema.json; conferir trechos,
// organização, precedência da SDR e versão dos eventos; só então gravar a análise.
// Não registrar headers, telefone ou conversa completa em logs de erro.
