// Aviso "Nova versão disponível" — contrato da dispensa.
//
// Histórico: a Frente 5 (PR #1976) gravou a dispensa por versão em
// sessionStorage, e o canal do worker em waiting anunciava com a
// sentinela "aguardando-confirmacao" como identidade. A Rodada 3
// (reinspeção + adendo de 19/12/2026) provou as duas insuficiências: a
// dispensa de um canal não valia para o outro (o aviso voltava na mesma
// sessão) e reabrir o app apagava a dispensa da mesma build (sessão nova).
//
// Contrato vigente (Rodada 3): identidade única = versão REAL do worker
// (announceWaiting pergunta a versão ao waiting; a resposta SW_VERSION é
// roteada pela origem), e a dispensa é por build em storage PERSISTENTE
// do perfil (localStorage, lib/swUpdateDismissal) — a mesma build fica
// silenciada ao navegar, recarregar e reabrir; build nova volta a avisar.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const src = readFileSync(new URL("../../client/src/components/ServiceWorkerManager.tsx", import.meta.url), "utf8");
const lib = readFileSync(new URL("../../client/src/lib/swUpdateDismissal.ts", import.meta.url), "utf8");

// A lógica vive na lib testável; o componente a liga ao localStorage.
assert.match(src, /@\/lib\/swUpdateDismissal/, "o componente precisa usar a lib da dispensa");
assert.match(src, /isUpdateDismissed\(localStorage, version\)/, "a leitura da dispensa usa localStorage (persistente no perfil)");
assert.match(src, /recordUpdateDismissal\(localStorage, version\)/, "o registro da dispensa usa localStorage (persistente no perfil)");
assert.ok(!/sessionStorage/.test(src), "a dispensa NÃO pode viver em sessionStorage (reabrir o app a apagava)");
assert.match(lib, /neuroped:sw-update-dismissed/, "a chave de dispensa precisa ser estável e nomeada");
assert.match(
  lib,
  /getItem\(SW_UPDATE_DISMISSED_KEY\)\s*===\s*version/,
  "a dispensa é igualdade por build: mesma build silenciada, build nova anunciada",
);

// Identidade única: a sentinela não pode existir como literal de código.
assert.ok(!/"aguardando-confirmacao"/.test(src), "a sentinela não pode ser identidade de anúncio em código");

// announceWaiting pergunta a versão real ao worker em waiting.
assert.match(
  src,
  /waiting\.postMessage\(\{\s*type:\s*"GET_VERSION"\s*\}\)/,
  "announceWaiting precisa pedir a versão real ao worker em waiting",
);

// A resposta SW_VERSION é roteada pela origem (waiting anuncia; ativo só registra).
assert.match(src, /event\.source/, "a resposta SW_VERSION precisa ser roteada pela origem (event.source)");
assert.match(src, /recordSeenVersion/, "a versão do worker ativo é registrada sem anunciar (recordSeenVersion)");

// Os dois caminhos de anúncio consultam a dispensa por build.
assert.match(src, /!wasUpdateDismissed\(version\)/, "rememberVersion precisa consultar a dispensa da build anunciada");
assert.match(src, /dismissUpdate\(update\.version\)/,
  "o botão de fechar precisa registrar a dispensa da versão exibida antes de escondê-la");
assert.match(src, /applyPendingUpdate\(\)/, "o caminho de aplicar a atualização não pode mudar");
assert.match(src, /Nova versão disponível/, "o aviso continua existindo — só a dispensa muda");

console.log("✓ aviso de nova versão: dispensa por build persistente no perfil; identidade única (versão real)");
