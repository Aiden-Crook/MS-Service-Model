export class TestHelpers {
  static createMockRequest(overrides?: any): any {
    return {
      headers: {},
      body: {},
      query: {},
      params: {},
      method: 'GET',
      url: '/',
      ...overrides,
    };
  }

  static createMockResponse(): any {
    const res: any = {
      status: (code: number) => {
        res.statusCode = code;
        return res;
      },
      json: (data: any) => {
        res.body = data;
        return res;
      },
      send: (data: any) => {
        res.body = data;
        return res;
      },
      setHeader: (name: string, value: string) => {
        res.headers = res.headers || {};
        res.headers[name] = value;
        return res;
      },
      getHeader: (name: string) => {
        return res.headers?.[name];
      },
      cookie: (name: string, value: string) => {
        res.cookies = res.cookies || {};
        res.cookies[name] = value;
        return res;
      },
      clearCookie: (name: string) => {
        res.cookies = res.cookies || {};
        delete res.cookies[name];
        return res;
      },
      redirect: (url: string) => {
        res.redirectUrl = url;
        return res;
      },
    };

    return res;
  }

  static createMockNext(): jest.Mock {
    return jest.fn();
  }

  static async waitFor(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  static mockDate(date: Date): jest.SpyInstance {
    return jest.spyOn(Date, 'now').mockReturnValue(date.getTime());
  }

  static restoreDate(mock: jest.SpyInstance): void {
    mock.mockRestore();
  }

  static mockEnv(variables: Record<string, string>): void {
    Object.entries(variables).forEach(([key, value]) => {
      process.env[key] = value;
    });
  }

  static clearEnv(variables: string[]): void {
    variables.forEach((key) => {
      delete process.env[key];
    });
  }

  static createMockPrismaClient(): any {
    return {
      $connect: jest.fn(),
      $disconnect: jest.fn(),
      $transaction: jest.fn(),
      $use: jest.fn(),
      $on: jest.fn(),
      user: {
        findMany: jest.fn(),
        findUnique: jest.fn(),
        findFirst: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
        delete: jest.fn(),
        count: jest.fn(),
        aggregate: jest.fn(),
        groupBy: jest.fn(),
      },
    };
  }

  static createMockRedisClient(): any {
    return {
      connect: jest.fn(),
      disconnect: jest.fn(),
      quit: jest.fn(),
      get: jest.fn(),
      set: jest.fn(),
      setEx: jest.fn(),
      del: jest.fn(),
      keys: jest.fn(),
      exists: jest.fn(),
      expire: jest.fn(),
      ttl: jest.fn(),
      incr: jest.fn(),
      incrBy: jest.fn(),
      decr: jest.fn(),
      decrBy: jest.fn(),
      mGet: jest.fn(),
      mSet: jest.fn(),
      multi: jest.fn(() => ({
        setEx: jest.fn().mockReturnThis(),
        del: jest.fn().mockReturnThis(),
        exec: jest.fn(),
      })),
      info: jest.fn(),
      on: jest.fn(),
    };
  }

  static createMockLogger(): any {
    return {
      debug: jest.fn(),
      info: jest.fn(),
      warn: jest.fn(),
      error: jest.fn(),
      setLevel: jest.fn(),
      createChildLogger: jest.fn(() => ({
        debug: jest.fn(),
        info: jest.fn(),
        warn: jest.fn(),
        error: jest.fn(),
      })),
    };
  }

  static captureConsole(method: 'log' | 'error' | 'warn' | 'info' = 'log'): {
    restore: () => void;
    getOutput: () => string[];
    clear: () => void;
  } {
    const original = console[method];
    const output: string[] = [];

    console[method] = (...args: any[]) => {
      output.push(args.map((arg) => (typeof arg === 'object' ? JSON.stringify(arg) : String(arg))).join(' '));
    };

    return {
      restore: () => {
        console[method] = original;
      },
      getOutput: () => [...output],
      clear: () => {
        output.length = 0;
      },
    };
  }

  static async withTimeout<T>(promise: Promise<T>, timeoutMs: number, errorMessage?: string): Promise<T> {
    const timeoutPromise = new Promise<T>((_, reject) => {
      setTimeout(() => reject(new Error(errorMessage || `Operation timed out after ${timeoutMs}ms`)), timeoutMs);
    });

    return Promise.race([promise, timeoutPromise]);
  }

  static retryOperation<T>(
    operation: () => Promise<T>,
    maxAttempts: number = 3,
    delayMs: number = 1000
  ): Promise<T> {
    let lastError: Error | undefined;

    return new Promise((resolve, reject) => {
      const attempt = async (attemptNumber: number) => {
        try {
          const result = await operation();
          resolve(result);
        } catch (error) {
          lastError = error as Error;
          if (attemptNumber < maxAttempts) {
            setTimeout(() => attempt(attemptNumber + 1), delayMs);
          } else {
            reject(lastError);
          }
        }
      };

      attempt(1);
    });
  }

  static generateTestData<T>(factory: () => T, count: number = 1): T[] {
    return Array.from({ length: count }, () => factory());
  }

  static randomItem<T>(array: T[]): T {
    return array[Math.floor(Math.random() * array.length)];
  }

  static randomNumber(min: number, max: number): number {
    return Math.floor(Math.random() * (max - min + 1)) + min;
  }

  static randomString(length: number = 10): string {
    return Math.random().toString(36).substring(2, 2 + length);
  }

  static randomEmail(): string {
    return `${this.randomString(8)}@${this.randomString(5)}.com`;
  }

  static randomPhoneNumber(): string {
    return `+1${this.randomNumber(100, 999)}${this.randomNumber(100, 999)}${this.randomNumber(1000, 9999)}`;
  }

  static randomDate(start: Date, end: Date): Date {
    return new Date(start.getTime() + Math.random() * (end.getTime() - start.getTime()));
  }

  static isPromise(value: any): boolean {
    return value && typeof value.then === 'function';
  }

  static async resolveValue<T>(value: T | Promise<T>): Promise<T> {
    return Promise.resolve(value);
  }

  static createSpyWithImplementation<T extends (...args: any[]) => any>(
    implementation?: T
  ): jest.Mock<ReturnType<T>, Parameters<T>> {
    return jest.fn(implementation);
  }

  static mockModule(modulePath: string, implementation: any): void {
    jest.doMock(modulePath, () => implementation);
  }

  static unmockModule(modulePath: string): void {
    jest.unmock(modulePath);
  }

  static clearAllMocks(): void {
    jest.clearAllMocks();
  }

  static resetAllMocks(): void {
    jest.resetAllMocks();
  }

  static restoreAllMocks(): void {
    jest.restoreAllMocks();
  }
}

export default TestHelpers;
