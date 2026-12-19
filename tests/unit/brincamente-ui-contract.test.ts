import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { createFamilyBrincaSubmit, parseFamilyBrincaState, readFamilyBrincaCapability } from "../../client/src/components/family/brincamente-transport";

const release = { ageMonths: 60, released: [{ id: "liberacao-a", activityId: "lembra-duas" }] };
const report = { activityId: "lembra-duas", outcome: "fez com apoio", engagementSeconds: null, observation: "Usou uma pista." } as const;

test("a família usa apenas a atribuição retornada na sessão; carga ambígua fecha por segurança", () => {
  assert.deepEqual(parseFamilyBrincaState({ data: release }), release);
  assert.deepEqual(parseFamilyBrincaState({ data: { ageMonths: null, released: [] } }), { ageMonths: null, released: [] });
  for (const bad of [
    {},
    { data: { ...release, ageMonths: "60" } },
    { data: { ...release, released: [{ id: "", activityId: "lembra-duas" }] } },
    { data: { ...release, released: [release.released[0], { ...release.released[0], id: "duplicada" }] } },
  ]) assert.equal(parseFamilyBrincaState(bad), null);
});

test("a área permanece escondida em 401, 404, resposta inválida ou indisponibilidade", async () => {
  for (const status of [401, 404, 503]) {
    assert.equal(await readFamilyBrincaCapability(new Response("Não disponível", { status })), null);
  }
  assert.equal(await readFamilyBrincaCapability(new Response("não é JSON")), null);
  assert.deepEqual(await readFamilyBrincaCapability(Response.json({ data: release })), release);
});

test("envio incerto mantém conteúdo e chave; sucesso confirmado libera nova sessão", async () => {
  let counter = 0;
  const requests: unknown[] = [];
  const send = createFamilyBrincaSubmit({
    release,
    nextRequestId: () => `chave-${++counter}`,
    deliver: async (write) => {
      requests.push(write);
      if (requests.length === 1) throw new Error("resposta perdida");
      return requests.length === 2 ? {} : { data: { id: "registro-confirmado" } };
    },
  });
  await assert.rejects(send(report), /resposta perdida/);
  await assert.rejects(send({ ...report, observation: "outro conteúdo" }));
  await assert.rejects(send(report)); // HTTP 2xx sem ID ainda não confirma gravação.
  await send(report);
  await send({ ...report, engagementSeconds: 0 }); // zero não equivale a ausente.
  const first = { assignmentId: "liberacao-a", requestId: "chave-1", outcome: "fez com apoio", engagementSeconds: null, observation: "Usou uma pista." };
  assert.deepEqual(requests, [first, first, first, { ...first, requestId: "chave-2", engagementSeconds: 0 }]);
});

test("duplo clique simultâneo produz só uma requisição", async () => {
  let requests = 0;
  let confirm!: () => void;
  const waitForServer = new Promise<void>((done) => { confirm = done; });
  const send = createFamilyBrincaSubmit({
    release,
    nextRequestId: () => "chave-unica",
    deliver: async () => {
      requests += 1;
      await waitForServer;
      return { data: { id: "uma-sessao" } };
    },
  });
  const first = send(report);
  await assert.rejects(send(report));
  confirm();
  await first;
  assert.equal(requests, 1);
});

test("atividade fora da liberação não gera POST", async () => {
  const send = createFamilyBrincaSubmit({
    release,
    nextRequestId: () => "não usado",
    deliver: async () => { assert.fail("não deve transmitir"); },
  });
  await assert.rejects(send({ ...report, activityId: "nao-liberada" }));
  await assert.rejects(send({ ...report, activityId: "" }));
});

test("integração usa a Área da Família autenticada e o contexto profissional atual, sem rota própria", () => {
  const family = readFileSync("client/src/pages/area-familia.tsx", "utf8");
  const staff = readFileSync("client/src/pages/prontuario.tsx", "utf8");
  assert.match(family, /\{area && <BrincaMenteFamily key=\{token\} token=\{token\} \/>\}/);
  assert.match(staff, /\{followupContextAuthorized && \([\s\S]*?<BrincaMenteStaff[\s\S]*?clinicId=\{activeClinicId\}[\s\S]*?patientId=\{patientId\}/);
});
