// A small, hardcoded denylist of the most common breached/weak passwords -
// not a substitute for a real breach-database check (e.g. HaveIBeenPwned),
// but catches the handful of passwords that show up at the top of every
// leaked-credential list year after year.
const COMMON_PASSWORDS = new Set([
  'password', 'password1', 'password123', '12345678', '123456789',
  '1234567890', 'qwerty123', 'qwertyuiop', 'letmein123', 'admin1234',
  'welcome123', 'iloveyou1', 'monkey123', 'dragon123', 'football1',
  'abc123456', 'passw0rd', 'p@ssw0rd', 'changeme1', 'trustno1',
]);

export interface PasswordValidationResult {
  valid: boolean;
  message?: string;
}

export function validatePassword(password: string): PasswordValidationResult {
  if (!password || password.length < 10) {
    return { valid: false, message: 'Password must be at least 10 characters long' };
  }
  if (!/[a-zA-Z]/.test(password)) {
    return { valid: false, message: 'Password must contain at least one letter' };
  }
  if (!/[0-9]/.test(password)) {
    return { valid: false, message: 'Password must contain at least one number' };
  }
  if (COMMON_PASSWORDS.has(password.toLowerCase())) {
    return { valid: false, message: 'This password is too common - please choose a less predictable one' };
  }
  return { valid: true };
}
