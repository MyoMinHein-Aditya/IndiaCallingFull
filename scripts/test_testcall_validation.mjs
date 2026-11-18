import { telecomCompliance } from '../src/lib/compliance/telecomCompliance.ts';

function runValidationTests() {
  console.log('--- Running Test Call Phone Validation Unit Tests ---');

  // Test 1: Empty / Missing Phone
  const missingInputs = [null, undefined, '', '   '];
  for (const input of missingInputs) {
    const isMissing = !input || typeof input !== 'string' || !input.trim();
    console.log(`Input "${input}" -> Is Missing?`, isMissing);
    if (!isMissing) throw new Error('Expected missing to be true');
  }

  // Test 2: Valid 10-digit Indian numbers
  const valid10Digits = ['9876543210', '8888888888', '7000123456', '6123456789'];
  for (const phone of valid10Digits) {
    const normalized = telecomCompliance.normalizeIndiaPhone(phone);
    console.log(`Input 10-digit "${phone}" -> Normalized:`, normalized);
    if (normalized !== `+91${phone}`) {
      throw new Error(`Normalization failed for ${phone}: got ${normalized}`);
    }
  }

  // Test 3: Valid Indian numbers with prefixes (+91, 91, 0)
  const prefixedInputs = [
    { input: '+91 98765 43210', expected: '+919876543210' },
    { input: '09876543210', expected: '+919876543210' },
    { input: '91-9876543210', expected: '+919876543210' },
    { input: '+91-98765-43210', expected: '+919876543210' },
  ];
  for (const item of prefixedInputs) {
    const normalized = telecomCompliance.normalizeIndiaPhone(item.input);
    console.log(`Input "${item.input}" -> Normalized: ${normalized}`);
    if (normalized !== item.expected) {
      throw new Error(`Failed for ${item.input}: got ${normalized}`);
    }
  }

  // Test 4: Invalid phone numbers
  const invalidInputs = ['12345', 'abcdefghij', '1234567890', '0000000000', '19876543210'];
  for (const bad of invalidInputs) {
    let thrown = false;
    try {
      telecomCompliance.normalizeIndiaPhone(bad);
    } catch (e) {
      thrown = true;
      console.log(`Invalid "${bad}" correctly rejected with:`, e.message);
    }
    if (!thrown) {
      throw new Error(`Expected invalid input "${bad}" to throw validation error`);
    }
  }

  console.log('\n--- ALL TEST CALL PHONE VALIDATION TESTS PASSED! ---');
}

runValidationTests();
