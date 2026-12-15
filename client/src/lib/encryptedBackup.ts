/**
 * encryptedBackup.ts
 * Backup exportado de pacientes, cifrado por senha (Web Crypto API).
 *
 * Formato do arquivo (JSON):
 *   {
 *     "format": "neuroped-backup-cifrado",
 *     "version": 1,
 *     "kdf":    { "name": "PBKDF2", "hash": "SHA-256", "iterations": N, "salt": base64 },
 *     "cipher": { "name": "AES-GCM", "length": 256, "iv": base64 },
 *     "ciphertext": base64
 *   }
 *
 * SEGURANÇA:
 *  - chave AES-256 derivada da senha por PBKDF2-SHA-256 (600 mil iterações);
 *  - sal e IV aleatórios a cada exportação;
 *  - o cabeçalho entra como dado autenticado (AAD): alterar sal, IV,
 *    iterações ou formato invalida o arquivo, não só o conteúdo;
 *  - a senha não é guardada em lugar nenhum; sem ela o arquivo não abre;
 *  - o conteúdo em claro só existe na memória da aba durante a operação.
 */

export const ENCRYPTED_BACKUP_FORMAT = "neuroped-backup-cifrado";
export const ENCRYPTED_BACKUP_VERSION = 1;
export const MIN_BACKUP_PASSPHRASE_LENGTH = 10;
export const BACKUP_PBKDF2_ITERATIONS = 600_000;
// Limites de leitura: evitam que um arquivo adulterado trave a aba com
// iterações absurdas ou aceite um parâmetro fraco.
const MIN_ACCEPTED_ITERATIONS = 100_000;
const MAX_ACCEPTED_ITERATIONS = 5_000_000;
const SALT_BYTES = 16;
const IV_BYTES = 12;

export interface EncryptedBackupEnvelope {
  format: typeof ENCRYPTED_BACKUP_FORMAT;
  version: typeof ENCRYPTED_BACKUP_VERSION;
  kdf: { name: "PBKDF2"; hash: "SHA-256"; iterations: number; salt: string };
  cipher: { name: "AES-GCM"; length: 256; iv: string };
  ciphertext: string;
}

/** Arquivo não é um backup cifrado válido do NeuroPed. */
export class BackupFormatError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "BackupFormatError";
  }
}

/** Senha errada ou arquivo alterado depois de exportado. */
export class BackupPassphraseError extends Error {
  constructor() {
    super("Senha incorreta ou arquivo alterado depois da exportação.");
    this.name = "BackupPassphraseError";
  }
}

function webCrypto(): Crypto {
  const c = globalThis.crypto;
  if (!c?.subtle || typeof c.getRandomValues !== "function") {
    throw new Error("Este navegador não oferece criptografia segura (Web Crypto).");
  }
  return c;
}

function toBase64(bytes: Uint8Array): string {
  let binary = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

type Bytes = Uint8Array<ArrayBuffer>;

function fromBase64(value: unknown, field: string): Bytes {
  if (typeof value !== "string" || !/^[A-Za-z0-9+/]*={0,2}$/.test(value)) {
    throw new BackupFormatError(`Campo ${field} inválido no backup cifrado.`);
  }
  const binary = atob(value);
  const bytes: Bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

function encodeUtf8(text: string): Bytes {
  return new Uint8Array(new TextEncoder().encode(text));
}

function headerBytes(envelope: Omit<EncryptedBackupEnvelope, "ciphertext">): Bytes {
  return encodeUtf8(
    JSON.stringify([
      envelope.format,
      envelope.version,
      envelope.kdf.name,
      envelope.kdf.hash,
      envelope.kdf.iterations,
      envelope.kdf.salt,
      envelope.cipher.name,
      envelope.cipher.length,
      envelope.cipher.iv,
    ]),
  );
}

async function deriveKey(passphrase: string, salt: Bytes, iterations: number): Promise<CryptoKey> {
  const subtle = webCrypto().subtle;
  const material = await subtle.importKey(
    "raw",
    encodeUtf8(passphrase.normalize("NFC")),
    "PBKDF2",
    false,
    ["deriveKey"],
  );
  return subtle.deriveKey(
    { name: "PBKDF2", hash: "SHA-256", salt, iterations },
    material,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}

export function backupPassphraseProblem(passphrase: string, confirmation?: string): string | null {
  if (passphrase.normalize("NFC").length < MIN_BACKUP_PASSPHRASE_LENGTH) {
    return `A senha precisa ter pelo menos ${MIN_BACKUP_PASSPHRASE_LENGTH} caracteres.`;
  }
  if (confirmation !== undefined && passphrase !== confirmation) {
    return "As duas senhas não conferem.";
  }
  return null;
}

export async function encryptBackup(
  payload: unknown,
  passphrase: string,
  iterations = BACKUP_PBKDF2_ITERATIONS,
): Promise<EncryptedBackupEnvelope> {
  const problem = backupPassphraseProblem(passphrase);
  if (problem) throw new Error(problem);
  const crypto = webCrypto();
  const salt: Bytes = crypto.getRandomValues(new Uint8Array(SALT_BYTES));
  const iv: Bytes = crypto.getRandomValues(new Uint8Array(IV_BYTES));
  const header = {
    format: ENCRYPTED_BACKUP_FORMAT,
    version: ENCRYPTED_BACKUP_VERSION,
    kdf: { name: "PBKDF2", hash: "SHA-256", iterations, salt: toBase64(salt) },
    cipher: { name: "AES-GCM", length: 256, iv: toBase64(iv) },
  } as const;
  const key = await deriveKey(passphrase, salt, iterations);
  const plaintext = encodeUtf8(JSON.stringify(payload));
  const ciphertext = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv, additionalData: headerBytes(header) },
    key,
    plaintext,
  );
  return { ...header, ciphertext: toBase64(new Uint8Array(ciphertext)) };
}

export function isEncryptedBackup(value: unknown): value is { format: string } {
  return Boolean(
    value &&
      typeof value === "object" &&
      (value as { format?: unknown }).format === ENCRYPTED_BACKUP_FORMAT,
  );
}

function parseEnvelope(value: unknown): EncryptedBackupEnvelope {
  if (!isEncryptedBackup(value)) {
    throw new BackupFormatError("O arquivo não é um backup cifrado do NeuroPed.");
  }
  const v = value as Partial<EncryptedBackupEnvelope>;
  if (v.version !== ENCRYPTED_BACKUP_VERSION) {
    throw new BackupFormatError("Versão de backup cifrado não suportada.");
  }
  const kdf = v.kdf;
  const cipher = v.cipher;
  if (
    !kdf ||
    kdf.name !== "PBKDF2" ||
    kdf.hash !== "SHA-256" ||
    !Number.isSafeInteger(kdf.iterations) ||
    kdf.iterations < MIN_ACCEPTED_ITERATIONS ||
    kdf.iterations > MAX_ACCEPTED_ITERATIONS ||
    !cipher ||
    cipher.name !== "AES-GCM" ||
    cipher.length !== 256 ||
    typeof v.ciphertext !== "string"
  ) {
    throw new BackupFormatError("Parâmetros de cifra inválidos no backup.");
  }
  return v as EncryptedBackupEnvelope;
}

export async function decryptBackup(value: unknown, passphrase: string): Promise<unknown> {
  const envelope = parseEnvelope(value);
  const salt = fromBase64(envelope.kdf.salt, "salt");
  const iv = fromBase64(envelope.cipher.iv, "iv");
  const ciphertext = fromBase64(envelope.ciphertext, "ciphertext");
  if (salt.length !== SALT_BYTES || iv.length !== IV_BYTES) {
    throw new BackupFormatError("Parâmetros de cifra inválidos no backup.");
  }
  const key = await deriveKey(passphrase, salt, envelope.kdf.iterations);
  let plaintext: ArrayBuffer;
  try {
    plaintext = await webCrypto().subtle.decrypt(
      { name: "AES-GCM", iv, additionalData: headerBytes(envelope) },
      key,
      ciphertext,
    );
  } catch {
    throw new BackupPassphraseError();
  }
  try {
    return JSON.parse(new TextDecoder().decode(plaintext));
  } catch {
    throw new BackupFormatError("Conteúdo do backup cifrado ilegível.");
  }
}
