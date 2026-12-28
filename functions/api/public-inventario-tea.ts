import {
  INVENTARIO_TEA_NOTICE,
  INVENTARIO_TEA_REGRESSAO_TEXTO,
  itemPermitidoParaFamilia,
  itensDaFamilia,
  validateRegistroInput,
  type RegistroConteudo,
} from "../../shared/inventario-tea";
import { FAMILY_ACCESS_MESSAGES } from "../../shared/family-access";
import { resolveFamilySession, type ResolvedFamilySession } from "./family-access/_shared";
import {
  inventarioTeaConfiguration,
  inventarioTeaDenied,
  inventarioTeaInvalid,
  inventarioTeaUnavailable,
  type InventarioTeaEnv,
} from "./inventario-tea/_shared";
import { tenantError, tenantJson } from "./tenant/_core";
import {
  currentClinicalEncryptionVersion,
  decryptClinicalJson,
  encryptClinicalJson,
} from "./tenant/_crypto";

/**
 * Inventário Observacional de TEA — lado da família. A sessão familiar é o
 * acesso: clinic_id + patient_id vêm SEMPRE dela. A família vê e responde
 * SOMENTE os itens transversais (T) e as perguntas (P) da faixa autorizada
 * da aplicação em andamento — nunca atividades (J), nunca as trilhas da
 * escola/clínica, nunca a síntese. Responder é registrar o relato da
 * família; nada é somado nem interpretado.
 */

async function requireFamilySession(context: {
  env: InventarioTeaEnv;
  request: Request;
}): Promise<{ ok: true; value: ResolvedFamilySession } | { ok: false; response: Response }> {
  const db = context.env.DB;
  if (!db) return { ok: false, response: tenantError("Serviço indisponível.", "SAAS_DB_NOT_CONFIGURED", 503) };
  const configError = inventarioTeaConfiguration(context.env);
  if (configError) return { ok: false, response: configError };
  const resolved = await resolveFamilySession(db, context.env, context.request);
  if (!resolved.ok) {
    if (resolved.reason === "expired")
      return { ok: false, response: tenantError(FAMILY_ACCESS_MESSAGES.expired, "FAMILY_ACCESS_EXPIRED", 410) };
    if (resolved.reason === "revoked")
      return { ok: false, response: tenantError(FAMILY_ACCESS_MESSAGES.revoked, "FAMILY_ACCESS_REVOKED", 410) };
    if (resolved.reason === "clinic_unavailable")
      return { ok: false, response: tenantError("Este conteúdo não está mais disponível.", "CLINIC_UNAVAILABLE", 410) };
    return {
      ok: false,
      response: tenantError(
        "Sessão inválida. Entre novamente com o login e o código entregues pela clínica.",
        "FAMILY_SESSION_INVALID",
        401,
      ),
    };
  }
  return { ok: true, value: resolved.value };
}

interface AplicacaoAberta {
  id: string;
  faixa_id: string;
  created_at: string;
}

async function aplicacaoAberta(
  db: D1Database,
  clinicId: string,
  patientId: string,
): Promise<AplicacaoAberta | null> {
  return db
    .prepare(
      `SELECT id, faixa_id, created_at FROM live_inventario_tea_aplicacoes
        WHERE clinic_id = ? AND patient_id = ? AND status = 'em_andamento'
        ORDER BY created_at DESC, id DESC LIMIT 1`,
    )
    .bind(clinicId, patientId)
    .first<AplicacaoAberta>()
    .catch(() => null);
}

interface RegistroRow {
  id: string;
  item_id: string;
  conteudo_encrypted: string | null;
  perda_habilidade: number;
  created_at: string;
}

async function findByRequestId(
  db: D1Database,
  aplicacaoId: string,
  clientRequestId: string,
): Promise<RegistroRow | null> {
  return db
    .prepare(
      `SELECT id, item_id, conteudo_encrypted, perda_habilidade, created_at
         FROM live_inventario_tea_registros
        WHERE aplicacao_id = ? AND client_request_id = ? LIMIT 1`,
    )
    .bind(aplicacaoId, clientRequestId)
    .first<RegistroRow>();
}

/** GET: itens autorizados (T + P da faixa) e os relatos já enviados por esta família. */
export const onRequestGet: PagesFunction<InventarioTeaEnv> = async (context) => {
  const sessionResult = await requireFamilySession(context);
  if (!sessionResult.ok) return sessionResult.response;
  const db = context.env.DB!;
  const { credential, clinicName } = sessionResult.value;
  const clinicId = credential.clinic_id;
  const patientId = credential.patient_id;

  const aplicacao = await aplicacaoAberta(db, clinicId, patientId);
  if (!aplicacao) {
    return tenantJson({ clinicName, notice: INVENTARIO_TEA_NOTICE, aplicacao: null, itens: [], respostas: [] });
  }

  const rows = await db
    .prepare(
      `SELECT id, item_id, conteudo_encrypted, perda_habilidade, created_at
         FROM live_inventario_tea_registros
        WHERE aplicacao_id = ? AND clinic_id = ? AND patient_id = ? AND trilha = 'familia'
        ORDER BY created_at ASC, id ASC LIMIT 200`,
    )
    .bind(aplicacao.id, clinicId, patientId)
    .all<RegistroRow>();
  const respostas = [];
  for (const r of rows.results ?? []) {
    const conteudo = r.conteudo_encrypted
      ? await decryptClinicalJson<RegistroConteudo>(
          context.env, clinicId, `inventario-tea-registro:${r.id}`, r.conteudo_encrypted,
        ).catch(() => ({ relato: "", comportamento: "", adaptacoes: "", impacto: "", incerteza: "" }))
      : { relato: "", comportamento: "", adaptacoes: "", impacto: "", incerteza: "" };
    respostas.push({
      id: r.id,
      itemId: r.item_id,
      conteudo,
      perdaHabilidade: r.perda_habilidade === 1,
      createdAt: r.created_at,
    });
  }

  return tenantJson({
    clinicName,
    notice: INVENTARIO_TEA_NOTICE,
    aplicacao: { id: aplicacao.id, faixaId: aplicacao.faixa_id },
    itens: itensDaFamilia(aplicacao.faixa_id).map((p) => ({ id: p.id, tipo: p.tipo, tema: p.tema, texto: p.texto })),
    respostas,
  });
};

/** POST: grava um relato da família (T ou P da faixa), com deduplicação. */
export const onRequestPost: PagesFunction<InventarioTeaEnv> = async (context) => {
  const sessionResult = await requireFamilySession(context);
  if (!sessionResult.ok) return sessionResult.response;
  const db = context.env.DB!;
  const { credential } = sessionResult.value;
  const clinicId = credential.clinic_id;
  const patientId = credential.patient_id;

  const aplicacao = await aplicacaoAberta(db, clinicId, patientId);
  if (!aplicacao) return inventarioTeaDenied();

  const raw = await context.request.json().catch(() => null);
  const validated = validateRegistroInput(raw, aplicacao.faixa_id);
  if (!validated.ok) return inventarioTeaInvalid(validated.message);
  const input = validated.value;
  if (!input.clientRequestId) return inventarioTeaInvalid("Confira os campos do registro.");
  // Defesa em profundidade: além da validação por faixa, a família só
  // responde T/P autorizados — J e P de outra faixa nunca passam.
  if (input.itemTipo === "J" || !itemPermitidoParaFamilia(aplicacao.faixa_id, input.itemId)) {
    return inventarioTeaDenied();
  }

  const existing = await findByRequestId(db, aplicacao.id, input.clientRequestId);
  if (existing) {
    if (existing.item_id !== input.itemId) {
      return inventarioTeaInvalid("Este envio já foi registrado com outro conteúdo. Recarregue a página e tente de novo.");
    }
    return tenantJson({ id: existing.id, createdAt: existing.created_at, deduplicated: true });
  }

  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  const conteudoEncrypted = await encryptClinicalJson(
    context.env, clinicId, `inventario-tea-registro:${id}`, input.conteudo,
  );
  try {
    const statements: D1PreparedStatement[] = [
      db
        .prepare(
          `INSERT INTO live_inventario_tea_registros
             (id, clinic_id, patient_id, aplicacao_id, trilha, item_id, item_tipo,
              condicao_observacao, conteudo_encrypted, encryption_version, perda_habilidade,
              client_request_id, credential_id, created_by_user_id, created_at)
           SELECT ?, ?, ?, ?, 'familia', ?, ?, NULL, ?, ?, ?, ?, ?, NULL, ?
            WHERE EXISTS (SELECT 1 FROM live_inventario_tea_aplicacoes
                           WHERE id = ? AND clinic_id = ? AND patient_id = ? AND status = 'em_andamento')`,
        )
        .bind(
          id, clinicId, patientId, aplicacao.id, input.itemId, input.itemTipo,
          conteudoEncrypted, currentClinicalEncryptionVersion(context.env),
          input.perdaHabilidade ? 1 : 0, input.clientRequestId, credential.id, now,
          // Aplicação concluída entre a leitura e o batch: nada é gravado.
          aplicacao.id, clinicId, patientId,
        ),
    ];
    if (input.perdaHabilidade) {
      const detalhe = input.conteudo.relato || input.conteudo.comportamento || "";
      const regressaoEncrypted = detalhe
        ? await encryptClinicalJson(context.env, clinicId, `inventario-tea-regressao:${aplicacao.id}`, detalhe)
        : null;
      statements.push(
        db
          .prepare(
            `UPDATE live_inventario_tea_aplicacoes
                SET regressao = 1, regressao_encrypted = COALESCE(?, regressao_encrypted),
                    regressao_encryption_version = COALESCE(?, regressao_encryption_version),
                    updated_at = ?, versao_registro = versao_registro + 1
              WHERE id = ? AND clinic_id = ? AND patient_id = ? AND status = 'em_andamento'`,
          )
          .bind(
            regressaoEncrypted,
            regressaoEncrypted ? currentClinicalEncryptionVersion(context.env) : null,
            now, aplicacao.id, clinicId, patientId,
          ),
      );
    }
    const results = await db.batch(statements);
    if (results.some((r) => (r.meta?.changes ?? 0) !== 1)) return inventarioTeaUnavailable();
  } catch {
    const winner = await findByRequestId(db, aplicacao.id, input.clientRequestId);
    if (winner) return tenantJson({ id: winner.id, createdAt: winner.created_at, deduplicated: true });
    return inventarioTeaUnavailable();
  }

  const saved = await findByRequestId(db, aplicacao.id, input.clientRequestId);
  if (!saved || saved.id !== id || saved.item_id !== input.itemId) return inventarioTeaUnavailable();
  return tenantJson(
    { id: saved.id, createdAt: saved.created_at, alertaRegressao: input.perdaHabilidade ? INVENTARIO_TEA_REGRESSAO_TEXTO : null },
    201,
  );
};
