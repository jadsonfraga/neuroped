/**
 * Fluxo PANT/PANTY — travas de emissão e auditoria 5-A (prosa v3.1 vigente,
 * 2026-12-11, seção 5-A).
 *
 * Regras que este módulo protege, sem decidir nada clínico:
 * - o texto completo é revisado antes de qualquer PDF definitivo;
 * - a auditoria 5-A só aponta (trecho exato + lugar), nunca altera o texto
 *   aprovado e nunca entra no laudo — vive na área de revisão/manifesto;
 * - o PDF definitivo só sai após aprovação explícita ligada ao SHA-256 do
 *   texto revisado; hash divergente ou aprovação ausente bloqueia;
 * - quem aprovou e quando ficam registrados no manifesto.
 *
 * Diagnóstico, dose, liberação e assinatura continuam só do médico.
 */

export type Achado5A = {
  codigo: string;
  /** Trecho exato do texto, para o médico localizar. Nunca é reescrito. */
  trecho: string;
  detalhe: string;
};

export type Auditoria5A = {
  executadaEm: string;
  /** SHA-256 do texto auditado: apontamento vale só para este texto. */
  markdownSha256: string;
  achados: Achado5A[];
};

export type AprovacaoPant = {
  aprovadoPor: string;
  aprovadoEm: string;
  /** SHA-256 do texto integral que foi revisado e aprovado. */
  markdownSha256: string;
};

const MAX_ACHADOS = 50;

function trechoDe(linha: string): string {
  const limpa = linha.trim().replace(/\s+/g, " ");
  return limpa.length > 180 ? limpa.slice(0, 177) + "…" : limpa;
}

/** Linha de corpo em prosa: fora de cabeçalho, tabela e quadro literal. */
function ehProsa(linha: string): boolean {
  const t = linha.trim();
  return t.length > 0 && !t.startsWith("#") && !t.startsWith("|") && !t.startsWith(">");
}

const INSTRUMENTOS = [
  "SNAP-IV", "SNAP IV", "M-CHAT", "Vineland", "WISC", "WAIS", "Conners",
  "Vanderbilt", "SRS-2", "CARS-2", "ADOS-2", "Bayley", "Denver II",
  "CBCL", "SDQ", "GAD-7", "PHQ-9", "PHQ-A", "ATA", "ABC", "ATEC",
];

const INCERTEZA = /\b(talvez|possivelmente|provavelmente|pode ser|é possível|hipótese|aparentemente|sugere|parece)\b/gi;

/**
 * Auditoria 5-A mecânica: só sinaliza o que dá para conferir por padrão
 * textual. Não é juízo clínico e não substitui a leitura do médico;
 * ausência de apontamento não significa conformidade integral.
 */
export function auditar5A(texto: string): Achado5A[] {
  const achados: Achado5A[] = [];
  const apontar = (codigo: string, trecho: string, detalhe: string) => {
    if (achados.length < MAX_ACHADOS) achados.push({ codigo, trecho: trechoDe(trecho), detalhe });
  };
  const linhas = texto.split(/\r?\n/);

  for (const linha of linhas) {
    // Fecho/ferramenta e identidade valem em qualquer parte do documento.
    if (/revist[ao] com auxílio|ferramenta computacional|auxílio de (ia|inteligência artificial)|gerado por (ia|inteligência artificial)/i.test(linha)) {
      apontar("NOTA_FERRAMENTA", linha, "Nota de ferramenta no documento: impedimento de emissão (5-A, fecho).");
    }
    if (/CRM[-\s]?BA\b/i.test(linha) || /\bRQE[-\s]?(14\.?499|13\.?119)\b/i.test(linha)) {
      apontar("IDENTIDADE_MEDICO", linha, "Registro divergente do titular (CRM-PE 25.227, RQE 17.756): bloqueio de emissão (5-A).");
    }
    const crmPe = linha.match(/CRM[-\s]?PE[-\s]?([\d.]+)/i);
    if (crmPe && crmPe[1].replace(/\D/g, "") !== "25227") {
      apontar("IDENTIDADE_MEDICO", linha, "CRM-PE diferente de 25.227: bloqueio de emissão (5-A).");
    }
    const rqe = linha.match(/\bRQE[-\s]?([\d.]+)/i);
    if (rqe && rqe[1].replace(/\D/g, "") !== "17756") {
      apontar("IDENTIDADE_MEDICO", linha, "RQE diferente de 17.756: bloqueio de emissão (5-A).");
    }
    if (/\bF90\.2\b/.test(linha)) {
      apontar("CID_F90_2", linha, "F90.2: no Brasil o TDAH se escreve F90.0, apresentação pela CID-11 (5-A).");
    }
    if (!ehProsa(linha)) continue;

    if (/\b(metanálise|análise de rede|ensaio clínico|ensaio randomizado)\b/i.test(linha)) {
      apontar("EVIDENCIA_NO_CORPO", linha, "Evidência citada no corpo que a família e a escola leem (5-A).");
    }
    if (/—|–|\s-\s/.test(linha.replace(/^\s*[-*]\s/, ""))) {
      apontar("TRAVESSAO_NO_CORPO", linha, "Travessão/meia-risca/hífen solto no corpo em prosa (5-A).");
    }
    if (/\bnão [^.,;:]{2,60},\s(é|mas)\s/i.test(linha)) {
      apontar("CONTRASTE_VETADO", linha, "Contraste “não X, é/mas Y” preservado no corpo (5-A).");
    }
    for (const nome of INSTRUMENTOS) {
      if (new RegExp(`\\b${nome.replace(/[-/]/g, "[- ]")}\\b`, "i").test(linha)) {
        apontar("INSTRUMENTO_NO_CORPO", linha, `Nome de instrumento (${nome}) no corpo em prosa (5-A).`);
        break;
      }
    }
    if (/\d+(?:[.,]\d+)?\s*mL\b/.test(linha) && !/\d+(?:[.,]\d+)?\s*mg\b/i.test(linha)) {
      apontar("MEDICACAO_SEM_MG", linha, "Volume em mL sem a dose em mg correspondente na mesma linha (5-A).");
    }
    for (const frase of linha.split(/(?<=[.!?])\s+/)) {
      const marcas = frase.match(INCERTEZA);
      if (marcas && marcas.length >= 2) {
        apontar("DUPLA_INCERTEZA", frase, "Duas marcas de incerteza na mesma frase (5-A).");
      }
    }
  }

  if (!/Soli Deo Gloria/i.test(texto)) {
    apontar("FECHO_SEM_SOLI_DEO_GLORIA", "(documento inteiro)", "Fecho sem “Soli Deo Gloria” (5-A).");
  }

  // Trecho de 12+ palavras repetido em outro parágrafo (5-A).
  const paragrafos = texto.split(/\n\s*\n/).filter((p) => ehProsa(p.split("\n")[0] ?? ""));
  const vistos = new Map<string, number>();
  paragrafos.forEach((paragrafo, indice) => {
    const palavras = paragrafo.toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, " ").split(/\s+/).filter(Boolean);
    for (let i = 0; i + 12 <= palavras.length; i++) {
      const janela = palavras.slice(i, i + 12).join(" ");
      const anterior = vistos.get(janela);
      if (anterior !== undefined && anterior !== indice) {
        apontar("TRECHO_REPETIDO", janela, "Trecho de 12 palavras ou mais repetido em outro parágrafo (5-A).");
        return;
      }
      if (anterior === undefined) vistos.set(janela, indice);
    }
  });

  return achados;
}

export type EstadoFluxoPant = "rascunho" | "auditoria_5a" | "aprovado" | "pdf_liberado";

/**
 * Trava de liberação do PDF definitivo. Falha fechada: qualquer elo
 * ausente ou divergente (rascunho → auditoria 5-A → aprovação com hash)
 * impede a liberação e diz exatamente qual.
 */
export function motivosParaNaoLiberarPdf(entrada: {
  /** SHA-256 do texto atual no editor. */
  markdownSha256Atual: string | null;
  auditoria: Auditoria5A | null;
  aprovacao: AprovacaoPant | null;
}): string[] {
  const motivos: string[] = [];
  const { markdownSha256Atual, auditoria, aprovacao } = entrada;
  if (!markdownSha256Atual) motivos.push("sem_rascunho_revisavel");
  if (!auditoria) motivos.push("auditoria_5a_nao_executada");
  else if (markdownSha256Atual && auditoria.markdownSha256 !== markdownSha256Atual) {
    motivos.push("auditoria_5a_de_outro_texto");
  }
  if (!aprovacao) motivos.push("sem_aprovacao_explicita");
  else {
    if (!aprovacao.aprovadoPor.trim()) motivos.push("aprovacao_sem_responsavel");
    if (!aprovacao.aprovadoEm.trim()) motivos.push("aprovacao_sem_data");
    if (markdownSha256Atual && aprovacao.markdownSha256 !== markdownSha256Atual) {
      motivos.push("hash_aprovado_divergente");
    }
  }
  return motivos;
}

export function podeLiberarPdf(entrada: Parameters<typeof motivosParaNaoLiberarPdf>[0]): boolean {
  return motivosParaNaoLiberarPdf(entrada).length === 0;
}
