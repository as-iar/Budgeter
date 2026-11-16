import type { ExchangeRates } from '@/types/models';
import { convertMinor, parseAmountInput, toMinor } from '@/utils/money';

const rates: ExchangeRates = { base: 'USD', rates: { USD: 1, EUR: 0.9, JPY: 150, INR: 83.5 }, updatedAt: null };

describe('toMinor', () => {
  it('rounds float artefacts correctly', () => {
    expect(toMinor(1.005, 'USD')).toBe(101);
    expect(toMinor(0.1 + 0.2, 'USD')).toBe(30);
    expect(toMinor(1234.5, 'JPY')).toBe(1235);
    expect(toMinor(1.2345, 'KWD')).toBe(1235);
  });
});

describe('parseAmountInput', () => {
  it.each([
    ['12', 'USD', 1200],
    ['12.5', 'USD', 1250],
    ['12,5', 'USD', 1250],
    ['1,234.56', 'USD', 123456],
    ['1.234,56', 'EUR', 123456],
    ['1,000', 'USD', 100000],
    ['1 000', 'USD', 100000],
    ['12.', 'USD', 1200],
    ['1500', 'JPY', 1500],
    ['1,500', 'JPY', 1500],
    ['1.500', 'KWD', 1500],
    ['0.999', 'USD', 100],
  ])('%s %s → %d', (input, code, expected) => {
    expect(parseAmountInput(input, code)).toBe(expected);
  });

  it.each(['', 'abc', '-5', '1e5'])('rejects %p', (input) => {
    expect(parseAmountInput(input, 'USD')).toBeNull();
  });
});

describe('convertMinor', () => {
  it('converts via the quote base', () => {
    expect(convertMinor(10000, 'USD', 'EUR', rates)).toBe(9000);
    expect(convertMinor(9000, 'EUR', 'USD', rates)).toBe(10000);
    expect(convertMinor(10000, 'USD', 'JPY', rates)).toBe(15000);
    expect(convertMinor(8350, 'INR', 'USD', rates)).toBe(100);
  });
  it('returns null for unknown currencies', () => {
    expect(convertMinor(100, 'USD', 'GBP', rates)).toBeNull();
  });
  it('is identity for same currency even without rates', () => {
    expect(convertMinor(123, 'GBP', 'GBP', rates)).toBe(123);
  });
});
