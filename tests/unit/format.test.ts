import { describe, expect, it } from 'vitest';
import {
  formatCurrencyString,
  formatDateTime,
  formatIntegerString,
  formatRelativeTime,
} from '@/lib/format';

describe('format helpers', () => {
  it('formats large integer strings without precision loss', () => {
    expect(formatIntegerString('0')).toBe('0');
    expect(formatIntegerString('12500')).toBe('12,500');
    expect(formatIntegerString('9007199254740993')).toBe('9,007,199,254,740,993');
  });

  it('formats exact decimal strings as currency', () => {
    expect(formatCurrencyString('0.00')).toBe('$0.00');
    expect(formatCurrencyString('12345.6')).toBe('$12,345.60');
    expect(formatCurrencyString('999999999999.99')).toBe('$999,999,999,999.99');
  });

  it('formats valid ISO timestamps and falls back gracefully on invalid ones', () => {
    expect(formatDateTime('2026-12-01T10:30:00.000Z')).not.toBe('2026-12-01T10:30:00.000Z');
    expect(formatDateTime('not-a-date')).toBe('not-a-date');
  });

  it('formats relative elapsed time in seconds, minutes, hours, and days', () => {
    const base = 1_700_000_000_000;
    expect(formatRelativeTime(base, base + 2_000)).toBe('just now');
    expect(formatRelativeTime(base, base + 25_000)).toBe('25s ago');
    expect(formatRelativeTime(base, base + 5 * 60_000)).toBe('5m ago');
    expect(formatRelativeTime(base, base + 3 * 3_600_000)).toBe('3h ago');
    expect(formatRelativeTime(base, base + 2 * 86_400_000)).toBe('2d ago');
  });
});
