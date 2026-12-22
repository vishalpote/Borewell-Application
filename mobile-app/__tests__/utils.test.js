jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => {}),
  removeItem: jest.fn(async () => {}),
}));

import {
  formatDateDisplay,
  formatINR,
  formatQuantity,
} from '../src/shared/utils/formatters';
import { getSubtotalLabel } from '../src/shared/utils/documentAmounts';
import {
  isValidGstin,
  isValidLoginIdentifier,
  isValidQuantity,
  isValidStateCode,
  isValidUserCode,
  isValidUsername,
} from '../src/shared/utils/validation';
import {
  DEFAULT_API_BASE_URL,
  isValidServerUrl,
  normalizeApiUrl,
} from '../src/shared/api/serverConfig';

describe('WellFlow formatters and validation', () => {
  test('formats Indian currency with lakh/crore grouping', () => {
    expect(formatINR(123456.78)).toBe('₹1,23,456.78');
    expect(formatINR(0)).toBe('₹0.00');
    expect(formatINR(1000, 0)).toBe('₹1,000');
    expect(formatINR(-500.5)).toBe('−₹500.50');
  });

  test('formats dates and quantities', () => {
    expect(formatDateDisplay('2026-12-19')).toBe('19 Dec 2026');
    expect(formatQuantity('2.500')).toBe('2.5');
    expect(formatQuantity('1.125')).toBe('1.125');
  });

  test('labels GST-inclusive subtotals matching server PDF logic', () => {
    expect(getSubtotalLabel([{ priceIncludesGst: true }], true)).toBe(
      'Subtotal (incl. GST)',
    );
    expect(
      getSubtotalLabel(
        [{ priceIncludesGst: false }, { priceIncludesGst: true }],
        true,
      ),
    ).toBe('Subtotal (GST included where marked)');
    expect(getSubtotalLabel([{ priceIncludesGst: true }], false)).toBe(
      'Subtotal',
    );
  });

  test('validates GSTIN, state codes, and quantities', () => {
    expect(isValidGstin('27ABCDE1234F1Z5')).toBe(true);
    expect(isValidGstin('INVALID')).toBe(false);
    expect(isValidGstin('')).toBe(true);
    expect(isValidStateCode('27')).toBe(true);
    expect(isValidStateCode('2')).toBe(false);
    expect(isValidQuantity('0.001')).toBe(true);
    expect(isValidQuantity('0.0001')).toBe(false);
  });

  test('normalizes and validates API base URLs', () => {
    expect(DEFAULT_API_BASE_URL).toBe(
      'https://borewell-shop-api.onrender.com/api',
    );
    expect(normalizeApiUrl('https://borewell-shop-api.onrender.com')).toBe(
      'https://borewell-shop-api.onrender.com/api',
    );
    expect(normalizeApiUrl('http://10.0.2.2:4000')).toBe(
      'http://10.0.2.2:4000/api',
    );
    expect(normalizeApiUrl('https://shop.example.com/api/')).toBe(
      'https://shop.example.com/api',
    );
    expect(isValidServerUrl('https://shop.example.com/api')).toBe(true);
    expect(isValidServerUrl('ftp://bad')).toBe(false);
  });

  test('validates usernames, sequential user codes, and login identifiers', () => {
    expect(isValidUsername('potevishal9091')).toBe(true);
    expect(isValidUsername('vishal.pote_1')).toBe(true);
    expect(isValidUsername('ab')).toBe(false);
    expect(isValidUsername('bad user')).toBe(false);

    expect(isValidUserCode('X001')).toBe(true);
    expect(isValidUserCode('x002')).toBe(true);
    expect(isValidUserCode('X1000')).toBe(true);
    expect(isValidUserCode('X01')).toBe(false);
    expect(isValidUserCode('A001')).toBe(false);

    expect(isValidLoginIdentifier('X001')).toBe(true);
    expect(isValidLoginIdentifier('vishal.pote')).toBe(true);
    expect(isValidLoginIdentifier('user@example.com')).toBe(true);
    expect(isValidLoginIdentifier('ab')).toBe(false);
    expect(isValidLoginIdentifier('has space')).toBe(false);
  });
});
