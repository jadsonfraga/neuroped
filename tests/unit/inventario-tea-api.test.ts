import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fixture, ALFA } from "./_multiclinic-fixture";
import { onRequestGet as staffGet, onRequestPost as staffPost } from "../../functions/api/live/inventario-tea";
import { onRequestGet as familyGet, onRequestPost as familyPost } from "../../functions/api/public-inventario-tea";
import { onRequestPost as familyAccessPost } from "../../functions/api/public-family-access";
import { generateFamilyCredential } from "../../functions/api/family-access/_shared";

/**
 * Homologação sintética do Inventário TEA v1.0 (casos do LEIA-ME do kit),
 * com banco descartável e duas crianças fictícias da MESMA clínica:
 * bordas etárias, troca de pessoa, sessão vencida, acesso cruzado
 * (família×profissional e pessoa×pessoa), campos vazios, perda relatada
 * (alerta de regressão), edição concorrente e falha de rede (deduplicação).
 * Nenhum dado real; nenhum escore é calculado em nenhum ponto.
 */
const f = await fixture();
const env = f.env as Record<string, unknown>;
const db = f.env.DB;
const path = "/api/live/inventario-tea";
const CRIANCA_A = "paciente-alfa";
const CRIANCA_B = "paciente-alfa-2";

f.raw
  .prepare("INSERT INTO live_patients (id, clinic_id, created_by_user_id, profile_encrypted) VALUES (?, ?, ?, 'cifrado-ficticio')")
  .run(CRIANCA_B, ALFA, "prof-a");

const scopeA = { clinicId: ALFA, patientId: CRIANCA_A };
const informante = { informanteNome: "Mãe Sintética", informanteParentesco: "mãe" };

async function staffCreate(user: string, body: Record<string, unknown>) {
  return f.call(user, staffPost, path, "POST", { action: "create", ...body });
}

// ── Flag desligada: tudo responde 503 antes de qualquer leitura ────────────
assert.equal((await f.call("prof-a", staffGet, `${path}?clinicId=${ALFA}&patientId=${CRIANCA_A}`)).status, 503);
env.INVENTARIO_TEA_ENABLED = "true";

// ── Bordas etárias (meses completos, limites inclusivos) ───────────────────
async function faixaDaAplicacao(idadeMeses: number | null, extra: Record<string, unknown> = {}) {
  const response = await staffCreate("prof-a", { ...scopeA, ...informante, idadeMeses, faixaOrigem: "idade", ...extra });
  assert.equal(response.status, 201, `idade ${idadeMeses}`);
  const json = await response.json();
  return json.data.aplicacao as { id: string; faixaId: string; versaoRegistro: number };
}
assert.equal((await faixaDaAplicacao(0)).faixaId, "NPTEA-01");
assert.equal((await faixaDaAplicacao(5)).faixaId, "NPTEA-01");
assert.equal((await faixaDaAplicacao(6)).faixaId, "NPTEA-02");
const aplicacao227 = await faixaDaAplicacao(227);
assert.equal(aplicacao227.faixaId, "NPTEA-11");
// 228 meses: pela idade é recusado; por seleção explícita, entra.
assert.equal((await staffCreate("prof-a", { ...scopeA, ...informante, idadeMeses: 228, faixaOrigem: "idade" })).status, 400);
const explicita228 = await staffCreate("prof-a", {
  ...scopeA, ...informante, idadeMeses: 228, faixaOrigem: "explicita", faixaId: "NPTEA-11",
});
assert.equal(explicita228.status, 201);
// Idade ausente: origem "idade" é recusada; explícita sem faixa também.
assert.equal((await staffCreate("prof-a", { ...scopeA, ...informante, idadeMeses: null, faixaOrigem: "idade" })).status, 400);
assert.equal((await staffCreate("prof-a", { ...scopeA, ...informante, idadeMeses: null, faixaOrigem: "explicita" })).status, 400);
// Idade corrigida sem justificativa é recusada; com justificativa, entra.
assert.equal(
  (await staffCreate("prof-a", { ...scopeA, ...informante, idadeMeses: 30, faixaOrigem: "corrigida", faixaId: "NPTEA-04" })).status,
  400,
);
assert.equal(
  (await staffCreate("prof-a", {
    ...scopeA, ...informante, idadeMeses: 30, faixaOrigem: "corrigida", faixaId: "NPTEA-04",
    justificativaFaixa: "Prematuridade: idade corrigida registrada pelo médico.",
  })).status,
  201,
);
// Faixa divergente da idade é recusada.
assert.equal(
  (await staffCreate("prof-a", { ...scopeA, ...informante, idadeMeses: 5, faixaOrigem: "idade", faixaId: "NPTEA-02" })).status,
  400,
);
// Campos vazios: sem informante, nada é criado.
assert.equal((await staffCreate("prof-a", { ...scopeA, idadeMeses: 5, faixaOrigem: "idade" })).status, 400);

// Aplicação principal dos demais casos: criança A, 14 meses → NPTEA-03.
const principal = await faixaDaAplicacao(14);
assert.equal(principal.faixaId, "NPTEA-03");
const aplicacaoId = principal.id;

// ── Registros: três trilhas separadas e múltiplas amostras ─────────────────
async function addRecord(body: Record<string, unknown>) {
  return f.call("prof-a", staffPost, path, "POST", { action: "add_record", ...scopeA, aplicacaoId, ...body });
}
// Amostra 1 e 2 da MESMA atividade (múltiplas amostras permitidas).
const amostra1 = await addRecord({
  trilha: "clinica", itemId: "NPTEA-03-J1", condicao: "Espontâneo",
  conteudo: { relato: "", comportamento: "Olhou para o cuidador e sorriu.", adaptacoes: "", impacto: "", incerteza: "" },
});
assert.equal(amostra1.status, 201);
const amostra2 = await addRecord({
  trilha: "clinica", itemId: "NPTEA-03-J1", condicao: "Após convite",
  conteudo: { relato: "", comportamento: "Repetiu o gesto após o convite.", adaptacoes: "", impacto: "", incerteza: "" },
});
assert.equal(amostra2.status, 201);
// "Não observado com oportunidade" ≠ "Sem oportunidade ou inconclusivo".
const naoObservado = await addRecord({
  trilha: "clinica", itemId: "NPTEA-03-J2", condicao: "Não observado com oportunidade",
  conteudo: { relato: "", comportamento: "", adaptacoes: "", impacto: "", incerteza: "" },
});
assert.equal(naoObservado.status, 201);
const semOportunidade = await addRecord({
  trilha: "clinica", itemId: "NPTEA-03-J2", condicao: "Sem oportunidade ou inconclusivo",
  conteudo: { relato: "", comportamento: "", adaptacoes: "", impacto: "", incerteza: "Ambiente com muito ruído." },
});
assert.equal(semOportunidade.status, 201);
// Atividade sem condição é recusada; registro totalmente vazio também.
assert.equal((await addRecord({ trilha: "clinica", itemId: "NPTEA-03-J1", conteudo: { relato: "x" } })).status, 400);
assert.equal((await addRecord({ trilha: "familia", itemId: "NPTEA-T1", conteudo: {} })).status, 400);
// Pergunta de outra faixa é recusada.
assert.equal((await addRecord({ trilha: "familia", itemId: "NPTEA-04-P1", conteudo: { relato: "x" } })).status, 400);
// Trilhas escola e família pela equipe (entrevista mediada).
assert.equal((await addRecord({ trilha: "escola", itemId: "NPTEA-03-P1", conteudo: { relato: "Relato da professora." } })).status, 201);
assert.equal((await addRecord({ trilha: "familia", itemId: "NPTEA-T1", conteudo: { relato: "A preocupação começou aos 12 meses." } })).status, 201);

// ── Perda relatada: alerta de regressão imediato ────────────────────────────
const perda = await addRecord({
  trilha: "familia", itemId: "NPTEA-T2",
  conteudo: { relato: "Falava 'mamãe' e parou de falar há um mês.", comportamento: "", adaptacoes: "", impacto: "", incerteza: "" },
  perdaHabilidade: true,
});
assert.equal(perda.status, 201);
const perdaJson = await perda.json();
assert.match(perdaJson.data.alertaRegressao, /Perda de habilidade adquirida/);

// ── Leitura do detalhe: trilhas separadas, regressão acesa, sem escore ─────
const detalheResponse = await f.call(
  "prof-a", staffGet, `${path}?clinicId=${ALFA}&patientId=${CRIANCA_A}&aplicacaoId=${aplicacaoId}`,
);
assert.equal(detalheResponse.status, 200);
const detalhe = (await detalheResponse.json()).data;
assert.equal(detalhe.aplicacao.regressao, true);
assert.match(detalhe.alertaRegressao, /Perda de habilidade adquirida/);
assert.equal(detalhe.aplicacao.sinteseStatus, "exige_revisao_medica");
const porTrilha = {
  familia: detalhe.registros.filter((r: { trilha: string }) => r.trilha === "familia"),
  escola: detalhe.registros.filter((r: { trilha: string }) => r.trilha === "escola"),
  clinica: detalhe.registros.filter((r: { trilha: string }) => r.trilha === "clinica"),
};
assert.equal(porTrilha.clinica.length, 4);
assert.equal(porTrilha.escola.length, 1);
assert.equal(porTrilha.familia.length, 2);
assert.ok(!("escore" in detalhe.aplicacao) && !("score" in detalhe.aplicacao), "nenhum escore existe na aplicação");
const condicoes = porTrilha.clinica.map((r: { condicao: string | null }) => r.condicao);
assert.ok(condicoes.includes("Não observado com oportunidade") && condicoes.includes("Sem oportunidade ou inconclusivo"));

// ── Troca de pessoa: a aplicação de A não aparece nem abre como B ──────────
const listaB = (await (await f.call("prof-a", staffGet, `${path}?clinicId=${ALFA}&patientId=${CRIANCA_B}`)).json()).data;
assert.ok(!listaB.aplicacoes.some((a: { id: string }) => a.id === aplicacaoId), "aplicação de A fora da lista de B");
assert.equal(
  (await f.call("prof-a", staffGet, `${path}?clinicId=${ALFA}&patientId=${CRIANCA_B}&aplicacaoId=${aplicacaoId}`)).status,
  404,
  "abrir a aplicação de A como B é 404 (anti-enumeração)",
);
// Acesso cruzado de clínica: profissional da BETA não lê a ALFA.
assert.equal((await f.call("prof-b", staffGet, `${path}?clinicId=${ALFA}&patientId=${CRIANCA_A}`)).status, 403);
// Recepção (sem clinical.read) não lê o inventário.
assert.equal((await f.call("sec-a", staffGet, `${path}?clinicId=${ALFA}&patientId=${CRIANCA_A}`)).status, 403);

// ── Edição concorrente: síntese com versão velha é 409 ──────────────────────
const versaoAtual = detalhe.aplicacao.versaoRegistro as number;
const sinteseOk = await f.call("prof-a", staffPost, path, "POST", {
  action: "save_sintese", ...scopeA, aplicacaoId,
  campos: { contexto: "Faixa NPTEA-03, comunicação por gestos e palavras isoladas." },
  expectedVersion: versaoAtual,
});
assert.equal(sinteseOk.status, 200);
const sinteseVelha = await f.call("prof-a", staffPost, path, "POST", {
  action: "save_sintese", ...scopeA, aplicacaoId,
  campos: { contexto: "Texto de outra sessão." },
  expectedVersion: versaoAtual,
});
assert.equal(sinteseVelha.status, 409, "versão já consumida = conflito de edição concorrente");
// Campo de síntese inventado (escore) é recusado.
assert.equal(
  (await f.call("prof-a", staffPost, path, "POST", {
    action: "save_sintese", ...scopeA, aplicacaoId, campos: { escoreTotal: "42" }, expectedVersion: versaoAtual + 1,
  })).status,
  400,
);
// Revisão médica: marcar revisada e salvar de novo devolve a "exige revisão".
const detalhe2 = (await (await f.call("prof-a", staffGet, `${path}?clinicId=${ALFA}&patientId=${CRIANCA_A}&aplicacaoId=${aplicacaoId}`)).json()).data;
const revisao = await f.call("prof-a", staffPost, path, "POST", {
  action: "mark_reviewed", ...scopeA, aplicacaoId, expectedVersion: detalhe2.aplicacao.versaoRegistro,
});
assert.equal(revisao.status, 200);
assert.equal((await revisao.json()).data.sinteseStatus, "revisada");

// ── Família: sessão, itens autorizados, deduplicação, cruzamentos ──────────
async function familyToken(patientId: string): Promise<string> {
  const credential = await generateFamilyCredential(db, f.env, {
    clinicId: ALFA,
    patientId,
    createdByUserId: "prof-a",
    consultationDate: new Date().toISOString().slice(0, 10),
  });
  const response = await familyAccessPost({
    request: new Request("https://test.invalid/api/public-family-access?view=login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ login: credential.login, code: credential.code }),
    }),
    env: f.env,
  } as never);
  assert.equal(response.status, 200);
  const data = await response.json();
  return data.sessionToken as string;
}

async function familyCall(handler: typeof familyGet, method: string, token: string, body?: unknown) {
  return handler({
    request: new Request("https://test.invalid/api/public-inventario-tea", {
      method,
      headers: {
        ...(token ? { Authorization: `Family ${token}` } : {}),
        "Content-Type": "application/json",
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    }),
    env: f.env,
  } as never);
}

const tokenA = await familyToken(CRIANCA_A);
const tokenB = await familyToken(CRIANCA_B);

// Sem sessão, nada; token da equipe não é sessão familiar.
assert.equal((await familyCall(familyGet, "GET", "")).status, 401);

const areaA = await (await familyCall(familyGet, "GET", tokenA)).json();
assert.equal(areaA.aplicacao.id, aplicacaoId);
assert.equal(areaA.itens.length, 8 + 6, "8 transversais + 6 perguntas da faixa NPTEA-03");
assert.ok(areaA.itens.every((i: { tipo: string }) => i.tipo === "T" || i.tipo === "P"), "família nunca recebe atividade J");
assert.ok(!JSON.stringify(areaA).includes("NPTEA-03-J1"), "nenhum item J vaza para a família");
assert.ok(!("sintese" in areaA) && !JSON.stringify(areaA).includes("escore"), "família não vê síntese nem escore");
// A família vê os próprios relatos já enviados pela equipe em seu nome? Não:
// vê apenas os registros da trilha familia — aqui, os 2 feitos na entrevista.
assert.equal(areaA.respostas.length, 2);

// Criança B não tem aplicação aberta: nada para ver nem responder.
const areaB = await (await familyCall(familyGet, "GET", tokenB)).json();
assert.equal(areaB.aplicacao, null);
assert.equal(
  (await familyCall(familyPost, "POST", tokenB, {
    itemId: "NPTEA-T1", conteudo: { relato: "Tentativa cruzada." }, clientRequestId: "fam-cruzado-0001",
  })).status,
  403,
  "família de B não responde na aplicação de A",
);

// Família responde item autorizado; reenvio (falha de rede) não duplica.
const envio = {
  itemId: "NPTEA-03-P2",
  conteudo: { relato: "Em casa, aponta para pedir o copo.", comportamento: "", adaptacoes: "", impacto: "", incerteza: "" },
  perdaHabilidade: false,
  clientRequestId: "fam-rede-00000001",
};
const primeira = await familyCall(familyPost, "POST", tokenA, envio);
assert.equal(primeira.status, 201);
const reenvio = await familyCall(familyPost, "POST", tokenA, envio);
assert.equal(reenvio.status, 200);
assert.equal((await reenvio.json()).deduplicated, true);
const contagem = f.raw
  .prepare("SELECT COUNT(*) AS n FROM live_inventario_tea_registros WHERE aplicacao_id = ? AND client_request_id = ?")
  .get(aplicacaoId, "fam-rede-00000001") as { n: number };
assert.equal(contagem.n, 1, "falha de rede + reenvio = um único registro");
// Atividade J pela família é negada; pergunta de outra faixa também.
assert.equal(
  (await familyCall(familyPost, "POST", tokenA, {
    itemId: "NPTEA-03-J1", condicao: "Espontâneo", conteudo: { relato: "x" }, clientRequestId: "fam-j-000000001",
  })).status,
  403,
);
assert.equal(
  (await familyCall(familyPost, "POST", tokenA, {
    itemId: "NPTEA-05-P1", conteudo: { relato: "x" }, clientRequestId: "fam-outra-faixa-1",
  })).status,
  400,
);
// Relato vazio da família é recusado.
assert.equal(
  (await familyCall(familyPost, "POST", tokenA, {
    itemId: "NPTEA-T3", conteudo: { relato: " " }, clientRequestId: "fam-vazio-000001",
  })).status,
  400,
);


// ── Segunda perda relatada sem relato: não apaga o detalhe da primeira ─────
const regressaoAntes = f.raw
  .prepare("SELECT regressao_encrypted AS enc FROM live_inventario_tea_aplicacoes WHERE id = ?")
  .get(aplicacaoId) as { enc: string | null };
assert.ok(regressaoAntes.enc, "a primeira perda guardou o detalhe cifrado");
const perdaSemRelato = await addRecord({
  trilha: "familia", itemId: "NPTEA-T2",
  conteudo: { relato: "", comportamento: "", adaptacoes: "Em casa só com apoio.", impacto: "", incerteza: "" },
  perdaHabilidade: true,
});
assert.equal(perdaSemRelato.status, 201);
const regressaoDepois = f.raw
  .prepare("SELECT regressao, regressao_encrypted AS enc FROM live_inventario_tea_aplicacoes WHERE id = ?")
  .get(aplicacaoId) as { regressao: number; enc: string | null };
assert.equal(regressaoDepois.regressao, 1);
assert.equal(regressaoDepois.enc, regressaoAntes.enc, "perda sem relato não pode zerar o detalhe da regressão");
// Registro e destaque só gravam com a aplicação em andamento (no SQL final).
for (const file of ["functions/api/live/inventario-tea.ts", "functions/api/public-inventario-tea.ts"]) {
  const source = readFileSync(file, "utf8");
  assert.match(source, /INSERT INTO live_inventario_tea_registros[\s\S]{0,400}WHERE EXISTS \(SELECT 1 FROM live_inventario_tea_aplicacoes\s+WHERE id = \? AND clinic_id = \? AND patient_id = \? AND status = 'em_andamento'\)/, `${file}: registro condicionado à aplicação aberta`);
}

// ── Sessão vencida: 410, sem vazar conteúdo ─────────────────────────────────
f.raw.prepare("UPDATE family_access_sessions SET expires_at = '2000-01-01T00:00:00.000Z'").run();
assert.equal((await familyCall(familyGet, "GET", tokenA)).status, 410);

console.log("inventario-tea-api ok");
