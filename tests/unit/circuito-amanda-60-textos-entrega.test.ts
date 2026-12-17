/**
 * Textos compartilháveis do Circuito Amanda 60 (lacunas 5 e 19): versão para
 * a família e resumo para outros profissionais, só após aprovação médica.
 * Sessão sintética; nenhum dado de paciente.
 *
 * Rodar: node --import tsx --test tests/unit/circuito-amanda-60-textos-entrega.test.ts
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import {
  buildRoute, confirmOffScreenPresentation, createSession, recordOutcome,
} from "../../client/src/features/amanda/circuito60";
import {
  approveDoctorReview, circuitoCompartilhavelEnabled, doctorReviewApprovalValid,
  renderFamilyVersionText, renderProfessionalSummaryText,
} from "../../client/src/features/amanda/circuito60TextosEntrega";
import {
  aprovarDocumento, criarDocumento, editarDocumento, enviarParaRevisao, liberarDocumento, podeCopiar, validarTextoFamilia,
} from "../../client/src/lib/consultaProsa";

function sessionWithRecords() {
  const route = buildRoute({ months: 48 });
  assert.ok(route);
  const active = route.stations.filter((s) => s.status === "ativa" && s.domain);
  let session = createSession(route, 1_000);
  const [a, b, c, d] = active;
  session = confirmOffScreenPresentation(session, a.id);
  session = recordOutcome(session, a.id, "demonstrou-espontaneamente", 2_000);
  session = confirmOffScreenPresentation(session, b.id);
  session = recordOutcome(session, b.id, "demonstrou-com-apoio-verbal", 3_000);
  session = confirmOffScreenPresentation(session, c.id);
  session = recordOutcome(session, c.id, "nao-demonstrou-nesta-oportunidade", 4_000);
  session = confirmOffScreenPresentation(session, d.id);
  session = recordOutcome(session, d.id, "recusou", 5_000);
  return { session, a, b, c, d, route, active };
}

test("flag desligada por padrão; só 1/true ligam, e o deploy não liga", () => {
  for (const off of [undefined, "", "0", "false", true, 1]) assert.equal(circuitoCompartilhavelEnabled(off), false);
  assert.equal(circuitoCompartilhavelEnabled("1"), true);
  assert.equal(circuitoCompartilhavelEnabled("true"), true);
  const screen = readFileSync("client/src/features/amanda/Circuito60.tsx", "utf8");
  assert.match(screen, /circuitoCompartilhavelEnabled\(import\.meta\.env\?\.VITE_CIRCUITO_COMPARTILHAVEL\) && \(/);
  // Ligada no build de produção por decisão do titular (17/12/2026).
  assert.match(readFileSync(".github/workflows/deploy-cloudflare.yml", "utf8"), /^ {10}VITE_CIRCUITO_COMPARTILHAVEL: "1"$/m);
  const panel = readFileSync("client/src/features/amanda/Circuito60Compartilhavel.tsx", "utf8");
  assert.doesNotMatch(panel, /fetch\(|authFetch|localStorage|sessionStorage/, "nada é enviado nem guardado");
});

test("aprovação da revisão fica presa ao texto exato: registro novo invalida", () => {
  const { session, active } = sessionWithRecords();
  assert.equal(doctorReviewApprovalValid(session, null), false, "sem aprovação, nada a entregar");
  const approval = approveDoctorReview(session, "médico responsável", "2026-12-16T12:00:00Z");
  assert.equal(doctorReviewApprovalValid(session, approval), true);
  const e = active[4];
  const changed = recordOutcome(confirmOffScreenPresentation(session, e.id), e.id, "demonstrou-espontaneamente", 6_000);
  assert.equal(doctorReviewApprovalValid(changed, approval), false, "qualquer mudança exige nova aprovação");
});

test("versão família: linguagem simples, sem nota, sem diagnóstico, passa no validador", () => {
  const { session, a, b, c, d } = sessionWithRecords();
  const text = renderFamilyVersionText(session);
  assert.match(text, /O que vimos na consulta de hoje/);
  assert.match(text, new RegExp(`Fez sozinha: [^\\n]*${a.title.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`));
  assert.match(text, new RegExp(`Fez com ajuda: [^\\n]*${b.title.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")} \\(com uma dica falada\\)`));
  assert.match(text, new RegExp(`Vamos observar de novo em outro momento: [^\\n]*${c.title.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`));
  assert.match(text, new RegExp(`Preferiu não fazer hoje, e respeitamos: [^\\n]*${d.title.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`));
  assert.match(text, /não é uma avaliação completa e não dá nota/);
  assert.deepEqual(validarTextoFamilia(text), [], "o texto gerado passa no validador de textos entregues");
  assert.doesNotMatch(text, /escore|pontua|percentil|corte|não conseguiu|atraso|normal/i);
});

test("resumo para profissionais: neutro, sem conclusão, com a ressalva de ausência de registro", () => {
  const { session, c } = sessionWithRecords();
  const text = renderProfessionalSummaryText(session);
  assert.match(text, /roteiro observacional autoral não validado/);
  assert.match(text, /não dá nota e não substitui a avaliação médica/);
  assert.deepEqual(validarTextoFamilia(text), [], "o texto gerado passa no validador de textos entregues");
  assert.match(text, /Ausência de registro não é ausência de habilidade/);
  assert.match(text, new RegExp(`Não realizou nesta oportunidade: [^\\n]*${c.title.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`));
  assert.doesNotMatch(text, /escore|percentil|ponto de corte|compatível|sugestivo/i);
});

test("as palavras do gerador passam no validador em todas as faixas (títulos de estação à parte)", () => {
  for (const months of [12, 24, 36, 48, 60, 72, 108, 144]) {
    const route = buildRoute({ months });
    assert.ok(route, String(months));
    let session = createSession(route, 1_000);
    route.stations.filter((s) => s.status === "ativa" && s.domain).forEach((station, index) => {
      session = confirmOffScreenPresentation(session, station.id);
      session = recordOutcome(session, station.id, index % 2 ? "demonstrou-com-modelo-ou-gesto" : "demonstrou-espontaneamente", 2_000 + index);
    });
    // O título de uma estação pode conter termo barrado (ex.: "risco" de lápis):
    // aí o médico reescreve antes de liberar. As palavras do gerador nunca barram.
    const withoutTitles = (text: string) =>
      route.stations.reduce((acc, station) => acc.split(station.title).join("[estação]"), text);
    assert.deepEqual(validarTextoFamilia(withoutTitles(renderFamilyVersionText(session))), [], `família ${months} meses`);
    assert.deepEqual(validarTextoFamilia(withoutTitles(renderProfessionalSummaryText(session))), [], `profissionais ${months} meses`);
  }
});

test("liberação só após revisão e aprovação do texto exato; editar desfaz a aprovação; validador barra termos", () => {
  const { session } = sessionWithRecords();
  let doc = criarDocumento("pos", renderFamilyVersionText(session), "médico", "t0");
  assert.equal(podeCopiar(doc), false);
  assert.throws(() => liberarDocumento(doc, "médico", "t1"));
  doc = enviarParaRevisao(doc, "médico", "t1");
  doc = aprovarDocumento(doc, "médico", "t2");
  assert.equal(podeCopiar(doc), true);
  const edited = editarDocumento(doc, `${doc.texto}\nNota extra.`, "médico", "t3");
  assert.equal(edited.estado, "rascunho");
  assert.equal(podeCopiar(edited), false, "editar invalida a aprovação");
  doc = liberarDocumento(doc, "médico", "t4");
  assert.equal(doc.estado, "liberado");
  let barred = criarDocumento("pos", "Resultado compatível com autismo, nível 2.", "médico", "t0");
  barred = aprovarDocumento(enviarParaRevisao(barred, "médico", "t1"), "médico", "t2");
  assert.ok(validarTextoFamilia(barred.texto).length > 0);
  assert.throws(() => liberarDocumento(barred, "médico", "t3"), /barrado/);
});
