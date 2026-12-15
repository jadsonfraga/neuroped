/**
 * Regras de fluxo da Escuta Clínica que não dependem do áudio.
 * Auditoria 12/12/2026: transcrever de novo apagava, sem aviso, as correções
 * feitas à mão na transcrição; e o serviço desabilitado não dizia o motivo.
 */

export const RETRANSCRIBE_WARNING =
  "Você corrigiu a transcrição. Transcrever o áudio de novo substitui essas correções pelo texto original do áudio. Para manter suas correções, use \"Gerar a partir do texto\". Continuar e substituir?";

/** Precisa perguntar antes de transcrever de novo? Só quando há correções à mão. */
export function needsRetranscribeConfirm(edited: boolean, transcript: string): boolean {
  return edited && transcript.trim().length > 0;
}

export function confirmRetranscribe(
  edited: boolean,
  transcript: string,
  ask: (message: string) => boolean = (message) => window.confirm(message),
): boolean {
  return needsRetranscribeConfirm(edited, transcript) ? ask(RETRANSCRIBE_WARNING) : true;
}

/** Mensagem para o serviço que respondeu, mas está desabilitado. Usa o motivo do servidor quando houver. */
export function escutaDisabledMessage(body: { configured?: unknown; enabled?: unknown; message?: unknown }): string {
  const reason = typeof body.message === "string" && body.message.trim() ? body.message.trim() : "";
  if (reason) return `Processamento não habilitado: ${reason}`;
  if (!body.configured) return "Processamento não habilitado: o serviço de transcrição não está configurado nesta clínica.";
  return "Processamento não habilitado no momento.";
}
