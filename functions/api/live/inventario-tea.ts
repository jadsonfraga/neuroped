import {
  INVENTARIO_TEA_NOTICE,
  INVENTARIO_TEA_REGRESSAO_TEXTO,
  INVENTARIO_TEA_VERSAO,
  atividadePorId,
  camposSintese,
  faixaPorId,
  inventarioTeaRegressaoTexto,
  inventarioTeaStatus,
  perguntaPorId,
  referencias,
  todasFaixas,
  validateNovaAplicacaoInput,
  validateRegistroInput,
  validateSinteseInput,
  type RegistroConteudo,
} from "../../../shared/inventario-tea";
import { getContextUser } from "../auth/_authorization";
import { requireBillingEntitlement } from "../billing/_guard";
import { body, isId } from "../followup/_shared";
import {
  inventarioTeaAbsent,
  inventarioTeaConfiguration,
  inventarioTeaConflict,
  inventarioTeaDenied,
  inventarioTeaInvalid,
  inventarioTeaUnavailable,
  type InventarioTeaEnv,
} from "../inventario-tea/_shared";
import {
  getClinicMembership,
  membershipCanReadClinical,
  membershipCanWriteClinical,
  prepareSaasAudit,
  tenantError,
  tenantJson,
  type ClinicMembership,
} from "../tenant/_core";
import {
  currentClinicalEncryptionVersion,
  decryptClinicalJson,
  encryptClinicalJson,
} from "../tenant/_crypto";

type Context = Parameters<PagesFunction<InventarioTeaEnv>>[0];

/**
 * Inventário Observacional de TEA — lado da equipe (clínico).
 * Toda leitura/escrita é ato clínico (clinical.read / clinical.write) com
 * entitlement clínico; tenant sempre no predicado final. Nada aqui soma
 * itens nem interpreta: os registros são descritivos e a síntese nasce com
 * o estado "exige revisão médica".
 */
async function scope(ctx: Context, clinicId: unknown, patientId: unknown, write: boolean) {
  if (!isId(clinicId) || !isId(patientId)) return inventarioTeaInvalid("clinicId e patientId válidos são obrigatórios.");
  const db = ctx.env.DB;
  const user = getContextUser(ctx);
  if (!db) return inventarioTeaUnavailable();
  if (!user) return tenantError("Não autenticado.", "UNAUTHENTICATED", 401);
  const member = await getClinicMembership(db, clinicId, user);
  const allowed =
    member &&
    (write ? membershipCanWriteClinical(member as ClinicMembership) : membershipCanReadClinical(member as ClinicMembership));
  if (!allowed) return inventarioTeaDenied();
  const billing = await requireBillingEntitlement(db, user.id, clinicId, "clinical");
  if (billing) return billing;
  const config = inventarioTeaConfiguration(ctx.env);
  if (config) return config;
  const patient = await db
    .prepare("SELECT 1 AS ok FROM live_patients WHERE clinic_id = ? AND id = ? AND status = 'active'")
    .bind(clinicId, patientId)
    .first();
  if (!patient) return inventarioTeaAbsent();
  return { db, user, clinicId, patientId };
}

interface AplicacaoRow {
  id: string;
  clinic_id: string;
  atendimento_id: string | null;
  versao: string;
  faixa_id: string;
  faixa_origem: string;
  idade_meses: number | null;
  detalhes_encrypted: string | null;
  sintese_encrypted: string | null;
  sintese_status: string;
  regressao: number;
  regressao_encrypted: string | null;
  status: string;
  versao_registro: number;
  created_by_user_id: string;
  created_at: string;
  updated_at: string;
}

type Detalhes = { informanteNome: string; informanteParentesco: string; justificativaFaixa: string | null };

async function loadAplicacao(
  db: D1Database,
  clinicId: string,
  patientId: string,
  aplicacaoId: string,
): Promise<AplicacaoRow | null> {
  return db
    .prepare(
      `SELECT * FROM live_inventario_tea_aplicacoes
        WHERE id = ? AND clinic_id = ? AND patient_id = ? LIMIT 1`,
    )
    .bind(aplicacaoId, clinicId, patientId)
    .first<AplicacaoRow>()
    .catch(() => null);
}

async function decryptOr<T>(ctx: Context, clinicId: string, purpose: string, payload: string | null, fallback: T): Promise<T> {
  if (!payload) return fallback;
  return decryptClinicalJson<T>(ctx.env, clinicId, purpose, payload).catch(() => fallback);
}

async function aplicacaoResumo(ctx: Context, row: AplicacaoRow) {
  const detalhes = await decryptOr<Detalhes>(ctx, row.clinic_id, `inventario-tea-detalhes:${row.id}`, row.detalhes_encrypted, {
    informanteNome: "",
    informanteParentesco: "",
    justificativaFaixa: null,
  });
  return {
    id: row.id,
    atendimentoId: row.atendimento_id,
    versao: row.versao,
    faixaId: row.faixa_id,
    faixaRotulo: faixaPorId(row.faixa_id)?.rotulo ?? row.faixa_id,
    faixaOrigem: row.faixa_origem,
    idadeMeses: row.idade_meses,
    informanteNome: detalhes.informanteNome,
    informanteParentesco: detalhes.informanteParentesco,
    justificativaFaixa: detalhes.justificativaFaixa,
    sinteseStatus: row.sintese_status,
    regressao: row.regressao === 1,
    status: row.status,
    versaoRegistro: row.versao_registro,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export const onRequestGet: PagesFunction<InventarioTeaEnv> = async (ctx) => {
  const query = new URL(ctx.request.url).searchParams;
  try {
    const s = await scope(ctx, query.get("clinicId"), query.get("patientId"), false);
    if (s instanceof Response) return s;

    const aplicacaoId = query.get("aplicacaoId");
    if (!aplicacaoId) {
      const rows = await s.db
        .prepare(
          `SELECT * FROM live_inventario_tea_aplicacoes
            WHERE clinic_id = ? AND patient_id = ?
            ORDER BY created_at DESC, id DESC LIMIT 50`,
        )
        .bind(s.clinicId, s.patientId)
        .all<AplicacaoRow>();
      const aplicacoes = [];
      for (const row of rows.results ?? []) aplicacoes.push(await aplicacaoResumo(ctx, row));
      return tenantJson({
        data: {
          notice: INVENTARIO_TEA_NOTICE,
          statusInstrumento: inventarioTeaStatus(),
          versao: INVENTARIO_TEA_VERSAO,
          faixas: todasFaixas(),
          camposSintese: camposSintese(),
          referencias: referencias(),
          aplicacoes,
        },
      });
    }

    if (!isId(aplicacaoId)) return inventarioTeaInvalid("aplicacaoId válido é obrigatório.");
    const row = await loadAplicacao(s.db, s.clinicId, s.patientId, aplicacaoId);
    if (!row) return inventarioTeaAbsent();
    const resumo = await aplicacaoResumo(ctx, row);
    const sintese = await decryptOr<Record<string, string>>(
      ctx, s.clinicId, `inventario-tea-sintese:${row.id}`, row.sintese_encrypted, {},
    );
    const regressaoDetalhe = await decryptOr<string>(
      ctx, s.clinicId, `inventario-tea-regressao:${row.id}`, row.regressao_encrypted, "",
    );

    const registros = await s.db
      .prepare(
        `SELECT id, trilha, item_id, item_tipo, condicao_observacao, conteudo_encrypted,
                perda_habilidade, created_by_user_id, credential_id, created_at
           FROM live_inventario_tea_registros
          WHERE aplicacao_id = ? AND clinic_id = ? AND patient_id = ?
          ORDER BY created_at ASC, id ASC LIMIT 500`,
      )
      .bind(row.id, s.clinicId, s.patientId)
      .all<{
        id: string;
        trilha: string;
        item_id: string;
        item_tipo: string;
        condicao_observacao: string | null;
        conteudo_encrypted: string | null;
        perda_habilidade: number;
        created_by_user_id: string | null;
        credential_id: string | null;
        created_at: string;
      }>();
    const registrosOut = [];
    for (const r of registros.results ?? []) {
      const conteudo = await decryptOr<RegistroConteudo>(
        ctx, s.clinicId, `inventario-tea-registro:${r.id}`, r.conteudo_encrypted,
        { relato: "", comportamento: "", adaptacoes: "", impacto: "", incerteza: "" },
      );
      const pergunta = perguntaPorId(r.item_id);
      const atividade = atividadePorId(r.item_id);
      registrosOut.push({
        id: r.id,
        trilha: r.trilha,
        itemId: r.item_id,
        itemTipo: r.item_tipo,
        itemTexto: pergunta?.texto ?? atividade?.titulo ?? r.item_id,
        condicao: r.condicao_observacao,
        conteudo,
        perdaHabilidade: r.perda_habilidade === 1,
        origem: r.credential_id ? "familia" : "equipe",
        createdAt: r.created_at,
      });
    }

    return tenantJson({
      data: {
        aplicacao: { ...resumo, sintese, regressaoDetalhe },
        registros: registrosOut,
        alertaRegressao: row.regressao === 1 ? INVENTARIO_TEA_REGRESSAO_TEXTO : null,
        textoRegressaoCompleto: inventarioTeaRegressaoTexto(),
      },
    });
  } catch {
    return inventarioTeaUnavailable();
  }
};

export const onRequestPost: PagesFunction<InventarioTeaEnv> = async (ctx) => {
  const b = await body(ctx.request);
  if (!b || typeof b.action !== "string") return inventarioTeaInvalid();
  try {
    if (b.action === "create") {
      const s = await scope(ctx, b.clinicId, b.patientId, true);
      if (s instanceof Response) return s;
      const validated = validateNovaAplicacaoInput(b);
      if (!validated.ok) return inventarioTeaInvalid(validated.message);
      const v = validated.value;
      const id = crypto.randomUUID();
      const now = new Date().toISOString();
      const detalhes: Detalhes = {
        informanteNome: v.informanteNome,
        informanteParentesco: v.informanteParentesco,
        justificativaFaixa: v.justificativaFaixa,
      };
      const detalhesEncrypted = await encryptClinicalJson(ctx.env, s.clinicId, `inventario-tea-detalhes:${id}`, detalhes);
      const results = await s.db.batch([
        s.db
          .prepare(
            `INSERT INTO live_inventario_tea_aplicacoes
               (id, clinic_id, patient_id, atendimento_id, versao, faixa_id, faixa_origem,
                idade_meses, detalhes_encrypted, encryption_version, sintese_status, regressao,
                status, versao_registro, created_by_user_id, created_at, updated_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'exige_revisao_medica', 0, 'em_andamento', 1, ?, ?, ?)`,
          )
          .bind(
            id, s.clinicId, s.patientId, v.atendimentoId, INVENTARIO_TEA_VERSAO, v.faixaId,
            v.faixaOrigem, v.idadeMeses, detalhesEncrypted,
            currentClinicalEncryptionVersion(ctx.env), s.user.id, now, now,
          ),
        prepareSaasAudit(s.db, {
          clinicId: s.clinicId,
          actorUserId: s.user.id,
          action: "inventario_tea.create",
          targetType: "inventario_tea_aplicacao",
          targetId: id,
          metadata: { faixaId: v.faixaId, faixaOrigem: v.faixaOrigem },
        }),
      ]);
      if (results.some((r) => (r.meta?.changes ?? 0) !== 1)) return inventarioTeaUnavailable();
      const row = await loadAplicacao(s.db, s.clinicId, s.patientId, id);
      if (!row) return inventarioTeaUnavailable();
      return tenantJson({ data: { aplicacao: await aplicacaoResumo(ctx, row) } }, 201);
    }

    if (b.action === "add_record") {
      const s = await scope(ctx, b.clinicId, b.patientId, true);
      if (s instanceof Response) return s;
      if (!isId(b.aplicacaoId)) return inventarioTeaInvalid("aplicacaoId válido é obrigatório.");
      if (b.trilha !== "familia" && b.trilha !== "escola" && b.trilha !== "clinica") {
        return inventarioTeaInvalid("Trilha inválida.");
      }
      const aplicacao = await loadAplicacao(s.db, s.clinicId, s.patientId, b.aplicacaoId);
      if (!aplicacao) return inventarioTeaAbsent();
      if (aplicacao.status !== "em_andamento") return inventarioTeaInvalid("Aplicação já concluída.");
      const validated = validateRegistroInput(b, aplicacao.faixa_id);
      if (!validated.ok) return inventarioTeaInvalid(validated.message);
      const v = validated.value;
      // Reenvio após falha de rede com o mesmo clientRequestId: devolve o
      // registro já gravado em vez de duplicar a amostra.
      if (v.clientRequestId) {
        const existing = await s.db
          .prepare(
            `SELECT id FROM live_inventario_tea_registros
              WHERE aplicacao_id = ? AND client_request_id = ? LIMIT 1`,
          )
          .bind(aplicacao.id, v.clientRequestId)
          .first<{ id: string }>();
        if (existing) return tenantJson({ data: { registroId: existing.id, deduplicated: true } });
      }
      const id = crypto.randomUUID();
      const now = new Date().toISOString();
      const conteudoEncrypted = await encryptClinicalJson(
        ctx.env, s.clinicId, `inventario-tea-registro:${id}`, v.conteudo,
      );
      const statements: D1PreparedStatement[] = [
        s.db
          .prepare(
            `INSERT INTO live_inventario_tea_registros
               (id, clinic_id, patient_id, aplicacao_id, trilha, item_id, item_tipo,
                condicao_observacao, conteudo_encrypted, encryption_version, perda_habilidade,
                client_request_id, credential_id, created_by_user_id, created_at)
             SELECT ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, ?, ?
              WHERE EXISTS (SELECT 1 FROM live_inventario_tea_aplicacoes
                             WHERE id = ? AND clinic_id = ? AND patient_id = ? AND status = 'em_andamento')`,
          )
          .bind(
            id, s.clinicId, s.patientId, aplicacao.id, b.trilha, v.itemId, v.itemTipo, v.condicao,
            conteudoEncrypted, currentClinicalEncryptionVersion(ctx.env),
            v.perdaHabilidade ? 1 : 0, v.clientRequestId, s.user.id, now,
            // Aplicação concluída entre a leitura e o batch: nada é gravado.
            aplicacao.id, s.clinicId, s.patientId,
          ),
      ];
      if (v.perdaHabilidade) {
        // Alerta de regressão: destaque imediato na aplicação, com o detalhe
        // (relato) cifrado à parte. Nunca espera o fim do inventário.
        const detalhe = v.conteudo.relato || v.conteudo.comportamento || "";
        const regressaoEncrypted = detalhe
          ? await encryptClinicalJson(ctx.env, s.clinicId, `inventario-tea-regressao:${aplicacao.id}`, detalhe)
          : null;
        statements.push(
          s.db
            .prepare(
              `UPDATE live_inventario_tea_aplicacoes
                  SET regressao = 1, regressao_encrypted = COALESCE(?, regressao_encrypted),
                    regressao_encryption_version = COALESCE(?, regressao_encryption_version),
                      updated_at = ?, versao_registro = versao_registro + 1
                WHERE id = ? AND clinic_id = ? AND patient_id = ? AND status = 'em_andamento'`,
            )
            .bind(
              regressaoEncrypted,
              regressaoEncrypted ? currentClinicalEncryptionVersion(ctx.env) : null,
              now, aplicacao.id, s.clinicId, s.patientId,
            ),
        );
      }
      const results = await s.db.batch(statements);
      if (results.some((r) => (r.meta?.changes ?? 0) !== 1)) return inventarioTeaUnavailable();
      return tenantJson(
        {
          data: {
            registroId: id,
            alertaRegressao: v.perdaHabilidade ? INVENTARIO_TEA_REGRESSAO_TEXTO : null,
          },
        },
        201,
      );
    }

    if (b.action === "save_sintese" || b.action === "mark_reviewed" || b.action === "conclude") {
      const s = await scope(ctx, b.clinicId, b.patientId, true);
      if (s instanceof Response) return s;
      if (!isId(b.aplicacaoId)) return inventarioTeaInvalid("aplicacaoId válido é obrigatório.");
      if (typeof b.expectedVersion !== "number" || !Number.isInteger(b.expectedVersion)) {
        return inventarioTeaInvalid("Informe a versão lida da aplicação.");
      }
      const aplicacao = await loadAplicacao(s.db, s.clinicId, s.patientId, b.aplicacaoId);
      if (!aplicacao) return inventarioTeaAbsent();
      const now = new Date().toISOString();

      if (b.action === "save_sintese") {
        const validated = validateSinteseInput(b.campos);
        if (!validated.ok) return inventarioTeaInvalid(validated.message);
        const sinteseEncrypted = await encryptClinicalJson(
          ctx.env, s.clinicId, `inventario-tea-sintese:${aplicacao.id}`, validated.value,
        );
        // Salvar síntese nova devolve o estado a "exige revisão médica":
        // texto clínico nunca nasce revisado.
        const result = await s.db
          .prepare(
            `UPDATE live_inventario_tea_aplicacoes
                SET sintese_encrypted = ?, sintese_encryption_version = ?,
                    sintese_status = 'exige_revisao_medica', updated_at = ?,
                    versao_registro = versao_registro + 1
              WHERE id = ? AND clinic_id = ? AND patient_id = ? AND versao_registro = ?`,
          )
          .bind(
            sinteseEncrypted, currentClinicalEncryptionVersion(ctx.env), now,
            aplicacao.id, s.clinicId, s.patientId, b.expectedVersion,
          )
          .run();
        if ((result.meta?.changes ?? 0) !== 1) return inventarioTeaConflict();
        return tenantJson({ data: { updated: true, sinteseStatus: "exige_revisao_medica" } });
      }

      if (b.action === "mark_reviewed") {
        if (!aplicacao.sintese_encrypted) return inventarioTeaInvalid("Ainda não há síntese para revisar.");
        const result = await s.db
          .prepare(
            `UPDATE live_inventario_tea_aplicacoes
                SET sintese_status = 'revisada', updated_at = ?, versao_registro = versao_registro + 1
              WHERE id = ? AND clinic_id = ? AND patient_id = ? AND versao_registro = ?`,
          )
          .bind(now, aplicacao.id, s.clinicId, s.patientId, b.expectedVersion)
          .run();
        if ((result.meta?.changes ?? 0) !== 1) return inventarioTeaConflict();
        return tenantJson({ data: { updated: true, sinteseStatus: "revisada" } });
      }

      const result = await s.db
        .prepare(
          `UPDATE live_inventario_tea_aplicacoes
              SET status = 'concluida', updated_at = ?, versao_registro = versao_registro + 1
            WHERE id = ? AND clinic_id = ? AND patient_id = ? AND versao_registro = ? AND status = 'em_andamento'`,
        )
        .bind(now, aplicacao.id, s.clinicId, s.patientId, b.expectedVersion)
        .run();
      if ((result.meta?.changes ?? 0) !== 1) return inventarioTeaConflict();
      return tenantJson({ data: { updated: true, status: "concluida" } });
    }

    return inventarioTeaInvalid("Ação inválida.");
  } catch {
    return inventarioTeaUnavailable();
  }
};
