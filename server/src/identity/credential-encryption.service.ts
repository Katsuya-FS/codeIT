import {
  constants,
  createDecipheriv,
  createHash,
  createPrivateKey,
  createPublicKey,
  generateKeyPairSync,
  type KeyObject,
  privateDecrypt,
} from 'node:crypto';
import type { ServerEnvironment } from '../config/environment';
import { BadRequestException } from '../http/errors';
import type { EncryptedCredentialsDto } from './dto/encrypted-credentials.dto';

export type CredentialMode = 'login' | 'register';

export type PublicKeyResponse = {
  keyId: string;
  algorithm: 'RSA-OAEP-256+AES-256-GCM';
  publicKeySpki: string;
};

type KeyEntry = {
  keyId: string;
  privateKey: KeyObject;
  publicKeySpki: string;
};

const ALGORITHM = 'RSA-OAEP-256+AES-256-GCM' as const;
const REPLAY_WINDOW_MS = 5 * 60 * 1000;
const MAX_NONCE_CACHE_SIZE = 50_000;
const GCM_IV_BYTES = 12;
const GCM_TAG_BYTES = 16;
const AES_KEY_BYTES = 32;

export const KEY_ROTATED_MESSAGE = 'Encryption key has expired or rotated. Please try again.';
const INVALID_PAYLOAD_MESSAGE = 'Invalid encrypted credentials payload.';
const REPLAY_OR_EXPIRED_MESSAGE = 'Encrypted credentials have expired or were already used. Please try again.';

const globalKeyState = globalThis as typeof globalThis & { codeitDevAuthKeyPair?: KeyEntry };

function normalizePem(pem: string): string {
  return pem.trim().replace(/\\n/g, '\n');
}

function decodeBase64(value: string): Buffer | null {
  const normalized = value.replace(/-/g, '+').replace(/_/g, '/');
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(normalized) || normalized.length % 4 === 1) return null;
  const padded = normalized.padEnd(Math.ceil(normalized.length / 4) * 4, '=');
  return Buffer.from(padded, 'base64');
}

function keyEntryFromPrivateKey(privateKey: KeyObject): KeyEntry {
  if (privateKey.asymmetricKeyType !== 'rsa') {
    throw new Error('Auth encryption key must be an RSA private key.');
  }
  const modulusLength = privateKey.asymmetricKeyDetails?.modulusLength ?? 0;
  if (modulusLength < 2048) {
    throw new Error('Auth encryption RSA key must be at least 2048 bits.');
  }
  const publicKey = createPublicKey(privateKey);
  const spkiDer = publicKey.export({ type: 'spki', format: 'der' });
  const keyId = createHash('sha256').update(spkiDer).digest('hex').slice(0, 16);
  return { keyId, privateKey, publicKeySpki: spkiDer.toString('base64') };
}

function parseRsaPrivateKey(pem: string, label: string): KeyEntry {
  let privateKey: KeyObject;
  try {
    privateKey = createPrivateKey({ key: normalizePem(pem), format: 'pem' });
  } catch (error) {
    const detail = error instanceof Error ? error.message : 'invalid PEM';
    throw new Error(`${label} is not a valid PKCS#8/PKCS#1 PEM private key: ${detail}`);
  }
  return keyEntryFromPrivateKey(privateKey);
}

function devFallbackKeyEntry(): KeyEntry {
  globalKeyState.codeitDevAuthKeyPair ??= (() => {
    const { privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
    return keyEntryFromPrivateKey(privateKey);
  })();
  return globalKeyState.codeitDevAuthKeyPair;
}

/**
 * Manages RSA-OAEP + AES-256-GCM credential decryption and anti-replay validation
 * for authentication payloads encrypted in the browser.
 */
export class CredentialEncryptionService {
  private readonly primary: KeyEntry;
  private readonly keysById = new Map<string, KeyObject>();
  private readonly seenNonces = new Map<string, number>();

  constructor(config: Pick<ServerEnvironment, 'NODE_ENV' | 'AUTH_ENCRYPTION_PRIVATE_KEY' | 'AUTH_ENCRYPTION_PREVIOUS_PRIVATE_KEY'>) {
    if (config.AUTH_ENCRYPTION_PRIVATE_KEY) {
      this.primary = parseRsaPrivateKey(config.AUTH_ENCRYPTION_PRIVATE_KEY, 'AUTH_ENCRYPTION_PRIVATE_KEY');
    } else if (config.NODE_ENV === 'production') {
      throw new Error('AUTH_ENCRYPTION_PRIVATE_KEY is required in production.');
    } else {
      this.primary = devFallbackKeyEntry();
    }
    this.keysById.set(this.primary.keyId, this.primary.privateKey);

    if (config.AUTH_ENCRYPTION_PREVIOUS_PRIVATE_KEY) {
      const previous = parseRsaPrivateKey(
        config.AUTH_ENCRYPTION_PREVIOUS_PRIVATE_KEY,
        'AUTH_ENCRYPTION_PREVIOUS_PRIVATE_KEY',
      );
      if (!this.keysById.has(previous.keyId)) {
        this.keysById.set(previous.keyId, previous.privateKey);
      }
    }
  }

  getPublicKey(): PublicKeyResponse {
    return {
      keyId: this.primary.keyId,
      algorithm: ALGORITHM,
      publicKeySpki: this.primary.publicKeySpki,
    };
  }

  decryptCredentials(envelope: EncryptedCredentialsDto, mode: CredentialMode): Record<string, unknown> {
    if (envelope.version !== 'v1') {
      throw new BadRequestException(INVALID_PAYLOAD_MESSAGE);
    }
    const privateKey = this.keysById.get(envelope.keyId);
    if (!privateKey) {
      throw new BadRequestException(KEY_ROTATED_MESSAGE);
    }

    const encryptedKey = decodeBase64(envelope.encryptedKey);
    const iv = decodeBase64(envelope.iv);
    const ciphertext = decodeBase64(envelope.ciphertext);
    if (!encryptedKey || !iv || !ciphertext || iv.length !== GCM_IV_BYTES || ciphertext.length < GCM_TAG_BYTES) {
      throw new BadRequestException(INVALID_PAYLOAD_MESSAGE);
    }

    let parsed: unknown;
    try {
      const aesKey = privateDecrypt(
        { key: privateKey, padding: constants.RSA_PKCS1_OAEP_PADDING, oaepHash: 'sha256' },
        encryptedKey,
      );
      if (aesKey.length !== AES_KEY_BYTES) {
        throw new Error('Invalid AES key length');
      }
      const encryptedData = ciphertext.subarray(0, ciphertext.length - GCM_TAG_BYTES);
      const authTag = ciphertext.subarray(ciphertext.length - GCM_TAG_BYTES);
      const decipher = createDecipheriv('aes-256-gcm', aesKey, iv);
      decipher.setAAD(Buffer.from(`${envelope.version}:${envelope.keyId}:${mode}`, 'utf8'));
      decipher.setAuthTag(authTag);
      const plaintext = Buffer.concat([decipher.update(encryptedData), decipher.final()]).toString('utf8');
      parsed = JSON.parse(plaintext);
    } catch {
      throw new BadRequestException(INVALID_PAYLOAD_MESSAGE);
    }

    if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
      throw new BadRequestException(INVALID_PAYLOAD_MESSAGE);
    }
    const record = parsed as Record<string, unknown>;
    this.assertFreshNonce(record.issuedAt, record.nonce);

    const credentials: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(record)) {
      if (key === 'issuedAt' || key === 'nonce' || key === '__proto__' || key === 'constructor' || key === 'prototype') {
        continue;
      }
      credentials[key] = value;
    }
    return credentials;
  }

  private assertFreshNonce(issuedAt: unknown, nonce: unknown) {
    const now = Date.now();
    if (typeof issuedAt !== 'number' || !Number.isFinite(issuedAt) || Math.abs(now - issuedAt) > REPLAY_WINDOW_MS) {
      throw new BadRequestException(REPLAY_OR_EXPIRED_MESSAGE);
    }
    if (typeof nonce !== 'string' || nonce.length < 16 || nonce.length > 128) {
      throw new BadRequestException(INVALID_PAYLOAD_MESSAGE);
    }

    this.pruneExpiredNonces(now);
    if (this.seenNonces.has(nonce)) {
      throw new BadRequestException(REPLAY_OR_EXPIRED_MESSAGE);
    }
    if (this.seenNonces.size >= MAX_NONCE_CACHE_SIZE) {
      const oldestKey = this.seenNonces.keys().next().value;
      if (oldestKey !== undefined) this.seenNonces.delete(oldestKey);
    }
    this.seenNonces.set(nonce, now + REPLAY_WINDOW_MS);
  }

  private pruneExpiredNonces(now: number) {
    for (const [nonce, expiresAt] of this.seenNonces) {
      if (expiresAt <= now) this.seenNonces.delete(nonce);
      else break;
    }
  }
}
