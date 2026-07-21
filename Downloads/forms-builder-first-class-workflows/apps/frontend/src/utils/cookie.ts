export interface CookieOptions {
  expires?: number | Date;
  path?: string;
  domain?: string;
  secure?: boolean;
  sameSite?: 'strict' | 'lax' | 'none';
}

function encode(str: string): string {
  return encodeURIComponent(str).replace(
    /%(2[346B]|5E|60|7C)/g,
    decodeURIComponent
  ).replace(/[()]/g, escape);
}

function decode(str: string): string {
  return str.replace(/(%[\dA-F]{2})+/gi, decodeURIComponent);
}

export function get(name: string): string | undefined {
  if (typeof document === 'undefined') {
    return undefined;
  }

  const cookies = document.cookie ? document.cookie.split('; ') : [];
  const jar: Record<string, string> = {};

  for (let i = 0; i < cookies.length; i++) {
    const parts = cookies[i].split('=');
    const value = parts.slice(1).join('=');

    try {
      const found = decodeURIComponent(parts[0]);
      jar[found] = decode(value);
    } catch (e) {
      // Ignore malformed cookies
    }
  }

  return jar[name];
}

export function set(name: string, value: string, options: CookieOptions = {}): void {
  if (typeof document === 'undefined') {
    return;
  }

  let expires = options.expires;
  
  if (typeof expires === 'number') {
    const date = new Date();
    date.setDate(date.getDate() + expires);
    expires = date;
  }

  const expiresStr = expires instanceof Date 
    ? `; expires=${expires.toUTCString()}` 
    : '';

  const path = options.path ? `; path=${options.path}` : '';
  const domain = options.domain ? `; domain=${options.domain}` : '';
  const secure = options.secure ? '; secure' : '';
  const sameSite = options.sameSite ? `; samesite=${options.sameSite}` : '';

  document.cookie = `${encode(name)}=${encode(value)}${expiresStr}${path}${domain}${secure}${sameSite}`;
}

export function remove(name: string, options: Pick<CookieOptions, 'path' | 'domain'> = {}): void {
  set(name, '', {
    expires: new Date(0),
    ...options,
  });
}

export function withCookieJar(): Cookies {
  return {
    get,
    set,
    remove,
  };
}

export interface Cookies {
  get: (name: string) => string | undefined;
  set: (name: string, value: string, options?: CookieOptions) => void;
  remove: (name: string, options?: Pick<CookieOptions, 'path' | 'domain'>) => void;
}

export default withCookieJar();
