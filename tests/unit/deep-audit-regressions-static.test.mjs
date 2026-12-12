import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (path) => readFileSync(new URL(`../../${path}`, import.meta.url), "utf8");

const dock = read("client/src/components/MobilePrimaryDock.tsx");
const palette = read("client/src/components/CommandPalette.tsx");
const booking = read("client/src/pages/agendar.tsx");
const dailySync = read(".github/workflows/daily-authorial-static-sync.yml");

for (const path of ["/familia", "/agendar", "/pre-consulta", "/pre-retorno", "/efeitos-colaterais"]) {
  assert.match(dock, new RegExp(path.replace("/", "\\/")), `dock clínico deve ocultar ${path}`);
}
assert.match(dock, /\bz-40\b/, "dock deve permanecer abaixo de dialogs/paleta");
assert.doesNotMatch(dock, /z-\[99970\]/, "dock não pode dominar a pilha global de overlays");

assert.match(palette, /currentHashPath/, "paleta deve acompanhar a rota atual");
assert.match(palette, /const onPublicRoute = isPublicRoute\(path\)/, "paleta deve reconhecer rota pública no host full");
assert.match(palette, /const privateToolsAllowed = !IS_PUBLIC_ZONE && !onPublicRoute/, "recursos privados devem exigir rota privada");
assert.match(palette, /enabled: patientSearchReady/, "consulta de pacientes deve respeitar o gate privado");
assert.match(palette, /IS_PUBLIC_ZONE \|\| onPublicRoute/, "páginas privadas devem ser filtradas em qualquer superfície pública");
assert.match(palette, /privateToolsAllowed && \(/, "ações e escalas privadas devem depender do gate de rota");

// Sem autoagendamento: só recepção agenda; sem horários/reserva/preço.
// Contato/lista de espera abertos (data é só preferência, no fuso do
// profissional) e consultar/cancelar reserva existente mantidos.
assert.match(booking, /exclusivamente pela recepção/i);
assert.doesNotMatch(booking, /action=slots|action:\s*"(book|prepare_booking|recover_booking|reschedule|review)"|formatMoneyBRL|priceCents/);
assert.match(booking, /action:\s*"waitlist"/);
assert.match(booking, /function dateInTimeZone\(/, "data de preferência deve conhecer o fuso do profissional");
assert.match(booking, /setDate\(dateInTimeZone\(data\.timezone\)\)/, "data inicial deve usar o fuso retornado pelo perfil");
assert.match(booking, /const providerToday = profile \? dateInTimeZone\(profile\.timezone\) : todayLocal\(\)/, "limite mínimo deve acompanhar o fuso da agenda");
assert.match(booking, /min=\{providerToday\}/, "input date deve bloquear datas anteriores no fuso do profissional");
assert.doesNotMatch(booking, /min=\{todayLocal\(\)\}/, "input date não pode depender do fuso do visitante");
assert.match(booking, /action:\s*"manage"/);
assert.match(booking, /action:\s*"cancel"/);

assert.match(dailySync, /outputs:\s*\n\s*deploy_sha: \$\{\{ steps\.revision\.outputs\.sha \}\}/, "Cloudflare deve expor o SHA efetivamente fixado");
assert.match(dailySync, /A sincronização diária não pode promover uma revisão diferente da solicitada/, "drift entre expected_commit e main deve falhar fechado");
assert.match(dailySync, /ref: \$\{\{ needs\.cloudflare\.outputs\.deploy_sha \}\}/, "Vercel deve usar exatamente o SHA promovido no Cloudflare");
assert.match(dailySync, /TARGET_COMMIT: \$\{\{ needs\.cloudflare\.outputs\.deploy_sha \}\}/, "Vercel deve verificar o SHA recebido do backend canônico");
assert.doesNotMatch(dailySync, /será publicada a revisão mais recente/, "sincronização diária não pode promover main diferente por conveniência");

console.log("[deep-audit] ✓ fronteiras públicas, stacking, busca privada, fuso da agenda e promoção exata de SHA aprovados.");
