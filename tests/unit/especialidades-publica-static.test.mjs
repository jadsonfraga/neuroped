// Especialidades pública (decisão do autor, 30/12/2026): a página abre sem
// login e o próximo passo é o contato com a recepção. Paciente nunca se
// autoagenda. Teste estático, sem rede, sem dado de paciente.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (path) => readFileSync(new URL(`../../${path}`, import.meta.url), "utf8");

// 1. Rota pública, registrada também no guarda independente público×médico.
const publicRoutes = read("client/src/lib/publicRoutes.ts");
const listed = [...publicRoutes.matchAll(/^\s*"(\/[^"]*)",/gm)].map((m) => m[1]);
assert.ok(listed.includes("/especialidades"), "/especialidades precisa estar em PUBLIC_ROUTES");
const guard = read("scripts/guards/validate-public-split.mjs");
assert.match(guard, /"\/especialidades"/, "/especialidades precisa estar no MUST_BE_PUBLIC do guarda");
const policy = read("client/src/security/routeGuardPolicy.ts");
assert.doesNotMatch(policy, /"\/especialidades"/, "/especialidades não pode exigir papel da equipe");

// 2. Nenhum convite a autoagendamento na página.
const page = read("client/src/pages/especialidades-premium.tsx");
assert.doesNotMatch(page, /Agendar consulta|Agende a consulta/, "a página pública não oferece autoagendamento");
assert.match(page, /Falar com a recepção/);
assert.match(page, /Pedir contato da recepção/);
assert.match(page, /a recepção retorna e combina o horário/);

// 3. Os cartões só levam a telas públicas; o resto vira contato.
assert.match(page, /href=\{isPublicRoute\(specialty\.href\) \? specialty\.href : "#\/agendar"\}/,
  "cartão com destino da equipe precisa levar ao contato da recepção");
const hrefs = [...page.matchAll(/href="(#\/[^"]*)"/g)].map((m) => m[1].slice(1));
const publicSet = new Set(listed);
for (const href of hrefs) {
  if (href === "/") continue; // capa: decide sozinha entre família e equipe
  assert.ok(publicSet.has(href), `link fixo ${href} da página pública leva a tela com login`);
}

// 4. WhatsApp é o mesmo da recepção em todo o app; página não busca dado.
const identity = read("shared/public-identity.ts");
assert.match(identity, /wa\.me\/5587991097371/);
assert.match(page, /wa\.me\/5587991097371/, "WhatsApp diferente do da recepção");
assert.doesNotMatch(page, /fetch\(|apiRequest|useQuery|localStorage|sessionStorage/,
  "página pública não busca nem guarda dado");
assert.doesNotMatch(page, /nesplora/i);
// EEG não é serviço da clínica (decisão do autor, 30/12/2026): a página pública não o cita.
assert.doesNotMatch(page, /\bEEG\b/, "a página pública de Especialidades não cita EEG");
assert.match(page, /semiologia das crises e evolução funcional\./, "cartão de Epilepsia mantém o resto do texto");

console.log("✓ /especialidades pública, contato pela recepção, cartões só para telas públicas");
