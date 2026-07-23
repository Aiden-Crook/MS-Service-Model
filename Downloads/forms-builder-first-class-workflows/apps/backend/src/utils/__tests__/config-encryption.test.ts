import { describe, it, expect, beforeEach, afterEach } from '@jest/globals';
import { encryptSensitiveFields, decryptSensitiveFields } from '../config-encryption';

describe('config-encryption', () => {
  const originalKey = process.env.CONFIG_ENCRYPTION_KEY;

  beforeEach(() => {
    process.env.CONFIG_ENCRYPTION_KEY = 'test-encryption-key-for-unit-tests-only';
  });

  afterEach(() => {
    process.env.CONFIG_ENCRYPTION_KEY = originalKey;
  });

  it('round-trips a known sensitive field (password)', async () => {
    const config = { host: 'db.example.com', port: 5432, password: 'super-secret' };
    const encrypted = await encryptSensitiveFields(config);

    expect(encrypted.host).toBe('db.example.com'); // non-sensitive fields untouched
    expect(encrypted.password).not.toBe('super-secret'); // sensitive field is now ciphertext

    const decrypted = await decryptSensitiveFields(encrypted);
    expect(decrypted).toEqual(config);
  });

  it('round-trips multiple sensitive fields at once', async () => {
    const config = {
      baseUrl: 'https://api.example.com',
      authToken: 'bearer-token-value',
      authValue: 'basic-auth-password'
    };
    const encrypted = await encryptSensitiveFields(config);
    expect(encrypted.authToken).not.toBe('bearer-token-value');
    expect(encrypted.authValue).not.toBe('basic-auth-password');

    const decrypted = await decryptSensitiveFields(encrypted);
    expect(decrypted).toEqual(config);
  });

  it('leaves config untouched when CONFIG_ENCRYPTION_KEY is not set', async () => {
    delete process.env.CONFIG_ENCRYPTION_KEY;
    const config = { password: 'super-secret' };
    const encrypted = await encryptSensitiveFields(config);
    expect(encrypted).toEqual(config); // dev fallback: skip encryption, don't throw

    const decrypted = await decryptSensitiveFields(encrypted);
    expect(decrypted).toEqual(config);
  });

  it('is a no-op on a config with no sensitive keys', async () => {
    const config = { host: 'db.example.com', port: 5432 };
    const encrypted = await encryptSensitiveFields(config);
    expect(encrypted).toEqual(config);
  });

  it('is idempotent-safe on decrypt: passing through an already-plaintext value on a fresh key mismatch does not throw', async () => {
    // Simulates a pre-existing plaintext row from before encryption was enabled.
    const config = { password: 'legacy-plaintext-password' };
    const decrypted = await decryptSensitiveFields(config);
    expect(decrypted.password).toBe('legacy-plaintext-password');
  });

  it('sets a field to null instead of throwing when decrypted with the wrong key, without affecting other fields', async () => {
    const config = { password: 'db-password', authToken: 'bearer-token' };
    const encrypted = await encryptSensitiveFields(config);

    // Simulate a key rotation: decrypt with a different key than was used to encrypt.
    process.env.CONFIG_ENCRYPTION_KEY = 'a-completely-different-key-for-this-test';
    const decrypted = await decryptSensitiveFields(encrypted);

    expect(decrypted.password).toBeNull();
    expect(decrypted.authToken).toBeNull();
  });

  it('does not let one corrupted field abort decryption of the rest of the config', async () => {
    const config = { password: 'db-password', host: 'db.example.com' };
    const encrypted = await encryptSensitiveFields(config);
    encrypted.password.encrypted = 'not-valid-base64-ciphertext!!!';

    const decrypted = await decryptSensitiveFields(encrypted);

    expect(decrypted.password).toBeNull();
    expect(decrypted.host).toBe('db.example.com');
  });

  it('round-trips GraphQL-style header values (config.headers[].value), not just top-level fields', async () => {
    const config = {
      endpoint: 'https://api.example.com/graphql',
      headers: [
        { key: 'Authorization', value: 'Bearer super-secret-token' },
        { key: 'X-Custom-Header', value: 'also-treated-as-sensitive' }
      ]
    };

    const encrypted = await encryptSensitiveFields(config);
    expect(encrypted.headers[0].key).toBe('Authorization'); // key name untouched
    expect(encrypted.headers[0].value).not.toBe('Bearer super-secret-token'); // value is now ciphertext
    expect(encrypted.headers[1].value).not.toBe('also-treated-as-sensitive');

    const decrypted = await decryptSensitiveFields(encrypted);
    expect(decrypted).toEqual(config);
  });

  it('sets a header value to null instead of throwing when decrypted with the wrong key', async () => {
    const config = { headers: [{ key: 'Authorization', value: 'Bearer secret' }] };
    const encrypted = await encryptSensitiveFields(config);

    process.env.CONFIG_ENCRYPTION_KEY = 'a-completely-different-key-for-this-test';
    const decrypted = await decryptSensitiveFields(encrypted);

    expect(decrypted.headers[0].value).toBeNull();
    expect(decrypted.headers[0].key).toBe('Authorization');
  });

  it('leaves config.headers untouched when it is not an array', async () => {
    const config = { headers: 'not-an-array' };
    const encrypted = await encryptSensitiveFields(config);
    expect(encrypted.headers).toBe('not-an-array');
  });
});
