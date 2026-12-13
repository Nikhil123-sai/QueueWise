export interface PasswordStrength {
  score: 0 | 1 | 2 | 3 | 4;
  label: 'Too weak' | 'Weak' | 'Fair' | 'Good' | 'Strong';
  checks: {
    length: boolean;
    uppercase: boolean;
    number: boolean;
    special: boolean;
  };
}

export function evaluatePasswordStrength(password: string): PasswordStrength {
  const checks = {
    length: password.length >= 8,
    uppercase: /[A-Z]/.test(password),
    number: /\d/.test(password),
    special: /[^A-Za-z0-9]/.test(password),
  };

  if (!password) {
    return { score: 0, label: 'Too weak', checks };
  }

  let score = 0;
  if (checks.length) score += 1;
  if (checks.uppercase) score += 1;
  if (checks.number) score += 1;
  if (checks.special) score += 1;

  const clamped = Math.min(4, score) as 0 | 1 | 2 | 3 | 4;
  const labels: Record<0 | 1 | 2 | 3 | 4, PasswordStrength['label']> = {
    0: 'Too weak',
    1: 'Weak',
    2: 'Fair',
    3: 'Good',
    4: 'Strong',
  };

  return {
    score: clamped,
    label: labels[clamped],
    checks,
  };
}

export function validateEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

export function validatePhone(phone: string): boolean {
  const digits = phone.replace(/[\s\-()]/g, '').replace(/^\+91/, '');
  return /^[6-9]\d{9}$/.test(digits) || /^\d{10}$/.test(digits);
}

export function normalizeSlotStatus(
  remainingSeats: number,
  capacity: number
): 'available' | 'limited' | 'full' {
  if (remainingSeats <= 0) return 'full';
  if (remainingSeats <= 2 || (capacity > 0 && remainingSeats / capacity <= 0.35)) {
    return 'limited';
  }
  return 'available';
}

export function validateServiceRating(rating: string | number): boolean {
  const num = typeof rating === 'number' ? rating : Number.parseFloat(String(rating).trim());
  return Number.isFinite(num) && num >= 1 && num <= 5;
}
