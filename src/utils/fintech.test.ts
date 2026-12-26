import test from 'node:test';
import assert from 'node:assert/strict';
import {
  normalizeKenyanPhone,
  formatKES,
  calculateWithdrawalFee,
  validateEmail,
  validatePaymentAmount,
  isValidReference,
  formatRelativeTime,
  sanitizeCsvCell,
  formatWhatsAppDigits,
  buildWhatsAppUrl,
} from './fintech';

test('normalizeKenyanPhone converts 07 and 01 numbers to +254 format', () => {
  assert.deepEqual(normalizeKenyanPhone('0712345678'), {
    valid: true,
    normalized: '+254712345678',
    display: '+254 712 345 678',
  });
  assert.deepEqual(normalizeKenyanPhone('0110 123 456'), {
    valid: true,
    normalized: '+254110123456',
    display: '+254 110 123 456',
  });
  assert.equal(normalizeKenyanPhone('254722000111').normalized, '+254722000111');
  assert.equal(normalizeKenyanPhone('+254798654321').normalized, '+254798654321');
});

test('normalizeKenyanPhone rejects invalid formats', () => {
  assert.equal(normalizeKenyanPhone('').valid, false);
  assert.equal(normalizeKenyanPhone('0201234567').valid, false);
  assert.equal(normalizeKenyanPhone('07123').valid, false);
  assert.equal(normalizeKenyanPhone('0712abc678').valid, false);
});

test('formatKES formats currency with Kenyan grouping', () => {
  assert.equal(formatKES(1000), 'KSh 1,000');
  assert.equal(formatKES(2500.5, true), 'KSh 2,500.50');
  assert.equal(formatKES(0), 'KSh 0');
});

test('calculateWithdrawalFee applies tiered tariffs accurately', () => {
  const micro = calculateWithdrawalFee(100);
  assert.equal(micro.fee, 0);
  assert.equal(micro.totalDeducted, 100);

  const mid = calculateWithdrawalFee(1000);
  assert.equal(mid.fee, 15);
  assert.equal(mid.totalDeducted, 1015);
  assert.equal(mid.netReceived, 1000);

  const large = calculateWithdrawalFee(12000);
  assert.equal(large.fee, 75);
  assert.equal(large.totalDeducted, 12075);
});

test('validateEmail and validatePaymentAmount enforce bounds', () => {
  assert.equal(validateEmail('amina@pesawave.co.ke'), true);
  assert.equal(validateEmail('bad-email'), false);
  assert.equal(validatePaymentAmount(100).valid, true);
  assert.equal(validatePaymentAmount(20, 50).valid, false);
  assert.equal(validatePaymentAmount('1,500').amount, 1500);
  assert.equal(validatePaymentAmount(200000, 50, 150000).valid, false);
});

test('isValidReference and formatRelativeTime behave cleanly', () => {
  assert.equal(isValidReference('PW-TEST-1234ABCD'), true);
  assert.equal(isValidReference('../etc/passwd'), false);
  const now = 1_700_000_000_000;
  assert.equal(formatRelativeTime(now - 5_000, now), 'just now');
  assert.equal(formatRelativeTime(now - 35_000, now), '35s ago');
  assert.equal(formatRelativeTime(now - 180_000, now), '3m ago');
  assert.equal(formatRelativeTime(now - 7_200_000, now), '2h ago');
});

test('sanitizeCsvCell neutralizes spreadsheet formula prefixes', () => {
  assert.equal(sanitizeCsvCell('=SUM(A1:A2)'), "'=SUM(A1:A2)");
  assert.equal(sanitizeCsvCell('Hello, world'), '"Hello, world"');
  assert.equal(sanitizeCsvCell('Safe Value'), 'Safe Value');
});

test('formatWhatsAppDigits and buildWhatsAppUrl normalize Kenyan 07 numbers to 254 format', () => {
  assert.equal(formatWhatsAppDigits('0769014233'), '254769014233');
  assert.equal(formatWhatsAppDigits('+254 769 014 233'), '254769014233');
  assert.equal(formatWhatsAppDigits('0186482375'), '254186482375');
  assert.equal(
    buildWhatsAppUrl('0769014233', 'Paid KSh 250'),
    'https://wa.me/254769014233?text=Paid%20KSh%20250'
  );
  assert.equal(buildWhatsAppUrl('123'), null);
});
