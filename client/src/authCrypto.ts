export type CredentialMode = "login" | "register";

export type EncryptedCredentialsEnvelope = {
  version: "v1";
  keyId: string;
  encryptedKey: string;
  iv: string;
  ciphertext: string;
};

export class AuthEncryptionUnavailableError extends Error {
  constructor(message = "Secure credential encryption requires HTTPS or localhost.") {
    super(message);
    this.name = "AuthEncryptionUnavailableError";
  }
}

type PublicKeyPayload = {
  keyId: string;
  algorithm: string;
  publicKeySpki: string;
};

type CachedPublicKey = {
  apiBaseUrl: string;
  keyId: string;
  publicKey: CryptoKey;
};

let cachedKey: CachedPublicKey | null = null;
let keyFetchInFlight: Promise<CachedPublicKey> | null = null;

function bytesToBase64(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function base64ToBytes(base64: string): Uint8Array<ArrayBuffer> {
  const binary = atob(base64);
  const buffer = new ArrayBuffer(binary.length);
  const bytes = new Uint8Array(buffer);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function getSubtleCrypto(): SubtleCrypto {
  const subtle = globalThis.crypto?.subtle;
  if (!subtle) {
    throw new AuthEncryptionUnavailableError();
  }
  return subtle;
}

function generateNonce(): string {
  if (typeof globalThis.crypto?.randomUUID === "function") {
    return globalThis.crypto.randomUUID();
  }
  const bytes = new Uint8Array(16);
  globalThis.crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

async function fetchAndImportPublicKey(apiBaseUrl: string): Promise<CachedPublicKey> {
  const subtle = getSubtleCrypto();
  const response = await fetch(`${apiBaseUrl}/auth/public-key`, {
    method: "GET",
    credentials: "include",
    cache: "no-store",
  });
  if (!response.ok) {
    throw new Error(`Unable to fetch authentication key (${response.status}).`);
  }
  const data = (await response.json()) as PublicKeyPayload;
  if (!data?.keyId || !data?.publicKeySpki) {
    throw new Error("Invalid authentication key response.");
  }
  const publicKey = await subtle.importKey(
    "spki",
    base64ToBytes(data.publicKeySpki),
    { name: "RSA-OAEP", hash: "SHA-256" },
    false,
    ["encrypt"],
  );
  const entry: CachedPublicKey = { apiBaseUrl, keyId: data.keyId, publicKey };
  cachedKey = entry;
  return entry;
}

async function getPublicKey(apiBaseUrl: string): Promise<CachedPublicKey> {
  if (cachedKey && cachedKey.apiBaseUrl === apiBaseUrl) {
    return cachedKey;
  }
  if (!keyFetchInFlight) {
    keyFetchInFlight = fetchAndImportPublicKey(apiBaseUrl).finally(() => {
      keyFetchInFlight = null;
    });
  }
  return keyFetchInFlight;
}

export function clearAuthPublicKeyCache() {
  cachedKey = null;
}

export function prefetchAuthPublicKey(apiBaseUrl: string) {
  if (!globalThis.crypto?.subtle) return;
  void getPublicKey(apiBaseUrl).catch(() => {
    // Ignore background prefetch errors; submit will surface connectivity failures.
  });
}

export async function encryptAuthCredentials(
  apiBaseUrl: string,
  mode: CredentialMode,
  credentials: Record<string, string>,
): Promise<EncryptedCredentialsEnvelope> {
  const subtle = getSubtleCrypto();
  const { keyId, publicKey } = await getPublicKey(apiBaseUrl);

  const encoder = new TextEncoder();
  const plaintext = encoder.encode(
    JSON.stringify({
      ...credentials,
      issuedAt: Date.now(),
      nonce: generateNonce(),
    }),
  );
  const additionalData = encoder.encode(`v1:${keyId}:${mode}`);
  const iv = new Uint8Array(new ArrayBuffer(12));
  globalThis.crypto.getRandomValues(iv);

  const aesKey = await subtle.generateKey({ name: "AES-GCM", length: 256 }, true, ["encrypt"]);
  const ciphertextBuffer = await subtle.encrypt(
    { name: "AES-GCM", iv, additionalData, tagLength: 128 },
    aesKey,
    plaintext,
  );
  const rawAesKey = await subtle.exportKey("raw", aesKey);
  const wrappedKeyBuffer = await subtle.encrypt({ name: "RSA-OAEP" }, publicKey, rawAesKey);

  return {
    version: "v1",
    keyId,
    encryptedKey: bytesToBase64(new Uint8Array(wrappedKeyBuffer)),
    iv: bytesToBase64(iv),
    ciphertext: bytesToBase64(new Uint8Array(ciphertextBuffer)),
  };
}
