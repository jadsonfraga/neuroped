/**
 * Circuito Amanda 60 — motor puro de rota/sessão (dados sintéticos, sem tela).
 * Rodar: node --import tsx --test tests/unit/circuito-amanda-60.test.ts
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  CIRCUITO_DOMAINS, CIRCUITO_OUTCOMES, applySubstitution, buildDomainMap, buildRoute,
  CIRCUITO_FLAG, CIRCUITO_MOTOR_CARDS, childJourney, circuito60Authorized, circuitoDomainOf, circuitoNoteIssue, createSession, elapsedMs, materialBox, pauseSession,
  recordOutcome, renderDomainMapText, resumeSession, reviseOutcome, stationCard, stationOvertime, triage,
  type CircuitoRoute,
} from "../../client/src/features/amanda/circuito60";
import { AMANDA_PICTURE_SWAP_MAX_MONTHS, amandaPlan, amandaSwaps } from "../../client/src/features/amanda/plan";
import { clinicFeatureCatalog } from "../../shared/clinicFeatures";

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

test("24–71m: substituição troca exatamente uma etapa, sem mudar o tempo", () => {
  for (const months of [30, 42, 54, 66]) {
    const route = routeFor(months);
    assert.ok(route.substitutions.length >= 1, `${months}m sem substituição ofertada`);
    for (const sub of route.substitutions) {
      const swapped = applySubstitution(route, sub.slot);
      const changed = swapped.stations.filter((s, i) => s.title !== route.stations[i]?.title || s.id !== route.stations[i]?.id);
      assert.equal(changed.length, 1, `${months}m ${sub.slot} trocou ${changed.length} etapas`);
      assert.equal(swapped.stations.length, route.stations.length);
      assert.equal(swapped.plannedMinutes, route.plannedMinutes);
    }
  }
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
  assert.ok(tabletStations.every((s) => s.status === "sem-oportunidade" && /tablet/i.test(s.statusReason ?? "")));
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
  assert.equal(journey.stops.length, route.stations.filter((s) => s.status !== "aguardando-decisao").length);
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
  const nextId = session.order.find((id) => !session.records[id] &&
    route.stations.find((x) => x.id === id)?.status === "ativa");
  assert.notEqual(route.stations.find((x) => x.id === nextId)?.domain, refused.domain);
  assert.deepEqual([...session.order].sort(), [...before].sort(), "reordenar não perde estação");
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

test("caixa de material imprimível por faixa e modo sem material declarando lacunas", () => {
  const box = materialBox(routeFor(42));
  assert.ok(box.items.length > 0);
  assert.ok(box.checklist.length >= 3);
  const semMaterial = materialBox(routeFor(42, { resources: { materialBox: false } }));
  assert.equal(semMaterial.mode, "sem-material");
  assert.ok(semMaterial.declaredGaps.length > 0);
});

test("flag por clínica: desligada por padrão e fail-closed na leitura", () => {
  const entry = clinicFeatureCatalog.find((item) => item.key === CIRCUITO_FLAG);
  assert.ok(entry, "flag no catálogo da clínica");
  assert.equal(entry.defaultEnabled, false);
  const on = { clinicId: "c-sint", features: [{ key: CIRCUITO_FLAG, enabled: true }] };
  assert.equal(circuito60Authorized(on, "c-sint"), true);
  assert.equal(circuito60Authorized(on, "outra-clinica"), false, "resposta de outra clínica não liga");
  assert.equal(circuito60Authorized(on, null), false);
  assert.equal(circuito60Authorized({ clinicId: "c-sint", features: [{ key: CIRCUITO_FLAG, enabled: "true" }] }, "c-sint"), false);
  assert.equal(circuito60Authorized({ clinicId: "c-sint", features: [{ key: CIRCUITO_FLAG, enabled: false }] }, "c-sint"), false);
  assert.equal(circuito60Authorized({ clinicId: "c-sint", features: {} }, "c-sint"), false);
  for (const bad of [null, undefined, "x", 1, []]) assert.equal(circuito60Authorized(bad, "c-sint"), false);
  const amanda = readFileSync(new URL("../../client/src/features/amanda/Amanda.tsx", import.meta.url), "utf8");
  assert.ok(!amanda.includes("VITE_CIRCUITO_AMANDA_60"), "sem flag de build paralela");
});

test("domínio deriva da atividade de origem: todo cartão motor tem curadoria explícita", () => {
  const months = [...Array(240).keys()];
  const seenMotorCards = new Set<string>();
  for (const m of months) {
    for (const neonatal of m === 0 ? ["early", "later"] as const : [""] as const) {
      const plan = amandaPlan(String(m), neonatal);
      assert.ok(plan, `${m}m sem plano`);
      const steps = [...plan.steps, ...amandaSwaps(plan).map((swap) => swap.alternative)];
      for (const step of steps) {
        const domain = circuitoDomainOf(step);
        if (domain === null) assert.ok(["warmup", "start"].includes(step.id), `${m}m ${step.title}: sem domínio fora da abertura`);
        if (step.domain === "motor" && step.card) seenMotorCards.add(step.card.title);
      }
    }
  }
  assert.deepEqual([...seenMotorCards].sort(), Object.keys(CIRCUITO_MOTOR_CARDS).sort(), "curadoria motora cobre exatamente os cartões existentes");
});

test("cobertura antes de profundidade: essenciais de todos os domínios antes de aprofundar", () => {
  for (const months of REPS) {
    const route = routeFor(months);
    const active = route.stations.filter((s) => s.status === "ativa" && s.domain);
    const lastEssential = active.map((s) => s.essential).lastIndexOf(true);
    const firstDeep = active.findIndex((s) => !s.essential);
    if (firstDeep >= 0) assert.ok(firstDeep > lastEssential, `${months}m aprofunda antes de cobrir`);
  }
});

test("relógio: restante, pendências por domínio e sugestão quando o tempo aperta", () => {
  const route = routeFor(90);
  let session = createSession(route, 0);
  const calm = triage(session, 60_000);
  assert.equal(calm.tight, false);
  assert.equal(calm.remainingMinutes, 59);
  assert.ok(calm.pendingByDomain.length >= 3);
  const tight = triage(session, 50 * 60_000);
  assert.equal(tight.tight, true);
  assert.ok(tight.essentials.length >= 1);
  const covered = new Set(tight.essentials.map((id) => route.stations.find((s) => s.id === id)?.domain));
  assert.equal(covered.size, tight.essentials.length, "uma essencial por domínio");
  for (const id of tight.deferrable) assert.ok(!tight.essentials.includes(id));
  session = recordOutcome(session, tight.deferrable[0] ?? tight.essentials[0], "sem-oportunidade", 0, "Sem oportunidade hoje: tempo.");
  assert.ok(Object.values(session.records).some((r) => r.outcome === "sem-oportunidade"));
  assert.equal(triage(pauseSession(session, 60 * 60_000), 61 * 60_000).remainingMinutes, 0, "teto de 60 min");
});

test("saída elegante: estação acima do máximo sugere a próxima", () => {
  const station = routeFor(42).stations.find((s) => s.status === "ativa" && s.minutes > 0)!;
  assert.equal(stationOvertime(station, station.maxMinutes * 60_000), false);
  assert.equal(stationOvertime(station, station.maxMinutes * 60_000 + 1), true);
});

test("nota sem identificador: números longos e e-mail são recusados", () => {
  assert.equal(circuitoNoteIssue("Apontou com a mão direita após o modelo."), null);
  assert.ok(circuitoNoteIssue("CPF 123.456.789-00"));
  assert.ok(circuitoNoteIssue("nasceu 12/03/2022"));
  assert.ok(circuitoNoteIssue("fone 87 99999 0000"));
  assert.ok(circuitoNoteIssue("mae@exemplo.test"));
  const route = routeFor(42);
  const active = route.stations.find((s) => s.status === "ativa" && s.domain)!;
  const session = recordOutcome(createSession(route, 0), active.id, "recusou", 0, "tel 87999990000");
  assert.equal(session.records[active.id], undefined, "nota com identificador não grava");
});

test("nada persiste: motor e UI sem API, localStorage, sessionStorage ou mídia", () => {
  for (const file of ["circuito60.ts", "Circuito60.tsx"]) {
    const source = readFileSync(new URL(`../../client/src/features/amanda/${file}`, import.meta.url), "utf8");
    for (const forbidden of ["localStorage", "sessionStorage", "fetch(", "XMLHttpRequest", "sendBeacon", "getUserMedia"]) {
      assert.ok(!source.includes(forbidden), `${file} contém ${forbidden}`);
    }
  }
});

test("matriz por faixa e domínio é reproduzida pelo gerador (não editada à mão)", async () => {
  const { renderCircuitoMatrix, MATRIX_PATH } = await import("../../scripts/circuito-amanda-matrix.mts");
  const committed = readFileSync(new URL(`../../${MATRIX_PATH}`, import.meta.url), "utf8");
  assert.equal(committed, renderCircuitoMatrix(), "rode node --import tsx scripts/circuito-amanda-matrix.mts");
  for (const forbidden of [/percentil/i, /idade equivalente/i, /\bnormal\b/i, /atrasad/i]) {
    assert.ok(!forbidden.test(committed.replace(/sem escore, norma, percentil, corte, classificação ou idade equivalente/gi, "")), `matriz contém ${forbidden}`);
  }
});
