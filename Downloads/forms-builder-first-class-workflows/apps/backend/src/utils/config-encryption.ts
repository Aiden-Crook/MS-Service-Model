import { EncryptionUtils } from './encryption-utils';
import { logger } from './logger';

export const SENSITIVE_CONFIG_KEYS = [
  'password',
  'authToken',
  'authValue',
  'authKey',
  'secretKey',
  'serviceRoleSecret',
  'anonKey',
  'clientSecret',
  'token',
  'keyValue',
  'accessToken',
  'botToken',
  'access_token',
  'refresh_token',
  'apiKey'
];

const ENCRYPTED_MARKER = '__enc_v1__';

interface EncryptedValue {
  __enc: typeof ENCRYPTED_MARKER;
  encrypted: string;
  salt: string;
  iv: string;
}

function isEncryptedValue(value: unknown): value is EncryptedValue {
  return (
    typeof value === 'object' &&
    value !== null &&
    (value as any).__enc === ENCRYPTED_MARKER
  );
}

let warnedMissingKey = false;

function getEncryptionKey(): string | null {
  const key = process.env.CONFIG_ENCRYPTION_KEY;
  if (!key) {
    if (!warnedMissingKey) {
      logger.warn('CONFIG_ENCRYPTION_KEY is not set — connector credentials will be stored in plaintext. Set this env var before deploying to production.');
      warnedMissingKey = true;
    }
    return null;
  }
  return key;
}

// GraphQL (and any future header-based auth) stores credentials as an array of {key, value}
// pairs under config.headers rather than a flat top-level field — encrypt every entry's value
// uniformly, since a header's name alone (e.g. "Authorization" vs. some custom name) isn't a
// reliable signal for whether it's a secret.
async function encryptHeaders(headers: any, key: string): Promise<any> {
  if (!Array.isArray(headers)) return headers;
  return Promise.all(headers.map(async (header) => {
    if (header && typeof header.value === 'string' && header.value.length > 0 && !isEncryptedValue(header.value)) {
      const { encrypted, salt, iv } = await EncryptionUtils.encryptWithPassword(header.value, key);
      return { ...header, value: { __enc: ENCRYPTED_MARKER, encrypted, salt, iv } as EncryptedValue };
    }
    return header;
  }));
}

async function decryptHeaders(headers: any, key: string | null): Promise<any> {
  if (!Array.isArray(headers)) return headers;
  return Promise.all(headers.map(async (header) => {
    if (header && isEncryptedValue(header.value)) {
      if (!key) return header;
      try {
        const value = await EncryptionUtils.decryptWithPassword(header.value.encrypted, header.value.iv, header.value.salt, key);
        return { ...header, value };
      } catch (error) {
        logger.error('Failed to decrypt header value — wrong key or corrupted ciphertext', error);
        return { ...header, value: null };
      }
    }
    return header;
  }));
}

export async function encryptSensitiveFields(config: Record<string, any>): Promise<Record<string, any>> {
  const key = getEncryptionKey();
  if (!key || !config) return config;

  const result: Record<string, any> = { ...config };

  for (const field of SENSITIVE_CONFIG_KEYS) {
    const value = result[field];
    if (typeof value === 'string' && value.length > 0 && !isEncryptedValue(value)) {
      const { encrypted, salt, iv } = await EncryptionUtils.encryptWithPassword(value, key);
      result[field] = { __enc: ENCRYPTED_MARKER, encrypted, salt, iv } as EncryptedValue;
    }
  }

  if (Array.isArray(result.headers)) {
    result.headers = await encryptHeaders(result.headers, key);
  }

  return result;
}

export async function decryptSensitiveFields(config: Record<string, any>): Promise<Record<string, any>> {
  const key = getEncryptionKey();
  if (!config) return config;

  const result: Record<string, any> = { ...config };

  for (const field of SENSITIVE_CONFIG_KEYS) {
    const value = result[field];
    if (isEncryptedValue(value)) {
      if (!key) {
        // Can't decrypt without a key; leave the encrypted marker in place rather than crash.
        continue;
      }
      try {
        result[field] = await EncryptionUtils.decryptWithPassword(value.encrypted, value.iv, value.salt, key);
      } catch (error) {
        // Wrong key or corrupted ciphertext for this one field shouldn't take down the whole
        // config (callers like findAll() decrypt many rows in one Promise.all).
        logger.error(`Failed to decrypt config field "${field}" — wrong key or corrupted ciphertext`, error);
        result[field] = null;
      }
    }
    // Plaintext (legacy, pre-encryption) values are left as-is.
  }

  if (Array.isArray(result.headers)) {
    result.headers = await decryptHeaders(result.headers, key);
  }

  return result;
}
