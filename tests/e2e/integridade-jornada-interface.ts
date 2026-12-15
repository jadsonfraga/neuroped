import assert from "node:assert/strict";
import { mock } from "node:test";
import { chromium, type Locator } from "playwright";
const expect = (locator: Locator) => ({
  toBeVisible: (opts?: {timeout:number}) => locator.waitFor({state:"visible", ...opts}),
  toContainText: (text:string) => locator.getByText(text,{exact:false}).first().waitFor({state:"visible"}),
  not: { toContainText: async (text:string) => assert.ok(!(await locator.innerText()).includes(text)) },
  toHaveCount: async (n:number) => assert.equal(await locator.count(),n),
  toHaveValue: async (text:string) => {
    const timeout = Date.now()+6500;
    while ((await locator.inputValue()) !== text && Date.now() < timeout) await new Promise(r => setTimeout(r,50));
    assert.equal(await locator.inputValue(),text);
  },
});
import { ACCEPTED_FIRST_VISIT_STORAGE, auditBrowserLaunchOptions, startStaticServer } from "../../scripts/lib/browser-audit-runtime.mjs";
import { createSyntheticClinicalApi, SYNTHETIC_CREDENTIALS, SYNTHETIC_CLINICS } from "../../scripts/lib/synthetic-clinical-api.mjs";
import { fixture, ALFA } from "../unit/_multiclinic-fixture";
import * as patients from "../../functions/api/live/patients/index";
import * as patient from "../../functions/api/live/patients/[id]";
import * as events from "../../functions/api/live/events/index";
import * as documents from "../../functions/api/live/documents/index";

const A = { name: "Pessoa Fictícia Lima Alfa", birth: "2016-05-01", marker: "ATENDIMENTO-ALFA-FICTICIO" };
const B = { name: "Pessoa Fictícia Lima Alba", birth: "2016-05-02", marker: "ATENDIMENTO-ALBA-FICTICIO" };
const f = await fixture();
f.raw.exec("DELETE FROM live_patients");
const session = { patients: "empty", expiredSession: false };
const fallback = createSyntheticClinicalApi(session);
const uiClinic = SYNTHETIC_CLINICS.primary.id;
const api = async (req, res, { pathname, searchParams }) => {
  const method = req.method ?? "GET";
  const id = /^\/api\/live\/patients\/([^/]+)$/.exec(pathname)?.[1];
  const handler = pathname === "/api/live/patients" ? (method === "POST" ? patients.onRequestPost : patients.onRequestGet)
    : id === "search" ? undefined
    : id ? (method === "PATCH" ? patient.onRequestPatch : patient.onRequestGet)
    : pathname === "/api/live/events" ? (method === "POST" ? events.onRequestPost : events.onRequestGet)
    : pathname === "/api/live/documents" ? documents.onRequestGet : undefined;
  if (!handler || !req.headers.authorization) return fallback(req, res, pathname, searchParams);
  const chunks = [];
  for await (const part of req) chunks.push(part);
  const raw = Buffer.concat(chunks).toString("utf8");
  const body = raw ? JSON.parse(raw) : undefined;
  if (body?.clinicId === uiClinic) body.clinicId = ALFA;
  const query = new URLSearchParams(searchParams);
  if (query.get("clinicId") === uiClinic) query.set("clinicId", ALFA);
  const result = await f.call("owner-a", ctx => handler({
    ...(ctx as Parameters<typeof handler>[0]), params: { id: id ?? "" },
  }), pathname + "?" + query, method, body, ALFA);
  res.writeHead(result.status, { "content-type": "application/json; charset=utf-8" });
  res.end((await result.text()).replaceAll(ALFA, uiClinic));
  return true;
};
const server = await startStaticServer("dist/public", { port: 0, apiHandler: (req,res) => api(req,res,new URL(req.url ?? "/", "http://local.test")) });
let browser;
try {
  browser = await chromium.launch(auditBrowserLaunchOptions());
  const ctx = await browser.newContext({ serviceWorkers:"block", viewport:{ width:1200,height:1000 } });
  await ctx.addInitScript(values => { for (const [k,v] of Object.entries(values)) localStorage.setItem(k,v); }, ACCEPTED_FIRST_VISIT_STORAGE);
  await ctx.route("**/*", r => r.request().url().startsWith(server.origin + "/") ? r.continue() : r.abort());
  const page = await ctx.newPage();
  page.setDefaultTimeout(6500);
  const errors: string[] = [];
  page.on("pageerror", e => errors.push(e.message));
  const login = async () => {
    await page.locator("#login-email").fill(SYNTHETIC_CREDENTIALS.email);
    await page.locator("#login-password").fill(SYNTHETIC_CREDENTIALS.password);
    await page.getByTestId("login-form").locator("button[type=submit]").click();
  };
  await page.goto(server.origin + "/?next=%2Fpacientes#/login");
  await login();
  const goto = (path: string) => page.goto(server.origin + "/#" + path);
  const created = new Map<string,string>();
  for (const person of [A,B]) {
    await page.getByTestId("button-new-patient").click();
    await page.getByTestId("input-patient-name").fill(person.name);
    await page.getByTestId("input-patient-birth").fill(person.birth);
    const write = page.waitForResponse(r => r.request().method() === "POST" && new URL(r.url()).pathname === "/api/live/patients");
    await page.getByTestId("button-save-patient").click();
    const response = await write;
    assert.equal(response.status(),201, await response.text());
    const data = await response.json();
    created.set(person.name,data.id);
    await expect(page.getByRole("heading",{ name:person.name, exact:true })).toBeVisible();
  }
  const idA = created.get(A.name)!;
  const idB = created.get(B.name)!;
  assert.notEqual(idA,idB);
  for (const person of [A,B]) {
    const id = created.get(person.name)!;
    const read = await f.call("owner-a", c => patient.onRequestGet({ ...(c as Parameters<typeof patient.onRequestGet>[0]), params:{id} }), "/api/live/patients/"+id+"?clinicId="+ALFA, "GET", undefined, ALFA);
    assert.equal(read.status,200);
    const data = await read.json();
    assert.deepEqual([data.profile.name,data.profile.birthDate], [person.name,person.birth]);
  }
  await goto("/pre-consulta");
  await page.locator("#pre-consulta-paciente").fill(A.name);
  await page.locator("#pre-consulta-observacoes").fill("PRE-ALFA-NAO-GRAVAR");
  assert.match(await page.getByRole("region",{name:"Resumo para o médico"}).innerText(),/PRE-ALFA-NAO-GRAVAR/);
  assert.equal(f.raw.prepare("SELECT COUNT(*) AS n FROM live_clinical_events").get()?.n,0);
  const detail = async (person: typeof A) => {
    await goto("/pacientes");
    await page.getByRole("heading",{ name:person.name, exact:true }).click();
  };
  const open = async (person: typeof A) => {
    await detail(person);
    await page.getByTestId("button-open-prontuario").click();
    await page.getByRole("tab",{name:/Anamnese/}).click();
  };
  const notes = page.getByPlaceholder("Descreva a queixa principal e história da doença atual...");
  const save = page.getByRole("button",{name:"Salvar prontuário",exact:true});
  const rows = async (id:string) => {
    const r=await f.call("owner-a",events.onRequestGet,"/api/live/events?status=active&clinicId="+ALFA+"&patientId="+id,"GET",undefined,ALFA);
    assert.equal(r.status,200);
    return (await r.json()).data;
  };
  for (const person of [A,B]) {
    await open(person);
    await expect(notes).toHaveValue("");
    await notes.fill(person.marker);
    await save.click();
    await expect(page.getByText("Prontuário salvo",{exact:true}).first()).toBeVisible({timeout:15000});
    const id = created.get(person.name)!;
    assert.match(JSON.stringify(await rows(id)),new RegExp(person.marker));
    assert.doesNotMatch(JSON.stringify(await rows(id)),/PRE-ALFA-NAO-GRAVAR/);
  }
  await open(A);
  await expect(notes).toHaveValue(A.marker);
  await notes.fill("ALFA-RASCUNHO-SEM-SALVAR");
  await open(B);
  await expect(notes).toHaveValue(B.marker);
  await page.reload();
  await page.getByRole("tab",{name:/Anamnese/}).click();
  await expect(notes).toHaveValue(B.marker);
  // The standalone editor is available from the patient card. The encounter-
  // linked save is intentionally excluded: it requires the agenda boundary.
  for (const person of [A,B,A]) {
    await detail(person);
    await page.getByTestId("button-open-laudo").click();
    await expect(page.getByTestId("input-paciente")).toHaveValue(person.name);
    await expect(page.getByTestId("input-dataNascimento")).toHaveValue(person.birth);
    const reason = page.getByTestId("textarea-motivoAvaliacao");
    await expect(reason).toHaveValue("");
    await reason.fill("RASCUNHO-NÃO-ARQUIVAR-" + person.marker);
  }
  assert.equal(f.raw.prepare("SELECT COUNT(*) AS n FROM live_documents").get()?.n,0);
  for (const person of [A,B]) {
    const id = created.get(person.name)!;
    const document = await f.call("owner-a",documents.onRequestPost,"/api/live/documents","POST",{
      clinicId:ALFA,patientId:id,documentType:"other",origin:"clinician",status:"draft",familyVisibility:false,
      content:{title:"Rascunho documento de " + person.name},
    },ALFA);
    assert.equal(document.status,201,await document.text());
    const loaded = await f.call("owner-a",documents.onRequestGet,"/api/live/documents?clinicId="+ALFA+"&patientId="+id,"GET",undefined,ALFA);
    assert.equal(loaded.status,200);
    const data = (await loaded.json()).data;
    assert.equal(data.length,1);
    assert.equal(data[0].patientId,id);
    assert.equal(data[0].status,"draft");
  }
  for (const person of [A,B,A]) {
    await open(person);
    await page.getByRole("tab",{name:/Documentos/}).click();
    const panel = page.getByTestId("live-documents-panel");
    await expect(panel).toContainText("Rascunho documento de "+person.name);
    await expect(panel).not.toContainText((person === A ? B : A).name);
    await expect(panel).not.toContainText("Assinado");
  }
  await open(B);
  await expect(notes).toHaveValue(B.marker);
  await notes.fill("NAO-GRAVAR-SESSAO-VENCIDA");
  const before = f.raw.prepare("SELECT patient_id,id,payload_encrypted FROM live_clinical_events ORDER BY id").all();
  mock.timers.enable({apis:["Date"],now:new Date(Date.now()+40*60*60*1000)});
  session.expiredSession = true;
  try {
    const rejected = page.waitForResponse(r => new URL(r.url()).pathname === "/api/live/events" && r.request().method() === "POST");
    await save.click();
    assert.equal((await rejected).status(),401);
    assert.deepEqual(f.raw.prepare("SELECT patient_id,id,payload_encrypted FROM live_clinical_events ORDER BY id").all(),before);
    await page.reload();
    await expect(page.locator("#login-email")).toBeVisible();
    await expect(page.getByText(B.name,{exact:true})).toHaveCount(0);
  } finally { mock.timers.reset(); }
  assert.deepEqual(errors,[]);
  console.log("INTEGRIDADE UI: 2 cadastros conferidos no SQLite, PRÉ não persistido, A/B reabertos e conferidos linha a linha, documentos privados lidos no paciente certo, sessão vencida na tela recusada sem alteração.");
} finally {
  await browser?.close();
  await server.close();
  f.raw.close();
}
