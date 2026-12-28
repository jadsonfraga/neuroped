/**
 * Abas em que a criança é testada ou observada ao vivo. Nelas o app liga o
 * "modo criança" (KidActivityFrame): tela acesa e retorno visual ao toque.
 * Não muda item, pontuação, registro nem resultado de nenhuma atividade.
 */
export const KID_ACTIVITY_ROUTES = [
  "/super-neuropad-game",
  "/super-neuropad-nao-verbal",
  "/neuropad-arena",
  "/dyslexia-risk",
  "/amanda",
  "/direct5",
  "/avaliacao-pre-consulta-faixa-etaria",
  "/observa-tea-2a6",
  "/testes-diretos",
  "/testes-reconhecimento",
  "/testes-cognitivos",
  "/cognitiva",
  "/por-faixa-etaria",
  "/avaliar-direto",
  "/eon-digital",
  "/so-tablet",
  "/observacao-motora",
  "/social-mind",
  "/pragmatica",
  "/habilidades-sociais",
  "/expressoes-idiomaticas",
  "/exame-neurologico-mental",
  "/exame-via-assistente",
  "/alfabeto",
  "/numeros",
] as const;

/** Prefixos com várias abas de teste (uma rota por atividade ou roteiro). */
export const KID_ACTIVITY_PREFIXES = ["/atividades-guiadas", "/superpowers-"] as const;

export function isKidActivityRoute(location: string): boolean {
  const path = (location.split(/[?#]/)[0] || "/").replace(/\/+$/, "") || "/";
  if ((KID_ACTIVITY_ROUTES as readonly string[]).includes(path)) return true;
  return KID_ACTIVITY_PREFIXES.some(prefix =>
    prefix.endsWith("-") ? path.startsWith(prefix) : path === prefix || path.startsWith(prefix + "/"));
}
