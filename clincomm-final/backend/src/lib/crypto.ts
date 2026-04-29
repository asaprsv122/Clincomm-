// ─────────────────────────────────────────────────────────────
// Field-level encryption for sensitive DB columns (API keys, etc.)
// ─────────────────────────────────────────────────────────────
// Algorithm: AES-256-GCM (authenticated encryption, prevents tampering)
// Key derivation: SHA-256 of FIELD_ENCRYPTION_KEY env var
// Storage format: base64(iv).base64(authTag).base64(ciphertext)
//
// Rotation strategy (future): prepend a version byte to the format so we
// can decrypt old ciphertexts with old key while writing new ones with
// the new key. Not needed yet — flagged in Phase 6 roadmap.
// ─────────────────────────────────────────────────────────────

import { createCipheriv, createDecipheriv, randomBytes, createHash } from 'node:crypto';

const ALGO = 'aes-256-gcm';
const IV_LEN = 12;     // GCM recommended nonce length

function derivedKey(): Buffer {
  const secret = process.env.FIELD_ENCRYPTION_KEY;
  if (!secret || secret.length < 32) {
    throw new Error(
      'FIELD_ENCRYPTION_KEY must be set in .env and be at least 32 characters. ' +
      'Generate one with: openssl rand -base64 48'
    );
  }
  return createHash('sha256').update(secret).digest();
}

/**
 * Encrypt a short plaintext secret (API key, ~200 chars) for DB storage.
 * Returns a single self-contained string safe to store in a TEXT column.
 */
export function encryptField(plaintext: string): string {
  if (!plaintext) return '';
  const iv = randomBytes(IV_LEN);
  const cipher = createCipheriv(ALGO, derivedKey(), iv);
  const enc = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return [
    iv.toString('base64'),
    tag.toString('base64'),
    enc.toString('base64'),
  ].join('.');
}

/**
 * Decrypt a field previously encrypted by encryptField.
 * Throws on tamper / wrong key / malformed input.
 */
export function decryptField(stored: string): string {
  if (!stored) return '';
  const parts = stored.split('.');
  if (parts.length !== 3) throw new Error('Malformed encrypted field');
  const [ivB64, tagB64, encB64] = parts;
  const decipher = createDecipheriv(ALGO, derivedKey(), Buffer.from(ivB64, 'base64'));
  decipher.setAuthTag(Buffer.from(tagB64, 'base64'));
  const dec = Buffer.concat([
    decipher.update(Buffer.from(encB64, 'base64')),
    decipher.final(),
  ]);
  return dec.toString('utf8');
}

/**
 * Mask an API key for display in the admin UI. Shows first 4 + last 4 chars.
 * Example: "sk-ant-api03-abcdefghijklmnop" → "sk-a…mnop"
 */
export function maskKey(plaintext: string): string {
  if (!plaintext) return '';
  if (plaintext.length <= 10) return '•'.repeat(plaintext.length);
  return `${plaintext.slice(0, 4)}…${plaintext.slice(-4)}`;
}
