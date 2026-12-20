/**
 * Dispensa do aviso "Nova versão disponível" — por BUILD, neste perfil.
 *
 * Histórico do defeito:
 * - A Frente 5 (PR #1976) gravou a dispensa por versão, mas só em
 *   sessionStorage, e um dos canais de anúncio usava a sentinela
 *   "aguardando-confirmacao" como identidade. Resultado (reinspeção da
 *   Missão 9,0, 19/12/2026): o aviso voltava depois de dispensado — a
 *   dispensa gravada por um canal não valia para o outro, e reabrir o app
 *   (sessão nova) apagava a dispensa da MESMA build.
 *
 * Contrato da Rodada 3 (os dois sentidos provados em teste):
 * - a identidade de toda atualização é a VERSÃO REAL do worker (a
 *   sentinela não existe mais — announceWaiting pergunta a versão ao
 *   worker em waiting e o anúncio nasce dessa resposta);
 * - dispensar a build X grava X em storage PERSISTENTE do perfil
 *   (localStorage): a build X fica silenciada ao navegar, recarregar e
 *   reabrir o app no mesmo perfil;
 * - uma build realmente nova (Y ≠ X) NÃO está dispensada e volta a ser
 *   anunciada — a detecção e o fluxo de atualização não mudam.
 */

export const SW_UPDATE_DISMISSED_KEY = "neuroped:sw-update-dismissed";

/** Fatia mínima de Storage de que a dispensa precisa (localStorage na prática). */
export interface KeyValueStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

/** A build `version` foi dispensada neste perfil? (igualdade por build) */
export function wasUpdateDismissed(
  storage: KeyValueStorage | null | undefined,
  version: string,
): boolean {
  if (!storage || !version) return false;
  try {
    return storage.getItem(SW_UPDATE_DISMISSED_KEY) === version;
  } catch {
    return false;
  }
}

/** Registra a dispensa da build exibida, válida para o perfil (não só a sessão). */
export function dismissUpdate(
  storage: KeyValueStorage | null | undefined,
  version: string,
): void {
  if (!storage || !version) return;
  try {
    storage.setItem(SW_UPDATE_DISMISSED_KEY, version);
  } catch {
    // Sem persistência disponível, a dispensa vale só em memória nesta sessão.
  }
}
