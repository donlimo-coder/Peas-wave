export interface PhoneNormalizationResult {
  valid: boolean;
  normalized: string;
  display: string;
  error?: string;
}

/**
 * Normalizes Kenyan Safaricom/Airtel mobile numbers to international format (+2547XXXXXXXX or +2541XXXXXXXX).
 */
export function normalizeKenyanPhone(input: string): PhoneNormalizationResult {
  const cleaned = input.replace(/[\s\-()]/g, '').trim();

  if (!cleaned) {
    return {
      valid: false,
      normalized: '',
      display: '',
      error: 'Enter a valid Kenyan mobile number (07XXXXXXXX or 01XXXXXXXX).',
    };
  }

  let digits = cleaned;
  if (digits.startsWith('+')) {
    digits = digits.slice(1);
  }

  if (!/^\d+$/.test(digits)) {
    return {
      valid: false,
      normalized: '',
      display: '',
      error: 'Phone number must contain digits only.',
    };
  }

  let localNine = '';
  if (/^0[71]\d{8}$/.test(digits)) {
    localNine = digits.slice(1);
  } else if (/^254[71]\d{8}$/.test(digits)) {
    localNine = digits.slice(3);
  } else if (/^[71]\d{8}$/.test(digits)) {
    localNine = digits;
  } else {
    return {
      valid: false,
      normalized: '',
      display: '',
      error: 'Use a Kenyan number starting with 07, 01, or +254 (10 local digits).',
    };
  }

  const normalized = `+254${localNine}`;
  const display = `+254 ${localNine.slice(0, 3)} ${localNine.slice(3, 6)} ${localNine.slice(6)}`;

  return {
    valid: true,
    normalized,
    display,
  };
}

export function formatKES(amount: number, showDecimals = false): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return `KSh ${safe.toLocaleString('en-KE', {
    minimumFractionDigits: showDecimals ? 2 : 0,
    maximumFractionDigits: showDecimals ? 2 : 0,
  })}`;
}

export interface WithdrawalFeeBreakdown {
  amount: number;
  fee: number;
  totalDeducted: number;
  netReceived: number;
  tierLabel: string;
}

/**
 * Calculates simulated Kenyan mobile money withdrawal tariffs.
 */
export function calculateWithdrawalFee(rawAmount: number): WithdrawalFeeBreakdown {
  const amount = Math.max(0, Math.round(Number.isFinite(rawAmount) ? rawAmount : 0));
  let fee = 0;
  let tierLabel = 'Standard tariff';

  if (amount <= 0) {
    fee = 0;
    tierLabel = 'No amount entered';
  } else if (amount <= 100) {
    fee = 0;
    tierLabel = 'Micro tier (free under KSh 101)';
  } else if (amount <= 500) {
    fee = 11;
    tierLabel = 'KSh 101 – 500 tier';
  } else if (amount <= 1000) {
    fee = 15;
    tierLabel = 'KSh 501 – 1,000 tier';
  } else if (amount <= 2500) {
    fee = 25;
    tierLabel = 'KSh 1,001 – 2,500 tier';
  } else if (amount <= 5000) {
    fee = 35;
    tierLabel = 'KSh 2,501 – 5,000 tier';
  } else if (amount <= 10000) {
    fee = 55;
    tierLabel = 'KSh 5,001 – 10,000 tier';
  } else {
    fee = 75;
    tierLabel = 'Above KSh 10,000 tier';
  }

  return {
    amount,
    fee,
    totalDeducted: amount + fee,
    netReceived: amount,
    tierLabel,
  };
}

export function validateEmail(email: string): boolean {
  const trimmed = email.trim();
  if (!trimmed) return false;
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(trimmed);
}

export function validatePaymentAmount(
  raw: string | number,
  min = 50,
  max = 150000
): { valid: boolean; amount: number; error?: string } {
  const num = typeof raw === 'number' ? raw : Number(String(raw).replace(/,/g, '').trim());
  if (!Number.isFinite(num) || num <= 0) {
    return { valid: false, amount: 0, error: 'Enter a valid amount in KSh.' };
  }
  const rounded = Math.round(num);
  if (rounded < min) {
    return { valid: false, amount: rounded, error: `Minimum amount is ${formatKES(min)}.` };
  }
  if (rounded > max) {
    return { valid: false, amount: rounded, error: `Maximum amount is ${formatKES(max)}.` };
  }
  return { valid: true, amount: rounded };
}

export function isValidReference(reference: string): boolean {
  return /^[A-Za-z0-9_-]{6,80}$/.test(reference);
}

export function formatRelativeTime(isoOrMs: string | number, nowMs = Date.now()): string {
  const target = typeof isoOrMs === 'number' ? isoOrMs : new Date(isoOrMs).getTime();
  if (!Number.isFinite(target)) return 'just now';
  const diffSec = Math.max(0, Math.floor((nowMs - target) / 1000));
  if (diffSec < 10) return 'just now';
  if (diffSec < 60) return `${diffSec}s ago`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDays = Math.floor(diffHr / 24);
  return `${diffDays}d ago`;
}

export function maskPhoneNumber(phone: string): string {
  const cleaned = phone.replace(/\s+/g, '');
  if (cleaned.length < 8) return phone;
  return `${cleaned.slice(0, 6)}•••${cleaned.slice(-3)}`;
}

export function sanitizeCsvCell(value: string | number): string {
  const str = String(value ?? '');
  const neutralized = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  if (/[",\n\r]/.test(neutralized)) {
    return `"${neutralized.replace(/"/g, '""')}"`;
  }
  return neutralized;
}

export const DEFAULT_POCHI_NUMBER = '0186482375';
export const DEFAULT_WHATSAPP_NUMBER = '0769014233';

/**
 * Normalizes a Kenyan or international WhatsApp number to digits suitable for https://wa.me/<digits>.
 * Example: '0769014233' -> '254769014233', '+254769014233' -> '254769014233'.
 */
export function formatWhatsAppDigits(input: string): string {
  const digits = String(input ?? '').replace(/\D/g, '');
  if (!digits) return '';
  if (/^0[71]\d{8}$/.test(digits)) {
    return `254${digits.slice(1)}`;
  }
  if (/^[71]\d{8}$/.test(digits)) {
    return `254${digits}`;
  }
  return digits;
}

export function buildWhatsAppUrl(phone: string, text?: string): string | null {
  const digits = formatWhatsAppDigits(phone);
  if (digits.length < 10) return null;
  const query = text ? `?text=${encodeURIComponent(text)}` : '';
  return `https://wa.me/${digits}${query}`;
}

