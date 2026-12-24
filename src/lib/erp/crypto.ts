import crypto from "crypto";

const ALGORITHM = "aes-256-gcm";
const IV_LENGTH = 16;
const SALT = "edu-insight-erp-key-salt-2026";

/**
 * Derives a consistent 256-bit encryption key from environment secret.
 */
function getEncryptionKey(): Buffer {
  const masterSecret =
    process.env.ERP_ENCRYPTION_SECRET ||
    process.env.JWT_SECRET ||
    process.env.SESSION_SECRET ||
    "edu-insight-secure-erp-fallback-secret-key-32b";

  return crypto.scryptSync(masterSecret, SALT, 32);
}

/**
 * Encrypts a plaintext credential string using AES-256-GCM.
 * Produces serialized format: `${ivHex}:${authTagHex}:${ciphertextHex}`.
 */
export function encryptCredential(plaintext: string): string {
  if (!plaintext || typeof plaintext !== "string") {
    return "";
  }

  const key = getEncryptionKey();
  const iv = crypto.randomBytes(IV_LENGTH);
  const cipher = crypto.createCipheriv(ALGORITHM, key, iv);

  let encrypted = cipher.update(plaintext, "utf8", "hex");
  encrypted += cipher.final("hex");

  const authTag = cipher.getAuthTag();

  return `${iv.toString("hex")}:${authTag.toString("hex")}:${encrypted}`;
}

/**
 * Decrypts an AES-256-GCM serialized credential string.
 * Validates authentication tag to ensure data integrity and detect tampering.
 */
export function decryptCredential(encryptedPayload: string): string {
  if (!encryptedPayload || typeof encryptedPayload !== "string") {
    return "";
  }

  const parts = encryptedPayload.split(":");
  if (parts.length !== 3) {
    throw new Error("Invalid encrypted credential format. Expected iv:tag:ciphertext.");
  }

  const [ivHex, authTagHex, ciphertextHex] = parts;
  const key = getEncryptionKey();
  const iv = Buffer.from(ivHex, "hex");
  const authTag = Buffer.from(authTagHex, "hex");

  const decipher = crypto.createDecipheriv(ALGORITHM, key, iv);
  decipher.setAuthTag(authTag);

  let decrypted = decipher.update(ciphertextHex, "hex", "utf8");
  decrypted += decipher.final("utf8");

  return decrypted;
}

/**
 * Masks a sensitive secret string for safe browser display and log sanitization.
 * Never exposes the raw API key, password, or bearer token.
 */
export function maskCredential(secret?: string): string {
  if (!secret) return "";
  if (secret.length <= 4) return "••••••••";
  const start = secret.slice(0, 2);
  const end = secret.slice(-2);
  return `${start}••••••••${end}`;
}
