/**
 * Área de transferência e download que funcionam com o HTML aberto por file://.
 * Plano A: API do navegador. Plano B: textarea + execCommand. Se os dois falharem,
 * quem chamou mostra o texto para a pessoa copiar à mão.
 * Autor: Pedro.
 */
export async function copiar(texto: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(texto);
      return true;
    }
  } catch {
    /* segue para o plano B */
  }
  try {
    const t = document.createElement("textarea");
    t.value = texto;
    t.setAttribute("readonly", "");
    t.style.position = "fixed";
    t.style.opacity = "0";
    document.body.appendChild(t);
    t.select();
    const ok = document.execCommand("copy");
    t.remove();
    return ok;
  } catch {
    return false;
  }
}

/** Baixa um arquivo gerado no navegador. Nada sai do computador. */
export function baixar(nome: string, conteudo: string, tipo = "text/plain"): boolean {
  try {
    const url = URL.createObjectURL(new Blob([conteudo], { type: `${tipo};charset=utf-8` }));
    const a = document.createElement("a");
    a.href = url;
    a.download = nome;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return true;
  } catch {
    return false;
  }
}

/** Lê um arquivo escolhido pela pessoa, localmente. */
export const lerArquivo = (f: File) =>
  new Promise<string>((ok, erro) => {
    const r = new FileReader();
    r.onload = () => ok(String(r.result || ""));
    r.onerror = () => erro(new Error("Não foi possível ler o arquivo."));
    r.readAsText(f, "utf-8");
  });
