export class DateUtils {
  static formatDate(date: Date | string, format: string = 'ISO'): string {
    const d = typeof date === 'string' ? new Date(date) : date;

    if (isNaN(d.getTime())) {
      throw new Error('Invalid date');
    }

    switch (format) {
      case 'ISO':
        return d.toISOString();
      case 'DATE':
        return d.toISOString().split('T')[0];
      case 'TIME':
        return d.toTimeString().split(' ')[0];
      case 'DATETIME':
        return d.toISOString().replace('T', ' ').split('.')[0];
      case 'HUMAN':
        return d.toLocaleDateString('en-US', {
          year: 'numeric',
          month: 'long',
          day: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
        });
      default:
        return d.toISOString();
    }
  }

  static addDays(date: Date | string, days: number): Date {
    const d = typeof date === 'string' ? new Date(date) : date;
    const result = new Date(d);
    result.setDate(result.getDate() + days);
    return result;
  }

  static addHours(date: Date | string, hours: number): Date {
    const d = typeof date === 'string' ? new Date(date) : date;
    const result = new Date(d);
    result.setHours(result.getHours() + hours);
    return result;
  }

  static addMinutes(date: Date | string, minutes: number): Date {
    const d = typeof date === 'string' ? new Date(date) : date;
    const result = new Date(d);
    result.setMinutes(result.getMinutes() + minutes);
    return result;
  }

  static addMonths(date: Date | string, months: number): Date {
    const d = typeof date === 'string' ? new Date(date) : date;
    const result = new Date(d);
    result.setMonth(result.getMonth() + months);
    return result;
  }

  static addYears(date: Date | string, years: number): Date {
    const d = typeof date === 'string' ? new Date(date) : date;
    const result = new Date(d);
    result.setFullYear(result.getFullYear() + years);
    return result;
  }

  static differenceInDays(date1: Date | string, date2: Date | string): number {
    const d1 = typeof date1 === 'string' ? new Date(date1) : date1;
    const d2 = typeof date2 === 'string' ? new Date(date2) : date2;
    const diffTime = Math.abs(d1.getTime() - d2.getTime());
    return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
  }

  static differenceInHours(date1: Date | string, date2: Date | string): number {
    const d1 = typeof date1 === 'string' ? new Date(date1) : date1;
    const d2 = typeof date2 === 'string' ? new Date(date2) : date2;
    const diffTime = Math.abs(d1.getTime() - d2.getTime());
    return Math.ceil(diffTime / (1000 * 60 * 60));
  }

  static differenceInMinutes(date1: Date | string, date2: Date | string): number {
    const d1 = typeof date1 === 'string' ? new Date(date1) : date1;
    const d2 = typeof date2 === 'string' ? new Date(date2) : date2;
    const diffTime = Math.abs(d1.getTime() - d2.getTime());
    return Math.ceil(diffTime / (1000 * 60));
  }

  static isAfter(date1: Date | string, date2: Date | string): boolean {
    const d1 = typeof date1 === 'string' ? new Date(date1) : date1;
    const d2 = typeof date2 === 'string' ? new Date(date2) : date2;
    return d1 > d2;
  }

  static isBefore(date1: Date | string, date2: Date | string): boolean {
    const d1 = typeof date1 === 'string' ? new Date(date1) : date1;
    const d2 = typeof date2 === 'string' ? new Date(date2) : date2;
    return d1 < d2;
  }

  static isSameDay(date1: Date | string, date2: Date | string): boolean {
    const d1 = typeof date1 === 'string' ? new Date(date1) : date1;
    const d2 = typeof date2 === 'string' ? new Date(date2) : date2;
    return (
      d1.getFullYear() === d2.getFullYear() &&
      d1.getMonth() === d2.getMonth() &&
      d1.getDate() === d2.getDate()
    );
  }

  static isToday(date: Date | string): boolean {
    const d = typeof date === 'string' ? new Date(date) : date;
    const today = new Date();
    return this.isSameDay(d, today);
  }

  static isPast(date: Date | string): boolean {
    const d = typeof date === 'string' ? new Date(date) : date;
    return this.isBefore(d, new Date());
  }

  static isFuture(date: Date | string): boolean {
    const d = typeof date === 'string' ? new Date(date) : date;
    return this.isAfter(d, new Date());
  }

  static startOfDay(date: Date | string): Date {
    const d = typeof date === 'string' ? new Date(date) : date;
    const result = new Date(d);
    result.setHours(0, 0, 0, 0);
    return result;
  }

  static endOfDay(date: Date | string): Date {
    const d = typeof date === 'string' ? new Date(date) : date;
    const result = new Date(d);
    result.setHours(23, 59, 59, 999);
    return result;
  }

  static startOfWeek(date: Date | string): Date {
    const d = typeof date === 'string' ? new Date(date) : date;
    const result = new Date(d);
    const day = result.getDay();
    const diff = result.getDate() - day + (day === 0 ? -6 : 1);
    result.setDate(diff);
    result.setHours(0, 0, 0, 0);
    return result;
  }

  static endOfWeek(date: Date | string): Date {
    const d = typeof date === 'string' ? new Date(date) : date;
    const result = new Date(d);
    const day = result.getDay();
    const diff = result.getDate() - day + (day === 0 ? 0 : 7);
    result.setDate(diff);
    result.setHours(23, 59, 59, 999);
    return result;
  }

  static startOfMonth(date: Date | string): Date {
    const d = typeof date === 'string' ? new Date(date) : date;
    const result = new Date(d);
    result.setDate(1);
    result.setHours(0, 0, 0, 0);
    return result;
  }

  static endOfMonth(date: Date | string): Date {
    const d = typeof date === 'string' ? new Date(date) : date;
    const result = new Date(d);
    result.setMonth(result.getMonth() + 1);
    result.setDate(0);
    result.setHours(23, 59, 59, 999);
    return result;
  }

  static convertToUTC(date: Date | string): Date {
    const d = typeof date === 'string' ? new Date(date) : date;
    return new Date(
      Date.UTC(
        d.getFullYear(),
        d.getMonth(),
        d.getDate(),
        d.getHours(),
        d.getMinutes(),
        d.getSeconds(),
        d.getMilliseconds()
      )
    );
  }

  static convertFromUTC(date: Date | string): Date {
    const d = typeof date === 'string' ? new Date(date) : date;
    return new Date(d);
  }

  static getTimezoneOffset(date?: Date | string): number {
    const d = date ? (typeof date === 'string' ? new Date(date) : date) : new Date();
    return d.getTimezoneOffset();
  }

  static formatDuration(ms: number): string {
    const seconds = Math.floor(ms / 1000);
    const minutes = Math.floor(seconds / 60);
    const hours = Math.floor(minutes / 60);
    const days = Math.floor(hours / 24);

    const remainingSeconds = seconds % 60;
    const remainingMinutes = minutes % 60;
    const remainingHours = hours % 24;

    const parts: string[] = [];
    if (days > 0) parts.push(`${days}d`);
    if (remainingHours > 0) parts.push(`${remainingHours}h`);
    if (remainingMinutes > 0) parts.push(`${remainingMinutes}m`);
    if (remainingSeconds > 0 || parts.length === 0) parts.push(`${remainingSeconds}s`);

    return parts.join(' ');
  }

  static parseDuration(duration: string): number {
    const regex = /(?:(\d+)d)?(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?/;
    const match = duration.match(regex);

    if (!match) {
      throw new Error('Invalid duration format. Use format like "1d2h3m4s"');
    }

    const [, days, hours, minutes, seconds] = match;
    let totalMs = 0;

    if (days) totalMs += parseInt(days, 10) * 24 * 60 * 60 * 1000;
    if (hours) totalMs += parseInt(hours, 10) * 60 * 60 * 1000;
    if (minutes) totalMs += parseInt(minutes, 10) * 60 * 1000;
    if (seconds) totalMs += parseInt(seconds, 10) * 1000;

    return totalMs;
  }
}

export default DateUtils;
