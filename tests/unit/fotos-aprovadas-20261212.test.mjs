// Fotos profissionais aprovadas em 12/12/2026: melhoria aditiva, sem
// desconfigurar o que foi criado. Posições combinadas com o Dr. Jadson:
// foto-1 boas-vindas + agenda/contato; foto-4 sobre + documentos + avatar;
// foto-2 Amanda/pragmática (preparação, fora da tela da criança);
// foto-3 só apresentação/divulgação.
import { readFileSync, statSync } from "node:fs";
import assert from "node:assert/strict";

const read = (p) => readFileSync(p, "utf8");
const brand = read("client/src/components/BrandAssets.tsx");
const home = read("client/src/pages/home.tsx");
const agendar = read("client/src/pages/agendar.tsx");
const sobre = read("client/src/pages/sobre.tsx");
const pageHero = read("client/src/components/PageHero.tsx");
const amanda = read("client/src/features/amanda/Amanda.tsx");
const social = read("client/src/features/social-mind/SocialMind.tsx");
const layout = read("client/src/components/Layout.tsx");

// Assets aprovados registrados e leves para web.
for (const key of ["consultorioCapa", "selfieBrinquedos", "corredorCapa", "retratoEditorial", "avatarEditorial", "consultorioExecutivo", "recepcaoLogo"]) {
  assert.ok(brand.includes(`${key}:`), `brandAssets sem ${key}`);
}
for (const file of [
  "dr-jadson-consultorio-capa.svg",
  "dr-jadson-selfie-brinquedos.svg",
  "dr-jadson-corredor-capa.svg",
  "dr-jadson-retrato-editorial.svg",
  "dr-jadson-avatar-editorial.svg",
  "dr-jadson-consultorio-executivo.svg",
  "dr-jadson-recepcao-logo.svg",
]) {
  const { size } = statSync(`attached_assets/images/${file}`);
  assert.ok(size > 5_000 && size < 100_000, `${file} fora do peso web: ${size}`);
}

// foto-1: boas-vindas e agenda/contato (só no perfil do Dr. Jadson).
assert.ok(home.includes("brandAssets.photography.consultorioCapa"));
assert.ok(agendar.includes("brandAssets.photography.consultorioCapa"));
assert.ok(agendar.includes("/jadson fraga/i.test(profile.displayName)"));
assert.ok(agendar.includes("<UserRound"), "ícone genérico removido da agenda");

// foto-4: sobre o médico e documentos, escudo preservado.
assert.ok(sobre.includes("brandAssets.photography.retratoEditorial"));
assert.ok(pageHero.includes("brandAssets.photography.avatarEditorial"));
assert.ok(pageHero.includes("brandAssets.masterShield"), "escudo removido do PageHero");

// foto-3: só apresentação (sobre), fora de telas de tarefa.
assert.ok(sobre.includes("brandAssets.photography.corredorCapa"));
for (const [name, src] of [["amanda", amanda], ["social", social], ["agendar", agendar]]) {
  assert.ok(!src.includes("corredorCapa"), `foto-3 vazou para tela de tarefa: ${name}`);
}

// foto-2: Amanda e pragmática, só na preparação/setup.
assert.ok(amanda.includes("!plan && <img src={brandAssets.photography.selfieBrinquedos}"));
assert.ok(social.includes("brandAssets.photography.selfieBrinquedos"));

// foto-5 e foto-6: carrossel sobre, aditivo.
assert.ok(sobre.includes("brandAssets.photography.consultorioExecutivo"));
assert.ok(sobre.includes("brandAssets.photography.recepcaoLogo"));

// Fotos ultrarrealistas aprovadas em 13/12/2026: registradas, leves e só no
// carrossel sobre (aditivas, fora de telas de tarefa da criança).
for (const key of ["ultraConsultorio", "ultraMesa", "ultraEmPe", "ultraRetrato"]) {
  assert.ok(brand.includes(`${key}:`), `brandAssets sem ${key}`);
  assert.ok(sobre.includes(`brandAssets.photography.${key}`), `sobre sem ${key}`);
  assert.ok(!amanda.includes(key), `foto ultra vazou para Amanda: ${key}`);
  assert.ok(!social.includes(key), `foto ultra vazou para pragmática: ${key}`);
}
for (const file of [
  "dr-jadson-ultra-consultorio.svg",
  "dr-jadson-ultra-mesa.svg",
  "dr-jadson-ultra-em-pe.svg",
  "dr-jadson-ultra-retrato.svg",
]) {
  const { size } = statSync(`attached_assets/images/${file}`);
  assert.ok(size > 5_000 && size < 100_000, `${file} fora do peso web: ${size}`);
}

// Foto acrescentada em 13/12/2026 (mais realista): registrada, leve e no sobre.
assert.ok(brand.includes("consultorioRealista:"));
assert.ok(sobre.includes("brandAssets.photography.consultorioRealista"));
{
  const { size } = statSync("attached_assets/images/dr-jadson-consultorio-realista.svg");
  assert.ok(size > 5_000 && size < 100_000, `foto realista fora do peso web: ${size}`);
}

// Acervo anterior preservado no sobre.
for (const kept of ["drLogoSuper", "drSelfie", "drArte"]) {
  assert.ok(sobre.includes(kept), `acervo removido de sobre: ${kept}`);
}

// Avatar: foto só para o Dr. Jadson; sessão dos demais mantém iniciais.
assert.ok(layout.includes("/jadson fraga/i.test(user.name)"));
assert.ok(layout.includes("brandAssets.photography.avatarEditorial"));
assert.ok(layout.includes("sessionInitials(user.name)"), "avatar de sessão desconfigurado");


// Fotos exatas de 13/12/2026: arquivos enviados pelo Dr. Jadson, prioridade
// sobre fotos geradas; carrossel do sobre apenas, fora de telas de tarefa.
for (const key of ["exataRetrato", "exataEscrevendo", "exataEmPe", "exataBracosCruzados"]) {
  assert.ok(brand.includes(`${key}:`), `brandAssets sem ${key}`);
  assert.ok(sobre.includes(`brandAssets.photography.${key}`), `sobre sem ${key}`);
}
for (const file of [
  "dr-jadson-exata-retrato.svg",
  "dr-jadson-exata-escrevendo.svg",
  "dr-jadson-exata-em-pe.svg",
  "dr-jadson-exata-bracos-cruzados.svg",
]) {
  const { size } = statSync(`attached_assets/images/${file}`);
  assert.ok(size > 5_000 && size < 100_000, `${file} fora do peso web: ${size}`);
}
// Prioridade: a foto exata do retrato abre o carrossel, antes das de 12/12.
assert.ok(
  sobre.indexOf("brandAssets.photography.exataRetrato") <
    sobre.indexOf("brandAssets.photography.retratoEditorial"),
  "foto exata não está prioritária no carrossel",
);
for (const [name, src] of [["amanda", amanda], ["social", social]]) {
  assert.ok(!src.includes("photography.exata"), `foto exata vazou para tela de tarefa: ${name}`);
}

console.log("fotos-aprovadas-20261212 ok");
