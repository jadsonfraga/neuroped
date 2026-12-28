/**
 * Capa de entrada do NeuroPed.
 *
 * Comportamento (escolha registrada): a capa aparece UMA VEZ POR SESSÃO,
 * na porta de entrada do app (rota raiz, o mesmo critério que o splash e
 * o onboarding já usam — links profundos nunca são bloqueados por ela).
 * A dispensa é deliberada (botão "Entrar" ou ESC) e fica gravada em
 * sessionStorage: fechar e reabrir o app mostra a capa de novo; navegar
 * dentro da mesma sessão, não.
 *
 * A leitura também honra a mesma chave em localStorage apenas porque as
 * suítes de navegador do repositório pré-semeiam as travas de primeira
 * visita por localStorage (ACCEPTED_FIRST_VISIT_STORAGE). O app NUNCA
 * escreve essa chave em localStorage — para pessoas, vale só a sessão.
 */

export const ENTRY_COVER_DONE_KEY = "np_capa_entrada_v1_done";
// Sinal visual e transitório desta aba, não uma credencial.
const PROFESSIONAL_LOGOUT_ROOT = "np_professional_logout_root_v1";

export function professionalLogoutRootPending(): boolean {
  try {
    return typeof window !== "undefined" &&
      window.sessionStorage.getItem(PROFESSIONAL_LOGOUT_ROOT) === "1";
  } catch {
    return false;
  }
}

export function setProfessionalLogoutRootPending(pending: boolean): void {
  try {
    if (pending) window.sessionStorage.setItem(PROFESSIONAL_LOGOUT_ROOT, "1");
    else window.sessionStorage.removeItem(PROFESSIONAL_LOGOUT_ROOT);
  } catch {
    /* não impedir navegação quando o navegador restringir storage */
  }
}

function storageHas(storage: Storage | undefined): boolean {
  try {
    return !!storage && storage.getItem(ENTRY_COVER_DONE_KEY) === "1";
  } catch {
    return false;
  }
}

export function hasDismissedEntryCover(): boolean {
  if (typeof window === "undefined") return true;
  return (
    storageHas(window.sessionStorage) || storageHas(window.localStorage)
  );
}

export function markEntryCoverDismissed(): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(ENTRY_COVER_DONE_KEY, "1");
  } catch {
    /* storage indisponível (modo privado/cota) — a capa só não persiste a dispensa */
  }
}
