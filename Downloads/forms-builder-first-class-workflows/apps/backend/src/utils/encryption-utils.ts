import { webcrypto } from 'crypto';

export class EncryptionUtils {
  private static readonly ALGORITHM = 'AES-GCM';
  private static readonly KEY_LENGTH = 256;
  private static readonly IV_LENGTH = 12;
  private static readonly SALT_LENGTH = 16;

  static async generateKey(): Promise<any> {
    return await webcrypto.subtle.generateKey(
      {
        name: this.ALGORITHM,
        length: this.KEY_LENGTH,
      },
      true,
      ['encrypt', 'decrypt']
    );
  }

  static async generateKeyFromPassword(password: string, salt: Uint8Array): Promise<any> {
    const encoder = new TextEncoder();
    const passwordKey = await webcrypto.subtle.importKey(
      'raw',
      encoder.encode(password),
      'PBKDF2',
      false,
      ['deriveBits', 'deriveKey']
    );

    return await webcrypto.subtle.deriveKey(
      {
        name: 'PBKDF2',
        salt: salt,
        iterations: 100000,
        hash: 'SHA-256',
      },
      passwordKey,
      {
        name: this.ALGORITHM,
        length: this.KEY_LENGTH,
      },
      true,
      ['encrypt', 'decrypt']
    );
  }

  static async encrypt(data: string, key: any): Promise<{ encrypted: string; iv: string }> {
    const encoder = new TextEncoder();
    const iv = webcrypto.getRandomValues(new Uint8Array(this.IV_LENGTH));

    const encrypted = await webcrypto.subtle.encrypt(
      {
        name: this.ALGORITHM,
        iv: iv,
      },
      key,
      encoder.encode(data)
    );

    return {
      encrypted: this.bufferToBase64(encrypted as any),
      iv: this.bufferToBase64(iv as any),
    };
  }

  static async encryptWithPassword(data: string, password: string): Promise<{
    encrypted: string;
    salt: string;
    iv: string;
  }> {
    const salt = webcrypto.getRandomValues(new Uint8Array(this.SALT_LENGTH));
    const key = await this.generateKeyFromPassword(password, salt);
    const { encrypted, iv } = await this.encrypt(data, key);

    return {
      encrypted,
      salt: this.bufferToBase64(salt.buffer as any),
      iv,
    };
  }

  static async decrypt(encrypted: string, iv: string, key: any): Promise<string> {
    const decoder = new TextDecoder();
    const ivBuffer = this.base64ToBuffer(iv);
    const encryptedBuffer = this.base64ToBuffer(encrypted);

    const decrypted = await webcrypto.subtle.decrypt(
      {
        name: this.ALGORITHM,
        iv: ivBuffer,
      },
      key,
      encryptedBuffer
    );

    return decoder.decode(decrypted);
  }

  static async decryptWithPassword(
    encrypted: string,
    iv: string,
    salt: string,
    password: string
  ): Promise<string> {
    const saltBuffer = this.base64ToBuffer(salt);
    const key = await this.generateKeyFromPassword(password, saltBuffer);
    return await this.decrypt(encrypted, iv, key);
  }

  static async hash(data: string, algorithm: 'SHA-1' | 'SHA-256' | 'SHA-384' | 'SHA-512' = 'SHA-256'): Promise<string> {
    const encoder = new TextEncoder();
    const hashBuffer = await webcrypto.subtle.digest(algorithm, encoder.encode(data));
    return this.bufferToHex(hashBuffer);
  }

  static async hashPassword(password: string): Promise<{ hash: string; salt: string }> {
    const salt = webcrypto.getRandomValues(new Uint8Array(this.SALT_LENGTH));
    const hash = await this.hash(password + this.bufferToHex(salt.buffer as any));
    return {
      hash,
      salt: this.bufferToHex(salt.buffer as any),
    };
  }

  static async verifyPassword(password: string, hash: string, salt: string): Promise<boolean> {
    const computedHash = await this.hash(password + salt);
    return computedHash === hash;
  }

  static async generateHMAC(data: string, secret: string): Promise<string> {
    const encoder = new TextEncoder();
    const secretKey = await webcrypto.subtle.importKey(
      'raw',
      encoder.encode(secret),
      { name: 'HMAC', hash: 'SHA-256' },
      false,
      ['sign']
    );

    const signature = await webcrypto.subtle.sign('HMAC', secretKey, encoder.encode(data));
    return this.bufferToHex(signature);
  }

  static async verifyHMAC(data: string, signature: string, secret: string): Promise<boolean> {
    const computedSignature = await this.generateHMAC(data, secret);
    return computedSignature === signature;
  }

  static generateApiKey(prefix: string = 'api'): string {
    const timestamp = Date.now().toString(36);
    const randomPart = Array.from(crypto.getRandomValues(new Uint8Array(16)))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');

    return `${prefix}_${timestamp}_${randomPart}`;
  }

  static async generateJWT(payload: Record<string, any>, secret: string, expiresIn: string = '1h'): Promise<string> {
    const header = {
      alg: 'HS256',
      typ: 'JWT',
    };

    const now = Math.floor(Date.now() / 1000);
    const exp = now + this.parseDuration(expiresIn);

    const tokenPayload = {
      ...payload,
      iat: now,
      exp,
    };

    const encoder = new TextEncoder();
    const encodedHeader = this.base64UrlEncode(JSON.stringify(header));
    const encodedPayload = this.base64UrlEncode(JSON.stringify(tokenPayload));
    const data = `${encodedHeader}.${encodedPayload}`;

    const signature = await this.generateHMAC(data, secret);
    return `${data}.${this.base64UrlEncode(signature)}`;
  }

  static async verifyJWT(token: string, secret: string): Promise<Record<string, any> | null> {
    const parts = token.split('.');
    if (parts.length !== 3) return null;

    const [encodedHeader, encodedPayload, encodedSignature] = parts;
    const data = `${encodedHeader}.${encodedPayload}`;

    const signature = this.base64UrlDecode(encodedSignature);
    const computedSignature = await this.generateHMAC(data, secret);

    if (signature !== computedSignature) return null;

    try {
      const payload = JSON.parse(this.base64UrlDecode(encodedPayload));
      const now = Math.floor(Date.now() / 1000);

      if (payload.exp && payload.exp < now) {
        return null;
      }

      return payload;
    } catch {
      return null;
    }
  }

  private static parseDuration(duration: string): number {
    const match = duration.match(/^(\d+)(s|m|h|d)$/);
    if (!match) return 3600;

    const [, value, unit] = match;
    const num = parseInt(value, 10);

    switch (unit) {
      case 's':
        return num;
      case 'm':
        return num * 60;
      case 'h':
        return num * 3600;
      case 'd':
        return num * 86400;
      default:
        return 3600;
    }
  }

  private static bufferToBase64(buffer: ArrayBuffer): string {
    return Buffer.from(buffer as any).toString('base64');
  }

  private static base64ToBuffer(base64: string): Uint8Array {
    return new Uint8Array(Buffer.from(base64, 'base64'));
  }

  private static bufferToHex(buffer: ArrayBuffer): string {
    const bytes = new Uint8Array(buffer);
    return Array.from(bytes)
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }

  private static base64UrlEncode(str: string): string {
    return btoa(str)
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=/g, '');
  }

  private static base64UrlDecode(str: string): string {
    let base64 = str.replace(/-/g, '+').replace(/_/g, '/');
    while (base64.length % 4) {
      base64 += '=';
    }
    return atob(base64);
  }
}

export default EncryptionUtils;
