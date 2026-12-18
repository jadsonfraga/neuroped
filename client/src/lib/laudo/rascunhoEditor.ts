// ============================================================================
// client/src/lib/laudo/rascunhoEditor.ts — rascunho local do Editor de Laudos
// ----------------------------------------------------------------------------
// O Editor de Laudos (/laudo-neuroped) mantinha os campos e o texto integral
// só em estado React: recarregar a página, trocar de aba, perder a sessão ou
// clicar em "Limpar" apagava o laudo inteiro em elaboração, sem retomada.
// Este módulo concentra as peças puras do rascunho local e das guardas do
// editor, para serem testáveis sem navegador:
//
//   • chave por vínculo (usuário + clínica + paciente + atendimento): um
//     rascunho nunca vaza para outro paciente, outra clínica ou outra conta
//     no mesmo aparelho;
//   • leitura falha fechada: conteúdo corrompido, de outra versão ou com
//     campo faltando é descartado inteiro, nunca aplicado pela metade;
//   • o rascunho vive só neste navegador (localStorage); nada é enviado a
//     servidor por este módulo;
//   • PDF exige texto integral (falha fechada nos dois modos do editor);
//   • divergência campos × texto: se os campos mudam depois de "Gerar
//     laudo", o texto (e qualquer PDF dele) é da geração anterior — o
//     editor avisa em vez de deixar o médico emitir texto desatualizado
//     sem perceber.
// ============================================================================
import type { EntradaLaudo } from "./gerador";

export interface RascunhoEditorLaudo {
  versao: 1;
  /** ISO 8601 de quando o rascunho foi salvo neste aparelho. */
  salvoEm: string;
  entrada: EntradaLaudo;
  texto: string;
}

const PREFIXO_CHAVE = "neuroped:laudo-editor:rascunho:v1";

type CampoTextoLaudo = Exclude<keyof EntradaLaudo, "diagnosticos">;

const CAMPOS_TEXTO: CampoTextoLaudo[] = [
  "paciente",
  "dataNascimento",
  "idade",
  "sexo",
  "cidade",
  "dataAvaliacao",
  "protocolo",
  "motivoAvaliacao",
  "historiaClinica",
  "historiaNeurodesenvolvimento",
  "gestacaoPartoPuerperio",
  "exameClinico",
  "exameNeurologico",
  "exameComportamental",
  "escalasInstrumentos",
  "escalasResultado",
  "documentosAnalisados",
  "hipoteseDiagnostica",
  "cid10",
  "cid11",
  "conduta",
  "recomendacoes",
];

/** Chave de armazenamento do rascunho, sempre amarrada ao vínculo atual. */
export function chaveRascunhoEditorLaudo(escopo: {
  usuarioId?: string | null;
  clinicaId?: string | null;
  pacienteId?: string | null;
  atendimentoId?: string | null;
}): string {
  const parte = (valor?: string | null) => encodeURIComponent(valor?.trim() || "-");
  return [
    PREFIXO_CHAVE,
    parte(escopo.usuarioId),
    parte(escopo.clinicaId),
    parte(escopo.pacienteId),
    parte(escopo.atendimentoId),
  ].join(":");
}

export function serializarRascunhoEditorLaudo(
  entrada: EntradaLaudo,
  texto: string,
  agora: Date = new Date(),
): string {
  const rascunho: RascunhoEditorLaudo = {
    versao: 1,
    salvoEm: agora.toISOString(),
    entrada,
    texto,
  };
  return JSON.stringify(rascunho);
}

/**
 * Lê um rascunho salvo. Falha fechada: qualquer divergência estrutural
 * (JSON inválido, outra versão, campo ausente ou não textual) devolve null
 * e o editor começa do zero, em vez de restaurar um laudo pela metade.
 */
export function lerRascunhoEditorLaudo(bruto: string | null): RascunhoEditorLaudo | null {
  if (!bruto) return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(bruto);
  } catch {
    return null;
  }
  if (!parsed || typeof parsed !== "object") return null;
  const rascunho = parsed as Partial<RascunhoEditorLaudo>;
  if (rascunho.versao !== 1) return null;
  if (typeof rascunho.salvoEm !== "string" || typeof rascunho.texto !== "string") return null;
  if (!rascunho.entrada || typeof rascunho.entrada !== "object") return null;
  const brutoEntrada = rascunho.entrada as unknown as Record<string, unknown>;
  const entrada = {} as EntradaLaudo;
  for (const campo of CAMPOS_TEXTO) {
    const valor = brutoEntrada[campo];
    if (typeof valor !== "string") return null;
    entrada[campo] = valor;
  }
  entrada.diagnosticos = Array.isArray(brutoEntrada.diagnosticos)
    ? (brutoEntrada.diagnosticos as EntradaLaudo["diagnosticos"])
    : [];
  return { versao: 1, salvoEm: rascunho.salvoEm, entrada, texto: rascunho.texto };
}

/** Impressão estável dos campos: mesma entrada, mesma assinatura. */
export function assinaturaEntradaLaudo(entrada: EntradaLaudo): string {
  return JSON.stringify([
    ...CAMPOS_TEXTO.map((campo) => entrada[campo]),
    entrada.diagnosticos ?? [],
  ]);
}

/**
 * Verdadeiro quando os campos atuais divergem dos campos que geraram o
 * texto em revisão. Sem geração registrada (texto colado à mão), não há
 * divergência a apontar.
 */
export function textoLaudoDesatualizado(
  entradaAtual: EntradaLaudo,
  entradaDaGeracao: EntradaLaudo | null,
): boolean {
  if (!entradaDaGeracao) return false;
  return assinaturaEntradaLaudo(entradaAtual) !== assinaturaEntradaLaudo(entradaDaGeracao);
}

/**
 * Guarda de emissão do editor: sem texto integral não há PDF, em nenhum
 * modo (com ou sem atendimento vinculado). Devolve o texto aparado.
 */
export function exigirTextoParaPdf(texto: string): string {
  const limpo = texto.trim();
  if (!limpo) {
    throw new Error("Gere ou cole o texto integral do laudo antes de gerar o PDF.");
  }
  return limpo;
}
