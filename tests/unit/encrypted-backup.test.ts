import assert from "node:assert/strict";
import {
  BackupFormatError,
  BackupPassphraseError,
  ENCRYPTED_BACKUP_FORMAT,
  backupPassphraseProblem,
  decryptBackup,
  encryptBackup,
  isEncryptedBackup,
} from "../../client/src/lib/encryptedBackup";

// Dados fictícios; nenhum paciente real.
const payload = {
  version: "1.0",
  app: "NeuroPed",
  exportedAt: "2026-12-12T00:00:00.000Z",
  patients: [{ id: "p1", name: "Paciente Sintético Ômega", birthDate: "2019-01-01" }],
  results: { p1: [{ id: "r1", scaleName: "Escala Sintética", responses: [1, 2, 3] }] },
};
const pass = "senha-ficticia-longa";
const fast = 100_000;

const envelope = await encryptBackup(payload, pass, fast);
const serialized = JSON.stringify(envelope);
assert.equal(envelope.format, ENCRYPTED_BACKUP_FORMAT);
assert.ok(isEncryptedBackup(JSON.parse(serialized)));
// Sal, IV e cifrado são base64 aleatório e podem conter "p1" por acaso:
// a busca por texto em claro roda no envelope sem esses campos e, à parte,
// nos bytes decodificados do cifrado.
const masked = JSON.stringify({
  ...envelope,
  kdf: { ...envelope.kdf, salt: "<b64>" },
  cipher: { ...envelope.cipher, iv: "<b64>" },
  ciphertext: "<b64>",
});
assert.doesNotMatch(masked, /Sintético|Ômega|Escala|p1|2019-01-01/, "nada do conteúdo em claro no arquivo");
const cipherBytes = Buffer.from(envelope.ciphertext, "base64");
for (const plain of ["Sintético", "Ômega", "Escala", "2019-01-01", "\"p1\""]) {
  assert.equal(cipherBytes.includes(Buffer.from(plain, "utf8")), false, `texto em claro no cifrado: ${plain}`);
}
assert.deepEqual(await decryptBackup(JSON.parse(serialized), pass), payload, "senha certa restaura igual");

const other = await encryptBackup(payload, pass, fast);
assert.notEqual(other.kdf.salt, envelope.kdf.salt, "sal novo a cada exportação");
assert.notEqual(other.cipher.iv, envelope.cipher.iv, "IV novo a cada exportação");

await assert.rejects(decryptBackup(envelope, "senha-errada-longa"), BackupPassphraseError);

const flipped = { ...envelope, ciphertext: envelope.ciphertext.slice(0, -4) + (envelope.ciphertext.endsWith("AAAA") ? "BBBB" : "AAAA") };
await assert.rejects(decryptBackup(flipped, pass), BackupPassphraseError, "conteúdo alterado não abre");

const headerTampered = { ...envelope, kdf: { ...envelope.kdf, iterations: fast + 1 } };
await assert.rejects(decryptBackup(headerTampered, pass), BackupPassphraseError, "cabeçalho alterado não abre");

await assert.rejects(decryptBackup({ ...envelope, kdf: { ...envelope.kdf, iterations: 1000 } }, pass), BackupFormatError);
await assert.rejects(decryptBackup({ ...envelope, kdf: { ...envelope.kdf, iterations: 50_000_000 } }, pass), BackupFormatError);
await assert.rejects(decryptBackup({ ...envelope, version: 2 }, pass), BackupFormatError);
await assert.rejects(decryptBackup({ ...envelope, kdf: { ...envelope.kdf, salt: "!!" } }, pass), BackupFormatError);
await assert.rejects(decryptBackup(payload, pass), BackupFormatError, "backup antigo em claro não é envelope");
assert.equal(isEncryptedBackup(payload), false);

assert.match(backupPassphraseProblem("curta") ?? "", /pelo menos 10/);
assert.match(backupPassphraseProblem("senha-boa-12", "senha-boa-13") ?? "", /não conferem/);
assert.equal(backupPassphraseProblem("senha-boa-12", "senha-boa-12"), null);
await assert.rejects(encryptBackup(payload, "curta", fast), /pelo menos 10/);

console.log("Backup cifrado: ida e volta, senha errada, adulteração e limites — ok");
