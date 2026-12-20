import { getSecretString } from '../src/lib/env';

console.log('Testing SESSION_SECRET validation...');

// Test 1: Missing SESSION_SECRET
delete process.env.SESSION_SECRET;
try {
  getSecretString();
  console.error('❌ Test 1 failed: missing secret did not throw!');
  process.exit(1);
} catch (e) {
  const errorObj = e as Error;
  console.log('✅ Test 1 passed: missing secret threw expected error:', errorObj.message);
}

// Test 2: Short SESSION_SECRET (< 32 characters)
process.env.SESSION_SECRET = 'short-secret-key-12345';
try {
  getSecretString();
  console.error('❌ Test 2 failed: short secret did not throw!');
  process.exit(1);
} catch (e) {
  const errorObj = e as Error;
  console.log('✅ Test 2 passed: short secret threw expected error:', errorObj.message);
}

// Test 3: Long SESSION_SECRET (>= 32 characters)
process.env.SESSION_SECRET = 'this-is-a-long-secure-test-secret-at-least-32-characters';
try {
  const val = getSecretString();
  if (val !== process.env.SESSION_SECRET) {
    throw new Error('Secret value mismatch');
  }
  console.log('✅ Test 3 passed: valid secret accepted correctly');
} catch (e) {
  const errorObj = e as Error;
  console.error('❌ Test 3 failed: valid secret threw unexpected error:', errorObj.message);
  process.exit(1);
}

console.log('🎉 All SESSION_SECRET validations passed successfully!');
process.exit(0);

