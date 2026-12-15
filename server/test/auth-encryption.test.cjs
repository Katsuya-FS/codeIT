const test = require('node:test');
const assert = require('node:assert/strict');
const { createServer } = require('node:http');
const { generateKeyPairSync, randomUUID } = require('node:crypto');
const { createApiHandler } = require('../src/http/api');
const { AuthController, authRoutes } = require('../src/identity/auth.controller');
const { CredentialEncryptionService, KEY_ROTATED_MESSAGE } = require('../src/identity/credential-encryption.service');

async function encryptWithWebCrypto(publicKeySpki, keyId, mode, payload) {
  const subtle = globalThis.crypto.subtle;
  const spkiBytes = Buffer.from(publicKeySpki, 'base64');
  const rsaKey = await subtle.importKey(
    'spki',
    spkiBytes,
    { name: 'RSA-OAEP', hash: 'SHA-256' },
    false,
    ['encrypt'],
  );
  const aesKey = await subtle.generateKey({ name: 'AES-GCM', length: 256 }, true, ['encrypt']);
  const iv = globalThis.crypto.getRandomValues(new Uint8Array(12));
  const encoder = new TextEncoder();
  const plaintext = encoder.encode(JSON.stringify(payload));
  const additionalData = encoder.encode(`v1:${keyId}:${mode}`);
  const ciphertext = await subtle.encrypt(
    { name: 'AES-GCM', iv, additionalData, tagLength: 128 },
    aesKey,
    plaintext,
  );
  const rawAes = await subtle.exportKey('raw', aesKey);
  const encryptedKey = await subtle.encrypt({ name: 'RSA-OAEP' }, rsaKey, rawAes);
  return {
    version: 'v1',
    keyId,
    encryptedKey: Buffer.from(encryptedKey).toString('base64'),
    iv: Buffer.from(iv).toString('base64'),
    ciphertext: Buffer.from(ciphertext).toString('base64'),
  };
}

function createAuthTestServer(t, encryption) {
  const captured = { login: [], register: [] };
  const authService = {
    async register(dto) {
      captured.register.push(dto);
      return {
        user: { id: 'user-1', email: dto.email, displayName: dto.displayName, role: 'Student' },
        accessToken: 'access-token-register',
        refreshToken: 'refresh-token-register',
      };
    },
    async login(dto) {
      captured.login.push(dto);
      return {
        user: { id: 'user-1', email: dto.email, displayName: 'Ada Lovelace', role: 'Student' },
        accessToken: 'access-token-login',
        refreshToken: 'refresh-token-login',
      };
    },
    async refresh() { throw new Error('unused'); },
    async logout() {},
    async authenticate() { throw new Error('unused'); },
  };
  const controller = new AuthController(authService, { NODE_ENV: 'test' }, encryption);
  const server = createServer(createApiHandler(
    authRoutes(controller),
    authService,
    { FRONTEND_ORIGIN: 'http://localhost:5173', TRUST_PROXY_HOPS: 0, NODE_ENV: 'test' },
  ));
  return {
    captured,
    async start() {
      await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
      t.after(() => {
        server.closeAllConnections();
        return new Promise((resolve) => server.close(resolve));
      });
      return `http://127.0.0.1:${server.address().port}/api/v1`;
    },
  };
}

test('decrypts Web Crypto register and login envelopes and sets refresh cookies', async (t) => {
  const encryption = new CredentialEncryptionService({ NODE_ENV: 'test' });
  const harness = createAuthTestServer(t, encryption);
  const baseUrl = await harness.start();

  const keyRes = await fetch(`${baseUrl}/auth/public-key`);
  assert.equal(keyRes.status, 200);
  assert.equal(keyRes.headers.get('cache-control'), 'no-store');
  const keyInfo = await keyRes.json();
  assert.equal(keyInfo.algorithm, 'RSA-OAEP-256+AES-256-GCM');
  assert.ok(keyInfo.keyId);
  assert.ok(keyInfo.publicKeySpki);

  const registerEnvelope = await encryptWithWebCrypto(keyInfo.publicKeySpki, keyInfo.keyId, 'register', {
    displayName: 'Ada Lovelace',
    email: 'ada@example.com',
    password: 'StrongPassword!123',
    issuedAt: Date.now(),
    nonce: randomUUID(),
  });
  const regRes = await fetch(`${baseUrl}/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(registerEnvelope),
  });
  assert.equal(regRes.status, 201);
  assert.match(regRes.headers.get('set-cookie') ?? '', /codeit_refresh=refresh-token-register/);
  const regBody = await regRes.json();
  assert.equal(regBody.accessToken, 'access-token-register');
  assert.equal(harness.captured.register.length, 1);
  assert.equal(harness.captured.register[0].email, 'ada@example.com');
  assert.equal(harness.captured.register[0].password, 'StrongPassword!123');
  assert.equal(harness.captured.register[0].displayName, 'Ada Lovelace');

  const loginEnvelope = await encryptWithWebCrypto(keyInfo.publicKeySpki, keyInfo.keyId, 'login', {
    email: 'ada@example.com',
    password: 'StrongPassword!123',
    issuedAt: Date.now(),
    nonce: randomUUID(),
  });
  const loginRes = await fetch(`${baseUrl}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(loginEnvelope),
  });
  assert.equal(loginRes.status, 200);
  assert.match(loginRes.headers.get('set-cookie') ?? '', /codeit_refresh=refresh-token-login/);
  assert.equal(harness.captured.login.length, 1);
  assert.equal(harness.captured.login[0].password, 'StrongPassword!123');
});

test('rejects plaintext requests, replayed nonces, and expired timestamps', async (t) => {
  const encryption = new CredentialEncryptionService({ NODE_ENV: 'test' });
  const harness = createAuthTestServer(t, encryption);
  const baseUrl = await harness.start();
  const keyInfo = await (await fetch(`${baseUrl}/auth/public-key`)).json();

  const plainLoginRes = await fetch(`${baseUrl}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'ada@example.com', password: 'StrongPassword!123' }),
  });
  assert.equal(plainLoginRes.status, 400);

  const plainRegisterRes = await fetch(`${baseUrl}/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ displayName: 'Ada', email: 'ada@example.com', password: 'StrongPassword!123' }),
  });
  assert.equal(plainRegisterRes.status, 400);

  const loginEnvelope = await encryptWithWebCrypto(keyInfo.publicKeySpki, keyInfo.keyId, 'login', {
    email: 'ada@example.com',
    password: 'StrongPassword!123',
    issuedAt: Date.now(),
    nonce: randomUUID(),
  });
  assert.equal((await fetch(`${baseUrl}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(loginEnvelope),
  })).status, 200);

  // Replaying the exact same login envelope must be rejected
  assert.equal((await fetch(`${baseUrl}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(loginEnvelope),
  })).status, 400);

  // Expired issuedAt (> 5 minutes old) is rejected
  const expiredEnvelope = await encryptWithWebCrypto(keyInfo.publicKeySpki, keyInfo.keyId, 'login', {
    email: 'ada@example.com',
    password: 'StrongPassword!123',
    issuedAt: Date.now() - 6 * 60 * 1000,
    nonce: randomUUID(),
  });
  assert.equal((await fetch(`${baseUrl}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(expiredEnvelope),
  })).status, 400);
});

test('rejects tampered payloads, cross-endpoint envelopes, unknown keyIds, and invalid inner DTOs', async (t) => {
  const encryption = new CredentialEncryptionService({ NODE_ENV: 'test' });
  const harness = createAuthTestServer(t, encryption);
  const baseUrl = await harness.start();
  const keyInfo = await (await fetch(`${baseUrl}/auth/public-key`)).json();

  // Cross-endpoint envelope (encrypted for login, sent to register) fails AAD check
  const crossEnvelope = await encryptWithWebCrypto(keyInfo.publicKeySpki, keyInfo.keyId, 'login', {
    displayName: 'Ada Lovelace',
    email: 'ada@example.com',
    password: 'StrongPassword!123',
    issuedAt: Date.now(),
    nonce: randomUUID(),
  });
  assert.equal((await fetch(`${baseUrl}/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(crossEnvelope),
  })).status, 400);

  // Tampered ciphertext fails GCM authentication
  const tamperedBytes = Buffer.from(crossEnvelope.ciphertext, 'base64');
  tamperedBytes[0] ^= 0xff;
  assert.equal((await fetch(`${baseUrl}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...crossEnvelope, ciphertext: tamperedBytes.toString('base64') }),
  })).status, 400);

  // Unknown keyId returns rotated-key message so client can refresh and retry
  const unknownKeyRes = await fetch(`${baseUrl}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...crossEnvelope, keyId: '0000000000000000' }),
  });
  assert.equal(unknownKeyRes.status, 400);
  assert.equal((await unknownKeyRes.json()).message, KEY_ROTATED_MESSAGE);

  // Inner DTO validation runs after decryption
  const shortPasswordEnvelope = await encryptWithWebCrypto(keyInfo.publicKeySpki, keyInfo.keyId, 'register', {
    displayName: 'Ada Lovelace',
    email: 'ada@example.com',
    password: 'short',
    issuedAt: Date.now(),
    nonce: randomUUID(),
  });
  const shortRes = await fetch(`${baseUrl}/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(shortPasswordEnvelope),
  });
  assert.equal(shortRes.status, 400);
  const shortBody = await shortRes.json();
  assert.ok(Array.isArray(shortBody.message));
  assert.ok(shortBody.message.some((msg) => msg.toLowerCase().includes('password')));
  assert.equal(harness.captured.register.length, 0);
  assert.equal(harness.captured.login.length, 0);
});

test('supports RSA key rotation via AUTH_ENCRYPTION_PREVIOUS_PRIVATE_KEY and requires key in production', async (t) => {
  assert.throws(
    () => new CredentialEncryptionService({ NODE_ENV: 'production' }),
    /AUTH_ENCRYPTION_PRIVATE_KEY is required in production/,
  );

  const oldPair = generateKeyPairSync('rsa', { modulusLength: 2048 });
  const newPair = generateKeyPairSync('rsa', { modulusLength: 2048 });
  const oldPem = oldPair.privateKey.export({ type: 'pkcs8', format: 'pem' }).toString();
  const newPem = newPair.privateKey.export({ type: 'pkcs8', format: 'pem' }).toString();

  // Escaped newlines in env var format
  const escapedNewPem = newPem.replace(/\n/g, '\\n');

  const oldService = new CredentialEncryptionService({ NODE_ENV: 'production', AUTH_ENCRYPTION_PRIVATE_KEY: oldPem });
  const oldKey = oldService.getPublicKey();

  const rotatedService = new CredentialEncryptionService({
    NODE_ENV: 'production',
    AUTH_ENCRYPTION_PRIVATE_KEY: escapedNewPem,
    AUTH_ENCRYPTION_PREVIOUS_PRIVATE_KEY: oldPem,
  });
  const rotatedKey = rotatedService.getPublicKey();
  assert.notEqual(rotatedKey.keyId, oldKey.keyId);

  const harness = createAuthTestServer(t, rotatedService);
  const baseUrl = await harness.start();

  // Public key endpoint advertises the new key
  const keyRes = await fetch(`${baseUrl}/auth/public-key`);
  assert.equal((await keyRes.json()).keyId, rotatedKey.keyId);

  // Envelope encrypted with the previous key still succeeds during rotation window
  const legacyEnvelope = await encryptWithWebCrypto(oldKey.publicKeySpki, oldKey.keyId, 'login', {
    email: 'ada@example.com',
    password: 'StrongPassword!123',
    issuedAt: Date.now(),
    nonce: randomUUID(),
  });
  const loginRes = await fetch(`${baseUrl}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(legacyEnvelope),
  });
  assert.equal(loginRes.status, 200);
  assert.equal(harness.captured.login[0].password, 'StrongPassword!123');
});
