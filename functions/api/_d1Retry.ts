/**
 * Durante uma migração, o D1 fica alguns segundos "unavailable to serve queries"
 * e qualquer consulta falha. Em 28/12/2026 isso virou HTTP 500 na vitrine pública.
 *
 * Use SOMENTE com operação que pode ser refeita sem efeito novo: leitura ou
 * `CREATE ... IF NOT EXISTS`. Nunca com INSERT/UPDATE/DELETE: a primeira tentativa
 * pode ter sido gravada antes da falha.
 */
export const D1_RETRY_DELAYS_MS: readonly number[] = [250, 750, 1500];

/** Erro de SQL, de regra do schema ou de configuração não melhora com espera. */
const PERMANENT = /SQLITE_(?!BUSY|LOCKED)|syntax error|no such (table|column)|constraint|CRYPTO|DECRYPT/i;

const isPermanent = (error: unknown): boolean =>
  PERMANENT.test(error instanceof Error ? `${error.name} ${error.message}` : String(error));

export async function retryIdempotentD1<T>(
  operation: () => Promise<T>,
  wait: (ms: number) => Promise<void> = (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
): Promise<T> {
  for (const delay of D1_RETRY_DELAYS_MS) {
    try {
      return await operation();
    } catch (error) {
      if (isPermanent(error)) throw error;
      await wait(delay);
    }
  }
  return operation();
}
