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
assert.match(page, /href=\{isPublicRoute\(specialty\.href\) \? specialty\.href : RECEPTION_CONTACT_HREF\}/,
  "cartão com destino da equipe precisa levar ao contato da recepção");
const hrefs = [...page.matchAll(/href="(#\/[^"]*)"/g)].map((m) => m[1].slice(1));
const publicSet = new Set(listed);
for (const href of hrefs) {
  if (href === "/") continue; // capa: decide sozinha entre família e equipe
  assert.ok(publicSet.has(href), `link fixo ${href} da página pública leva a tela com login`);
}

// 4. WhatsApp é o mesmo da recepção em todo o app, vindo da fonte única;
//    página não busca dado.
const identity = read("shared/public-identity.ts");
assert.match(identity, /whatsappHref: "https:\/\/wa\.me\/5587991097371"/);
assert.match(identity, /whatsappConsultaHref:\s*"https:\/\/wa\.me\/5587991097371\?text=/);
assert.match(page, /PUBLIC_IDENTITY\.whatsappConsultaHref/, "WhatsApp precisa vir de PUBLIC_IDENTITY");
assert.doesNotMatch(page, /wa\.me\/|9109|25227|instagram\.com/,
  "telefone, CRM e redes não podem ser copiados à mão na página (fonte única)");
assert.doesNotMatch(page, /fetch\(|apiRequest|useQuery|localStorage|sessionStorage/,
  "página pública não busca nem guarda dado");
assert.doesNotMatch(page, /nesplora/i);
// EEG não é serviço da clínica (decisão do autor, 30/12/2026): a página pública não o cita.
assert.doesNotMatch(page, /\bEEG\b/, "a página pública de Especialidades não cita EEG");
assert.match(page, /semiologia das crises e evolução funcional\./, "cartão de Epilepsia mantém o resto do texto");

// 5. Contato preso à recepção do NeuroPed SDG (auditoria da #2132): nenhum
//    link leva ao diretório geral de profissionais.
assert.match(identity, /receptionClinicRef: "@neuroped-sdg"/);
assert.match(identity, /RECEPTION_CONTACT_HREF = `#\/agendar\?clinic=\$\{encodeURIComponent\(PUBLIC_IDENTITY\.receptionClinicRef\)\}`/);
assert.doesNotMatch(page, /"#\/agendar"|'#\/agendar'|#\/agendar"/, "link sem clínica abre o diretório de todas as clínicas");
assert.ok((page.match(/href=\{RECEPTION_CONTACT_HREF\}/g) ?? []).length >= 2, "cabeçalho e cartão de próximo passo vão à recepção");
const backend = read("functions/api/public-booking.ts");
assert.match(backend, /clinicSlug !== PUBLIC_IDENTITY\.receptionClinicRef/, "backend resolve a referência institucional");

// 6. Rota própria, fora da tela de rota inexistente e do Layout clínico.
const app = read("client/src/App.tsx");
const notFound = read("client/src/pages/not-found.tsx");
assert.doesNotMatch(notFound, /especialidades|createPortal/i, "especialidades não depende mais da tela 404");
assert.doesNotMatch(app, /path="\/especialidades" component=\{NotFound\}/);
const standalone = app.indexOf('if (location === "/especialidades")');
assert.ok(standalone > 0 && standalone < app.indexOf("<Layout"), "rota montada antes do Layout clínico");
assert.match(app, /lazy\(\(\) => import\("@\/pages\/especialidades-premium"\)\)/, "carregamento sob demanda mantido");
assert.match(page, /<main id="main-content"/, "landmark principal próprio");
assert.doesNotMatch(page, /role="region" aria-label="Especialidades/);

// 7. Celular: rótulo visível, navegação própria, alvos de 44 px, texto >= 12 px.
assert.match(page, /<span className="sm:hidden">Recepção<\/span>/);
assert.doesNotMatch(page, /sr-only sm:not-sr-only/);
assert.match(page, /data-testid="especialidades-nav-celular"/);
assert.doesNotMatch(page, /min-h-(?:9|10)\b/, "alvo de toque abaixo de 44 px");
for (const [, px] of page.matchAll(/text-\[(\d+)px\]/g)) {
  assert.ok(Number(px) >= 12, `texto de ${px}px é pequeno demais`);
}

console.log("✓ /especialidades pública, contato pela recepção, cartões só para telas públicas");
