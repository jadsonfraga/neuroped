import assert from "node:assert/strict";
import fs from "node:fs";

const read = (path) => fs.readFileSync(path, "utf8");
const floatingHelp = read("client/src/components/FloatingHelp.tsx");
const layout = read("client/src/components/Layout.tsx");
const preferencesPanel = read("client/src/components/PreferencesPanel.tsx");
const welcomeTour = read("client/src/components/WelcomeTour.tsx");
const app = read("client/src/App.tsx");
const assistanceAudit = read("scripts/audit-assistance-states.mjs");

// Lote A/S1 (Missão Visual V2): o gatilho saiu do botão flutuante de
// FloatingHelp para o chrome do shell (Layout) — cabeçalho móvel e rodapé
// da sidebar, um só no DOM por vez. O diálogo continua único, em
// FloatingHelp, aberto pelo evento do shell.
assert.equal(
  [...floatingHelp.matchAll(/data-testid="button-floating-help"/g)].length,
  0,
  "FloatingHelp não pode voltar a expor o gatilho flutuante de assistência",
);
assert.equal(
  [...layout.matchAll(/data-testid="button-floating-help"/g)].length,
  2,
  "o shell deve declarar os gatilhos de assistência (cabeçalho móvel e sidebar)",
);
assert.match(
  floatingHelp,
  /addEventListener\(OPEN_ASSISTANCE_EVENT,/,
  "o diálogo de assistência deve abrir pelo evento disparado no shell",
);
assert.match(
  floatingHelp,
  /const OPEN_PREFERENCES_EVENT = "neuroped:open-preferences"/,
  "a ajuda única deve declarar o canal de preferências",
);
assert.match(
  floatingHelp,
  /openAuxiliarySurface\(OPEN_PREFERENCES_EVENT\)/,
  "preferências devem abrir a partir da ajuda única",
);
assert.match(
  floatingHelp,
  /pendingSurfaceRef\.current = eventName;\s*setOpen\(false\);/,
  "a nova superfície deve aguardar o fechamento do diálogo",
);
assert.match(
  floatingHelp,
  /onCloseAutoFocus=\{[\s\S]{0,400}event\.preventDefault\(\);[\s\S]{0,160}helpTriggerRef\.current\?\.focus\(\);\s*window\.dispatchEvent\(new Event\(eventName\)\);/,
  "o fechamento deve devolver o foco ao gatilho antes de abrir tour ou preferências",
);
assert.doesNotMatch(
  floatingHelp,
  /ASSISTANCE_HANDOFF_DELAY_MS/,
  "a troca de superfície não deve depender da duração da animação",
);
assert.match(
  floatingHelp,
  /data-testid="button-open-preferences"/,
  "a ação de preferências deve permanecer testável",
);
assert.match(
  preferencesPanel,
  /addEventListener\(OPEN_PREFERENCES_EVENT, openPreferences\)/,
  "o painel deve escutar o canal explícito do shell",
);
assert.match(preferencesPanel, /<Dialog[\s>]/, "preferências devem continuar usando Dialog");
assert.match(preferencesPanel, /open=\{open\}/, "Dialog deve permanecer controlado pelo estado open");
assert.match(preferencesPanel, /onOpenChange=\{/, "Dialog deve manter handoff controlado de abertura/fechamento");
assert.match(preferencesPanel, /<DialogContent\b/, "DialogContent preserva foco, Escape e retorno de foco");
assert.match(
  preferencesPanel,
  /passwordChangeRequired\s*&&\s*!nextOpen\)\s*return/,
  "troca de senha obrigatória não pode ser dispensada fechando preferências",
);
assert.match(
  preferencesPanel,
  /data-testid="preferences-panel"/,
  "o painel de preferências deve ser verificável no navegador",
);
assert.match(
  preferencesPanel,
  /aria-pressed=\{on\}/,
  "as preferências binárias devem anunciar estado assistivo",
);
assert.doesNotMatch(
  preferencesPanel,
  /fixed\s+bottom-4\s+left-4|<Settings\b|data-testid="button-preferences"/,
  "preferências não podem reintroduzir um FAB concorrente",
);
assert.doesNotMatch(
  welcomeTour,
  /data-testid="button-tour"/,
  "o tour não pode reintroduzir um segundo botão persistente",
);
assert.match(
  app,
  /<PreferencesPanel \/>/,
  "o receptor de preferências deve permanecer montado no aplicativo",
);
assert.match(
  assistanceAudit,
  /page\.locator\('\[role="dialog"\]\[aria-label="Tour guiado"\]'\)/,
  "a prova do tour deve usar o seletor estrutural estável",
);
assert.doesNotMatch(
  assistanceAudit,
  /getByRole\("dialog",\s*\{\s*name:\s*"Tour guiado"/,
  "a prova não pode depender de nome acessível sobrescrito por aria-labelledby",
);
assert.match(
  assistanceAudit,
  /\[hidden\], \[inert\], \[aria-hidden="true"\], \[data-state="closed"\]/,
  "a contagem de diálogos deve ignorar superfícies fechadas ou inertes",
);

console.log("[assistance-surface] ✓ ajuda, tour e preferências convergem em uma única superfície persistente.");