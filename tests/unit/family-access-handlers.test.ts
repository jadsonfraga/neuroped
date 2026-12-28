// Login da família (6 meses): handlers reais contra SQLite real (fixture
// multiclínica). Dados 100% fictícios. Prova geração na consulta, expiração,
// regeneração, revogação, isolamento entre famílias e entre clínicas,
// mensagens, diário, envios, documentos, lembretes e gráfico.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { fixture, ALFA, BETA } from "./_multiclinic-fixture";
import { encryptClinicalJson } from "../../functions/api/tenant/_crypto";
import {
  onRequestGet as staffGet,
  onRequestPatch as staffPatch,
  onRequestPost as staffPost,
} from "../../functions/api/live/family-access/index";
import {
  onRequestGet as familyGet,
  onRequestPost as familyPost,
} from "../../functions/api/public-family-access";

type Handler = (c: never) => Promise<Response>;

function fam(
  handler: Handler,
  env: unknown,
  path: string,
  method = "GET",
  body?: unknown,
  token?: string,
) {
  const context = {
    request: new Request(new URL(path, "https://neuroped.test"), {
      method,
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Family ${token}` } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    }),
    env,
    data: {},
    params: {},
    waitUntil: () => undefined,
    next: async () => new Response("next", { status: 500 }),
  };
  return handler(context as never);
}

async function generate(
  f: Awaited<ReturnType<typeof fixture>>,
  patientId = "paciente-alfa",
  consultationDate = "2026-12-10",
  user = "owner-a",
  clinic = ALFA,
) {
  const res = await f.call(
    user,
    staffPost as Handler,
    "/api/live/family-access",
    "POST",
    { clinicId: clinic, patientId, consultationDate },
    clinic,
  );
  assert.equal(res.status, 201, await res.clone().text());
  return res.json();
}

async function login(
  f: Awaited<ReturnType<typeof fixture>>,
  loginValue: string,
  code: string,
) {
  const res = await fam(
    familyPost as Handler,
    f.env,
    "/api/public-family-access",
    "POST",
    { login: loginValue, code },
  );
  return res;
}

describe("geração na consulta e login", () => {
  it("gera login+código, guarda só o hash e a validade é consulta + 6 meses", async () => {
    const f = await fixture();
    const created = await generate(f);
    assert.match(created.login, /^familia-[a-z0-9]{8}$/);
    assert.match(created.code, /^[A-Z0-9]{4}-[A-Z0-9]{4}$/);
    assert.equal(created.expiresAt, "2027-06-10T23:59:59.999-03:00");
    const row = f.raw
      .prepare(
        "SELECT code_hash, login FROM family_access_credentials WHERE id = ?",
      )
      .get(created.id) as { code_hash: string; login: string };
    assert.notEqual(row.code_hash, created.code);
    assert.equal(row.code_hash.includes(created.code.replace("-", "")), false);
    assert.equal(JSON.stringify(row).includes(created.code), false);
    const ok = await login(f, created.login, created.code);
    assert.equal(ok.status, 200);
    const session = await ok.json();
    assert.ok(session.sessionToken.includes("."));
    assert.equal(session.accessExpiresAt, created.expiresAt);
  });

  it("código errado não entra (401) e assistente sem clinical.write não gera (403)", async () => {
    const f = await fixture();
    const created = await generate(f);
    const wrong = await login(f, created.login, "XXXX-9999");
    assert.equal(wrong.status, 401);
    const denied = await f.call(
      "sec-a",
      staffPost as Handler,
      "/api/live/family-access",
      "POST",
      {
        clinicId: ALFA,
        patientId: "paciente-alfa",
        consultationDate: "2026-12-10",
      },
      ALFA,
    );
    assert.equal(denied.status, 403);
  });

  it("equipe de outra clínica não gera nem vê (isolamento de tenant)", async () => {
    const f = await fixture();
    const denied = await f.call(
      "prof-b",
      staffPost as Handler,
      "/api/live/family-access",
      "POST",
      {
        clinicId: ALFA,
        patientId: "paciente-alfa",
        consultationDate: "2026-12-10",
      },
      BETA,
    );
    assert.equal(denied.status, 403);
    const crossPatient = await f.call(
      "prof-b",
      staffPost as Handler,
      "/api/live/family-access",
      "POST",
      {
        clinicId: BETA,
        patientId: "paciente-alfa",
        consultationDate: "2026-12-10",
      },
      BETA,
    );
    assert.equal(crossPatient.status, 404);
  });
});

describe("expiração, regeneração e revogação encerram tudo", () => {
  it("consulta antiga (validade vencida) não faz login: 410 com mensagem clara", async () => {
    const f = await fixture();
    const created = await generate(f, "paciente-alfa", "2025-01-10");
    const res = await login(f, created.login, created.code);
    assert.equal(res.status, 410);
    assert.equal((await res.json()).code, "FAMILY_ACCESS_EXPIRED");
  });

  it("sessão aberta morre quando a credencial expira: ler e escrever dão 410", async () => {
    const f = await fixture();
    const created = await generate(f);
    const session = await (await login(f, created.login, created.code)).json();
    f.raw
      .prepare(
        "UPDATE family_access_credentials SET expires_at = '2020-01-01T00:00:00.000Z' WHERE id = ?",
      )
      .run(created.id);
    const read = await fam(
      familyGet as Handler,
      f.env,
      "/api/public-family-access?view=messages",
      "GET",
      undefined,
      session.sessionToken,
    );
    assert.equal(read.status, 410);
    const write = await fam(
      familyPost as Handler,
      f.env,
      "/api/public-family-access?view=messages",
      "POST",
      { body: "Olá" },
      session.sessionToken,
    );
    assert.equal(write.status, 410);
    const diary = await fam(
      familyPost as Handler,
      f.env,
      "/api/public-family-access?view=diary",
      "POST",
      { entryDate: "2026-12-10", sleepNotes: "Dormiu bem." },
      session.sessionToken,
    );
    assert.equal(diary.status, 410);
    const upload = await fam(
      familyPost as Handler,
      f.env,
      "/api/public-family-access?view=uploads",
      "POST",
      {
        kind: "exame",
        fileName: "e.pdf",
        mimeType: "application/pdf",
        contentBase64: "QUJD",
      },
      session.sessionToken,
    );
    assert.equal(upload.status, 410);
    const chart = await fam(
      familyGet as Handler,
      f.env,
      "/api/public-family-access?view=evolution",
      "GET",
      undefined,
      session.sessionToken,
    );
    assert.equal(chart.status, 410);
  });

  it("regenerar invalida o código antigo e a sessão antiga; o novo ciclo vale 6 meses da nova consulta", async () => {
    const f = await fixture();
    const first = await generate(f, "paciente-alfa", "2026-12-10");
    const oldSession = await (await login(f, first.login, first.code)).json();
    const second = await generate(f, "paciente-alfa", "2026-12-17");
    assert.equal(second.replaced, true);
    assert.equal(second.expiresAt, "2027-06-17T23:59:59.999-03:00");
    const oldLogin = await login(f, first.login, first.code);
    assert.equal(oldLogin.status, 410);
    assert.equal((await oldLogin.json()).code, "FAMILY_ACCESS_REVOKED");
    const oldRead = await fam(
      familyGet as Handler,
      f.env,
      "/api/public-family-access?view=area",
      "GET",
      undefined,
      oldSession.sessionToken,
    );
    assert.equal(oldRead.status, 410);
    assert.equal((await login(f, second.login, second.code)).status, 200);
  });

  it("revogar encerra o acesso na hora (login e sessão)", async () => {
    const f = await fixture();
    const created = await generate(f);
    const session = await (await login(f, created.login, created.code)).json();
    const revoke = await f.call(
      "owner-a",
      staffPatch as Handler,
      "/api/live/family-access",
      "PATCH",
      {
        clinicId: ALFA,
        patientId: "paciente-alfa",
        credentialId: created.id,
        action: "revoke",
      },
      ALFA,
    );
    assert.equal(revoke.status, 200);
    assert.equal((await login(f, created.login, created.code)).status, 410);
    const read = await fam(
      familyGet as Handler,
      f.env,
      "/api/public-family-access?view=area",
      "GET",
      undefined,
      session.sessionToken,
    );
    assert.equal(read.status, 410);
  });
});

describe("área de contato, diário, envios e documentos", () => {
  it("família escreve, equipe lê e responde, família lê a resposta — só na própria conversa", async () => {
    const f = await fixture();
    f.raw
      .prepare(
        "INSERT INTO live_patients (id, clinic_id, created_by_user_id, profile_encrypted) VALUES ('paciente-alfa-2', ?, 'owner-a', 'cifrado-ficticio')",
      )
      .run(ALFA);
    const a = await generate(f, "paciente-alfa");
    const b = await generate(f, "paciente-alfa-2");
    const sessionA = await (await login(f, a.login, a.code)).json();
    const sessionB = await (await login(f, b.login, b.code)).json();

    const sent = await fam(
      familyPost as Handler,
      f.env,
      "/api/public-family-access?view=messages",
      "POST",
      { body: "Dúvida da família A sobre o retorno." },
      sessionA.sessionToken,
    );
    assert.equal(sent.status, 201);
    await fam(
      familyPost as Handler,
      f.env,
      "/api/public-family-access?view=messages",
      "POST",
      { body: "Mensagem privada da família B." },
      sessionB.sessionToken,
    );

    const threadB = await (
      await fam(
        familyGet as Handler,
        f.env,
        "/api/public-family-access?view=messages",
        "GET",
        undefined,
        sessionB.sessionToken,
      )
    ).json();
    assert.equal(
      threadB.data.some((m: { body: string }) => m.body.includes("família A")),
      false,
    );
    assert.equal(
      threadB.data.some((m: { body: string }) => m.body.includes("família B")),
      true,
    );

    const staffThread = await (
      await f.call(
        "owner-a",
        staffGet as Handler,
        `/api/live/family-access?view=messages&clinicId=${ALFA}&patientId=paciente-alfa`,
        "GET",
        undefined,
        ALFA,
      )
    ).json();
    assert.equal(staffThread.data.length, 1);
    assert.equal(staffThread.data[0].authorType, "family");

    const reply = await f.call(
      "owner-a",
      staffPost as Handler,
      "/api/live/family-access?view=messages",
      "POST",
      {
        clinicId: ALFA,
        patientId: "paciente-alfa",
        body: "Resposta da clínica para a família A.",
      },
      ALFA,
    );
    assert.equal(reply.status, 201);
    const threadA = await (
      await fam(
        familyGet as Handler,
        f.env,
        "/api/public-family-access?view=messages",
        "GET",
        undefined,
        sessionA.sessionToken,
      )
    ).json();
    assert.equal(threadA.data.length, 2);
    assert.equal(threadA.data[1].authorType, "staff");
  });

  it("diário: família registra, equipe vê na linha do tempo do paciente certo", async () => {
    const f = await fixture();
    const a = await generate(f);
    const session = await (await login(f, a.login, a.code)).json();
    const created = await fam(
      familyPost as Handler,
      f.env,
      "/api/public-family-access?view=diary",
      "POST",
      {
        entryDate: "2026-12-15",
        medicationName: "Medicamento Fictício",
        doseText: "1 comprimido",
        takenAt: "08:00",
        medicationTaken: true,
        sleepNotes: "Dormiu a noite toda.",
      },
      session.sessionToken,
    );
    assert.equal(created.status, 201);
    const staffDiary = await (
      await f.call(
        "owner-a",
        staffGet as Handler,
        `/api/live/family-access?view=diary&clinicId=${ALFA}&patientId=paciente-alfa`,
        "GET",
        undefined,
        ALFA,
      )
    ).json();
    assert.equal(staffDiary.data.length, 1);
    assert.equal(staffDiary.data[0].medicationTaken, true);
    const otherPatient = await (
      await f.call(
        "owner-a",
        staffGet as Handler,
        `/api/live/family-access?view=diary&clinicId=${ALFA}&patientId=paciente-beta`,
        "GET",
        undefined,
        ALFA,
      )
    ).json();
    assert.equal(otherPatient.data?.length ?? 0, 0);
  });

  it("envios: exame e relatório da escola sobem, equipe vê indicador de novo; tipo inválido é recusado", async () => {
    const f = await fixture();
    const a = await generate(f);
    const session = await (await login(f, a.login, a.code)).json();
    const up = await fam(
      familyPost as Handler,
      f.env,
      "/api/public-family-access?view=uploads",
      "POST",
      {
        kind: "relatorio-escola",
        fileName: "farol.pdf",
        mimeType: "application/pdf",
        contentBase64: Buffer.from("%PDF-ficticio").toString("base64"),
      },
      session.sessionToken,
    );
    assert.equal(up.status, 201);
    const bad = await fam(
      familyPost as Handler,
      f.env,
      "/api/public-family-access?view=uploads",
      "POST",
      {
        kind: "exame",
        fileName: "x.exe",
        mimeType: "application/x-msdownload",
        contentBase64: "QUJD",
      },
      session.sessionToken,
    );
    assert.equal(bad.status, 400);
    const meta = await (
      await f.call(
        "owner-a",
        staffGet as Handler,
        `/api/live/family-access?clinicId=${ALFA}&patientId=paciente-alfa`,
        "GET",
        undefined,
        ALFA,
      )
    ).json();
    assert.equal(meta.unseenUploads, 1);
    const list = await (
      await f.call(
        "owner-a",
        staffGet as Handler,
        `/api/live/family-access?view=uploads&clinicId=${ALFA}&patientId=paciente-alfa`,
        "GET",
        undefined,
        ALFA,
      )
    ).json();
    assert.equal(list.data.length, 1);
    assert.equal(list.data[0].isNew, true);
    const meta2 = await (
      await f.call(
        "owner-a",
        staffGet as Handler,
        `/api/live/family-access?clinicId=${ALFA}&patientId=paciente-alfa`,
        "GET",
        undefined,
        ALFA,
      )
    ).json();
    assert.equal(meta2.unseenUploads, 0);
  });

  it("documentos emitidos e liberados aparecem só para a própria família", async () => {
    const f = await fixture();
    const doc = f.raw.prepare(
      `INSERT INTO live_documents(id,clinic_id,patient_id,author_user_id,document_type,origin,status,family_visibility,updated_at) VALUES (?,?,?,'owner-a','prescription','clinician','published',1,?)`,
    );
    const ver = f.raw.prepare(
      `INSERT INTO live_document_versions(id,clinic_id,document_id,patient_id,author_user_id,version,origin,issued_at,content_encrypted) VALUES (?,?,?,?,'owner-a',1,'clinician',?,?)`,
    );
    const at = "2026-12-01T10:00:00.000Z";
    doc.run("doc-a", ALFA, "paciente-alfa", at);
    ver.run(
      "doc-a-v1",
      ALFA,
      "doc-a",
      "paciente-alfa",
      at,
      await encryptClinicalJson(f.env, ALFA, "document-version:doc-a-v1", {
        title: "Receita fictícia",
        text: "Conteúdo fictício da receita.",
      }),
    );
    doc.run("doc-b", BETA, "paciente-beta", at);
    ver.run(
      "doc-b-v1",
      BETA,
      "doc-b",
      "paciente-beta",
      at,
      await encryptClinicalJson(f.env, BETA, "document-version:doc-b-v1", {
        title: "Receita de outro paciente",
        text: "Não pode aparecer.",
      }),
    );

    const a = await generate(f);
    const session = await (await login(f, a.login, a.code)).json();
    const docs = await (
      await fam(
        familyGet as Handler,
        f.env,
        "/api/public-family-access?view=documents",
        "GET",
        undefined,
        session.sessionToken,
      )
    ).json();
    assert.equal(docs.data.length, 1);
    assert.equal(docs.data[0].titulo, "Receita fictícia");
  });

  it("questionários atribuídos aparecem na área; os de outro paciente, não", async () => {
    const f = await fixture();
    f.raw
      .prepare(
        `INSERT INTO live_scale_invitations (id, clinic_id, patient_id, created_by_user_id, respondent_kind, scale_id, token_hash, status, expires_at)
      VALUES ('convite-a', ?, 'paciente-alfa', 'owner-a', 'family', 'psc17', 'hash-ficticio', 'pending', '2027-01-01T00:00:00.000Z')`,
      )
      .run(ALFA);
    const a = await generate(f);
    const session = await (await login(f, a.login, a.code)).json();
    const forms = await (
      await fam(
        familyGet as Handler,
        f.env,
        "/api/public-family-access?view=forms",
        "GET",
        undefined,
        session.sessionToken,
      )
    ).json();
    assert.equal(forms.data.length, 1);
    assert.equal(forms.data[0].scaleId, "psc17");
  });
});

describe("geração automática na conclusão da consulta (envelope de exibição única)", () => {
  it("código fica cifrado no envelope, a equipe revela uma vez e a segunda vez some", async () => {
    const f = await fixture();
    const { generateFamilyCredential } =
      await import("../../functions/api/family-access/_shared");
    const generated = await generateFamilyCredential(f.env.DB!, f.env, {
      clinicId: ALFA,
      patientId: "paciente-alfa",
      createdByUserId: "owner-a",
      consultationDate: "2026-12-10",
      consultationRef: "ap-ficticia",
      revealEnvelope: true,
    });
    const envelope = f.raw
      .prepare(
        "SELECT code_encrypted FROM family_access_reveals WHERE credential_id = ?",
      )
      .get(generated.id) as { code_encrypted: string };
    assert.ok(envelope);
    assert.equal(envelope.code_encrypted.includes(generated.code), false);
    const meta = await (
      await f.call(
        "owner-a",
        staffGet as Handler,
        `/api/live/family-access?clinicId=${ALFA}&patientId=paciente-alfa`,
        "GET",
        undefined,
        ALFA,
      )
    ).json();
    assert.equal(meta.data[0].revealPending, true);
    const reveal = await f.call(
      "owner-a",
      staffPost as Handler,
      "/api/live/family-access?view=reveal",
      "POST",
      {
        clinicId: ALFA,
        patientId: "paciente-alfa",
        credentialId: generated.id,
      },
      ALFA,
    );
    assert.equal(reveal.status, 200);
    assert.equal((await reveal.json()).code, generated.code);
    const again = await f.call(
      "owner-a",
      staffPost as Handler,
      "/api/live/family-access?view=reveal",
      "POST",
      {
        clinicId: ALFA,
        patientId: "paciente-alfa",
        credentialId: generated.id,
      },
      ALFA,
    );
    assert.equal(again.status, 404);
    // E o código revelado entra de verdade.
    assert.equal((await login(f, generated.login, generated.code)).status, 200);
  });
});

describe("lembretes de retorno e gráfico", () => {
  it("lembrete de 30 dias entra na conversa uma única vez; novo ciclo zera os lembretes", async () => {
    const f = await fixture();
    // Consulta em 01/07/2026 → validade até 01/01/2027; hoje (dez/2026) está na janela de 30 dias.
    const created = await generate(f, "paciente-alfa", "2026-07-01");
    const session = await (await login(f, created.login, created.code)).json();
    assert.ok(session.sessionToken);
    const thread = await (
      await fam(
        familyGet as Handler,
        f.env,
        "/api/public-family-access?view=messages",
        "GET",
        undefined,
        session.sessionToken,
      )
    ).json();
    const reminders = thread.data.filter(
      (m: { authorType: string }) => m.authorType === "system",
    );
    assert.equal(reminders.length, 1);
    assert.match(reminders[0].body, /recepção/);
    assert.match(reminders[0].body, /WhatsApp/);
    // Segundo login não duplica.
    const session2 = await (await login(f, created.login, created.code)).json();
    const thread2 = await (
      await fam(
        familyGet as Handler,
        f.env,
        "/api/public-family-access?view=messages",
        "GET",
        undefined,
        session2.sessionToken,
      )
    ).json();
    assert.equal(
      thread2.data.filter(
        (m: { authorType: string }) => m.authorType === "system",
      ).length,
      1,
    );
    // Nova consulta: credencial antiga revogada; varredura não gera lembrete do ciclo novo.
    await generate(f, "paciente-alfa", "2026-12-17");
    const sweep = await f.call(
      "owner-a",
      staffPost as Handler,
      "/api/live/family-access?view=reminders",
      "POST",
      { clinicId: ALFA },
      ALFA,
    );
    assert.equal(sweep.status, 200);
    assert.equal((await sweep.json()).remindersSent, 0);
  });

  it("gráfico: agrega as consultas do próprio paciente, em ordem, e a família vê o mesmo", async () => {
    const f = await fixture();
    const appt = f.raw
      .prepare(`INSERT INTO appointments (id, provider_user_id, service_id, patient_id, clinic_id, starts_at_local, ends_at_local, timezone, status, booking_token_hash)
      VALUES (?, 'owner-a', 'servico-ficticio', ?, ?, ?, ?, 'America/Sao_Paulo', ?, ?)`);
    const svc = f.raw
      .prepare("SELECT id FROM booking_services LIMIT 1")
      .get() as { id: string } | undefined;
    void svc;
    try {
      appt.run(
        "ap-1",
        "paciente-alfa",
        ALFA,
        "2026-06-10T09:00",
        "2026-06-10T10:00",
        "completed",
        "hash-ap-1",
      );
      appt.run(
        "ap-2",
        "paciente-alfa",
        ALFA,
        "2026-12-10T09:00",
        "2026-12-10T10:00",
        "completed",
        "hash-ap-2",
      );
      appt.run(
        "ap-3",
        "paciente-alfa",
        ALFA,
        "2026-09-10T09:00",
        "2026-09-10T10:00",
        "no_show",
        "hash-ap-3",
      );
    } catch {
      // Sem serviço de agenda semeado na fixture, a série vem das credenciais.
    }
    await generate(f, "paciente-alfa", "2026-06-10");
    const created = await generate(f, "paciente-alfa", "2026-12-10");
    const staffChart = await (
      await f.call(
        "owner-a",
        staffGet as Handler,
        `/api/live/family-access?view=evolution&clinicId=${ALFA}&patientId=paciente-alfa`,
        "GET",
        undefined,
        ALFA,
      )
    ).json();
    const consultas = staffChart.data.series.find(
      (s: { id: string }) => s.id === "consultas",
    );
    assert.ok(consultas, JSON.stringify(staffChart.data));
    assert.deepEqual(
      consultas.points.map((p: { date: string }) => p.date),
      [...consultas.points.map((p: { date: string }) => p.date)].sort(),
    );
    assert.ok(
      staffChart.data.comments.some((c: string) =>
        c.includes("consultas registradas"),
      ),
    );
    const session = await (await login(f, created.login, created.code)).json();
    const familyChart = await (
      await fam(
        familyGet as Handler,
        f.env,
        "/api/public-family-access?view=evolution",
        "GET",
        undefined,
        session.sessionToken,
      )
    ).json();
    assert.deepEqual(familyChart.data.series, staffChart.data.series);
    assert.match(familyChart.note, /interpretação.*médico/i);
  });
});

describe("login da família com limite de tentativas", () => {
  function loginFrom(
    f: Awaited<ReturnType<typeof fixture>>,
    ip: string,
    body: unknown,
  ) {
    return (familyPost as Handler)({
      request: new Request("https://neuroped.test/api/public-family-access", {
        method: "POST",
        headers: { "Content-Type": "application/json", "CF-Connecting-IP": ip },
        body: JSON.stringify(body),
      }),
      env: f.env,
      data: {},
      params: {},
      waitUntil: () => undefined,
      next: async () => new Response("next", { status: 500 }),
    } as never);
  }

  it("após 10 falhas do mesmo IP responde 429, mesmo com o código certo; outro IP segue entrando", async () => {
    const { FAMILY_LOGIN_MAX_FAILURES } = await import(
      "../../functions/api/public-family-access"
    );
    const f = await fixture();
    const created = await generate(f);
    for (let i = 0; i < FAMILY_LOGIN_MAX_FAILURES; i += 1) {
      const wrong = await loginFrom(f, "203.0.113.7", {
        login: created.login,
        code: "XXXX-9999",
      });
      assert.equal(wrong.status, 401);
    }
    const blocked = await loginFrom(f, "203.0.113.7", {
      login: created.login,
      code: created.code,
    });
    assert.equal(blocked.status, 429);
    assert.equal((await blocked.json()).code, "LOGIN_RATE_LIMITED");
    const other = await loginFrom(f, "198.51.100.9", {
      login: created.login,
      code: created.code,
    });
    assert.equal(other.status, 200);
  });

  it("sem a chave do limitador, o login falha fechado (503)", async () => {
    const f = await fixture();
    const created = await generate(f);
    // Chave curta demais (menos de 32 caracteres) para o limitador.
    const shortKey = "k".repeat(8);
    const env = { ...(f.env as Record<string, unknown>), NEUROPED_JWT_SECRET: shortKey };
    const res = await (familyPost as Handler)({
      request: new Request("https://neuroped.test/api/public-family-access", {
        method: "POST",
        headers: { "Content-Type": "application/json", "CF-Connecting-IP": "203.0.113.9" },
        body: JSON.stringify({ login: created.login, code: created.code }),
      }),
      env,
      data: {},
      params: {},
      waitUntil: () => undefined,
      next: async () => new Response("next", { status: 500 }),
    } as never);
    assert.equal(res.status, 503);
    assert.equal((await res.json()).code, "FAMILY_LOGIN_LIMITER_UNAVAILABLE");
  });

  it("falhas da família não bloqueiam o escopo do login da equipe", async () => {
    const { enforceLoginAbuseLimit } = await import(
      "../../functions/api/auth/_rateLimit"
    );
    const f = await fixture();
    const created = await generate(f);
    for (let i = 0; i < 12; i += 1) {
      await loginFrom(f, "203.0.113.8", { login: created.login, code: "XXXX-0000" });
    }
    const secret = (f.env as { NEUROPED_JWT_SECRET: string }).NEUROPED_JWT_SECRET;
    const staff = await enforceLoginAbuseLimit(
      f.env as never,
      new Request("https://neuroped.test/api/auth/login", {
        method: "POST",
        headers: { "CF-Connecting-IP": "203.0.113.8" },
      }),
      secret,
    );
    assert.equal(staff, null);
  });
});
describe("envios da família: limite do banco e download pela equipe", () => {
  it("recusa arquivo acima de 1 MB e base64 inválido; a equipe baixa o arquivo enviado e outra clínica não", async () => {
    const f = await fixture();
    const a = await generate(f);
    const session = await (await login(f, a.login, a.code)).json();
    const post = (body: unknown) =>
      fam(
        familyPost as Handler,
        f.env,
        "/api/public-family-access?view=uploads",
        "POST",
        body,
        session.sessionToken,
      );
    const big = await post({
      kind: "exame",
      fileName: "grande.pdf",
      mimeType: "application/pdf",
      contentBase64: Buffer.alloc(1_000_001, 1).toString("base64"),
    });
    assert.equal(big.status, 400);
    assert.match((await big.json()).error, /1 MB/);
    const broken = await post({
      kind: "exame",
      fileName: "x.pdf",
      mimeType: "application/pdf",
      contentBase64: "não é base64!!",
    });
    assert.equal(broken.status, 400);
    const content = Buffer.from("%PDF-exame-ficticio-alfa").toString("base64");
    const ok = await post({
      kind: "exame",
      fileName: "exame.pdf",
      mimeType: "application/pdf",
      contentBase64: content,
    });
    assert.equal(ok.status, 201, await ok.clone().text());
    const { id } = await ok.json();
    const file = await f.call(
      "owner-a",
      staffGet as Handler,
      `/api/live/family-access?view=upload-file&uploadId=${id}&clinicId=${ALFA}&patientId=paciente-alfa`,
      "GET",
      undefined,
      ALFA,
    );
    assert.equal(file.status, 200, await file.clone().text());
    const body = await file.json();
    assert.equal(body.data.contentBase64, content);
    assert.equal(body.data.fileName, "exame.pdf");
    assert.equal(body.data.mimeType, "application/pdf");
    const otherPatient = await f.call(
      "owner-a",
      staffGet as Handler,
      `/api/live/family-access?view=upload-file&uploadId=${id}&clinicId=${ALFA}&patientId=paciente-alfa-2`,
      "GET",
      undefined,
      ALFA,
    );
    assert.notEqual(otherPatient.status, 200);
    const otherClinic = await f.call(
      "owner-b",
      staffGet as Handler,
      `/api/live/family-access?view=upload-file&uploadId=${id}&clinicId=${BETA}&patientId=paciente-alfa`,
      "GET",
      undefined,
      BETA,
    );
    assert.notEqual(otherClinic.status, 200);
  });
});

describe("preparo do envio no aparelho da família", () => {
  it("PDF acima do limite é recusado com orientação; PDF pequeno sobe sem alteração", async () => {
    const { prepareFamilyUpload, bytesToBase64, jpegNameFor } = await import(
      "../../client/src/lib/familyUploadPrep"
    );
    const bigPdf = new File([new Uint8Array(1_000_001)], "exame.pdf", {
      type: "application/pdf",
    });
    const refused = await prepareFamilyUpload(bigPdf, 1_000_000);
    assert.equal(refused.ok, false);
    const small = new File([Buffer.from("%PDF-1")], "laudo.pdf", {
      type: "application/pdf",
    });
    const ready = await prepareFamilyUpload(small, 1_000_000);
    assert.equal(ready.ok, true);
    if (ready.ok) {
      assert.equal(ready.contentBase64, Buffer.from("%PDF-1").toString("base64"));
      assert.equal(ready.fileName, "laudo.pdf");
    }
    const bytes = new Uint8Array(70_000).map((_, i) => i % 251);
    assert.equal(bytesToBase64(bytes), Buffer.from(bytes).toString("base64"));
    assert.equal(jpegNameFor("IMG_0001.PNG"), "IMG_0001.jpg");
    const exe = new File([Buffer.from("MZ")], "x.exe", { type: "application/x-msdownload" });
    assert.equal((await prepareFamilyUpload(exe, 1_000_000)).ok, false);
  });
});
describe("paciente arquivado: a área da família deixa de valer", () => {
  it("sessão aberta para de ler e o login vira 401 genérico; reativado, volta", async () => {
    const f = await fixture();
    const a = await generate(f);
    const session = await (await login(f, a.login, a.code)).json();
    const area = () =>
      fam(
        familyGet as Handler,
        f.env,
        "/api/public-family-access?view=area",
        "GET",
        undefined,
        session.sessionToken,
      );
    assert.equal((await area()).status, 200);
    f.raw
      .prepare("UPDATE live_patients SET status = 'archived' WHERE id = ?")
      .run("paciente-alfa");
    assert.notEqual((await area()).status, 200);
    assert.equal((await login(f, a.login, a.code)).status, 401);
    const novo = await f.call(
      "owner-a",
      staffPost as Handler,
      "/api/live/family-access",
      "POST",
      { clinicId: ALFA, patientId: "paciente-alfa", consultationDate: "2026-12-20" },
      ALFA,
    );
    assert.equal(novo.status, 409, "paciente arquivado não recebe acesso novo da família");
    assert.equal((await novo.json()).code, "PATIENT_ARCHIVED");
    f.raw
      .prepare("UPDATE live_patients SET status = 'active' WHERE id = ?")
      .run("paciente-alfa");
    assert.equal((await login(f, a.login, a.code)).status, 200);
  });
});
