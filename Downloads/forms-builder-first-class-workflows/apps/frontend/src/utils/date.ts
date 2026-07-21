export type DateInput = string | number | Date;

export function formatDate(date: DateInput, options?: Intl.DateTimeFormatOptions): string {
  const dateObj = typeof date === 'string' ? parseISO(date) : new Date(date);
  return new Intl.DateTimeFormat(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    ...options,
  }).format(dateObj);
}

export function formatTime(date: DateInput, options?: Intl.DateTimeFormatOptions): string {
  const dateObj = typeof date === 'string' ? parseISO(date) : new Date(date);
  return new Intl.DateTimeFormat(undefined, {
    hour: 'numeric',
    minute: 'numeric',
    ...options,
  }).format(dateObj);
}

export function formatDateTime(date: DateInput, options?: Intl.DateTimeFormatOptions): string {
  const dateObj = typeof date === 'string' ? parseISO(date) : new Date(date);
  return new Intl.DateTimeFormat(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: 'numeric',
    ...options,
  }).format(dateObj);
}

export function formatDistanceToNow(date: DateInput, options?: { addSuffix?: boolean }): string {
  const dateObj = typeof date === 'string' ? parseISO(date) : new Date(date);
  const now = new Date();
  const diffInSeconds = Math.floor((now.getTime() - dateObj.getTime()) / 1000);

  const rtf = new Intl.RelativeTimeFormat(undefined, { numeric: 'auto' });

  if (diffInSeconds < 60) {
    return rtf.format(-diffInSeconds, 'second');
  }

  const diffInMinutes = Math.floor(diffInSeconds / 60);
  if (diffInMinutes < 60) {
    return rtf.format(-diffInMinutes, 'minute');
  }

  const diffInHours = Math.floor(diffInMinutes / 60);
  if (diffInHours < 24) {
    return rtf.format(-diffInHours, 'hour');
  }

  const diffInDays = Math.floor(diffInHours / 24);
  if (diffInDays < 30) {
    return rtf.format(-diffInDays, 'day');
  }

  const diffInMonths = Math.floor(diffInDays / 30);
  if (diffInMonths < 12) {
    return rtf.format(-diffInMonths, 'month');
  }

  const diffInYears = Math.floor(diffInMonths / 12);
  return rtf.format(-diffInYears, 'year');
}

export function parseISO(dateString: string): Date {
  return new Date(dateString);
}

export function subDays(date: DateInput, amount: number): Date {
  const dateObj = typeof date === 'string' ? parseISO(date) : new Date(date);
  const result = new Date(dateObj);
  result.setDate(result.getDate() - amount);
  return result;
}

export function addDays(date: DateInput, amount: number): Date {
  const dateObj = typeof date === 'string' ? parseISO(date) : new Date(date);
  const result = new Date(dateObj);
  result.setDate(result.getDate() + amount);
  return result;
}

export function startOfDay(date: DateInput): Date {
  const dateObj = typeof date === 'string' ? parseISO(date) : new Date(date);
  const result = new Date(dateObj);
  result.setHours(0, 0, 0, 0);
  return result;
}

export function endOfDay(date: DateInput): Date {
  const dateObj = typeof date === 'string' ? parseISO(date) : new Date(date);
  const result = new Date(dateObj);
  result.setHours(23, 59, 59, 999);
  return result;
}

export function isSameDay(dateLeft: DateInput, dateRight: DateInput): boolean {
  const left = typeof dateLeft === 'string' ? parseISO(dateLeft) : new Date(dateLeft);
  const right = typeof dateRight === 'string' ? parseISO(dateRight) : new Date(dateRight);
  return (
    left.getFullYear() === right.getFullYear() &&
    left.getMonth() === right.getMonth() &&
    left.getDate() === right.getDate()
  );
}

export function isValid(date: DateInput): boolean {
  const dateObj = typeof date === 'string' ? parseISO(date) : new Date(date);
  return dateObj instanceof Date && !isNaN(dateObj.getTime());
}

export function format(date: DateInput, formatStr: string): string {
  const dateObj = typeof date === 'string' ? parseISO(date) : new Date(date);
  
  const options: Intl.DateTimeFormatOptions = {};
  
  if (formatStr === 'PPP') {
    options.year = 'numeric';
    options.month = 'long';
    options.day = 'numeric';
  } else if (formatStr === 'PP') {
    options.year = 'numeric';
    options.month = 'short';
    options.day = 'numeric';
  } else {
    if (formatStr.includes('yyyy')) options.year = 'numeric';
    else if (formatStr.includes('yy')) options.year = '2-digit';
    
    if (formatStr.includes('MMMM')) options.month = 'long';
    else if (formatStr.includes('MMM')) options.month = 'short';
    else if (formatStr.includes('MM')) options.month = '2-digit';
    else if (formatStr.includes('M')) options.month = 'numeric';
    
    if (formatStr.includes('dd')) options.day = '2-digit';
    else if (formatStr.includes('d')) options.day = 'numeric';
    
    if (formatStr.includes('HH')) options.hour = '2-digit';
    else if (formatStr.includes('H')) options.hour = 'numeric';
    
    if (formatStr.includes('mm')) options.minute = '2-digit';
    else if (formatStr.includes('m')) options.minute = 'numeric';
    
    if (formatStr.includes('ss')) options.second = '2-digit';
    else if (formatStr.includes('s')) options.second = 'numeric';
  }
  
  return new Intl.DateTimeFormat(undefined, options).format(dateObj);
}
