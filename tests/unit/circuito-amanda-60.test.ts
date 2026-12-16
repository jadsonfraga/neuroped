/**
 * Circuito Amanda 60 — motor puro de rota/sessão (dados sintéticos, sem tela).
 * Rodar: node --import tsx --test tests/unit/circuito-amanda-60.test.ts
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  CIRCUITO_DOMAINS, CIRCUITO_OUTCOMES, applySubstitution, buildDomainMap, buildRoute,
  childJourney, circuito60Enabled, createSession, elapsedMs, materialBox, pauseSession,
  recordOutcome, renderDomainMapText, resumeSession, reviseOutcome, stationCard,
  type CircuitoRoute,
} from "../../client/src/features/amanda/circuito60";
import { AMANDA_PICTURE_SWAP_MAX_MONTHS } from "../../client/src/features/amanda/plan";

const REPS = [0, 1, 4, 7, 10, 13, 16, 20, 30, 42, 54, 66, 90, 126, 162, 198, 228];
const routeFor = (months: number, extra: object = {}): CircuitoRoute => {
  const route = buildRoute({ months, neonatal: months === 0 ? "early" : "", ...extra });
  assert.ok(route, `${months} meses sem rota`);
  return route;
};

test("17 bandas representativas: rota monta, teto de 60 min e 5 domínios endereçados", () => {
  assert.equal(REPS.length, 17);
  for (const months of REPS) {
    const route = routeFor(months);
    assert.ok(route.plannedMinutes <= 60, `${months}m: ${route.plannedMinutes}min > 60`);
    assert.ok(route.plannedMinutes > 0);
    for (const domain of CIRCUITO_DOMAINS) {
      const stations = route.stations.filter((s) => s.domain === domain);
      assert.ok(stations.length >= 1, `${months}m sem estação nem lacuna em ${domain}`);
      // Lacuna nunca finge atividade: sem roteiro clínico, pulável, rotulada.
      for (const gap of stations.filter((s) => s.status === "aguardando-decisao")) {
        assert.match(gap.title, /aguardando decisão clínica/i);
        assert.equal(gap.prompt, "");
        assert.equal(gap.skippable, true);
      }
    }
  }
});

test("idade inválida ou fora de 0–239 não monta rota; neonatal exige escolha", () => {
  assert.equal(buildRoute({ months: 240 }), null);
  assert.equal(buildRoute({ months: -1 }), null);
  assert.equal(buildRoute({ months: 12.5 }), null);
  assert.equal(buildRoute({ months: 0 }), null);
  assert.ok(buildRoute({ months: 0, neonatal: "later" }));
});

test("<24m: só observação mediada, nenhum estímulo digital ao bebê", () => {
  for (const months of [0, 1, 4, 7, 10, 13, 16, 20, 23]) {
    const route = routeFor(months);
    for (const station of route.stations.filter((s) => s.status === "ativa")) {
      assert.equal(station.mode, "mediated", `${months}m ${station.title} não é mediada`);
      assert.equal(station.childScreen, false);
    }
    assert.equal(route.mediatedOnly, true);
  }
});

test("visual: kawaii até 59m, sóbrio de 60m em diante", () => {
  assert.equal(routeFor(59).visualStyle, "kawaii");
  assert.equal(routeFor(60).visualStyle, "sobrio");
  assert.equal(routeFor(228).visualStyle, "sobrio");
});

test("motricidade fina exige atividade de origem explícita, não apenas via de desenho", () => {
  assert.ok(routeFor(30).stations.some(s => s.domain === "motor-fino" && s.title === "Minha marca no tablet"));
  // Desde 2026-12-15 20:00 a cobertura é uma atividade autoral EXPLÍCITA de
  // motricidade fina (origem declarada), nunca a via de desenho reclassificada.
  const older = routeFor(126);
  const fine = older.stations.filter(s => s.domain === "motor-fino" && s.status === "ativa");
  assert.ok(fine.length >= 1, "126m sem motricidade fina ativa");
  assert.ok(fine.some(s => s.source === "Circuito Amanda 60 · cobertura autoral de lacuna (2026-12-15)"),
    "a cobertura vem da atividade criada para isso, com origem explícita");
});

test("reconhecimento visual não preenche cognição por reclassificação automática", () => {
  const infant = routeFor(4);
  // Nenhuma estação de Reconhecimento Visual muda de domínio para "cobrir"
  // cognição: o domínio continua o da atividade de origem.
  assert.ok(!infant.stations.some(s => s.domain === "cognicao" && s.source === "Reconhecimento Visual"),
    "reconhecimento visual reclassificado como cognição");
  // A cognição do bebê é coberta pela atividade autoral criada (mediada),
  // com origem declarada — não por reclassificação.
  const cognition = infant.stations.filter(s => s.domain === "cognicao" && s.status === "ativa");
  assert.ok(cognition.length >= 1);
  assert.ok(cognition.every(s => s.source === "Circuito Amanda 60 · cobertura autoral de lacuna (2026-12-15)"));
});

test("24–71m: substituição troca exatamente uma etapa, sem mudar o tempo", () => {
  for (const months of [30, 42, 54, 66]) {
    const route = routeFor(months);
    assert.ok(route.substitutions.length >= 1, `${months}m sem substituição ofertada`);
    for (const sub of route.substitutions) {
      const swapped = applySubstitution(route, sub.slot);
      const executable = (value: CircuitoRoute) => value.stations.filter((s) =>
        s.status !== "aguardando-decisao" && !s.id.startsWith("sem-oportunidade-substituicao-"));
      const before = executable(route);
      const after = executable(swapped);
      const removed = before.filter((s) => !after.some((item) => item.id === s.id && item.title === s.title));
      const added = after.filter((s) => !before.some((item) => item.id === s.id && item.title === s.title));
      assert.equal(before.length, after.length, `${months}m ${sub.slot} mudou a quantidade de etapas executáveis`);
      assert.equal(removed.length, 1, `${months}m ${sub.slot} removeu ${removed.length} etapas`);
      assert.equal(added.length, 1, `${months}m ${sub.slot} acrescentou ${added.length} etapas`);
      assert.equal(swapped.plannedMinutes, route.plannedMinutes);
      assert.equal(applySubstitution(swapped, sub.slot), swapped, "repetir o mesmo swap não duplica a rota");
    }
  }
  const changedDomain = applySubstitution(routeFor(24), "direct");
  const cognition = buildDomainMap(createSession(changedDomain, 0)).find((entry) => entry.domain === "cognicao");
  assert.ok(cognition?.noOpportunity.some((item) => /trocada/i.test(item.reason)));
  assert.deepEqual(cognition?.awaitingDecision, [], "etapa aprovada trocada não vira pendência clínica");
  assert.equal(childJourney(changedDomain, 0).stops.length,
    changedDomain.stations.filter((station) => station.status === "ativa").length,
  "mapa da criança não cria parada para etapa sem oportunidade");
});

test("substituição reconcilia lacunas e âncoras com o domínio real da atividade", () => {
  for (const months of [24, 36, 48, 60]) {
    const route = routeFor(months);
    for (const sub of route.substitutions) {
      const swapped = applySubstitution(route, sub.slot);
      assert.equal(swapped.totalWithTransitions, route.totalWithTransitions,
        `${months}m ${sub.title}: substituição é neutra no tempo — nunca infla a rota`);
      for (const domain of CIRCUITO_DOMAINS) {
        const stations = swapped.stations.filter((s) => s.domain === domain);
        const observable = stations.filter((s) => s.status !== "aguardando-decisao");
        const gaps = stations.filter((s) => s.status === "aguardando-decisao");
        assert.equal(gaps.length, observable.length ? 0 : 1,
          `${months}m ${sub.title}: lacuna incoerente em ${domain}`);
        const active = observable.filter((s) => s.status === "ativa");
        assert.equal(active.filter((s) => s.essential).length, active.length ? 1 : 0,
          `${months}m ${sub.title}: âncora incoerente em ${domain}`);
      }
    }
  }
  const fourYears = routeFor(48);
  const approvedSocialOption = fourYears.substitutions.find((sub) => sub.domain === "social");
  assert.ok(approvedSocialOption);
  const socialRoute = applySubstitution(fourYears, approvedSocialOption.slot);
  assert.ok(CIRCUITO_DOMAINS.every((domain) =>
    socialRoute.stations.some((station) => station.domain === domain && station.status === "ativa")),
  "opção EON existente cobre os cinco domínios aos 4 anos sem acrescentar bateria");
});

test("prancha visual respeita AMANDA_PICTURE_SWAP_MAX_MONTHS; acima do limite não é ofertada", () => {
  assert.equal(AMANDA_PICTURE_SWAP_MAX_MONTHS, 71);
  for (const months of [72, 90, 126, 198, 239]) {
    const route = routeFor(months);
    assert.equal(route.pictureSwapOffered, false, `${months}m ofertou prancha acima do limite`);
    assert.ok(!route.substitutions.some((s) => /prancha/i.test(s.title)));
  }
  assert.equal(routeFor(66).pictureSwapOffered, true);
});

test("falta de recurso reorganiza e declara sem oportunidade, sem travar nem inventar", () => {
  const semTablet = routeFor(42, { resources: { tablet: false } });
  const tabletStations = semTablet.stations.filter((s) => s.mode === "tablet" && s.status !== "aguardando-decisao");
  assert.ok(tabletStations.length > 0);
  // Contrato 2026-12-13 (§4C): o desenho tem alternativa aprovada no cartão de
  // origem (papel e lápis da caixa) e segue ativo fora da tela; as demais
  // estações de tablet declaram sem oportunidade.
  assert.ok(tabletStations.filter((s) => s.appliedMedium !== "papel e lápis")
    .every((s) => s.status === "sem-oportunidade" && /tablet/i.test(s.statusReason ?? "")));
  assert.ok(tabletStations.filter((s) => s.appliedMedium === "papel e lápis")
    .every((s) => s.status === "ativa" && s.childScreen === false));
  assert.ok(semTablet.plannedMinutes < routeFor(42).plannedMinutes);
  assert.ok(semTablet.stations.some((s) => s.status === "ativa"), "sessão não pode travar");

  const semEspaco = routeFor(42, { resources: { grossSpace: false } });
  assert.ok(semEspaco.stations.filter((s) => s.domain === "motor-grosso")
    .every((s) => s.status === "sem-oportunidade"));

  const semCuidador = routeFor(10, { resources: { caregiver: false } });
  assert.ok(semCuidador.stations.filter((s) => s.status !== "aguardando-decisao")
    .every((s) => s.status === "sem-oportunidade" && /cuidador/i.test(s.statusReason ?? "")));
});

test("foco do médico reordena sem remover cobertura dos 5 domínios", () => {
  const base = routeFor(90);
  const focused = routeFor(90, { focus: ["social"] });
  assert.equal(focused.stations.length, base.stations.length);
  const firstDomain = focused.stations.find((s) => s.domain)?.domain;
  assert.equal(firstDomain, "social");
});

test("cartão da assistente é executável: objetivo, material, roteiro, o que não dizer, tentativas, parar", () => {
  const route = routeFor(42);
  for (const station of route.stations.filter((s) => s.status === "ativa")) {
    const card = stationCard(station);
    assert.ok(card.objective.length > 0, station.title);
    assert.ok(card.material.length > 0, station.title);
    assert.ok(card.script.length > 0, station.title);
    assert.match(card.doNotSay, /certa|errada/i);
    assert.ok(card.attempts >= 1 && card.attempts <= 2);
    assert.ok(card.stopSignals.length > 0);
  }
});

test("tela da criança: só jornada, sem domínio, registro ou resultado", () => {
  const route = routeFor(42);
  const journey = childJourney(route, 1);
  const text = JSON.stringify(journey).toLowerCase();
  for (const forbidden of ["linguagem", "social", "cogni", "motor", "desfecho", "registro", "acerto", "erro", "ponto", "escore"]) {
    assert.ok(!text.includes(forbidden), `jornada da criança contém "${forbidden}"`);
  }
  assert.equal(journey.stops.length, route.stations.filter((s) => s.status === "ativa").length);
  const noTablet = routeFor(42, { resources: { tablet: false } });
  assert.equal(childJourney(noTablet, 0).stops.length,
    noTablet.stations.filter((s) => s.status === "ativa").length,
  "falta de recurso não vira parada fictícia no mapa infantil");
});

test("8 desfechos distinguindo apoio; registro em 1 toque por estação", () => {
  assert.equal(CIRCUITO_OUTCOMES.length, 8);
  const route = routeFor(42);
  let session = createSession(route, 1_000);
  const active = route.stations.find((s) => s.status === "ativa" && s.domain)!;
  session = recordOutcome(session, active.id, "demonstrou-com-apoio-verbal", 2_000);
  assert.equal(session.records[active.id].outcome, "demonstrou-com-apoio-verbal");
  assert.equal(session.records[active.id].touches, 1);
});

test("nota de uma estação pode ser limpa sem transportar texto para outra", () => {
  const route = routeFor(42);
  const [first, second] = route.stations.filter(s => s.status === "ativa").slice(0, 2);
  let session = createSession(route, 0);
  session = recordOutcome(session, first.id, "demonstrou-espontaneamente", 1_000, "nota sintética");
  session = recordOutcome(session, second.id, "recusou", 2_000);
  assert.equal(session.records[second.id].note, "");
  session = recordOutcome(session, first.id, "demonstrou-com-apoio-verbal", 3_000, "");
  assert.equal(session.records[first.id].note, "");
  assert.equal(session.records[first.id].touches, 2);
});

test("pausa congela o relógio e retoma do mesmo ponto", () => {
  const route = routeFor(42);
  let session = createSession(route, 0);
  session = pauseSession(session, 60_000);
  assert.equal(elapsedMs(session, 600_000), 60_000);
  session = resumeSession(session, 600_000);
  assert.equal(elapsedMs(session, 660_000), 120_000);
});

test("adaptação registrada com motivo: aprofundar, apoio uma vez, recusa troca de domínio", () => {
  const route = routeFor(54);
  const byDomain = (d: string) => route.stations.find((s) => s.domain === d && s.status === "ativa")!;
  let session = createSession(route, 0);

  session = recordOutcome(session, byDomain("linguagem").id, "demonstrou-espontaneamente", 1_000);
  assert.ok(session.adaptations.some((a) => a.rule === "aprofundar" && a.reason.length > 0));

  const cog = byDomain("cognicao");
  session = recordOutcome(session, cog.id, "nao-demonstrou-nesta-oportunidade", 2_000);
  assert.ok(session.adaptations.some((a) => a.rule === "apoio-uma-vez" && a.stationId === cog.id));
  const offers = session.adaptations.filter((a) => a.rule === "apoio-uma-vez" && a.stationId === cog.id).length;
  session = recordOutcome(session, cog.id, "nao-demonstrou-nesta-oportunidade", 3_000);
  assert.equal(session.adaptations.filter((a) => a.rule === "apoio-uma-vez" && a.stationId === cog.id).length, offers,
    "apoio não pode ser oferecido duas vezes na mesma estação");

  const before = [...session.order];
  const refused = route.stations.find((s) => s.id === session.order.find((id) =>
    route.stations.find((x) => x.id === id)?.status === "ativa" && !session.records[id]))!;
  session = recordOutcome(session, refused.id, "recusou", 4_000);
  assert.ok(session.adaptations.some((a) => a.rule === "trocar-dominio-na-recusa"));
  // Contrato 2026-12-13: a recusa NÃO reordena a rota nem move a assistente;
  // a sugestão de outro domínio é só texto registrado, seguido por ação visível.
  assert.deepEqual(session.order, before, "recusa não reordena a rota");
});

test("revisão reversível sem perder toques; mapa descritivo sem escore nem cor normal/atrasado", () => {
  const route = routeFor(42, { resources: { tablet: false } });
  let session = createSession(route, 0);
  const active = route.stations.filter((s) => s.status === "ativa" && s.domain);
  session = recordOutcome(session, active[0].id, "demonstrou-com-modelo-ou-gesto", 1_000, "nota sintética");
  session = reviseOutcome(session, active[0].id, "demonstrou-com-apoio-verbal");
  assert.equal(session.records[active[0].id].outcome, "demonstrou-com-apoio-verbal");
  assert.equal(session.records[active[0].id].touches, 1, "revisão não apaga toques");
  assert.equal(session.records[active[0].id].note, "nota sintética");

  const map = buildDomainMap(session);
  assert.equal(map.length, 5);
  const text = renderDomainMapText(session);
  assert.match(text, /sem escore/i);
  for (const forbidden of [/percentil/i, /idade equivalente/i, /\bnormal\b/i, /atrasad/i, /diagnóstic/i, /classificaç/i]) {
    assert.ok(!forbidden.test(text.replace(/não é diagnóstico|sem classificação/gi, "")), `mapa contém ${forbidden}`);
  }
  assert.match(text, /sem oportunidade/i, "falta de tablet aparece no mapa");
});

test("60 minutos encerram aplicação ativa sem bloquear correções na revisão", () => {
  const route = routeFor(42);
  const active = route.stations.filter((station) => station.status === "ativa");
  let session = createSession(route, 0);
  session = recordOutcome(session, active[0].id, "demonstrou-espontaneamente", 59 * 60_000);
  assert.equal(session.records[active[0].id].touches, 1);

  session = pauseSession(session, 60 * 60_000);
  assert.equal(elapsedMs(session, 90 * 60_000), 60 * 60_000);
  assert.equal(resumeSession(session, 90 * 60_000).runningSince, null, "não pode retomar depois do teto");
  assert.equal(recordOutcome(session, active[1].id, "recusou", 90 * 60_000), session,
    "não pode acrescentar observação como aplicação ativa depois do teto");

  session = reviseOutcome(session, active[0].id, "demonstrou-com-apoio-verbal");
  assert.equal(session.records[active[0].id].touches, 1, "revisão preserva toques anteriores");
  session = reviseOutcome(session, active[1].id, "nao-alcancado");
  assert.equal(session.records[active[1].id].outcome, "nao-alcancado");
});

test("caixa de material imprimível por faixa e modo sem material declarando lacunas", () => {
  const box = materialBox(routeFor(42));
  assert.ok(box.items.length > 0);
  assert.ok(box.checklist.length >= 3);
  const semMaterial = materialBox(routeFor(42, { resources: { materialBox: false, tablet: false } }));
  assert.equal(semMaterial.mode, "sem-material");
  assert.ok(semMaterial.declaredGaps.length > 0,
    "sem caixa e sem tablet, as estações derrubadas pelo material são lacunas declaradas");
});

test("flag desligada por padrão", () => {
  assert.equal(circuito60Enabled(undefined), false);
  assert.equal(circuito60Enabled(""), false);
  assert.equal(circuito60Enabled("0"), false);
  // Piloto suspenso em 2026-12-14 (isolamento da tela infantil) e REATIVADO
  // no mesmo dia por ordem direta expressa do Dr. Jadson: com a suspensão
  // desligada, "1" volta a ligar. Cobertura completa em
  // circuito-amanda-60-isolamento-infantil.test.ts.
  assert.equal(circuito60Enabled("1"), true);
});

test("nada persiste: motor e UI sem API, localStorage, sessionStorage ou mídia", () => {
  for (const file of ["circuito60.ts", "Circuito60.tsx"]) {
    const source = readFileSync(new URL(`../../client/src/features/amanda/${file}`, import.meta.url), "utf8");
    for (const forbidden of ["localStorage", "sessionStorage", "fetch(", "XMLHttpRequest", "sendBeacon", "getUserMedia"]) {
      assert.ok(!source.includes(forbidden), `${file} contém ${forbidden}`);
    }
  }
});

test("matriz das 17 faixas é gerável e determinística", async () => {
  const path = "docs/clinical/CIRCUITO_AMANDA_60_MATRIZ.md";
  const before = readFileSync(path, "utf8");
  await import("../../scripts/circuito-amanda-matrix.mts");
  assert.equal(readFileSync(path, "utf8"), before);
});

test("build de produção: Amanda 60 ligado (12/12/2026); cenas pragmáticas ligadas por padrão em produção (13/12/2026)", () => {
  const workflow = readFileSync(new URL("../../.github/workflows/deploy-cloudflare.yml", import.meta.url), "utf8");
  const start = workflow.indexOf("- name: Compilar frontend para Cloudflare Pages");
  assert.ok(start >= 0, "passo de build do Cloudflare Pages não encontrado");
  const buildStep = workflow.slice(start, workflow.indexOf("run:", start));
  assert.match(buildStep, /VITE_CIRCUITO_AMANDA_60:\s*"1"/);
  // Ordem do Dr. Jadson (13/12/2026): piloto das cenas pragmáticas ligado por
  // padrão no build de produção, reversível com VITE_PRAGMATICA_CENAS="0".
  // O workflow não pode desligar o piloto silenciosamente.
  assert.doesNotMatch(buildStep, /VITE_PRAGMATICA_CENAS:\s*"?(0|false)"?/i);
});
