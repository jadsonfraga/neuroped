/**
 * Etapa I — plano de queda: a recepção imprime a lista do dia em papel.
 *
 * Cobre a função pura `buildReceptionDaySheet` (ordem, recorte exato do dia,
 * canceladas à parte, aviso de lista incompleta, aviso LGPD, nenhum dado
 * financeiro ou e-mail) e o contrato estático do botão na Recepção do dia
 * (impressão sem fac-símile de assinatura, desabilitada sem dados válidos).
 *
 * Rodar: node --import tsx tests/unit/agenda-contingency-sheet.test.ts
 * Só dados fictícios.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import type { Appointment } from "../../shared/operations";
import { buildReceptionDaySheet } from "../../client/src/lib/agendaReception";

function appt(partial: Partial<Appointment> & Pick<Appointment, "id" | "startsAtLocal" | "status">): Appointment {
  return {
    providerUserId: "prov-ficticio",
    serviceId: "srv-ficticio",
    patientId: null,
    endsAtLocal: partial.startsAtLocal,
    timezone: "America/Recife",
    source: "professional",
    guardianName: null,
    guardianEmail: "responsavel.ficticio@example.invalid",
    guardianPhone: null,
    patientName: null,
    amountCents: 45678,
    paymentStatus: "pending",
    paymentMethod: "pix",
    checkedInAt: null,
    completedAt: null,
    cancelledAt: null,
    cancelReason: "motivo ficticio interno",
    createdAt: "2026-12-01T10:00:00.000Z",
    updatedAt: "2026-12-01T10:00:00.000Z",
    ...partial,
  };
}

const DATE = "2026-12-14";
const appointments: Appointment[] = [
  appt({ id: "b", startsAtLocal: `${DATE}T10:30`, status: "confirmed", patientName: "Criança Fictícia Beta", guardianName: "Responsável Beta", guardianPhone: "(87) 90000-0002", serviceName: "Retorno" }),
  appt({ id: "a", startsAtLocal: `${DATE}T08:00`, status: "requested", patientName: "Criança Fictícia Alfa", serviceName: "Primeira consulta", serviceModality: "remote" }),
  appt({ id: "c", startsAtLocal: `${DATE}T09:00`, status: "cancelled", patientName: "Criança Fictícia Gama", serviceName: "Retorno" }),
  appt({ id: "x", startsAtLocal: "2026-12-15T08:00", status: "confirmed", patientName: "Outro Dia Fictício" }),
  appt({ id: "d", startsAtLocal: `${DATE}T11:00`, status: "checked_in", patientName: null, serviceName: undefined }),
];

const sheet = buildReceptionDaySheet(appointments, DATE, { agendaOf: " na agenda de Profissional Fictício", generatedAtLocal: `${DATE}T07:45`, truncated: false });

// Cabeçalho, contagem e aviso de uso restrito.
assert.match(sheet.title, /^Agenda do dia 14\/12\/2026/);
assert.match(sheet.text, /Agenda do dia 14\/12\/2026 na agenda de Profissional Fictício/);
assert.match(sheet.text, /Gerada em 14\/12\/2026 às 07:45/);
assert.match(sheet.text, /3 consulta\(s\) ativa\(s\); 1 cancelada\(s\)\./);
assert.match(sheet.text, /dados pessoais/i, "aviso LGPD na folha");
assert.match(sheet.text, /fragment/i, "orienta o descarte seguro");

// Ordem por horário, outro dia fora, canceladas separadas no fim.
const lines = sheet.text.split("\n");
const idx = (needle: string) => lines.findIndex((line) => line.includes(needle));
assert.ok(idx("08:00") < idx("10:30") && idx("10:30") < idx("11:00"), "ordem por horário");
assert.equal(idx("Outro Dia Fictício"), -1, "consulta de outro dia não entra");
assert.ok(idx("Canceladas") > idx("11:00") && idx("Criança Fictícia Gama") > idx("Canceladas"), "canceladas listadas à parte");
assert.match(lines[idx("08:00")], /Criança Fictícia Alfa · Primeira consulta \(remota\) · situação: solicitada/);
assert.match(lines[idx("10:30")], /Criança Fictícia Beta · Retorno · situação: confirmada/);
assert.match(sheet.text, /Responsável Beta · \(87\) 90000-0002/);
assert.match(lines[idx("11:00")], /Paciente não informado · Serviço · situação: check-in/);
// Espaço para anotar à mão durante a queda.
assert.match(sheet.text, /\[ \] chegou ____:____\s+\[ \] atendido\s+\[ \] faltou/);

// Nunca leva financeiro, e-mail ou motivo interno de cancelamento.
assert.doesNotMatch(sheet.text, /456|R\$|pix|pending|@example|motivo ficticio/i);

// Lista incompleta é dita na folha, nunca omitida em silêncio.
const truncated = buildReceptionDaySheet(appointments, DATE, { agendaOf: "", generatedAtLocal: `${DATE}T07:45`, truncated: true });
assert.match(truncated.text, /ATENÇÃO: esta folha pode estar incompleta/);
assert.match(sheet.text, /ATENÇÃO: esta folha pode estar incompleta/, "item de outro dia na carga é inconsistência avisada, não descarte silencioso");

// Dia vazio continua imprimível e honesto.
const empty = buildReceptionDaySheet([], DATE, { agendaOf: "", generatedAtLocal: `${DATE}T07:45`, truncated: false });
assert.match(empty.text, /Nenhuma consulta marcada neste dia\./);

// Contrato do botão: impressão sem fac-símile de assinatura e só com dados válidos.
const panel = readFileSync("client/src/components/AgendaReceptionDay.tsx", "utf8");
assert.match(panel, /data-testid="reception-print"/);
assert.match(panel, /printPlainTextDocument\(\{[^}]*includeOwnerFacsimile: false/, "lista do dia não leva assinatura");
assert.match(panel, /disabled=\{!data\}/, "sem dados válidos não imprime folha vazia enganosa");

// Procedimento escrito para a recepção existe e aponta para a folha.
const procedure = readFileSync("docs/operacao/CONTINGENCIA_RECEPCAO.md", "utf8");
assert.match(procedure, /Imprimir lista do dia/);
assert.match(procedure, /só a recepção marca/i);

console.log("agenda-contingency-sheet: folha do dia ordenada, sem financeiro, aviso LGPD e de lista incompleta, impressão sem assinatura OK");

// Carga inválida não vira folha vazia oficial: item com horário ilegível ou de
// outro dia sai da lista, mas a folha avisa que pode estar incompleta.
const invalidLoad = buildReceptionDaySheet(
  [appt({ id: "z", startsAtLocal: "horario-ilegivel", status: "confirmed", patientName: "Criança Fictícia Zeta" })],
  DATE, { agendaOf: "", generatedAtLocal: `${DATE}T07:45`, truncated: false },
);
assert.match(invalidLoad.text, /ATENÇÃO: esta folha pode estar incompleta/);
assert.doesNotMatch(invalidLoad.text, /Criança Fictícia Zeta/);

// Última leitura sem horário confiável também é dita, nunca fingida atual.
const unknownRead = buildReceptionDaySheet([], DATE, { agendaOf: "", generatedAtLocal: "sem-horario", truncated: false });
assert.match(unknownRead.text, /ATENÇÃO: esta folha pode estar incompleta/);
assert.doesNotMatch(unknownRead.text, /Gerada em sem-horario/);

// Carga limpa do dia não ganha aviso falso.
const clean = buildReceptionDaySheet(
  [appt({ id: "a", startsAtLocal: `${DATE}T08:00`, status: "confirmed", patientName: "Criança Fictícia Alfa" })],
  DATE, { agendaOf: "", generatedAtLocal: `${DATE}T07:45`, truncated: false },
);
assert.doesNotMatch(clean.text, /ATENÇÃO: esta folha pode estar incompleta/);

// Uma leitura válida anterior pode ser usada em contingência, mas não como
// confirmação de que o dia continua igual após uma atualização que falhou.
const staleOptions = { agendaOf: "", generatedAtLocal: `${DATE}T07:45`, truncated: false, staleRead: true };
const stale = buildReceptionDaySheet([appointments[0]], DATE, staleOptions);
assert.match(stale.text, /última leitura disponível, sem confirmação de atualização/i);
assert.match(stale.text, /07:45/);
assert.match(stale.text, /Criança Fictícia Beta/);
const staleEmpty = buildReceptionDaySheet([], DATE, staleOptions);
assert.match(staleEmpty.text, /Nenhuma consulta constava na última leitura\./);
assert.doesNotMatch(staleEmpty.text, /Nenhuma consulta marcada neste dia\./);
assert.doesNotMatch(clean.text, /sem confirmação de atualização/i);
assert.match(panel, /buildReceptionDaySheet\([^;]*staleRead: day\.isError/, "a impressão envia o estado de desatualização do painel");
assert.match(procedure, /não presuma que a ação falhou ou foi gravada/i);
