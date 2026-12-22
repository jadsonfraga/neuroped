import assert from "node:assert/strict";
import fs from "node:fs";

// Missão Visual V2 — Lote A (shell/sobreposições), causa S1.
// Na medição-base, o botão de ajuda era um elemento `fixed` no canto inferior
// direito e repousava SOBRE texto do corpo em pelo menos 5 telas
// (/, /sobre, /planos, /novidades-neuropediatria, /filtro e /portal-familia)
// — R3 = NÃO em todas. A causa é do shell, não das páginas: um controle
// flutuante sobre um documento rolável sempre cobre conteúdo em algum ponto
// da rolagem. O contrato deste lote:
// 1) nenhum gatilho de assistência com posicionamento fixo/flutuante;
// 2) o gatilho vive no chrome com espaço reservado (cabeçalho móvel e rodapé
//    da sidebar), um só no DOM por vez (alternados por breakpoint);
// 3) o diálogo continua sendo a superfície única, aberto pelo evento do
//    shell, com retorno de foco ao gatilho que o abriu.

const floatingHelp = fs.readFileSync("client/src/components/FloatingHelp.tsx", "utf8");
const layout = fs.readFileSync("client/src/components/Layout.tsx", "utf8");

assert.doesNotMatch(
  floatingHelp,
  /className="fixed[^"]*"[^>]*\n?\s*aria-label="Abrir a central de assistência/,
  "FloatingHelp: o gatilho de assistência não pode ser um botão fixed/flutuante (S1)",
);
assert.doesNotMatch(
  floatingHelp,
  /data-testid="button-floating-help"/,
  "FloatingHelp: o gatilho persistente saiu do componente flutuante para o chrome do shell",
);
assert.match(
  floatingHelp,
  /const OPEN_ASSISTANCE_EVENT = "neuroped:open-assistance"/,
  "FloatingHelp: o diálogo deve declarar o canal de abertura vindo do shell",
);
assert.match(
  floatingHelp,
  /addEventListener\(OPEN_ASSISTANCE_EVENT,/,
  "FloatingHelp: o diálogo deve abrir pelo evento do shell",
);
assert.match(
  floatingHelp,
  /helpTriggerRef\.current\?\.focus\(\)/,
  "FloatingHelp: o fechamento deve devolver o foco ao gatilho do shell",
);

const shellTriggers = [...layout.matchAll(/data-testid="button-floating-help"/g)].length;
assert.equal(
  shellTriggers,
  2,
  "Layout: o shell deve declarar dois gatilhos de assistência (cabeçalho móvel e sidebar), um por breakpoint",
);
assert.match(
  layout,
  /const OPEN_ASSISTANCE_EVENT = "neuroped:open-assistance"/,
  "Layout: o shell deve declarar o mesmo canal de abertura da assistência",
);
assert.match(
  layout,
  /dispatchEvent\([\s\S]{0,200}OPEN_ASSISTANCE_EVENT/,
  "Layout: os gatilhos do shell devem abrir a assistência pelo evento, sem duplicar o diálogo",
);
assert.match(
  layout,
  /isDesktop && \([\s\S]{0,400}data-testid="button-floating-help"/,
  "Layout: o gatilho da sidebar (desktop) deve ser condicional ao breakpoint",
);
assert.match(
  layout,
  /!isDesktop && \([\s\S]{0,400}data-testid="button-floating-help"/,
  "Layout: o gatilho do cabeçalho móvel deve ser condicional ao breakpoint — um só no DOM por vez",
);

console.log("✓ Visual V2 Lote A: assistência fora do flutuante, no chrome do shell, com foco de retorno");
