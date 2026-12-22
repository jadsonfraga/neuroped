import assert from "node:assert/strict";
import fs from "node:fs";

// Missão Visual V2 — Lote C, causa S2: a auditoria de contraste em pixel
// real (audit:contrast) cobria só 6 superfícies; o restante das telas ativas
// estava NV no item A1 da Régua V2. Contrato: a expansão mede as superfícies
// ativas do inventário com o MESMO método (landmark <main>, pixel real,
// WCAG AA), sem remover nenhum caso original e sem deduzir fundo por CSS.
// Os casos de /familia semeiam a Tour dos Pais como vista — sem isso a foto
// mediria o scrim do diálogo aberto, não a página (a tour tem auditoria
// própria).

const script = fs.readFileSync("scripts/guards/audit-surface-contrast.mjs", "utf8");

const caseIds = [...script.matchAll(/\{ id: "([a-z0-9-]+)", route:/g)].map((m) => m[1]);

// Casos originais preservados (as 6 superfícies × 2 temas).
for (const id of [
  "sidebar-desktop-light", "sidebar-desktop-dark",
  "mobile-header-light", "mobile-header-dark",
  "home-hero-light", "home-hero-dark",
  "especialidades-light", "especialidades-dark",
  "ficha-instrumento-light", "ficha-instrumento-dark",
  "ficha-livre-light", "ficha-livre-dark",
]) {
  assert.ok(caseIds.includes(id), `contraste S2: caso original preservado: ${id}`);
}

// Expansão S2: superfícies ativas do inventário agora medidas.
for (const id of [
  "sobre-light", "planos-light", "novidades-light", "familia-light",
  "qualidade-light", "portal-familia-light", "area-familia-light",
  "login-light", "agendar-light", "verificar-light",
  "filtro-light", "prontuario-light", "pacientes-light", "agenda-light",
  "recepcao-light", "pre-consulta-light", "documentos-light",
  "configuracoes-light", "snap-light", "diario-sono-light",
]) {
  assert.ok(caseIds.includes(id), `contraste S2: superfície expandida presente: ${id}`);
}
assert.ok(caseIds.length >= 50, `contraste S2: cobertura expandida (casos: ${caseIds.length})`);

// /familia: a tour precisa estar semeada como vista nos dois temas.
const familiaCases = script.match(/\{ id: "familia-(?:light|dark)"[^}]*\}/g) ?? [];
assert.equal(familiaCases.length, 2, "contraste S2: dois casos de /familia");
for (const c of familiaCases) {
  assert.match(c, /np_tour_pais_v1_done/, "contraste S2: /familia semeia a tour como vista");
}
// E a semente é por caso (seed), nunca global: os demais casos não a carregam.
assert.match(script, /testCase\.seed/, "contraste S2: mecanismo de seed por caso presente");

console.log("visual-v2-lote-c-contrast-static: OK");
