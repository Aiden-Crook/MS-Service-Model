export class StringUtils {
  static slugify(text: string): string {
    return text
      .toString()
      .toLowerCase()
      .trim()
      .replace(/\s+/g, '-')
      .replace(/[^\w\-]+/g, '')
      .replace(/\-\-+/g, '-')
      .replace(/^-+/, '')
      .replace(/-+$/, '');
  }

  static truncate(text: string, maxLength: number, suffix: string = '...'): string {
    if (text.length <= maxLength) {
      return text;
    }
    return text.slice(0, maxLength - suffix.length) + suffix;
  }

  static capitalize(text: string): string {
    if (!text) return text;
    return text.charAt(0).toUpperCase() + text.slice(1).toLowerCase();
  }

  static capitalizeWords(text: string): string {
    return text
      .split(' ')
      .map((word) => this.capitalize(word))
      .join(' ');
  }

  static camelCase(text: string): string {
    return text
      .replace(/[-_\s]+(.)?/g, (_, char) => (char ? char.toUpperCase() : ''))
      .replace(/^(.)/, (char) => char.toLowerCase());
  }

  static kebabCase(text: string): string {
    return text
      .replace(/([a-z])([A-Z])/g, '$1-$2')
      .replace(/[\s_]+/g, '-')
      .toLowerCase();
  }

  static snakeCase(text: string): string {
    return text
      .replace(/([a-z])([A-Z])/g, '$1_$2')
      .replace(/[\s-]+/g, '_')
      .toLowerCase();
  }

  static pascalCase(text: string): string {
    return this.capitalize(this.camelCase(text));
  }

  static isEmpty(text: string | null | undefined): boolean {
    return text === null || text === undefined || text.trim().length === 0;
  }

  static isNotEmpty(text: string | null | undefined): boolean {
    return !this.isEmpty(text);
  }

  static equalsIgnoreCase(text1: string, text2: string): boolean {
    return text1.toLowerCase() === text2.toLowerCase();
  }

  static includesIgnoreCase(text: string, search: string): boolean {
    return text.toLowerCase().includes(search.toLowerCase());
  }

  static startsWithIgnoreCase(text: string, prefix: string): boolean {
    return text.toLowerCase().startsWith(prefix.toLowerCase());
  }

  static endsWithIgnoreCase(text: string, suffix: string): boolean {
    return text.toLowerCase().endsWith(suffix.toLowerCase());
  }

  static replaceAll(text: string, search: string, replacement: string): string {
    return text.split(search).join(replacement);
  }

  static removeAccents(text: string): string {
    return text.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  }

  static countWords(text: string): number {
    return text.trim().split(/\s+/).filter((word) => word.length > 0).length;
  }

  static reverse(text: string): string {
    return text.split('').reverse().join('');
  }

  static isPalindrome(text: string): boolean {
    const cleaned = text.toLowerCase().replace(/[^a-z0-9]/g, '');
    return cleaned === this.reverse(cleaned);
  }

  static generateRandomString(length: number = 10): string {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
    let result = '';
    for (let i = 0; i < length; i++) {
      result += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return result;
  }

  static generateAlphanumericString(length: number = 10): string {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
    let result = '';
    const randomValues = new Uint8Array(length);
    crypto.getRandomValues(randomValues);
    for (let i = 0; i < length; i++) {
      result += chars[randomValues[i] % chars.length];
    }
    return result;
  }

  static generateNumericString(length: number = 6): string {
    const chars = '0123456789';
    let result = '';
    const randomValues = new Uint8Array(length);
    crypto.getRandomValues(randomValues);
    for (let i = 0; i < length; i++) {
      result += chars[randomValues[i] % chars.length];
    }
    return result;
  }

  static maskEmail(email: string, maskChar: string = '*'): string {
    const [username, domain] = email.split('@');
    if (!username || !domain) return email;

    const visibleChars = Math.max(1, Math.floor(username.length / 3));
    const masked = username.slice(0, visibleChars) + maskChar.repeat(username.length - visibleChars);
    return `${masked}@${domain}`;
  }

  static maskPhone(phone: string, maskChar: string = '*'): string {
    const cleaned = phone.replace(/\D/g, '');
    if (cleaned.length < 4) return phone;

    const visibleStart = Math.max(2, Math.floor(cleaned.length / 3));
    const visibleEnd = Math.max(2, Math.floor(cleaned.length / 3));

    const start = cleaned.slice(0, visibleStart);
    const middle = maskChar.repeat(cleaned.length - visibleStart - visibleEnd);
    const end = cleaned.slice(-visibleEnd);

    return `${start}${middle}${end}`;
  }

  static extractUrls(text: string): string[] {
    const urlRegex = /(https?:\/\/[^\s]+)/g;
    return text.match(urlRegex) || [];
  }

  static extractEmails(text: string): string[] {
    const emailRegex = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g;
    return text.match(emailRegex) || [];
  }

  static extractPhoneNumbers(text: string): string[] {
    const phoneRegex = /(\+?1?[-.\s]?\(?\d{3}\)?[-.\s]?\d{3}[-.\s]?\d{4})/g;
    return text.match(phoneRegex) || [];
  }

  static isValidEmail(email: string): boolean {
    const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
    return emailRegex.test(email);
  }

  static isValidUrl(url: string): boolean {
    try {
      new URL(url);
      return true;
    } catch {
      return false;
    }
  }

  static isValidPhone(phone: string): boolean {
    const phoneRegex = /^(\+?1?[-.\s]?\(?\d{3}\)?[-.\s]?\d{3}[-.\s]?\d{4})$/;
    return phoneRegex.test(phone);
  }

  static sanitizeHtml(text: string): string {
    return text
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }

  static stripHtmlTags(text: string): string {
    return text.replace(/<[^>]*>/g, '');
  }

  static escapeRegex(text: string): string {
    return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  static padLeft(text: string, length: number, padChar: string = ' '): string {
    const padded = padChar.repeat(Math.max(0, length - text.length)) + text;
    return padded.slice(-length);
  }

  static padRight(text: string, length: number, padChar: string = ' '): string {
    const padded = text + padChar.repeat(Math.max(0, length - text.length));
    return padded.slice(0, length);
  }

  static formatCurrency(
    amount: number,
    currency: string = 'USD',
    locale: string = 'en-US'
  ): string {
    return new Intl.NumberFormat(locale, {
      style: 'currency',
      currency,
    }).format(amount);
  }

  static formatNumber(
    number: number,
    decimals: number = 2,
    locale: string = 'en-US'
  ): string {
    return new Intl.NumberFormat(locale, {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    }).format(number);
  }

  static formatBytes(bytes: number, decimals: number = 2): string {
    if (bytes === 0) return '0 Bytes';

    const k = 1024;
    const dm = decimals < 0 ? 0 : decimals;
    const sizes = ['Bytes', 'KB', 'MB', 'GB', 'TB', 'PB', 'EB', 'ZB', 'YB'];

    const i = Math.floor(Math.log(bytes) / Math.log(k));

    return `${parseFloat((bytes / Math.pow(k, i)).toFixed(dm))} ${sizes[i]}`;
  }

  static pluralize(count: number, singular: string, plural?: string): string {
    const word = count === 1 ? singular : plural || `${singular}s`;
    return `${count} ${word}`;
  }
}

export default StringUtils;
