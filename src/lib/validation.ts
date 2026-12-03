import { ConsumerCategory } from '../types';

export function formatPKR(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return `Rs. ${safe.toLocaleString('en-PK', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function generateBillRef(): string {
  const year = new Date().getFullYear();
  const rand = Math.floor(100000 + Math.random() * 900000);
  return `SEBP-${year}-${rand}`;
}

export function validateFullName(name: string): string | null {
  const trimmed = name.trim();
  if (!trimmed) return 'Full name is required.';
  if (trimmed.length < 2) return 'Full name must be at least 2 characters.';
  if (trimmed.length > 100) return 'Full name cannot exceed 100 characters.';
  if (!/^[a-zA-Z\s.'-]+$/.test(trimmed)) {
    return 'Full name can only contain letters, spaces, dots, hyphens, and apostrophes.';
  }
  return null;
}

export function validateEmail(email: string): string | null {
  const trimmed = email.trim();
  if (!trimmed) return 'Email address is required.';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(trimmed)) {
    return 'Please enter a valid email address.';
  }
  return null;
}

export function validatePhone(phone: string): string | null {
  const trimmed = phone.trim();
  if (!trimmed) return 'Phone number is required.';
  const digits = trimmed.replace(/[\s\-()]/g, '');
  if (!/^(\+92|0|92|\+?[1-9])[0-9]{8,14}$/.test(digits)) {
    return 'Enter a valid Pakistani (+92 3XX XXXXXXX or 03XX-XXXXXXX) or international phone number.';
  }
  return null;
}

export interface PasswordStrength {
  valid: boolean;
  error: string | null;
  score: number; // 0-4
  label: 'Weak' | 'Fair' | 'Good' | 'Strong';
}

export function validatePassword(password: string): PasswordStrength {
  if (!password) {
    return { valid: false, error: 'Password is required.', score: 0, label: 'Weak' };
  }
  let score = 0;
  if (password.length >= 8) score++;
  if (/[A-Z]/.test(password) && /[a-z]/.test(password)) score++;
  if (/[0-9]/.test(password)) score++;
  if (/[^A-Za-z0-9]/.test(password)) score++;

  const labels: Array<PasswordStrength['label']> = ['Weak', 'Weak', 'Fair', 'Good', 'Strong'];
  if (password.length < 8) {
    return {
      valid: false,
      error: 'Password must be at least 8 characters long.',
      score,
      label: labels[score],
    };
  }
  if (!/[A-Z]/.test(password)) {
    return {
      valid: false,
      error: 'Password must include at least one uppercase letter.',
      score,
      label: labels[score],
    };
  }
  if (!/[a-z]/.test(password)) {
    return {
      valid: false,
      error: 'Password must include at least one lowercase letter.',
      score,
      label: labels[score],
    };
  }
  if (!/[0-9]/.test(password)) {
    return {
      valid: false,
      error: 'Password must include at least one number.',
      score,
      label: labels[score],
    };
  }
  return { valid: true, error: null, score, label: labels[score] };
}

export interface CalculatorConditionResult {
  passed: boolean;
  conditions: {
    unitsEntered: boolean;
    unitsPositive: boolean;
    categorySelected: boolean;
    rateAvailable: boolean;
  };
  errorField?: 'units' | 'category' | 'rate' | 'date';
  errorMessage?: string;
}

export function validateCalculatorConditions(params: {
  unitsRaw: string;
  category: ConsumerCategory | '';
  rateRaw: string;
  billingDate?: string;
}): CalculatorConditionResult {
  const unitsTrimmed = params.unitsRaw.trim();
  const unitsEntered = unitsTrimmed.length > 0 && !Number.isNaN(Number(unitsTrimmed));
  const unitsVal = Number(unitsTrimmed);
  const unitsPositive = unitsEntered && unitsVal > 0 && unitsVal <= 10000000;
  const categorySelected = params.category === 'Residential' || params.category === 'Commercial';
  const rateTrimmed = params.rateRaw.trim();
  const rateVal = Number(rateTrimmed);
  const rateAvailable = rateTrimmed.length > 0 && !Number.isNaN(rateVal) && rateVal > 0 && rateVal <= 10000;

  if (!unitsEntered) {
    return {
      passed: false,
      conditions: { unitsEntered: false, unitsPositive: false, categorySelected, rateAvailable },
      errorField: 'units',
      errorMessage: 'Condition 1 (NO): Electricity units are required.',
    };
  }
  if (!unitsPositive) {
    return {
      passed: false,
      conditions: { unitsEntered: true, unitsPositive: false, categorySelected, rateAvailable },
      errorField: 'units',
      errorMessage: 'Condition 2 (NO): Electricity units must be greater than zero.',
    };
  }
  if (!categorySelected) {
    return {
      passed: false,
      conditions: { unitsEntered: true, unitsPositive: true, categorySelected: false, rateAvailable },
      errorField: 'category',
      errorMessage: 'Condition 3 (NO): Please select Residential or Commercial consumer category.',
    };
  }
  if (!rateAvailable) {
    return {
      passed: false,
      conditions: { unitsEntered: true, unitsPositive: true, categorySelected: true, rateAvailable: false },
      errorField: 'rate',
      errorMessage: 'Condition 4 (NO): Rate Not Available — enter or select a valid PKR per-unit rate above 0.',
    };
  }
  if (params.billingDate !== undefined && !/^\d{4}-\d{2}-\d{2}$/.test(params.billingDate)) {
    return {
      passed: false,
      conditions: { unitsEntered: true, unitsPositive: true, categorySelected: true, rateAvailable: true },
      errorField: 'date',
      errorMessage: 'Please select a valid billing date.',
    };
  }

  return {
    passed: true,
    conditions: { unitsEntered: true, unitsPositive: true, categorySelected: true, rateAvailable: true },
  };
}

export function mapAuthError(err: unknown): string {
  const code = (err as { code?: string })?.code || '';
  const message = err instanceof Error ? err.message : String(err);

  if (code === 'auth/email-already-in-use') {
    return 'An account with this email address already exists. Please sign in instead.';
  }
  if (code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/user-not-found') {
    return 'Invalid email address or password. Please verify your credentials.';
  }
  if (code === 'auth/too-many-requests') {
    return 'Too many failed attempts. Please wait a few minutes and try again.';
  }
  if (code === 'auth/popup-closed-by-user') {
    return 'Google sign-in popup was closed before completion.';
  }
  if (code === 'auth/unauthorized-domain') {
    return 'This domain is not yet authorized in Firebase Console → Authentication → Settings → Authorized domains.';
  }
  if (code === 'auth/operation-not-allowed') {
    return 'Email/Password sign-in is not enabled yet in Firebase Console → Authentication → Sign-in method. You can use Google Sign-In immediately or enable Email/Password in Firebase Console.';
  }
  if (code === 'auth/weak-password') {
    return 'Password is too weak. Please choose a stronger password.';
  }
  if (code === 'auth/requires-recent-login') {
    return 'For security reasons, please sign out and sign back in before changing your password.';
  }
  return message || 'Authentication failed. Please try again.';
}
