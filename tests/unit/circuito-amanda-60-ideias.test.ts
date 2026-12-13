/**
 * Circuito Amanda 60 — ideias de maior impacto (dados sintéticos, sem tela).
 * Rodar: node --import tsx --test tests/unit/circuito-amanda-60-ideias.test.ts
 */
import assert from "node:assert/strict";
import test from "node:test";
import {
  buildRoute, createSession, pauseSession, recordOutcome,
  type CircuitoRoute, type CircuitoSession,
} from "../../client/src/features/amanda/circuito60";
import {
  completeEpisode, episodeComplete, pairContexts, readContextPairs,
  renderEpisodeTimelineText, renderIdeiasText, stampEpisode, suggestParentQuestions,
} from "../../client/src/features/amanda/circuito60Ideias";

const routeFor = (months: number, extra: object = {}): CircuitoRoute => {
  const route = buildRoute({ months, ...extra });
  assert.ok(route, `${months} meses sem rota`);
  return route;
};
const activeOf = (session: CircuitoSession) =>
  session.route.stations.filter((s) => s.status === "ativa" && s.domain);

test("pergunta da observação: sem registro, nenhuma pergunta é inventada", () => {
  const session = createSession(routeFor(54), 0);
  assert.deepEqual(suggestParentQuestions(session), []);
  assert.match(renderIdeiasText(session), /nenhuma, porque ainda não há registro/);
});

test("pergunta cita estação e desfecho reais, rotulada sugestão, sem diagnóstico", () => {
  let session = createSession(routeFor(54, { context: ["Sono alterado"] }), 0);
  const [first, second] = activeOf(session);
  session = recordOutcome(session, first.id, "recusou", 60_000);
  session = recordOutcome(session, second.id, "demonstrou-com-apoio-verbal", 120_000);
  const questions = suggestParentQuestions(session);
  assert.equal(questions.length, 2);
  assert.equal(questions[0].kind, "sugestao");
  assert.match(questions[0].basedOn, new RegExp(first.title.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
  assert.match(questions[0].basedOn, /recusou/);
  assert.match(questions[0].question, /Em casa ou na escola/);
  for (const q of questions) {
    assert.doesNotMatch(q.question, /diagn[oó]stico|transtorno|autismo|tdah|escore/i);
  }
});

test("botão de episódio: toque único carimba estação, tempo ativo e contexto", () => {
  const session = createSession(routeFor(54, { context: ["Fome"] }), 1_000);
  const station = activeOf(session)[0];
  const episode = stampEpisode(session, station.id, 61_000, 1);
  assert.ok(episode);
  assert.equal(episode.stationId, station.id);
  assert.equal(episode.activeMs, 60_000);
  assert.deepEqual(episode.dayContext, ["Fome"]);
  assert.equal(episodeComplete(episode), false);
  // Pausa congela o relógio: carimbo em pausa não avança o tempo ativo.
  const paused = pauseSession(session, 61_000);
  assert.equal(stampEpisode(paused, station.id, 999_000, 2)?.activeMs, 60_000);
  // Lacuna aguardando decisão nunca vira episódio.
  const gap = session.route.stations.find((s) => s.status === "aguardando-decisao");
  if (gap) assert.equal(stampEpisode(session, gap.id, 61_000, 3), null);
});

test("completar episódio depois valida listas e monta linha do tempo sem rótulo", () => {
  const session = createSession(routeFor(54), 0);
  const station = activeOf(session)[0];
  const stamped = stampEpisode(session, station.id, 30_000, 1);
  assert.ok(stamped);
  let episodes = completeEpisode([stamped], stamped.id, {
    trigger: "espera", durationSeconds: 45.6, intensity: "moderada",
    recovery: "recuperou-com-apoio-do-adulto", note: "Episódio sintético de teste.",
  });
  assert.equal(episodeComplete(episodes[0]), true);
  assert.equal(episodes[0].durationSeconds, 46);
  // Valor fora da lista é ignorado, nunca gravado.
  episodes = completeEpisode(episodes, stamped.id, { trigger: "rotulo-inventado" as never });
  assert.equal(episodes[0].trigger, "espera");
  const text = renderEpisodeTimelineText(episodes);
  assert.match(text, /0:30 de tempo ativo/);
  assert.match(text, /gatilho registrado: espera/);
  assert.match(text, /recuperou com apoio do adulto/);
  assert.doesNotMatch(text, /diagn[oó]stico|transtorno|escore/i);
  assert.match(renderEpisodeTimelineText([]), /nenhum nesta sessão/);
});

test("dois contextos: par só com equivalência declarada, sem minuto extra", () => {
  for (const months of [30, 42, 54, 66, 90, 126, 162, 198, 228]) {
    const route = routeFor(months);
    assert.ok(route.totalWithTransitions <= 60 + route.transitionMinutes);
    for (const pair of pairContexts(route)) {
      assert.match(pair.equivalence, /Equivalência declarada em nível de domínio/);
      assert.notEqual(pair.first.context, pair.second.context);
      const stations = route.stations.filter((s) =>
        [pair.first.stationId, pair.second.stationId].includes(s.id));
      assert.equal(stations.length, 2);
      assert.ok(stations.every((s) => s.status === "ativa" && s.domain === pair.domain));
      // Minutos do par são os já planejados: nada é somado à rota.
      assert.equal(pair.plannedMinutes, stations.reduce((sum, s) => sum + s.minutes, 0));
    }
  }
});

test("leitura do par é descritiva: incompleto não conclui, variação não pontua", () => {
  const route = routeFor(54);
  const pairs = pairContexts(route);
  let session = createSession(route, 0);
  for (const reading of readContextPairs(session)) {
    assert.match(reading.reading, /Par incompleto|Mesmo desfecho|Desfechos diferentes/);
    assert.doesNotMatch(reading.reading, /escore|percentil|classifica/i);
  }
  if (pairs.length) {
    const pair = pairs[0];
    session = recordOutcome(session, pair.first.stationId, "demonstrou-espontaneamente", 1);
    session = recordOutcome(session, pair.second.stationId, "recusou", 2);
    const reading = readContextPairs(session).find((r) => r.domain === pair.domain);
    assert.match(reading?.reading ?? "", /Desfechos diferentes/);
    assert.match(reading?.reading ?? "", /quem interpreta é o médico/);
  }
  assert.match(renderIdeiasText(session), /sem escore/);
});
