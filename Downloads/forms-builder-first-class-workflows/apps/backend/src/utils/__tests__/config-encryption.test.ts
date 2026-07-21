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
});
