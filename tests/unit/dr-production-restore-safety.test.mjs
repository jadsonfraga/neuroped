/**
 * Trava de segurança da prova de restauração do backup de produção.
 *
 * `dr-production-restore-drill.yml` é o único workflow que LÊ produção para
 * fins de DR. O modo de falha que este teste impede é ele escrever, restaurar
 * ou apagar no banco errado: Time Travel restore e d1 delete não têm undo
 * sobre produção.
 *
 * Também exercita `scripts/dr/restore-copy.mjs` com um dump 100% sintético.
 *
 * Rodar: node tests/unit/dr-production-restore-safety.test.mjs
 */
import assert from "node:assert/strict";
import { readFileSync, writeFileSync, rmSync, mkdtempSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { tmpdir } from "node:os";
import {
  buildCountSql,
  baselineFromDump,
  compare,
  observedFrom,
  schemaSha256,
  wranglerErrorText,
  COUNT_COLUMNS_PER_STATEMENT,
  reorderDump,
  foreignKeyOrphans,
  importErrorSummary,
  orderTablesByForeignKeys,
  redactErrorLine,
  statementStats,
  D1_MAX_STATEMENT_BYTES,
} from "../../scripts/dr/restore-copy.mjs";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const workflow = readFileSync(
  join(repoRoot, ".github", "workflows", "dr-production-restore-drill.yml"),
  "utf8",
);
const triggerBlock = workflow.split(/^jobs:/m)[0] ?? "";

// 1) Só acionamento humano, com confirmação digitada.
assert.match(triggerBlock, /workflow_dispatch:/);
assert.doesNotMatch(triggerBlock, /^\s*schedule:/m, "nunca em agenda");
assert.doesNotMatch(triggerBlock, /^\s*push:/m, "nunca em push");
assert.doesNotMatch(triggerBlock, /^\s*pull_request/m, "nunca em PR");
assert.match(workflow, /inputs\.confirmar \}\}" != "RESTAURAR-COPIA"/);

// 2) Em produção, somente leitura. Toda linha wrangler que cita produção tem
//    de ser export, info, time-travel info ou execute --json --command (SELECT).
const wranglerLines = workflow
  .split("\n")
  .map((line, index) => ({ line, next: workflow.split("\n")[index + 1] ?? "" }))
  .filter(({ line }) => /wrangler@4 d1/.test(line));
assert.ok(wranglerLines.length > 0);
for (const { line, next } of wranglerLines) {
  assert.doesNotMatch(line, /neuroped-db/, "produção só por $PRODUCTION_D1, nunca literal");
  if (!/\$PRODUCTION_D1/.test(line)) continue;
  const full = `${line} ${next}`;
  assert.match(
    line,
    /d1 (export|info|time-travel info|execute) "\$PRODUCTION_D1"/,
    `comando não permitido em produção: ${line.trim()}`,
  );
  assert.doesNotMatch(full, /--yes|--file|restore|delete|migrations/, `escrita em produção: ${line.trim()}`);
  if (/d1 execute/.test(line)) {
    assert.match(full, /--command "\$\(cat "\$WORK\/(count|schema)\.sql"\)"/, "execute em produção só com SELECT gerado");
  }
}
assert.doesNotMatch(workflow, /time-travel restore/, "este drill nunca usa Time Travel restore");

// 3) O alvo de escrita é o D1 criado pelo job, com marca reconferida no destroy.
assert.match(workflow, /RESTORE="neuroped-dr-rehearsal-prodcopy-/);
const destroyIndex = workflow.indexOf("d1 delete");
const destroyStep = workflow.slice(workflow.lastIndexOf("      - name:", destroyIndex), destroyIndex);
assert.match(destroyStep, /if: always\(\)/);
assert.match(destroyStep, /\*dr-rehearsal\*\)/);
assert.match(destroyStep, /Recusando destruir produção/);
assert.match(destroyStep, /rm -f "\$BACKUP"/);
for (const line of workflow.split("\n").filter((l) => /d1 delete|--yes --file/.test(l))) {
  assert.match(line, /"\$RESTORE"/, `escrita fora da cópia: ${line.trim()}`);
}

// 4) O backup nunca vira artifact nem é impresso.
assert.doesNotMatch(workflow, /upload-artifact/);
assert.doesNotMatch(workflow, /cat "\$BACKUP"|head .*\$BACKUP|tail .*\$BACKUP/);
assert.match(workflow, /chmod 600 "\$BACKUP"/);

// 5) Script de reconciliação com dump sintético.
const dump = [
  "PRAGMA defer_foreign_keys=TRUE;",
  "CREATE TABLE clinics (id TEXT PRIMARY KEY, name TEXT);",
  "CREATE TABLE live_patients (id TEXT PRIMARY KEY, clinic_id TEXT);",
  "CREATE INDEX idx_live_patients_clinic ON live_patients(clinic_id);",
  "INSERT INTO clinics VALUES('c-sint-1','Clínica Sintética');",
  "INSERT INTO live_patients VALUES('p-sint-1','c-sint-1');",
  "INSERT INTO live_patients VALUES('p-sint-2','c-sint-1');",
].join("\n");
const baseline = await baselineFromDump(dump);
assert.deepEqual(baseline.tables, ["clinics", "live_patients"]);
assert.deepEqual(baseline.counts, { clinics: 1, live_patients: 2 });

const sql = buildCountSql(baseline.tables);
assert.equal(
  sql,
  'SELECT (SELECT COUNT(*) FROM "clinics") AS "clinics", (SELECT COUNT(*) FROM "live_patients") AS "live_patients"',
);
assert.throws(() => buildCountSql(['x"; DROP TABLE y; --']), /fora do padrão/);
assert.throws(() => buildCountSql([]), /vazia/);

const schemaRows = [
  { type: "index", name: "idx_live_patients_clinic" },
  { type: "table", name: "clinics" },
  { type: "table", name: "live_patients" },
];
assert.equal(baseline.schemaSha256, schemaSha256(schemaRows));

const wrap = (results) =>
  ` ⛅️ wrangler 4\n${JSON.stringify([{ results, success: true, meta: {} }])}\n`;
const same = observedFrom(wrap([{ clinics: 1, live_patients: 2 }]), wrap(schemaRows));
assert.equal(compare(baseline, same).ok, true);

const lost = observedFrom(wrap([{ clinics: 1, live_patients: 1 }]), wrap(schemaRows));
const lostResult = compare(baseline, lost);
assert.equal(lostResult.ok, false);
assert.equal(lostResult.pass, false, "linha perdida reprova a restauração");
assert.deepEqual(lostResult.mismatches, [{ table: "live_patients", expected: 2, actual: 1 }]);
assert.equal(compare(baseline, lost, { tolerateDrift: true }).pass, true, "produção viva tolera deriva");

// 5a) D1 recusa mais de 100 colunas no resultado: a contagem vai em lotes.
{
  const many = Array.from({ length: 130 }, (_, i) => `t_sint_${i}`);
  const statements = buildCountSql(many).split(";\n");
  assert.equal(statements.length, Math.ceil(130 / COUNT_COLUMNS_PER_STATEMENT));
  assert.ok(COUNT_COLUMNS_PER_STATEMENT <= 100, "abaixo do limite de colunas do D1");
  for (const statement of statements) {
    assert.match(statement, /^SELECT /);
    assert.ok((statement.match(/ AS "/g) ?? []).length <= COUNT_COLUMNS_PER_STATEMENT);
  }
  const rows = statements.map((statement) =>
    Object.fromEntries([...statement.matchAll(/AS "([^"]+)"/g)].map(([, name]) => [name, 1])),
  );
  const raw = JSON.stringify(rows.map((row) => ({ results: [row], success: true, meta: {} })));
  const merged = observedFrom(raw, wrap(schemaRows));
  assert.equal(Object.keys(merged.counts).length, 130, "todos os lotes entram na contagem");
  assert.equal(
    wranglerErrorText('{\n "error": {\n  "text": "too many columns in result set: SQLITE_ERROR"\n }\n}'),
    "too many columns in result set: SQLITE_ERROR",
  );
  assert.equal(wranglerErrorText("lixo"), "sem detalhe na saída do Wrangler");
}

// 5b) Export do D1 após reconstrução de tabela: linha-filha antes da mãe.
{
  const reordered = [
    "PRAGMA defer_foreign_keys=TRUE;",
    "CREATE TABLE child_rows (id TEXT PRIMARY KEY, parent_id TEXT REFERENCES parent_rows(id));",
    "INSERT INTO child_rows VALUES('f-sint-1','m-sint-1');",
    "CREATE TABLE parent_rows (id TEXT PRIMARY KEY);",
    "INSERT INTO parent_rows VALUES('m-sint-1');",
  ].join("\n");
  const loaded = await baselineFromDump(reordered);
  assert.deepEqual(loaded.counts, { child_rows: 1, parent_rows: 1 }, "ordem de criação não impede a conferência");
}

// 5b2) Vínculos órfãos: só tabela, tabela-mãe e quantidade.
{
  const orphanDump = [
    "CREATE TABLE mae (id TEXT PRIMARY KEY);",
    "CREATE TABLE filha (id TEXT PRIMARY KEY, mae_id TEXT REFERENCES mae(id));",
    "INSERT INTO mae VALUES('m-sint-1');",
    "INSERT INTO filha VALUES('f-sint-1','m-sint-1');",
    "INSERT INTO filha VALUES('f-sint-2','m-sint-AUSENTE');",
    "INSERT INTO filha VALUES('f-sint-3','m-sint-AUSENTE');",
  ].join("\n");
  const orphans = await foreignKeyOrphans(orphanDump);
  assert.deepEqual(orphans, { total: 2, items: [{ link: "filha -> mae", rows: 2 }] });
  assert.doesNotMatch(JSON.stringify(orphans), /sint/, "nenhum valor de linha no relatório");
  assert.deepEqual(await foreignKeyOrphans(orphanDump.replace(/m-sint-AUSENTE/g, "m-sint-1")), { total: 0, items: [] });
  assert.match(workflow, /fk-check "\$BACKUP"/);
  assert.match(workflow, /vínculo\(s\) órfão\(s\)/, "etapa D para antes de criar a cópia");
}

// 5b3) Auto-referência para uma linha posterior (sessão substituída por outra
// criada depois). O D1 confere as chaves em trechos do arquivo, então a
// regravação insere o vínculo como NULL e o refaz no fim.
{
  const selfDump = [
    "CREATE TABLE sess_sint (id TEXT PRIMARY KEY, replaced_by TEXT REFERENCES sess_sint(id), parent TEXT REFERENCES sess_sint(id), note TEXT);",
    "INSERT INTO sess_sint VALUES('s-sint-1','s-sint-2',NULL,'a');",
    "INSERT INTO sess_sint VALUES('s-sint-2','s-sint-3','s-sint-1','b');",
    "INSERT INTO sess_sint VALUES('s-sint-3',NULL,'s-sint-2',NULL);",
    "CREATE TABLE plain_sint (k INTEGER, ref TEXT REFERENCES sess_sint(id), big TEXT);",
    `INSERT INTO plain_sint VALUES(7,'s-sint-3','${"z".repeat(120_000)}');`,
  ].join("\n");
  const { DatabaseSync } = await import("node:sqlite");
  const rewritten = await reorderDump(selfDump);
  // Conferência imediata (sem adiar) simula o D1 checando por trecho.
  const immediate = (text) => {
    const db = new DatabaseSync(":memory:", { enableForeignKeyConstraints: true });
    for (const line of text.split("\n").filter((l) => l && !/defer_foreign_keys/.test(l))) db.exec(line);
    return db;
  };
  assert.throws(() => immediate(selfDump), /FOREIGN KEY/, "o export original falharia conferido por trecho");
  const db = immediate(rewritten);
  assert.deepEqual(
    db.prepare("SELECT id, replaced_by, parent, note FROM sess_sint ORDER BY id").all().map((r) => ({ ...r })),
    [
      { id: "s-sint-1", replaced_by: "s-sint-2", parent: null, note: "a" },
      { id: "s-sint-2", replaced_by: "s-sint-3", parent: "s-sint-1", note: "b" },
      { id: "s-sint-3", replaced_by: null, parent: "s-sint-2", note: null },
    ],
    "vínculos refeitos",
  );
  assert.equal(db.prepare("SELECT length(big) AS n FROM plain_sint").get().n, 120_000);
  assert.equal(db.prepare("PRAGMA foreign_key_check").all().length, 0);
  const before = await baselineFromDump(selfDump);
  const after = await baselineFromDump(rewritten);
  assert.deepEqual(after.counts, before.counts, "mesmas contagens");
  assert.equal(after.schemaSha256, before.schemaSha256, "mesmo esquema");
  db.close();
}

// 5b4) Chave estrangeira para coluna com índice UNIQUE criado à parte: o
// índice precisa existir antes das linhas da filha ("foreign key mismatch").
{
  const uniqueDump = [
    "CREATE TABLE child_u (id TEXT PRIMARY KEY, code TEXT REFERENCES mother_u(code));",
    "INSERT INTO child_u VALUES('c-sint-1','cod-sint-1');",
    "CREATE TABLE mother_u (id TEXT PRIMARY KEY, code TEXT);",
    "INSERT INTO mother_u VALUES('m-sint-1','cod-sint-1');",
    "CREATE UNIQUE INDEX ux_mother_code ON mother_u(code);",
    "CREATE INDEX ix_child_code ON child_u(code);",
  ].join("\n");
  const { DatabaseSync } = await import("node:sqlite");
  const rewritten = await reorderDump(uniqueDump);
  assert.ok(rewritten.indexOf("CREATE UNIQUE INDEX") < rewritten.indexOf("INSERT INTO \"child_u\""), "UNIQUE antes das linhas");
  assert.ok(rewritten.indexOf("CREATE INDEX ix_child_code") > rewritten.lastIndexOf("INSERT INTO"), "índice comum no fim");
  assert.equal(rewritten.split("CREATE UNIQUE INDEX").length, 2, "UNIQUE uma vez só");
  // UNIQUE sem chave estrangeira apontando para ele fica no fim (não indexa
  // o prefixo temporário de um valor grande dividido).
  const bigUnique = [
    "CREATE TABLE docs_u (id TEXT PRIMARY KEY, body TEXT);",
    `INSERT INTO docs_u VALUES('d-sint-1','${"p".repeat(1000)}');`,
    `INSERT INTO docs_u VALUES('d-sint-2','${"p".repeat(1000)}${"q".repeat(120_000)}');`,
    "CREATE UNIQUE INDEX ux_docs_body ON docs_u(body);",
  ].join("\n");
  const bigRewritten = await reorderDump(bigUnique);
  assert.ok(bigRewritten.indexOf("CREATE UNIQUE INDEX") > bigRewritten.lastIndexOf("UPDATE"), "UNIQUE sem FK no fim");
  const bigDb = new DatabaseSync(":memory:", { enableForeignKeyConstraints: true });
  bigDb.exec(bigRewritten);
  assert.equal(bigDb.prepare("SELECT count(*) AS n FROM docs_u").get().n, 2);
  bigDb.close();
  const db = new DatabaseSync(":memory:", { enableForeignKeyConstraints: true });
  db.exec(rewritten);
  assert.equal(db.prepare("SELECT count(*) AS n FROM child_u").get().n, 1);
  const before = await baselineFromDump(uniqueDump);
  const after = await baselineFromDump(rewritten);
  assert.deepEqual(after.counts, before.counts, "mesmas contagens");
  assert.equal(after.schemaSha256, before.schemaSha256, "mesmo esquema");
  db.close();
}

// 5c) Backup regravado na ordem das chaves estrangeiras para o import no D1.
{
  const reordered = [
    "PRAGMA defer_foreign_keys=TRUE;",
    "CREATE TABLE child_rows (id TEXT PRIMARY KEY, parent_id TEXT REFERENCES parent_rows(id), note TEXT, b BLOB);",
    "INSERT INTO child_rows VALUES('f-sint-1','m-sint-1','texto com ''aspas'' e\nquebra; e ponto-e-vírgula',X'00FF');",
    "INSERT INTO child_rows VALUES('f-sint-2',NULL,NULL,NULL);",
    "CREATE TABLE parent_rows (id TEXT PRIMARY KEY, up TEXT GENERATED ALWAYS AS (upper(id)) VIRTUAL);",
    "INSERT INTO parent_rows (id) VALUES('m-sint-1');",
    "CREATE INDEX idx_child_parent ON child_rows(parent_id);",
    "CREATE VIEW v_child AS SELECT id FROM child_rows;",
  ].join("\n");
  const rewritten = await reorderDump(reordered);
  assert.ok(
    rewritten.indexOf("CREATE TABLE parent_rows") < rewritten.indexOf("CREATE TABLE child_rows"),
    "mãe antes da filha",
  );
  assert.ok(rewritten.indexOf("CREATE INDEX") > rewritten.lastIndexOf("INSERT INTO"), "índices depois das linhas");
  // Importar com chave estrangeira LIGADA (como o D1 faz) não falha mais.
  const { DatabaseSync } = await import("node:sqlite");
  const strict = new DatabaseSync(":memory:", { enableForeignKeyConstraints: true });
  assert.throws(() => strict.exec(reordered), /no such table/, "o export original falharia no D1");
  const strict2 = new DatabaseSync(":memory:", { enableForeignKeyConstraints: true });
  strict2.exec(rewritten);
  const before = await baselineFromDump(reordered);
  const after = await baselineFromDump(rewritten);
  assert.deepEqual(after.counts, before.counts, "mesmas contagens");
  assert.equal(after.schemaSha256, before.schemaSha256, "mesmo esquema");
  assert.equal(
    strict2.prepare("SELECT note, hex(b) AS h FROM child_rows WHERE id='f-sint-1'").get().h,
    "00FF",
    "blob preservado",
  );
  assert.match(strict2.prepare("SELECT note FROM child_rows WHERE id='f-sint-1'").get().note, /aspas' e\nquebra; e/);
  strict.close();
  strict2.close();

  // TEXT com byte NUL não pode ser cortado na regravação.
  const withNul =
    "CREATE TABLE notes (id TEXT PRIMARY KEY, body TEXT);\n" +
    "INSERT INTO notes VALUES('n-sint-1', 'antes' || char(0) || 'depois');\n" +
    "INSERT INTO notes VALUES('n-sint-2', 'sem nul');";
  const nulDb = new DatabaseSync(":memory:");
  nulDb.exec(await reorderDump(withNul));
  assert.deepEqual(
    nulDb
      .prepare("SELECT id, hex(body) AS h, typeof(body) AS t FROM notes ORDER BY id")
      .all()
      .map((row) => ({ ...row })),
    [
      { id: "n-sint-1", h: "616E746573006465706F6973", t: "text" },
      { id: "n-sint-2", h: "73656D206E756C", t: "text" },
    ],
    "texto com NUL preservado byte a byte",
  );
  nulDb.close();

  // Linhas acima do limite de instrução do D1 entram em partes, sem perda.
  const bigText = "linha 'com aspas' e acentuação ção — ".repeat(9_000);
  const bigSchema = [
    "CREATE TABLE docs (id TEXT PRIMARY KEY, body TEXT, file BLOB, nul TEXT);",
    "CREATE TABLE logs (msg TEXT);",
    "CREATE TABLE pairs (a TEXT, b INTEGER, payload TEXT, PRIMARY KEY (a, b)) WITHOUT ROWID;",
  ].join("\n");
  const bigSrc = new DatabaseSync(":memory:");
  bigSrc.exec(bigSchema);
  const blob = Buffer.alloc(250_000);
  for (let i = 0; i < blob.length; i += 1) blob[i] = (i * 7) % 256;
  bigSrc
    .prepare("INSERT INTO docs VALUES (?, ?, ?, ? || char(0) || ?)")
    .run("d-sint-1", bigText, blob, bigText, "fim");
  bigSrc.prepare("INSERT INTO docs VALUES (?, ?, ?, ?)").run("d-sint-2", "curto", null, null);
  bigSrc.prepare("INSERT INTO logs VALUES (?)").run(bigText);
  bigSrc.prepare("INSERT INTO pairs VALUES (?, ?, ?)").run("p-sint", 2, bigText);
  const fingerprint = (database) =>
    database
      .prepare(
        "SELECT 'docs' AS t, id AS k, hex(body) || '|' || ifnull(hex(file), '') || '|' || ifnull(hex(nul), '') || " +
          "typeof(nul) || typeof(file) AS v FROM docs " +
          "UNION ALL SELECT 'logs', rowid, hex(msg) || typeof(msg) FROM logs " +
          "UNION ALL SELECT 'pairs', a || b, hex(payload) FROM pairs ORDER BY 1, 2",
      )
      .all()
      .map((row) => ({ ...row }));
  const expected = fingerprint(bigSrc);
  // Dump de entrada no formato do export do D1: uma instrução por linha.
  const exported = [
    bigSchema,
    ...bigSrc
      .prepare(
        "SELECT 'INSERT INTO docs VALUES(' || quote(id) || ',' || quote(body) || ',' || quote(file) || " +
          "',CAST(X''' || hex(nul) || ''' AS TEXT));' AS s FROM docs WHERE id = 'd-sint-1'",
      )
      .all()
      .map((row) => row.s),
    "INSERT INTO docs VALUES('d-sint-2','curto',NULL,NULL);",
    ...bigSrc.prepare("SELECT 'INSERT INTO logs VALUES(' || quote(msg) || ');' AS s FROM logs").all().map((row) => row.s),
    ...bigSrc
      .prepare("SELECT 'INSERT INTO pairs VALUES(' || quote(a) || ',' || b || ',' || quote(payload) || ');' AS s FROM pairs")
      .all()
      .map((row) => row.s),
  ].join("\n");
  bigSrc.close();
  const split = await reorderDump(exported);
  assert.equal(statementStats(split).overLimit, 0, "nenhuma instrução acima do limite do D1");
  const bigDst = new DatabaseSync(":memory:", { enableForeignKeyConstraints: true });
  bigDst.exec(split);
  assert.deepEqual(fingerprint(bigDst), expected, "linhas grandes restauradas byte a byte");
  bigDst.close();

  // Chave primária com NULL (permitido em tabela comum), repetida: cada linha
  // grande volta inteira na sua própria linha.
  {
    const nk = new DatabaseSync(":memory:");
    nk.exec("CREATE TABLE nk (a TEXT, b TEXT, body TEXT, PRIMARY KEY (a, b));");
    nk.prepare("INSERT INTO nk VALUES (?, NULL, ?)").run("x", "um ".repeat(60_000));
    nk.prepare("INSERT INTO nk VALUES (?, NULL, ?)").run("x", "dois ".repeat(40_000));
    const nkDump = [
      "CREATE TABLE nk (a TEXT, b TEXT, body TEXT, PRIMARY KEY (a, b));",
      ...nk
        .prepare("SELECT 'INSERT INTO nk VALUES(' || quote(a) || ',NULL,' || quote(body) || ');' AS s FROM nk ORDER BY rowid")
        .all()
        .map((row) => row.s),
    ].join("\n");
    const nkHex = nk.prepare("SELECT group_concat(hex(body), '|') AS h FROM (SELECT body FROM nk ORDER BY rowid)").get().h;
    nk.close();
    const nkSplit = await reorderDump(nkDump);
    const nkDst = new DatabaseSync(":memory:");
    nkDst.exec(nkSplit);
    assert.equal(
      nkDst.prepare("SELECT group_concat(hex(body), '|') AS h FROM (SELECT body FROM nk ORDER BY rowid)").get().h,
      nkHex,
      "chave com NULL não mistura nem perde linhas grandes",
    );
    nkDst.close();
  }

  // Vários valores grandes na mesma linha: o INSERT inicial fica abaixo do limite.
  {
    const wide = new DatabaseSync(":memory:");
    wide.exec("CREATE TABLE wide (id INTEGER PRIMARY KEY, a BLOB, b BLOB, c BLOB, d BLOB);");
    const piece = (seed) => {
      const buf = Buffer.alloc(200_000);
      for (let i = 0; i < buf.length; i += 1) buf[i] = (i * seed) % 256;
      return buf;
    };
    wide.prepare("INSERT INTO wide VALUES (1, ?, ?, ?, ?)").run(piece(3), piece(5), piece(7), piece(11));
    const wideDump = [
      "CREATE TABLE wide (id INTEGER PRIMARY KEY, a BLOB, b BLOB, c BLOB, d BLOB);",
      wide
        .prepare("SELECT 'INSERT INTO wide VALUES(1,' || quote(a) || ',' || quote(b) || ',' || quote(c) || ',' || quote(d) || ');' AS s FROM wide")
        .get().s,
    ].join("\n");
    const wideHex = wide.prepare("SELECT hex(a) || hex(b) || hex(c) || hex(d) AS h FROM wide").get().h;
    wide.close();
    const wideSplit = await reorderDump(wideDump);
    assert.equal(statementStats(wideSplit).overLimit, 0, "linha larga sem instrução acima do limite");
    const wideDst = new DatabaseSync(":memory:");
    wideDst.exec(wideSplit);
    assert.equal(wideDst.prepare("SELECT hex(a) || hex(b) || hex(c) || hex(d) AS h FROM wide").get().h, wideHex);
    wideDst.close();
  }

  // CHECK de tamanho (como no cofre cifrado): nenhum passo da gravação em
  // partes deixa o valor vazio ou maior que o final.
  const checkSchema =
    "CREATE TABLE enc (id TEXT PRIMARY KEY, " +
    "b64 TEXT NOT NULL CHECK (length(b64) BETWEEN 24 AND 1700000), " +
    "ct BLOB CHECK (length(ct) BETWEEN 32 AND 64000));";
  const checkB64 = "QUJD".repeat(50_000);
  const checkBlob = Buffer.alloc(60_000);
  for (let i = 0; i < checkBlob.length; i += 1) checkBlob[i] = (i * 13) % 256;
  const checkSplit = await reorderDump(
    `${checkSchema}\nINSERT INTO enc VALUES('e-sint','${checkB64}',X'${checkBlob.toString("hex")}');`,
  );
  assert.equal(statementStats(checkSplit).overLimit, 0, "CHECK: nenhuma instrução acima do limite do D1");
  const checkDst = new DatabaseSync(":memory:");
  checkDst.exec(checkSplit);
  const checkRow = checkDst.prepare("SELECT b64, hex(ct) AS ct, typeof(ct) AS t FROM enc").get();
  assert.equal(checkRow.b64, checkB64, "CHECK: texto grande restaurado");
  assert.equal(checkRow.ct, checkBlob.toString("hex").toUpperCase(), "CHECK: blob restaurado byte a byte");
  assert.equal(checkRow.t, "blob");
  checkDst.close();

  assert.deepEqual(
    orderTablesByForeignKeys(["a", "b", "c"], (t) => ({ a: ["c"], b: ["a"], c: [] })[t]),
    ["c", "a", "b"],
  );
  assert.deepEqual(
    orderTablesByForeignKeys(["x", "y"], (t) => ({ x: ["y"], y: ["x"] })[t]),
    ["x", "y"],
    "ciclo mantém a ordem original",
  );

  const log = "✘ [ERROR] no such table: main.parent_rows: SQLITE_ERROR\n" +
    "near \"DADO-SENSIVEL-SINTETICO\": syntax error: SQLITE_ERROR\n[code: 7500]";
  const summary = importErrorSummary(log);
  assert.match(summary, /no such table: main\.parent_rows/);
  assert.match(summary, /código da API 7500/);
  assert.doesNotMatch(summary, /DADO-SENSIVEL-SINTETICO|near/);
  assert.equal(importErrorSummary("qualquer coisa"), "motivo não exibido para não expor dado");

  // Erro fora da lista segura: forma do erro aparece, dado entre aspas não.
  const odd = importErrorSummary(
    "✘ [ERROR] statement too long: INSERT INTO \"notes\" VALUES('DADO-SENSIVEL-SINTETICO', X'00FF', 1234567)",
  );
  assert.match(odd, /statement too long/);
  assert.doesNotMatch(odd, /DADO-SENSIVEL-SINTETICO|00FF|1234567/);
  assert.equal(redactErrorLine("near 'a''b c': syntax error"), "near '…': syntax error");

  const stats = statementStats(`PRAGMA x;\nINSERT INTO t VALUES('${"a".repeat(D1_MAX_STATEMENT_BYTES + 10)}');\nSELECT 1;\n`);
  assert.equal(stats.statements, 3);
  assert.equal(stats.overLimit, 1);
  assert.ok(stats.maxBytes > D1_MAX_STATEMENT_BYTES);
}

const missingIndex = observedFrom(wrap([{ clinics: 1, live_patients: 2 }]), wrap(schemaRows.slice(1)));
assert.equal(compare(baseline, missingIndex).schemaOk, false, "índice perdido reprova o esquema");

// 6) Falha ao carregar o backup não ecoa trecho de SQL (pode conter dado):
//    só mensagens de esquema (nome de tabela) saem; sintaxe e valores, nunca.
{
  const { spawnSync } = await import("node:child_process");
  const runBaseline = (sqlText) => {
    const dir = mkdtempSync(join(tmpdir(), "dr-restore-copy-"));
    const bad = join(dir, "bad.sql");
    writeFileSync(bad, sqlText);
    const run = spawnSync(process.execPath, [join(repoRoot, "scripts", "dr", "restore-copy.mjs"), "baseline", bad], {
      encoding: "utf8",
    });
    rmSync(dir, { recursive: true, force: true });
    return { status: run.status, output: `${run.stdout}${run.stderr}` };
  };
  const missing = runBaseline("INSERT INTO inexistente VALUES('DADO-SENSIVEL-SINTETICO');");
  assert.equal(missing.status, 1);
  assert.doesNotMatch(missing.output, /DADO-SENSIVEL-SINTETICO/);
  assert.match(missing.output, /no such table: inexistente/, "erro de esquema é diagnosticável");

  const syntax = runBaseline("CREATE TABLE t (a TEXT);\nINSERT INTO t VALUES('DADO-SENSIVEL-SINTETICO' 'X');");
  assert.equal(syntax.status, 1);
  assert.doesNotMatch(syntax.output, /DADO-SENSIVEL-SINTETICO|near/);
  assert.match(syntax.output, /motivo não exibido/);

  const dup = runBaseline("CREATE TABLE t (id TEXT PRIMARY KEY);\nINSERT INTO t VALUES('DADO-SENSIVEL-SINTETICO');\nINSERT INTO t VALUES('DADO-SENSIVEL-SINTETICO');");
  assert.equal(dup.status, 1);
  assert.doesNotMatch(dup.output, /DADO-SENSIVEL-SINTETICO/);
  assert.match(dup.output, /UNIQUE constraint failed: t\.id/);
}

console.log("dr-production-restore-safety: OK");
