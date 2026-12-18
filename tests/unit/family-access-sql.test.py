"""Login da família (6 meses): executa a migração 0053 e o SQL real de
reivindicação de lembrete em SQLite.

O SQL é extraído de functions/api/family-access/_shared.ts (não duplicado).
Dados fictícios. Prova: tabelas e índices existem, unicidade de login,
reivindicação de lembrete é atômica e única, não dispara em credencial
revogada/expirada, e a auditoria não tem coluna de conteúdo/código.
"""
import re
import sqlite3
import pathlib

root = pathlib.Path(__file__).resolve().parents[2]
shared = (root / "functions/api/family-access/_shared.ts").read_text()


def sql_const(name: str) -> str:
    m = re.search(r"export const " + name + r" = `(.*?)`;", shared, re.S)
    assert m, name
    return m.group(1)


CLAIM = sql_const("CLAIM_REMINDER_SQL")

db = sqlite3.connect(":memory:")
db.executescript(
    "create table clinics(id text primary key, name text, status text);"
    "create table live_patients(id text primary key);"
    "create table users(id text primary key);"
)
db.executescript((root / "db/migrations/0053_family_access.sql").read_text())
db.execute("insert into clinics values('c1','Clínica Fictícia','active')")
db.execute("insert into live_patients values('p1')")
db.execute("insert into users values('u1')")

tables = {r[0] for r in db.execute("select name from sqlite_master where type='table'")}
for t in ["family_access_credentials", "family_access_sessions", "family_contact_messages",
          "family_diary_entries", "family_uploads", "family_access_audit_log"]:
    assert t in tables, t

audit_cols = {r[1] for r in db.execute("pragma table_info(family_access_audit_log)")}
assert not any("content" in c or "code" in c or "body" in c for c in audit_cols), audit_cols
cred_cols = {r[1] for r in db.execute("pragma table_info(family_access_credentials)")}
assert "code" not in cred_cols and "code_hash" in cred_cols, cred_cols


def new_cred(cid, login, expires="2027-01-01T23:59:59.999-03:00", status="active"):
    db.execute(
        "insert into family_access_credentials(id,clinic_id,patient_id,created_by_user_id,consultation_date,login,code_hash,status,expires_at)"
        " values(?,?,?,?,?,?,?,?,?)",
        (cid, "c1", "p1", "u1", "2026-07-01", login, "h-" + cid, status, expires),
    )


new_cred("cred-1", "familia-aaaa1111")
new_cred("cred-2", "familia-bbbb2222", status="revoked")
new_cred("cred-3", "familia-cccc3333", expires="2020-01-01T00:00:00.000Z")

try:
    new_cred("cred-4", "familia-aaaa1111")
    raise SystemExit("login duplicado foi aceito")
except sqlite3.IntegrityError:
    pass

NOW = "2026-12-17T12:00:00.000Z"


def claim(cid, kind):
    cur = db.execute(CLAIM, (kind, NOW, kind, NOW, cid, "c1", NOW, kind, kind))
    return cur.rowcount


assert claim("cred-1", "retorno_30") == 1, "primeira reivindicação do lembrete de 30 dias"
assert claim("cred-1", "retorno_30") == 0, "lembrete de 30 dias não pode repetir"
assert claim("cred-1", "retorno_7") == 1, "lembrete de 7 dias é independente"
assert claim("cred-2", "retorno_30") == 0, "credencial revogada não recebe lembrete"
assert claim("cred-3", "retorno_30") == 0, "credencial expirada não recebe lembrete"

row = db.execute("select reminder_30_sent_at, reminder_7_sent_at from family_access_credentials where id='cred-1'").fetchone()
assert row == (NOW, NOW), row

print("family-access-sql ok")
