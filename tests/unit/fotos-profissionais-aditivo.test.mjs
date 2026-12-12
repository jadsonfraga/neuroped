// Fotos profissionais: melhoria aditiva, sem desconfigurar o que foi criado.
// Só a fotografia institucional aprovada (brandAssets.photography) entra;
// acervo, fluxos e avatar de sessão permanecem como estão.
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";

const sobre = readFileSync("client/src/pages/sobre.tsx", "utf8");
const agendar = readFileSync("client/src/pages/agendar.tsx", "utf8");
const pageHero = readFileSync("client/src/components/PageHero.tsx", "utf8");
const layout = readFileSync("client/src/components/Layout.tsx", "utf8");

// Sobre: as três fotos aprovadas abrem o carrossel e o acervo segue integral.
for (const key of ["retratoInstitucional", "atendimentoCrianca", "retratoJaleco"]) {
  assert.ok(sobre.includes(`brandAssets.photography.${key}`), `sobre sem ${key}`);
}
for (const kept of ["drLogoSuper", "drSelfie", "drArte"]) {
  assert.ok(sobre.includes(kept), `acervo removido de sobre: ${kept}`);
}

// Agenda/contato: foto só no perfil do Dr. Jadson; outro profissional mantém o ícone.
assert.ok(agendar.includes("/jadson fraga/i.test(profile.displayName)"));
assert.ok(agendar.includes("brandAssets.photography.retratoJaleco"));
assert.ok(agendar.includes("<UserRound"), "ícone genérico removido da agenda");
assert.ok(agendar.includes("não reserva horário"), "texto de contato sem reserva alterado");

// Documentos e demais PageHero: retrato ao lado do escudo, escudo preservado.
assert.ok(pageHero.includes("brandAssets.photography.retratoInstitucional"));
assert.ok(pageHero.includes("brandAssets.masterShield"), "escudo removido do PageHero");

// Avatar da sessão continua sendo a identidade de quem está logado.
assert.ok(layout.includes("sessionInitials(user.name)"), "avatar de sessão desconfigurado");

console.log("fotos-profissionais-aditivo ok");
