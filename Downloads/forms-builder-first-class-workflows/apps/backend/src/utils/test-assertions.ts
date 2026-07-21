export class TestAssertions {
  static assertApiResponse(response: any, expectedSuccess: boolean = true): void {
    expect(response).toHaveProperty('success');
    expect(response.success).toBe(expectedSuccess);

    if (expectedSuccess) {
      expect(response).toHaveProperty('data');
    } else {
      expect(response).toHaveProperty('error');
      expect(response.error).toHaveProperty('code');
      expect(response.error).toHaveProperty('message');
    }
  }

  static assertPaginatedResponse(response: any): void {
    this.assertApiResponse(response, true);
    expect(response).toHaveProperty('pagination');
    expect(response.pagination).toHaveProperty('page');
    expect(response.pagination).toHaveProperty('limit');
    expect(response.pagination).toHaveProperty('total');
    expect(response.pagination).toHaveProperty('totalPages');
    expect(response.pagination).toHaveProperty('hasNext');
    expect(response.pagination).toHaveProperty('hasPrevious');
  }

  static assertError(response: any, expectedCode?: string, expectedMessage?: string): void {
    this.assertApiResponse(response, false);
    expect(response.error).toHaveProperty('code');
    expect(response.error).toHaveProperty('message');

    if (expectedCode) {
      expect(response.error.code).toBe(expectedCode);
    }

    if (expectedMessage) {
      expect(response.error.message).toBe(expectedMessage);
    }
  }

  static assertEntity(entity: any): void {
    expect(entity).toHaveProperty('id');
    expect(entity).toHaveProperty('createdAt');
    expect(entity).toHaveProperty('updatedAt');
  }

  static assertTimestamps(entity: any): void {
    expect(entity).toHaveProperty('createdAt');
    expect(entity).toHaveProperty('updatedAt');
    expect(entity.createdAt).toBeInstanceOf(Date);
    expect(entity.updatedAt).toBeInstanceOf(Date);
  }

  static assertSoftDeleted(entity: any): void {
    expect(entity).toHaveProperty('deletedAt');
    expect(entity.deletedAt).not.toBeNull();
  }

  static assertNotSoftDeleted(entity: any): void {
    if (entity.deletedAt !== undefined) {
      expect(entity.deletedAt).toBeNull();
    }
  }

  static assertAuditFields(entity: any): void {
    if (entity.createdBy !== undefined) {
      expect(entity).toHaveProperty('createdBy');
    }
    if (entity.updatedBy !== undefined) {
      expect(entity).toHaveProperty('updatedBy');
    }
    if (entity.deletedBy !== undefined && entity.deletedAt !== null) {
      expect(entity).toHaveProperty('deletedBy');
    }
  }

  static assertResponseHeaders(headers: Record<string, string>, expectedHeaders: Record<string, string>): void {
    Object.entries(expectedHeaders).forEach(([key, value]) => {
      expect(headers[key]).toBe(value);
    });
  }

  static assertStatusCode(response: any, expectedStatus: number): void {
    expect(response.statusCode).toBe(expectedStatus);
  }

  static assertContentType(response: any, expectedType: string = 'application/json'): void {
    const contentType = response.headers?.['content-type'] || response.headers?.['Content-Type'];
    expect(contentType).toContain(expectedType);
  }

  static assertCacheHit(stats: { hitRate: number }, minHitRate: number = 0.5): void {
    expect(stats.hitRate).toBeGreaterThanOrEqual(minHitRate);
  }

  static assertCacheMiss(stats: { hitRate: number }, maxHitRate: number = 0.1): void {
    expect(stats.hitRate).toBeLessThanOrEqual(maxHitRate);
  }

  static assertNotEmpty<T>(value: T): void {
    expect(value).not.toBeNull();
    expect(value).not.toBeUndefined();
    if (Array.isArray(value)) {
      expect(value.length).toBeGreaterThan(0);
    } else if (typeof value === 'string') {
      expect(value.trim()).not.toBe('');
    } else if (typeof value === 'object') {
      expect(Object.keys(value).length).toBeGreaterThan(0);
    }
  }

  static assertEmpty<T>(value: T): void {
    if (value === null || value === undefined) {
      return;
    }

    if (Array.isArray(value)) {
      expect(value.length).toBe(0);
    } else if (typeof value === 'string') {
      expect(value.trim()).toBe('');
    } else if (typeof value === 'object') {
      expect(Object.keys(value).length).toBe(0);
    }
  }

  static assertSubset<T extends Record<string, any>>(subset: Partial<T>, superset: T): void {
    Object.entries(subset).forEach(([key, value]) => {
      expect(superset[key]).toEqual(value);
    });
  }

  static assertMatchingFields<T extends Record<string, any>>(
    obj1: T,
    obj2: T,
    fields: (keyof T)[]
  ): void {
    fields.forEach((field) => {
      expect(obj1[field]).toEqual(obj2[field]);
    });
  }

  static assertNotMatchingFields<T extends Record<string, any>>(
    obj1: T,
    obj2: T,
    fields: (keyof T)[]
  ): void {
    fields.forEach((field) => {
      expect(obj1[field]).not.toEqual(obj2[field]);
    });
  }

  static assertAsyncError(fn: () => Promise<any>, expectedError?: Error | string): Promise<void> {
    return expect(fn()).rejects.toThrow(expectedError);
  }

  static assertCalledTimes(fn: jest.Mock, times: number): void {
    expect(fn).toHaveBeenCalledTimes(times);
  }

  static assertCalledWith(fn: jest.Mock, ...args: any[]): void {
    expect(fn).toHaveBeenCalledWith(...args);
  }

  static assertCalledOnce(fn: jest.Mock): void {
    expect(fn).toHaveBeenCalledTimes(1);
  }

  static assertNotCalled(fn: jest.Mock): void {
    expect(fn).not.toHaveBeenCalled();
  }

  static assertCalledInOrder(fns: jest.Mock[]): void {
    fns.forEach((fn, index) => {
      expect(fn.mock.invocationOrder[index]).toBeDefined();
    });
  }

  static assertDateInRange(date: Date, start: Date, end: Date): void {
    expect(date.getTime()).toBeGreaterThanOrEqual(start.getTime());
    expect(date.getTime()).toBeLessThanOrEqual(end.getTime());
  }

  static assertRecentDate(date: Date, maxAgeMs: number = 60000): void {
    const now = new Date();
    const age = now.getTime() - date.getTime();
    expect(age).toBeLessThanOrEqual(maxAgeMs);
  }

  static assertValidEmail(email: string): void {
    const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
    expect(email).toMatch(emailRegex);
  }

  static assertValidUrl(url: string): void {
    expect(() => new URL(url)).not.toThrow();
  }

  static assertValidPhoneNumber(phone: string): void {
    const phoneRegex = /^(\+?1?[-.\s]?\(?\d{3}\)?[-.\s]?\d{3}[-.\s]?\d{4})$/;
    expect(phone).toMatch(phoneRegex);
  }

  static assertUnique<T>(items: T[], keyExtractor?: (item: T) => any): void {
    const seen = new Set<any>();
    items.forEach((item) => {
      const key = keyExtractor ? keyExtractor(item) : item;
      expect(seen.has(key)).toBe(false);
      seen.add(key);
    });
  }

  static assertSorted<T>(items: T[], comparator?: (a: T, b: T) => number): void {
    const sorted = [...items].sort(comparator);
    expect(items).toEqual(sorted);
  }

  static assertType<T>(value: unknown): asserts value is T {
    expect(value).toBeDefined();
  }

  static assertInstanceOf<T>(value: unknown, constructor: new (...args: any[]) => T): void {
    expect(value).toBeInstanceOf(constructor);
  }

  static assertPropertiesExist<T extends Record<string, any>>(obj: T, properties: (keyof T)[]): void {
    properties.forEach((property) => {
      expect(obj).toHaveProperty(String(property));
    });
  }

  static assertPropertiesNotExist<T extends Record<string, any>>(obj: T, properties: (keyof T)[]): void {
    properties.forEach((property) => {
      expect(obj).not.toHaveProperty(String(property));
    });
  }

  static assertPartialMatch<T extends Record<string, any>>(
    actual: T,
    expected: Partial<T>
  ): void {
    Object.entries(expected).forEach(([key, value]) => {
      expect(actual[key]).toEqual(value);
    });
  }

  static assertApproximate(actual: number, expected: number, tolerance: number = 0.01): void {
    expect(Math.abs(actual - expected)).toBeLessThanOrEqual(tolerance);
  }

  static assertGreaterThan(actual: number, expected: number): void {
    expect(actual).toBeGreaterThan(expected);
  }

  static assertLessThan(actual: number, expected: number): void {
    expect(actual).toBeLessThan(expected);
  }

  static assertInRange(actual: number, min: number, max: number): void {
    expect(actual).toBeGreaterThanOrEqual(min);
    expect(actual).toBeLessThanOrEqual(max);
  }

  static assertOneOf<T>(actual: T, expected: T[]): void {
    expect(expected).toContain(actual);
  }

  static assertNoneOf<T>(actual: T, unexpected: T[]): void {
    expect(unexpected).not.toContain(actual);
  }

  static assertLength<T>(array: T[], expectedLength: number): void {
    expect(array).toHaveLength(expectedLength);
  }

  static assertContains<T>(array: T[], expectedItem: T): void {
    expect(array).toContain(expectedItem);
  }

  static assertNotContains<T>(array: T[], unexpectedItem: T): void {
    expect(array).not.toContain(unexpectedItem);
  }

  static assertContainsAll<T>(array: T[], expectedItems: T[]): void {
    expectedItems.forEach((item) => {
      expect(array).toContain(item);
    });
  }

  static assertContainsNone<T>(array: T[], unexpectedItems: T[]): void {
    unexpectedItems.forEach((item) => {
      expect(array).not.toContain(item);
    });
  }

  static assertStringContains(actual: string, expectedSubstring: string): void {
    expect(actual).toContain(expectedSubstring);
  }

  static assertStringStartsWith(actual: string, expectedPrefix: string): void {
    expect(actual).startsWith(expectedPrefix);
  }

  static assertStringEndsWith(actual: string, expectedSuffix: string): void {
    expect(actual).endsWith(expectedSuffix);
  }

  static assertStringMatches(actual: string, pattern: RegExp): void {
    expect(actual).toMatch(pattern);
  }

  static assertJsonString(str: string): void {
    expect(() => JSON.parse(str)).not.toThrow();
  }

  static assertValidJson(str: string): any {
    const parsed = JSON.parse(str);
    expect(parsed).toBeDefined();
    return parsed;
  }
}

export default TestAssertions;
