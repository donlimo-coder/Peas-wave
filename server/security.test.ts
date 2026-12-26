import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import {
  verifyPaystackSignature,
  hashSecret,
  verifySecret,
  safeEqualStrings,
  generateTxReference,
} from './security';

test('verifyPaystackSignature validates authentic HMAC SHA-512 webhook payloads', () => {
  const secret = 'sk_test_example_secret_for_unit_tests';
  const payload = JSON.stringify({ event: 'charge.success', data: { reference: 'PW-123' } });
  const validSig = crypto.createHmac('sha512', secret).update(payload).digest('hex');

  assert.equal(verifyPaystackSignature(Buffer.from(payload), validSig, secret), true);
  assert.equal(verifyPaystackSignature(Buffer.from(payload), 'deadbeef', secret), false);
  assert.equal(
    verifyPaystackSignature(Buffer.from(payload + ' '), validSig, secret),
    false
  );
  assert.equal(verifyPaystackSignature(Buffer.from(payload), undefined, secret), false);
  assert.equal(verifyPaystackSignature(Buffer.from(payload), validSig, ''), false);
});

test('hashSecret and verifySecret work with salted scrypt', () => {
  const hash = hashSecret('WaveAdmin#2026');
  assert.notEqual(hash, 'WaveAdmin#2026');
  assert.equal(verifySecret('WaveAdmin#2026', hash), true);
  assert.equal(verifySecret('WrongPassword', hash), false);
  assert.equal(verifySecret('WaveAdmin#2026', 'malformed'), false);
});

test('safeEqualStrings and generateTxReference behave as expected', () => {
  assert.equal(safeEqualStrings('alpha', 'alpha'), true);
  assert.equal(safeEqualStrings('alpha', 'beta'), false);
  assert.match(generateTxReference('PW'), /^PW-[A-Z0-9]+-[A-F0-9]{8}$/);
});
