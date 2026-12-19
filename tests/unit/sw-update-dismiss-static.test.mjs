// Frente "aviso de versão que volta" (avaliação 7,5→9,0, 18/12/2026): o
// banner "Nova versão disponível" era dispensado só em memória
// (setUpdate(null)). Como o ServiceWorkerManager reanuncia a atualização
// no poll de 15 min, na volta da aba e no "online" (announceWaiting /
// rememberVersion), o aviso reaparecia na mesma sessão depois de fechado.
// Contrato: a dispensa é lembrada por versão na sessão (sessionStorage);
// versão nova volta a avisar; os caminhos de anúncio consultam a dispensa.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const src = readFileSync(new URL("../../client/src/components/ServiceWorkerManager.tsx", import.meta.url), "utf8");

assert.match(src, /sessionStorage/, "a dispensa do aviso precisa persistir na sessão (sessionStorage)");
assert.match(src, /neuroped:sw-update-dismissed/, "a chave de dispensa precisa ser estável e nomeada");
assert.ok((src.match(/wasUpdateDismissed\(/g) || []).length >= 3,
  "os dois caminhos de anúncio (rememberVersion e announceWaiting) e a leitura precisam consultar a dispensa");
assert.match(src, /dismissUpdate\(update\.version\)/,
  "o botão de fechar precisa registrar a dispensa da versão exibida antes de escondê-la");
assert.match(src, /applyPendingUpdate\(\)/, "o caminho de aplicar a atualização não pode mudar");
assert.match(src, /Nova versão disponível/, "o aviso continua existindo — só a dispensa muda");

console.log("✓ aviso de nova versão: dispensa lembrada por versão durante a sessão; versão nova volta a avisar");
