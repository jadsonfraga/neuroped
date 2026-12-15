/**
 * _publicWaitlistGuard.ts — trava do pedido de contato / lista de espera
 * pública (`POST /api/public-booking`, action `waitlist`).
 *
 * Contrato:
 *   - Reenvio do MESMO pedido (mesma clínica, profissional, serviço, criança e
 *     contato) enquanto o anterior está em aberto (`waiting`/`offered`) não
 *     grava segunda linha: o chamador responde 200 `duplicate: true`. Cobre
 *     clique duplo, recarga e envio simultâneo. Pedido encerrado pela recepção
 *     (`booked`/`closed`) libera um novo pedido.
 *   - Teto por origem: no máximo `WAITLIST_MAX_PER_IP_PER_HOUR` pedidos NOVOS
 *     por hora por `CF-Connecting-IP` (único cabeçalho que a borda sobrescreve;
 *     sem ele, ambiente local/teste, o teto fica inerte e a deduplicação segue).
 *   - Gravação atômica: a linha da lista de espera, a chave de deduplicação e
 *     a marca do teto entram numa única transação (`batch`), com o INSERT da
 *     lista condicionado às duas regras. Não existe janela entre conferir e
 *     gravar.
 *   - LGPD: a trava guarda só HMAC (chave `OPERATIONAL_DATA_KEY`, domínio
 *     próprio); nunca telefone, e-mail, nome ou IP em claro. Marcas de origem
 *     saem após uma hora; chaves de pedido saem quando o pedido deixa de estar
 *     em aberto ou deixa de existir.
 *   - Sem chave operacional: falha fechada com o mesmo erro da cifragem
 *     (`OPERATIONAL_CRYPTO_NOT_CONFIGURED`), que o handler já traduz em 503.
 */

export const WAITLIST_MAX_PER_IP_PER_HOUR = 5;
const HOUR_MS = 60 * 60 * 1000;
const OPEN_STATUSES_SQL = "('waiting','offered')";

export type WaitlistGuardEnv = { OPERATIONAL_DATA_KEY?: string };

export type WaitlistGuardKeys = {
  contactHash: string;
  ipHash: string | null;
};

function normalizeText(value: string): string {
  return value.normalize("NFKC").toLocaleLowerCase("pt-BR").replace(/\s+/g, " ").trim();
}

/** Telefone brasileiro só com dígitos, sem DDI 55 (mesma pessoa com ou sem +55). */
function normalizePhone(value: string): string {
  const digits = value.replace(/\D/g, "");
  return digits.length >= 12 && digits.startsWith("55") ? digits.slice(2) : digits;
}

async function hmacHex(secret: string, message: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const signature = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(message));
  return Array.from(new Uint8Array(signature), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

export async function waitlistGuardKeys(
  env: WaitlistGuardEnv,
  request: Request,
  input: {
    clinicId: string;
    providerUserId: string;
    serviceId: string;
    patientName: string;
    guardianPhone: string;
    guardianEmail: string;
  },
): Promise<WaitlistGuardKeys> {
  const secret = env.OPERATIONAL_DATA_KEY?.trim();
  if (!secret || secret.length < 32) throw new Error("OPERATIONAL_CRYPTO_NOT_CONFIGURED");
  const contact = input.guardianPhone
    ? `tel:${normalizePhone(input.guardianPhone)}`
    : `mail:${normalizeText(input.guardianEmail)}`;
  const contactHash = await hmacHex(
    secret,
    [
      "neuroped-public-waitlist-contact-v1",
      input.clinicId,
      input.providerUserId,
      input.serviceId,
      normalizeText(input.patientName),
      contact,
    ].join("\u0000"),
  );
  const ip = request.headers.get("CF-Connecting-IP")?.trim();
  const ipHash = ip ? await hmacHex(secret, `neuroped-public-waitlist-ip-v1:${ip}`) : null;
  return { contactHash, ipHash };
}

export async function ensureWaitlistGuardSchema(db: D1Database): Promise<void> {
  await db.batch([
    db.prepare(
      `CREATE TABLE IF NOT EXISTS public_waitlist_guard (
        kind TEXT NOT NULL CHECK (kind IN ('contact','ip')),
        key_hash TEXT NOT NULL,
        waitlist_id TEXT,
        created_at TEXT NOT NULL
      )`,
    ),
    db.prepare(
      `CREATE INDEX IF NOT EXISTS idx_public_waitlist_guard_key
         ON public_waitlist_guard(kind, key_hash, created_at)`,
    ),
  ]);
}

/** Condição SQL "há pedido idêntico em aberto" (1 parâmetro: contactHash). */
const OPEN_DUPLICATE_SQL = `EXISTS (
  SELECT 1 FROM public_waitlist_guard g
    JOIN waitlist_entries w ON w.id = g.waitlist_id
   WHERE g.kind = 'contact' AND g.key_hash = ? AND w.status IN ${OPEN_STATUSES_SQL}
)`;

/** Condição SQL "origem dentro do teto" (3 parâmetros: ipHash, ipHash, horaLimite). */
const IP_UNDER_LIMIT_SQL = `(? IS NULL OR (
  SELECT COUNT(*) FROM public_waitlist_guard
   WHERE kind = 'ip' AND key_hash = ? AND created_at > ?
) < ${WAITLIST_MAX_PER_IP_PER_HOUR})`;

export type WaitlistInsertOutcome = "inserted" | "duplicate" | "limited";

/**
 * Grava a linha da lista de espera somente se não houver pedido idêntico em
 * aberto e a origem estiver dentro do teto, junto com as marcas da trava, numa
 * transação. `insertColumns`/`insertValues` são a lista de colunas e os valores
 * já cifrados da linha (o primeiro valor tem de ser o `id`).
 */
export async function insertGuardedWaitlistEntry(
  db: D1Database,
  keys: WaitlistGuardKeys,
  waitlistId: string,
  insertColumns: readonly string[],
  insertValues: readonly unknown[],
  now: Date,
): Promise<WaitlistInsertOutcome> {
  await ensureWaitlistGuardSchema(db);
  const at = now.toISOString();
  const hourEdge = new Date(now.getTime() - HOUR_MS).toISOString();
  const placeholders = insertColumns.map(() => "?").join(", ");
  const results = await db.batch([
    db
      .prepare(
        `INSERT INTO waitlist_entries (${insertColumns.join(", ")})
         SELECT ${placeholders}
          WHERE NOT ${OPEN_DUPLICATE_SQL}
            AND ${IP_UNDER_LIMIT_SQL}`,
      )
      .bind(...insertValues, keys.contactHash, keys.ipHash, keys.ipHash, hourEdge),
    db
      .prepare(
        `INSERT INTO public_waitlist_guard (kind, key_hash, waitlist_id, created_at)
         SELECT 'contact', ?, ?, ? WHERE EXISTS (SELECT 1 FROM waitlist_entries WHERE id = ?)`,
      )
      .bind(keys.contactHash, waitlistId, at, waitlistId),
    db
      .prepare(
        `INSERT INTO public_waitlist_guard (kind, key_hash, waitlist_id, created_at)
         SELECT 'ip', ?, NULL, ?
          WHERE ? IS NOT NULL AND EXISTS (SELECT 1 FROM waitlist_entries WHERE id = ?)`,
      )
      .bind(keys.ipHash, at, keys.ipHash, waitlistId),
  ]);
  const inserted = Number((results[0] as { meta?: { changes?: number } } | undefined)?.meta?.changes ?? 0) === 1;
  if (inserted) {
    // Retenção: marcas de origem só pela janela; chaves de pedido só enquanto o pedido está em aberto.
    await db
      .prepare(
        `DELETE FROM public_waitlist_guard
          WHERE (kind = 'ip' AND created_at <= ?)
             OR (kind = 'contact' AND NOT EXISTS (
                  SELECT 1 FROM waitlist_entries w
                   WHERE w.id = public_waitlist_guard.waitlist_id AND w.status IN ${OPEN_STATUSES_SQL}))`,
      )
      .bind(hourEdge)
      .run();
    return "inserted";
  }
  const duplicate = await db
    .prepare(`SELECT ${OPEN_DUPLICATE_SQL} AS hit`)
    .bind(keys.contactHash)
    .first<{ hit: number }>();
  return Number(duplicate?.hit ?? 0) === 1 ? "duplicate" : "limited";
}
