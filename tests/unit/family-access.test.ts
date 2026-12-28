// Login da família (6 meses): regras puras. Dados 100% fictícios.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  FAMILY_ACCESS_MESSAGES,
  FAMILY_ACCESS_VALIDITY_MONTHS,
  addMonthsToDay,
  ageBandFor,
  buildFamilyReminderText,
  dueFamilyReminders,
  familyAccessExpiresAt,
  familyAccessState,
  familySessionExpiresAt,
  filterNovidadesForFamily,
  generateFamilyAccessCode,
  generateFamilyLogin,
  isValidDay,
  validateFamilyDiaryEntry,
  validateFamilyMessage,
  validateFamilyUpload,
} from "../../shared/family-access";

const fixedBytes = (seed: number) => (n: number) =>
  Uint8Array.from({ length: n }, (_, i) => (seed + i * 37) % 256);

describe("validade de 6 meses a partir da consulta", () => {
  it("a constante é 6 meses", () => {
    assert.equal(FAMILY_ACCESS_VALIDITY_MONTHS, 6);
  });
  it("soma meses de calendário com clamp de dia", () => {
    assert.equal(addMonthsToDay("2026-01-15", 6), "2026-07-15");
    assert.equal(addMonthsToDay("2026-08-31", 6), "2027-02-28");
    assert.equal(addMonthsToDay("2026-12-20", 6), "2027-06-20");
    assert.equal(addMonthsToDay("2025-08-29", 6), "2026-02-28");
  });
  it("expira no fim do dia exato 6 meses depois da consulta (horário de Brasília)", () => {
    assert.equal(
      familyAccessExpiresAt("2026-01-15"),
      "2026-07-15T23:59:59.999-03:00",
    );
    assert.equal(
      familyAccessExpiresAt("2026-08-31"),
      "2027-02-28T23:59:59.999-03:00",
    );
  });
  it("rejeita data de consulta inválida", () => {
    assert.equal(isValidDay("2026-02-31"), false);
    assert.equal(isValidDay("15/01/2026"), false);
    assert.equal(familyAccessExpiresAt("2026-02-31"), null);
    assert.equal(familyAccessExpiresAt(""), null);
  });
  it("fronteira: no instante da expiração já está expirado; 1 ms antes, ativo", () => {
    const cred = {
      status: "active" as const,
      expiresAt: "2026-07-15T23:59:59.999-03:00",
    };
    assert.equal(
      familyAccessState(cred, new Date("2026-07-15T23:59:59.998-03:00")),
      "active",
    );
    assert.equal(
      familyAccessState(cred, new Date("2026-07-15T23:59:59.999-03:00")),
      "expired",
    );
    assert.equal(
      familyAccessState(cred, new Date("2026-07-16T00:00:00.000-03:00")),
      "expired",
    );
  });
  it("revogado vence qualquer data", () => {
    assert.equal(
      familyAccessState(
        { status: "revoked", expiresAt: "2999-01-01T00:00:00.000Z" },
        new Date("2026-01-01T00:00:00Z"),
      ),
      "revoked",
    );
  });
  it("sessão nunca passa da expiração da credencial nem de 12 h", () => {
    const now = new Date("2026-07-15T20:00:00.000-03:00");
    assert.equal(
      familySessionExpiresAt("2026-07-15T23:59:59.999-03:00", now),
      "2026-07-15T23:59:59.999-03:00",
    );
    assert.equal(
      Date.parse(
        familySessionExpiresAt(
          "2027-01-15T23:59:59.999-03:00",
          new Date("2026-07-15T00:00:00.000-03:00"),
        ),
      ),
      Date.parse("2026-07-15T12:00:00.000-03:00"),
    );
  });
  it("mensagens de encerramento são claras e em pt-BR", () => {
    assert.match(FAMILY_ACCESS_MESSAGES.expired, /encerrou|expirou/i);
    assert.match(FAMILY_ACCESS_MESSAGES.expired, /recepção/i);
    assert.match(FAMILY_ACCESS_MESSAGES.revoked, /cancelado/i);
  });
});

describe("geração de login e código", () => {
  it("login tem prefixo e é estável para a mesma fonte de aleatoriedade", () => {
    const login = generateFamilyLogin(fixedBytes(7));
    assert.match(login, /^familia-[a-z0-9]{8}$/);
    assert.equal(generateFamilyLogin(fixedBytes(7)), login);
    assert.notEqual(generateFamilyLogin(fixedBytes(99)), login);
  });
  it("código tem formato legível XXXX-XXXX e varia com a aleatoriedade", () => {
    const code = generateFamilyAccessCode(fixedBytes(3));
    assert.match(code, /^[A-Z0-9]{4}-[A-Z0-9]{4}$/);
    assert.notEqual(generateFamilyAccessCode(fixedBytes(50)), code);
  });
});

describe("lembretes de retorno (30 e 7 dias antes)", () => {
  const cred = {
    status: "active" as const,
    expiresAt: "2026-07-15T23:59:59.999-03:00",
    reminder30SentAt: null as string | null,
    reminder7SentAt: null as string | null,
  };
  it("não dispara antes da janela de 30 dias", () => {
    assert.deepEqual(
      dueFamilyReminders(cred, new Date("2026-06-14T12:00:00.000-03:00")),
      [],
    );
    assert.deepEqual(
      dueFamilyReminders(cred, new Date("2026-01-20T12:00:00.000-03:00")),
      [],
    );
  });
  it("dispara o de 30 dias dentro da janela de 30", () => {
    assert.deepEqual(
      dueFamilyReminders(cred, new Date("2026-06-15T23:59:59.999-03:00")),
      ["retorno_30"],
    );
    assert.deepEqual(
      dueFamilyReminders(cred, new Date("2026-06-20T12:00:00.000-03:00")),
      ["retorno_30"],
    );
  });
  it("na janela de 7 dias dispara só o de 7 (o de 30 não repete)", () => {
    assert.deepEqual(
      dueFamilyReminders(cred, new Date("2026-07-09T12:00:00.000-03:00")),
      ["retorno_7"],
    );
    assert.deepEqual(
      dueFamilyReminders(cred, new Date("2026-07-15T12:00:00.000-03:00")),
      ["retorno_7"],
    );
  });
  it("não repete lembrete já enviado", () => {
    assert.deepEqual(
      dueFamilyReminders(
        { ...cred, reminder30SentAt: "2026-06-16T10:00:00.000Z" },
        new Date("2026-06-20T12:00:00.000-03:00"),
      ),
      [],
    );
    assert.deepEqual(
      dueFamilyReminders(
        { ...cred, reminder7SentAt: "2026-07-09T10:00:00.000Z" },
        new Date("2026-07-10T12:00:00.000-03:00"),
      ),
      [],
    );
  });
  it("não dispara para credencial revogada nem expirada (novo ciclo encerra os lembretes)", () => {
    assert.deepEqual(
      dueFamilyReminders(
        { ...cred, status: "revoked" },
        new Date("2026-06-20T12:00:00.000-03:00"),
      ),
      [],
    );
    assert.deepEqual(
      dueFamilyReminders(cred, new Date("2026-07-16T00:00:00.000-03:00")),
      [],
    );
  });
  it("texto do lembrete manda falar com a recepção pelo WhatsApp e NÃO oferece agendamento no app", () => {
    const text = buildFamilyReminderText("retorno_30", {
      clinicName: "Clínica Fictícia",
      receptionWhatsappDisplay: "(00) 90000-0000",
      expiresAt: cred.expiresAt,
    });
    assert.match(text, /recepção/i);
    assert.match(text, /WhatsApp/);
    assert.match(text, /\(00\) 90000-0000/);
    assert.doesNotMatch(
      text,
      /agende (aqui|no aplicativo|nesta tela)|marque (aqui|no aplicativo)/i,
    );
    assert.match(text, /15\/07\/2026/);
  });
  it("lembrete pode citar pendências (formulário e relatório da escola) sem mudar a cadência", () => {
    const text = buildFamilyReminderText("retorno_7", {
      clinicName: "Clínica Fictícia",
      receptionWhatsappDisplay: "(00) 90000-0000",
      expiresAt: cred.expiresAt,
      pendingForms: 2,
      missingSchoolReport: true,
    });
    assert.match(text, /2 questionários?/i);
    assert.match(text, /relatório da escola/i);
  });
});

describe("mensagens da área de contato", () => {
  it("aceita texto normal e corta espaços", () => {
    const r = validateFamilyMessage(
      "  Olá, segue uma dúvida sobre o retorno.  ",
    );
    assert.equal(r.ok, true);
    if (r.ok)
      assert.equal(r.value.body, "Olá, segue uma dúvida sobre o retorno.");
  });
  it("recusa vazio e texto gigante", () => {
    assert.equal(validateFamilyMessage("   ").ok, false);
    assert.equal(validateFamilyMessage("a".repeat(2001)).ok, false);
    assert.equal(validateFamilyMessage(null).ok, false);
  });
});

describe("diário entre consultas", () => {
  const base = {
    entryDate: "2026-03-10",
    medicationName: "Medicamento Fictício",
    doseText: "1 comprimido",
    takenAt: "08:00",
    medicationTaken: true,
    sleepNotes: "Dormiu a noite toda.",
    behaviorNotes: "Dia tranquilo na escola.",
  };
  it("aceita registro completo", () => {
    const r = validateFamilyDiaryEntry(base);
    assert.equal(r.ok, true);
    if (r.ok) assert.equal(r.value.entryDate, "2026-03-10");
  });
  it("aceita registro só de sono ou só de comportamento", () => {
    assert.equal(
      validateFamilyDiaryEntry({
        entryDate: "2026-03-10",
        sleepNotes: "Acordou 2 vezes.",
      }).ok,
      true,
    );
    assert.equal(
      validateFamilyDiaryEntry({
        entryDate: "2026-03-10",
        behaviorNotes: "Crise breve à tarde.",
      }).ok,
      true,
    );
  });
  it("recusa data inválida, data futura e registro vazio", () => {
    assert.equal(
      validateFamilyDiaryEntry({ ...base, entryDate: "2026-02-31" }).ok,
      false,
    );
    assert.equal(
      validateFamilyDiaryEntry({ entryDate: "2026-03-10" }).ok,
      false,
    );
    assert.equal(
      validateFamilyDiaryEntry(
        { ...base, entryDate: "2999-01-01" },
        new Date("2026-03-10T12:00:00Z"),
      ).ok,
      false,
    );
  });
  it("medicação exige nome quando há dose/horário/tomou", () => {
    assert.equal(
      validateFamilyDiaryEntry({
        entryDate: "2026-03-10",
        medicationTaken: false,
      }).ok,
      false,
    );
    assert.equal(
      validateFamilyDiaryEntry({
        entryDate: "2026-03-10",
        medicationTaken: false,
        medicationName: "Medicamento Fictício",
      }).ok,
      true,
    );
  });
});

describe("envio de arquivos pela família", () => {
  const ok = {
    kind: "exame",
    fileName: "hemograma.pdf",
    mimeType: "application/pdf",
    sizeBytes: 500_000,
  };
  it("aceita exame em PDF e relatório da escola em imagem", () => {
    assert.equal(validateFamilyUpload(ok).ok, true);
    assert.equal(
      validateFamilyUpload({
        kind: "relatorio-escola",
        fileName: "farol.jpg",
        mimeType: "image/jpeg",
        sizeBytes: 900_000,
      }).ok,
      true,
    );
    assert.equal(
      validateFamilyUpload({
        kind: "relatorio-escola",
        fileName: "farol.png",
        mimeType: "image/png",
        sizeBytes: 900_000,
      }).ok,
      true,
    );
  });
  it("recusa tipo executável, tamanho acima do teto e kind desconhecido", () => {
    assert.equal(
      validateFamilyUpload({
        ...ok,
        fileName: "x.exe",
        mimeType: "application/x-msdownload",
      }).ok,
      false,
    );
    assert.equal(
      validateFamilyUpload({ ...ok, sizeBytes: 10 * 1024 * 1024 + 1 }).ok,
      false,
    );
    assert.equal(validateFamilyUpload({ ...ok, kind: "outro" }).ok, false);
    assert.equal(
      validateFamilyUpload({ ...ok, fileName: "../segredo.pdf" }).ok,
      false,
    );
  });
});

describe("novidades filtradas para a família", () => {
  it("faixa etária pela data de nascimento", () => {
    const now = new Date("2026-06-01T12:00:00.000-03:00");
    assert.equal(ageBandFor("2025-09-01", now), "0-1");
    assert.equal(ageBandFor("2022-05-01", now), "4-5");
    assert.equal(ageBandFor("2016-01-01", now), "10-13");
    assert.equal(ageBandFor("2000-01-01", now), "18+");
    assert.equal(ageBandFor("invalida", now), null);
  });
  it("fail-closed: item sem faixasEtarias nunca aparece para a família", () => {
    const items = [
      { id: "1", titulo: "Sem tags" },
      { id: "2", titulo: "Para 4-5", faixasEtarias: ["4-5"] },
      { id: "3", titulo: "Para adolescentes", faixasEtarias: ["14-17"] },
      { id: "4", titulo: "Faixa vazia", faixasEtarias: [] as string[] },
    ];
    const out = filterNovidadesForFamily(items, {
      ageBand: "4-5",
      themes: [],
    });
    assert.deepEqual(
      out.map((i) => i.id),
      ["2"],
    );
  });
  it("duas faixas diferentes veem subconjuntos diferentes e coerentes", () => {
    const items = [
      { id: "bebe", titulo: "Bebês", faixasEtarias: ["0-1"] },
      { id: "pre", titulo: "Pré-escola", faixasEtarias: ["4-5"] },
      { id: "amplo", titulo: "Pré e adolescência", faixasEtarias: ["4-5", "14-17"] },
      { id: "sem", titulo: "Sem marcação de idade" },
    ];
    const paraBebe = filterNovidadesForFamily(items, {
      ageBand: "0-1",
      themes: [],
    }).map((i) => i.id);
    const paraPre = filterNovidadesForFamily(items, {
      ageBand: "4-5",
      themes: [],
    }).map((i) => i.id);
    const paraTeen = filterNovidadesForFamily(items, {
      ageBand: "14-17",
      themes: [],
    }).map((i) => i.id);
    assert.deepEqual(paraBebe, ["bebe"]);
    assert.deepEqual(paraPre, ["pre", "amplo"]);
    assert.deepEqual(paraTeen, ["amplo"]);
    // O item sem marcação não aparece em nenhuma faixa.
    for (const lista of [paraBebe, paraPre, paraTeen]) {
      assert.ok(!lista.includes("sem"));
    }
  });
  it("sem faixa da criança, nada é exibido (fail-closed)", () => {
    const items = [{ id: "1", titulo: "x", faixasEtarias: ["14-17"] }];
    assert.deepEqual(
      filterNovidadesForFamily(items, { ageBand: null, themes: [] }),
      [],
    );
  });
  it("temas seguem neutros: sem filtro de temas, a faixa decide; com filtro, exige interseção", () => {
    const items = [
      {
        id: "1",
        titulo: "Tema sono 4-5",
        faixasEtarias: ["4-5"],
        temas: ["sono"],
      },
    ];
    // A família não tem fonte de temas (themes: []): a faixa compatível basta.
    assert.equal(
      filterNovidadesForFamily(items, { ageBand: "4-5", themes: [] }).length,
      1,
    );
    // Se um filtro de temas real for informado, a interseção é exigida.
    assert.equal(
      filterNovidadesForFamily(items, {
        ageBand: "4-5",
        themes: ["linguagem"],
      }).length,
      0,
    );
    assert.equal(
      filterNovidadesForFamily(items, {
        ageBand: "4-5",
        themes: ["sono"],
      }).length,
      1,
    );
  });
});
