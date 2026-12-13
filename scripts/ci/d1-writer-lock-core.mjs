// Protocolo SQL compartilhado por processos independentes. Nenhum prazo revoga
// o dono: se a execução morrer sem liberar, a próxima falha fechada.
export const CREATE_D1_WRITER_LOCK = `CREATE TABLE IF NOT EXISTS ci_d1_writer_lock (
  slot INTEGER PRIMARY KEY CHECK (slot = 1),
  owner TEXT NOT NULL,
  head_sha TEXT NOT NULL,
  acquired_at TEXT NOT NULL
)`;

function validOwner(owner) {
  if (!/^[0-9]+:[0-9]+:[a-f0-9]{32}$/.test(owner)) throw new Error("Dono da trava D1 inválido");
  return owner;
}

function validSha(sha) {
  if (!/^[a-f0-9]{40}$/.test(sha)) throw new Error("SHA da trava D1 inválido");
  return sha;
}

// query(sql) executa UMA instrução SQLite/D1 e devolve suas linhas.
export async function tryAcquireD1Writer(query, { owner, headSha, now }) {
  validOwner(owner);
  validSha(headSha);
  if (!/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d+)?Z$/.test(now)) throw new Error("Data da trava D1 inválida");
  await query(CREATE_D1_WRITER_LOCK);
  await query(`INSERT OR IGNORE INTO ci_d1_writer_lock (slot, owner, head_sha, acquired_at) VALUES (1, '${owner}', '${headSha}', '${now}')`);
  const rows = await query("SELECT owner FROM ci_d1_writer_lock WHERE slot = 1");
  return rows.length === 1 && rows[0].owner === owner;
}

export async function releaseD1Writer(query, owner) {
  validOwner(owner);
  const rows = await query(`DELETE FROM ci_d1_writer_lock WHERE slot = 1 AND owner = '${owner}' RETURNING owner`);
  return rows.length === 1 && rows[0].owner === owner;
}
