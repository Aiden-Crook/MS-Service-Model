export class ArrayUtils {
  static chunk<T>(array: T[], size: number): T[][] {
    const chunks: T[][] = [];
    for (let i = 0; i < array.length; i += size) {
      chunks.push(array.slice(i, i + size));
    }
    return chunks;
  }

  static groupBy<T>(array: T[], key: keyof T | ((item: T) => string)): Record<string, T[]> {
    const grouping: Record<string, T[]> = {};

    array.forEach((item) => {
      const groupKey = typeof key === 'function' ? key(item) : String(item[key]);
      if (!grouping[groupKey]) {
        grouping[groupKey] = [];
      }
      grouping[groupKey].push(item);
    });

    return grouping;
  }

  static unique<T>(array: T[]): T[] {
    return [...new Set(array)];
  }

  static uniqueBy<T>(array: T[], key: keyof T | ((item: T) => string)): T[] {
    const seen = new Set<string>();
    return array.filter((item) => {
      const itemKey = typeof key === 'function' ? key(item) : String(item[key]);
      if (seen.has(itemKey)) {
        return false;
      }
      seen.add(itemKey);
      return true;
    });
  }

  static intersection<T>(array1: T[], array2: T[]): T[] {
    return array1.filter((item) => array2.includes(item));
  }

  static difference<T>(array1: T[], array2: T[]): T[] {
    return array1.filter((item) => !array2.includes(item));
  }

  static union<T>(array1: T[], array2: T[]): T[] {
    return this.unique([...array1, ...array2]);
  }

  static sortBy<T>(array: T[], key: keyof T | ((item: T) => any), order: 'asc' | 'desc' = 'asc'): T[] {
    return [...array].sort((a, b) => {
      const valueA = typeof key === 'function' ? key(a) : a[key];
      const valueB = typeof key === 'function' ? key(b) : b[key];

      if (valueA < valueB) return order === 'asc' ? -1 : 1;
      if (valueA > valueB) return order === 'asc' ? 1 : -1;
      return 0;
    });
  }

  static shuffle<T>(array: T[]): T[] {
    const shuffled = [...array];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    return shuffled;
  }

  static sample<T>(array: T[], count: number = 1): T[] {
    const shuffled = this.shuffle(array);
    return shuffled.slice(0, Math.min(count, array.length));
  }

  static random<T>(array: T[]): T | undefined {
    if (array.length === 0) return undefined;
    return array[Math.floor(Math.random() * array.length)];
  }

  static first<T>(array: T[]): T | undefined {
    return array[0];
  }

  static last<T>(array: T[]): T | undefined {
    return array[array.length - 1];
  }

  static nth<T>(array: T[], index: number): T | undefined {
    if (index >= 0) {
      return array[index];
    }
    return array[array.length + index];
  }

  static flatten<T>(array: T[][]): T[] {
    return array.flat();
  }

  static flattenDeep<T>(array: any[]): T[] {
    return array.reduce<T[]>((acc, val) => {
      if (Array.isArray(val)) {
        acc.push(...ArrayUtils.flattenDeep<T>(val));
      } else {
        acc.push(val);
      }
      return acc;
    }, []);
  }

  static compact<T>(array: (T | null | undefined)[]): T[] {
    return array.filter((item) => item !== null && item !== undefined) as T[];
  }

  static omit<T extends Record<string, any>, K extends keyof T>(
    array: T[],
    keys: K[]
  ): Omit<T, K>[] {
    return array.map((item) => {
      const result = { ...item };
      keys.forEach((key) => delete result[key]);
      return result;
    });
  }

  static pick<T extends Record<string, any>, K extends keyof T>(
    array: T[],
    keys: K[]
  ): Pick<T, K>[] {
    return array.map((item) => {
      const result = {} as Pick<T, K>;
      keys.forEach((key) => {
        if (key in item) {
          result[key] = item[key];
        }
      });
      return result;
    });
  }

  static partition<T>(array: T[], predicate: (item: T) => boolean): [T[], T[]] {
    const truthy: T[] = [];
    const falsy: T[] = [];

    array.forEach((item) => {
      if (predicate(item)) {
        truthy.push(item);
      } else {
        falsy.push(item);
      }
    });

    return [truthy, falsy];
  }

  static sum(array: number[]): number {
    return array.reduce((sum, num) => sum + num, 0);
  }

  static average(array: number[]): number {
    if (array.length === 0) return 0;
    return this.sum(array) / array.length;
  }

  static min(array: number[]): number {
    return Math.min(...array);
  }

  static max(array: number[]): number {
    return Math.max(...array);
  }

  static median(array: number[]): number {
    if (array.length === 0) return 0;

    const sorted = [...array].sort((a, b) => a - b);
    const mid = Math.floor(sorted.length / 2);

    if (sorted.length % 2 === 0) {
      return (sorted[mid - 1] + sorted[mid]) / 2;
    }

    return sorted[mid];
  }

  static mode<T>(array: T[]): T[] {
    const frequency = new Map<T, number>();
    array.forEach((item) => {
      frequency.set(item, (frequency.get(item) || 0) + 1);
    });

    const maxFrequency = Math.max(...frequency.values());
    return [...frequency.entries()]
      .filter(([_, count]) => count === maxFrequency)
      .map(([item]) => item);
  }

  static countBy<T>(array: T[], key: keyof T | ((item: T) => string)): Record<string, number> {
    const counts: Record<string, number> = {};

    array.forEach((item) => {
      const itemKey = typeof key === 'function' ? key(item) : String(item[key]);
      counts[itemKey] = (counts[itemKey] || 0) + 1;
    });

    return counts;
  }

  static keyBy<T extends Record<string, any>>(
    array: T[],
    key: keyof T | ((item: T) => string)
  ): Record<string, T> {
    const result: Record<string, T> = {};

    array.forEach((item) => {
      const itemKey = typeof key === 'function' ? key(item) : String(item[key]);
      result[itemKey] = item;
    });

    return result;
  }

  static isEmpty<T>(array: T[]): boolean {
    return array.length === 0;
  }

  static isNotEmpty<T>(array: T[]): boolean {
    return array.length > 0;
  }

  static range(start: number, end: number, step: number = 1): number[] {
    const result: number[] = [];
    for (let i = start; i < end; i += step) {
      result.push(i);
    }
    return result;
  }

  static zip<T, U>(array1: T[], array2: U[]): [T, U][] {
    const length = Math.min(array1.length, array2.length);
    return Array.from({ length }, (_, i) => [array1[i], array2[i]]);
  }

  static unzip<T, U>(array: [T, U][]): [T[], U[]] {
    return array.reduce(
      (acc, [a, b]) => {
        acc[0].push(a);
        acc[1].push(b);
        return acc;
      },
      [[], []] as [T[], U[]]
    );
  }

  static rotate<T>(array: T[], positions: number): T[] {
    const len = array.length;
    if (len === 0) return [];

    const normalizedPositions = ((positions % len) + len) % len;
    return [...array.slice(normalizedPositions), ...array.slice(0, normalizedPositions)];
  }

  static move<T>(array: T[], from: number, to: number): T[] {
    const result = [...array];
    const [removed] = result.splice(from, 1);
    result.splice(to, 0, removed);
    return result;
  }

  static insert<T>(array: T[], index: number, ...items: T[]): T[] {
    const result = [...array];
    result.splice(index, 0, ...items);
    return result;
  }

  static remove<T>(array: T[], index: number, count: number = 1): T[] {
    const result = [...array];
    result.splice(index, count);
    return result;
  }

  static replace<T>(array: T[], index: number, ...items: T[]): T[] {
    const result = [...array];
    result.splice(index, items.length, ...items);
    return result;
  }

  static take<T>(array: T[], count: number): T[] {
    return array.slice(0, count);
  }

  static takeLast<T>(array: T[], count: number): T[] {
    return array.slice(-count);
  }

  static drop<T>(array: T[], count: number): T[] {
    return array.slice(count);
  }

  static dropLast<T>(array: T[], count: number): T[] {
    return array.slice(0, -count);
  }

  static takeWhile<T>(array: T[], predicate: (item: T) => boolean): T[] {
    const result: T[] = [];
    for (const item of array) {
      if (predicate(item)) {
        result.push(item);
      } else {
        break;
      }
    }
    return result;
  }

  static dropWhile<T>(array: T[], predicate: (item: T) => boolean): T[] {
    let startIndex = 0;
    while (startIndex < array.length && predicate(array[startIndex])) {
      startIndex++;
    }
    return array.slice(startIndex);
  }
}

export default ArrayUtils;
