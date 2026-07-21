import { z } from 'zod';

export class ValidationUtils {
  static sanitizeString(input: string): string {
    if (typeof input !== 'string') {
      return '';
    }

    return input
      .replace(/[<>]/g, '')
      .trim();
  }

  static sanitizeHtml(input: string): string {
    if (typeof input !== 'string') {
      return '';
    }

    // Allow HTML in all environments (canvas, test, prod)
    // We only remove potentially malicious script tags
    return input
      .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
      .trim();
  }

  static sanitizeEmail(email: string): string {
    if (typeof email !== 'string') {
      return '';
    }

    return email
      .toLowerCase()
      .trim()
      .replace(/\s+/g, '');
  }

  static sanitizeUrl(url: string): string {
    if (typeof url !== 'string') {
      return '';
    }

    return url.trim();
  }

  static sanitizePhoneNumber(phone: string): string {
    if (typeof phone !== 'string') {
      return '';
    }

    return phone.replace(/[^\d+\-\s()]/g, '').trim();
  }

  static sanitizeNumber(input: any): number | null {
    if (typeof input === 'number' && !isNaN(input)) {
      return input;
    }

    if (typeof input === 'string') {
      const sanitized = input.replace(/[^\d.-]/g, '');
      const parsed = parseFloat(sanitized);
      return isNaN(parsed) ? null : parsed;
    }

    return null;
  }

  static sanitizeBoolean(input: any): boolean {
    if (typeof input === 'boolean') {
      return input;
    }

    if (typeof input === 'string') {
      const lower = input.toLowerCase();
      return lower === 'true' || lower === '1' || lower === 'yes';
    }

    if (typeof input === 'number') {
      return input !== 0;
    }

    return false;
  }

  static sanitizeArray<T>(input: any, itemSanitizer?: (item: any) => T): T[] {
    if (!Array.isArray(input)) {
      return [];
    }

    return itemSanitizer ? input.map(itemSanitizer) : input;
  }

  static sanitizeObject<T extends Record<string, any>>(
    input: any,
    allowedKeys?: (keyof T)[]
  ): T {
    if (typeof input !== 'object' || input === null || Array.isArray(input)) {
      return {} as T;
    }

    const sanitized: Record<string, any> = {};

    Object.keys(input).forEach((key) => {
      if (allowedKeys) {
        if (allowedKeys.includes(key as keyof T)) {
          sanitized[key] = input[key];
        }
      } else {
        sanitized[key] = input[key];
      }
    });

    return sanitized as T;
  }

  static sanitizeInput(input: any, options?: {
    trim?: boolean;
    stripTags?: boolean;
    maxLength?: number;
  }): string {
    if (typeof input !== 'string') {
      return '';
    }

    let sanitized = input;

    if (options?.trim) {
      sanitized = sanitized.trim();
    }

    if (options?.stripTags) {
      sanitized = sanitized.replace(/<[^>]*>/g, '');
    }

    if (options?.maxLength) {
      sanitized = sanitized.substring(0, options.maxLength);
    }

    return sanitized;
  }

  static escapeHtml(input: string): string {
    if (typeof input !== 'string') {
      return '';
    }

    const escapeMap: Record<string, string> = {
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;',
      '/': '&#x2F;',
    };

    return input.replace(/[&<>"'/]/g, (char) => escapeMap[char]);
  }

  static unescapeHtml(input: string): string {
    if (typeof input !== 'string') {
      return '';
    }

    const unescapeMap: Record<string, string> = {
      '&amp;': '&',
      '&lt;': '<',
      '&gt;': '>',
      '&quot;': '"',
      '&#39;': "'",
      '&#x2F;': '/',
    };

    return input.replace(/&(amp|lt|gt|quot|#39|#x2F);/g, (match) => unescapeMap[match]);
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

  static isValidPhoneNumber(phone: string): boolean {
    const phoneRegex = /^\+?[\d\s\-\(\)]{10,}$/;
    return phoneRegex.test(phone);
  }

  static isValidUuid(uuid: string): boolean {
    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
    return uuidRegex.test(uuid);
  }

  static isValidDateString(dateString: string): boolean {
    return !isNaN(Date.parse(dateString));
  }

  static isValidDateStringFormat(dateString: string, format: 'ISO' | 'DATE' | 'DATETIME' | 'TIME'): boolean {
    try {
      const date = new Date(dateString);

      if (isNaN(date.getTime())) {
        return false;
      }

      switch (format) {
        case 'ISO':
          return /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{3})?Z?$/.test(dateString);
        case 'DATE':
          return /^\d{4}-\d{2}-\d{2}$/.test(dateString);
        case 'DATETIME':
          return /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(dateString);
        case 'TIME':
          return /^\d{2}:\d{2}:\d{2}$/.test(dateString);
        default:
          return false;
      }
    } catch {
      return false;
    }
  }

  static isValidNumber(input: any): boolean {
    if (typeof input === 'number') {
      return !isNaN(input) && isFinite(input);
    }

    if (typeof input === 'string') {
      const sanitized = input.replace(/[^\d.-]/g, '');
      const parsed = parseFloat(sanitized);
      return !isNaN(parsed) && isFinite(parsed);
    }

    return false;
  }

  static isValidInteger(input: any): boolean {
    if (typeof input === 'number') {
      return Number.isInteger(input) && isFinite(input);
    }

    if (typeof input === 'string') {
      const sanitized = input.replace(/[^\d.-]/g, '');
      const parsed = parseInt(sanitized, 10);
      return !isNaN(parsed) && isFinite(parsed);
    }

    return false;
  }

  static isValidRange(value: number, min: number, max: number): boolean {
    return value >= min && value <= max;
  }

  static isValidLength(value: string, min: number, max: number): boolean {
    return value.length >= min && value.length <= max;
  }

  static isString(value: any): value is string {
    return typeof value === 'string';
  }

  static isNumber(value: any): value is number {
    return typeof value === 'number' && !isNaN(value);
  }

  static isBoolean(value: any): value is boolean {
    return typeof value === 'boolean';
  }

  static isArray(value: any): value is any[] {
    return Array.isArray(value);
  }

  static isObject(value: any): value is Record<string, any> {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
  }

  static isFunction(value: any): value is Function {
    return typeof value === 'function';
  }

  static isDate(value: any): value is Date {
    return value instanceof Date && !isNaN(value.getTime());
  }

  static isEmpty(value: any): boolean {
    if (value === null || value === undefined) {
      return true;
    }

    if (typeof value === 'string') {
      return value.trim().length === 0;
    }

    if (Array.isArray(value)) {
      return value.length === 0;
    }

    if (typeof value === 'object') {
      return Object.keys(value).length === 0;
    }

    return false;
  }

  static isNotEmpty(value: any): boolean {
    return !this.isEmpty(value);
  }

  static createZodSchema<T extends z.ZodTypeAny>(schema: T): T {
    return schema;
  }

  static createStringSchema(options?: {
    minLength?: number;
    maxLength?: number;
    pattern?: RegExp;
    email?: boolean;
    url?: boolean;
    uuid?: boolean;
  }): z.ZodString {
    let schema = z.string();

    if (options?.minLength !== undefined) {
      schema = schema.min(options.minLength);
    }

    if (options?.maxLength !== undefined) {
      schema = schema.max(options.maxLength);
    }

    if (options?.pattern) {
      schema = schema.regex(options.pattern);
    }

    if (options?.email) {
      schema = schema.email();
    }

    if (options?.url) {
      schema = schema.url();
    }

    if (options?.uuid) {
      schema = schema.uuid();
    }

    return schema;
  }

  static createNumberSchema(options?: {
    min?: number;
    max?: number;
    integer?: boolean;
    positive?: boolean;
    nonNegative?: boolean;
  }): z.ZodNumber {
    let schema = z.number();

    if (options?.min !== undefined) {
      schema = schema.min(options.min);
    }

    if (options?.max !== undefined) {
      schema = schema.max(options.max);
    }

    if (options?.integer) {
      schema = schema.int();
    }

    if (options?.positive) {
      schema = schema.positive();
    }

    if (options?.nonNegative) {
      schema = schema.nonnegative();
    }

    return schema;
  }

  static createDateSchema(options?: {
    min?: Date;
    max?: Date;
  }): z.ZodDate {
    let schema = z.date();

    if (options?.min) {
      schema = schema.min(options.min);
    }

    if (options?.max) {
      schema = schema.max(options.max);
    }

    return schema;
  }

  static createArraySchema<T extends z.ZodTypeAny>(
    itemSchema: T,
    options?: {
      minLength?: number;
      maxLength?: number;
    }
  ): z.ZodArray<T> {
    let schema = z.array(itemSchema);

    if (options?.minLength !== undefined) {
      schema = schema.min(options.minLength);
    }

    if (options?.maxLength !== undefined) {
      schema = schema.max(options.maxLength);
    }

    return schema;
  }

  static createObjectSchema<T extends z.ZodRawShape>(shape: T): z.ZodObject<T> {
    return z.object(shape);
  }

  static validateWithSchema<T>(data: unknown, schema: z.ZodType<T>): {
    success: boolean;
    data?: T;
    errors?: z.ZodError;
  } {
    const result = schema.safeParse(data);

    if (result.success) {
      return {
        success: true,
        data: result.data,
      };
    }

    return {
      success: false,
      errors: result.error,
    };
  }

  static sanitizeAndValidate<T>(
    data: unknown,
    schema: z.ZodType<T>,
    sanitizer?: (data: unknown) => unknown
  ): {
    success: boolean;
    data?: T;
    errors?: z.ZodError;
  } {
    const sanitized = sanitizer ? sanitizer(data) : data;
    return this.validateWithSchema(sanitized, schema);
  }

  static createPaginationSchema() {
    return z.object({
      page: z.coerce.number().min(1).default(1),
      limit: z.coerce.number().min(1).max(100).default(10),
      sortBy: z.string().optional(),
      sortOrder: z.enum(['asc', 'desc']).default('asc'),
    });
  }

  static createSearchSchema() {
    return z.object({
      query: z.string().min(1).max(100),
      page: z.coerce.number().min(1).default(1),
      limit: z.coerce.number().min(1).max(100).default(10),
    });
  }

  static createIdSchema() {
    return z.string().uuid();
  }

  static createTimestampSchema() {
    return z.object({
      from: z.coerce.date().optional(),
      to: z.coerce.date().optional(),
    });
  }
}

export default ValidationUtils;
