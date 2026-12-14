/**
 * Meu dia por perfil + resumo de 1 tela — funções puras, só dados sintéticos.
 * Rodar: node --import tsx tests/unit/meu-dia.test.ts
 */
import assert from "node:assert/strict";
import { buildMeuDia, buildResumoUmaTela, meuDiaEnabled, perfilDoPapel } from "../../client/src/lib/meuDia";
import type { Appointment, WaitlistEntry } from "../../shared/operations";

const appt = (id: string, time: string, status: Appointment["status"], extra: Partial<Appointment> = {}): Appointment => ({
  id, providerUserId: "medico-1", serviceId: "svc-1", patientId: `pac-${id}`,
  startsAtLocal: `2026-12-14T${time}`, endsAtLocal: `2026-12-14T${time}`, timezone: "America/Recife",
  status, source: "professional", guardianName: null, guardianEmail: null, guardianPhone: null,
  patientName: `Criança Sintética ${id}`, amountCents: null, paymentStatus: "pending",
  paymentMethod: null, checkedInAt: null, completedAt: null, cancelledAt: null,
  cancelReason: null, createdAt: "2026-12-01T00:00:00Z", updatedAt: "2026-12-01T00:00:00Z", ...extra,
});
const wait = (id: string, status: WaitlistEntry["status"]): WaitlistEntry => ({
  id, providerUserId: "medico-1", serviceId: "svc-1", preferredDate: null, status,
  guardianName: null, guardianEmail: null, guardianPhone: null, patientName: `Espera Sintética ${id}`,
  createdAt: "2026-12-01T00:00:00Z", updatedAt: "2026-12-01T00:00:00Z",
});

const hoje = [
  appt("a", "08:00", "completed"),
  appt("b", "09:00", "in_care"),
  appt("c", "10:00", "checked_in"),
  appt("d", "11:00", "confirmed"),
  appt("e", "12:00", "requested"),
  appt("f", "13:00", "no_show"),
  appt("g", "14:00", "cancelled"),
  appt("h", "09:30", "confirmed", { startsAtLocal: "2026-12-15T09:30" }), // outro dia: fora
];
const espera = [wait("w1", "waiting"), wait("w2", "offered"), wait("w3", "closed")];
const sinais = {
  preConsultaFeitaIds: new Set(["c", "d"]),
  circuitoAgoraIds: new Set(["c"]),
  aguardandoRevisaoIds: new Set(["a", "b"]),
};

// Médico: hoje, pré feita, circuito agora, aguardando revisão — sem financeiro.
const medico = buildMeuDia({ perfil: "medico", date: "2026-12-14", nowLocal: "2026-12-14T09:30", appointments: hoje, waitlist: espera, sinais });
assert.equal(medico.perfil, "medico");
assert.equal(medico.hoje.length, 7, "só o dia pedido");
assert.deepEqual(medico.preConsultaFeita.map((i) => i.appointment.id), ["c", "d"]);
assert.deepEqual(medico.circuitoAgora.map((i) => i.appointment.id), ["c"]);
assert.deepEqual(medico.aguardandoRevisao.map((i) => i.appointment.id), ["a", "b"]);
assert.equal(medico.proxima?.appointment.id, "c", "próxima é quem já chegou");
assert.ok(!JSON.stringify(medico).includes("amountCents"), "sem dado financeiro no painel");

// Recepção: confirmações pendentes, chegadas, faltas, lista de espera ativa.
const recepcao = buildMeuDia({ perfil: "recepcao", date: "2026-12-14", nowLocal: "2026-12-14T09:30", appointments: hoje, waitlist: espera, sinais });
assert.deepEqual(recepcao.confirmacoesPendentes.map((i) => i.appointment.id), ["e"]);
assert.deepEqual(recepcao.chegadas.map((i) => i.appointment.id), ["c"]);
assert.deepEqual(recepcao.faltas.map((i) => i.appointment.id), ["f"]);
assert.equal(recepcao.listaEsperaAtiva.length, 2, "waiting+offered, closed fora");
assert.equal(recepcao.aguardandoRevisao.length, 0, "recepção não vê fila clínica de revisão");
assert.equal(recepcao.circuitoAgora.length, 0, "recepção não vê circuito");

// Assistente: próxima criança é o foco; sem revisão/financeiro.
const assistente = buildMeuDia({ perfil: "assistente", date: "2026-12-14", nowLocal: "2026-12-14T09:30", appointments: hoje, waitlist: espera, sinais });
assert.equal(assistente.proxima?.appointment.id, "c");
assert.equal(assistente.aguardandoRevisao.length, 0);
assert.equal(assistente.listaEsperaAtiva.length, 0, "assistente não opera lista de espera");

// Papel da clínica → perfil do painel; papel desconhecido não ganha painel clínico.
assert.equal(perfilDoPapel("owner"), "medico");
assert.equal(perfilDoPapel("professional"), "medico");
assert.equal(perfilDoPapel("assistant"), "assistente");
assert.equal(perfilDoPapel("clinic_admin"), "recepcao");
assert.equal(perfilDoPapel("financial"), "recepcao");
assert.equal(perfilDoPapel("visitor"), null);
assert.equal(perfilDoPapel(null), null);

// Flag desligada por padrão.
assert.equal(meuDiaEnabled(undefined), false);
assert.equal(meuDiaEnabled("0"), false);
assert.equal(meuDiaEnabled("1"), true);

// Resumo 1 tela: só registrado, lacuna declarada, sem inferência nova.
const resumo = buildResumoUmaTela({
  pacienteNome: "Criança Sintética c",
  motivo: "Retorno de acompanhamento",
  ultimaConduta: null,
  medicacaoRegistrada: "Medicação registrada em prontuário (texto sintético)",
  evolucaoAnterior: "parcial",
  perguntasPendentes: ["Como está o sono?"],
  observacaoAssistenteHoje: null,
});
const texto = resumo.linhas.map((l) => `${l.rotulo}: ${l.valor}`).join("\n");
assert.match(texto, /Motivo: Retorno/);
assert.match(texto, /Última conduta: Não registrado/);
assert.match(texto, /Evolução anterior \(registrada pelo médico\): parcial/);
assert.match(texto, /Observação da assistente hoje: Não registrado/);
assert.equal(resumo.lacunas.length, 2);
assert.doesNotMatch(texto, /diagnóstico de|prescrevo|recomendo iniciar/i, "resumo não conclui nem prescreve");

console.log("meu-dia: perfis, filas, isolamento de papel, flag e resumo sem inferência OK");
