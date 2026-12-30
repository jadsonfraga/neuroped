/**
 * "Ouvir a pergunta" do Brincando e Aprendendo (NOVO, auditoria geral 29/12/2026).
 *
 * Crianças de 3 a 5 anos ainda não leem: sem voz, "Qual palavra rima com GATO?"
 * depende do adulto ler. A leitura usa somente vozes do próprio aparelho
 * (localService). Vozes on-line do navegador mandam o texto para um servidor,
 * então ficam de fora: sem voz local em português, o botão não aparece.
 * Nada é guardado nem enviado. Regras puras, sem dependências.
 */

export interface VozDisponivel {
  lang: string;
  localService: boolean;
  default?: boolean;
  name?: string;
}

/** Primeira voz LOCAL em português do Brasil; senão, local em português; senão nenhuma. */
export function escolherVozLocal<V extends VozDisponivel>(vozes: readonly V[]): V | null {
  const locais = vozes.filter((v) => v.localService === true);
  return (
    locais.find((v) => /^pt[-_]BR$/i.test(v.lang)) ??
    locais.find((v) => /^pt([-_]|$)/i.test(v.lang)) ??
    null
  );
}

const PALAVRA = /^[A-Za-zÀ-ÖØ-öø-ÿ][A-Za-zÀ-ÖØ-öø-ÿ\s-]*$/u;

/**
 * Texto lido em voz alta: a pergunta e, quando as opções são palavras (não
 * figuras), as opções em seguida. Figuras não são lidas para não virar dica.
 */
export function textoParaOuvir(pergunta: string, opcoes: readonly string[] = []): string {
  const base = pergunta.trim();
  const palavras = opcoes.map((o) => o.trim()).filter(Boolean);
  if (palavras.length > 0 && palavras.every((o) => PALAVRA.test(o))) {
    return `${base} As opções são: ${palavras.map((o) => o.toLowerCase()).join(", ")}.`;
  }
  return base;
}
