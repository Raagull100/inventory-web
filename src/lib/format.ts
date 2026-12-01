/**
 * Groups decimal digits without regex backtracking or floating-point conversion.
 */
function groupThousands(digits: string): string {
  const groups: string[] = [];
  for (let end = digits.length; end > 0; end -= 3) {
    groups.push(digits.slice(Math.max(0, end - 3), end));
  }
  return groups.reverse().join(',');
}

/**
 * Formats a non-negative integer string (e.g. "1234567") with thousands separators
 * without converting through IEEE-754 floating-point numbers.
 */
export function formatIntegerString(raw: string | number): string {
  const str = String(raw).trim();
  if (!/^-?\d+$/.test(str)) {
    return str;
  }
  const negative = str.startsWith('-');
  const digits = negative ? str.slice(1) : str;
  const grouped = groupThousands(digits);
  return negative ? `-${grouped}` : grouped;
}

/**
 * Formats an exact decimal string (e.g. "12345.67") as USD currency
 * without precision loss from Number/float conversion.
 */
export function formatCurrencyString(raw: string | number): string {
  const str = String(raw).trim();
  const match = /^(-?)(\d+)(?:\.(\d+))?$/.exec(str);
  if (!match) {
    return `$${str}`;
  }
  const [, sign, whole, frac = ''] = match;
  const groupedWhole = groupThousands(whole);
  const paddedFrac = frac.padEnd(2, '0').slice(0, 2);
  return `${sign}$${groupedWhole}.${paddedFrac}`;
}

export function formatDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return iso;
  }
  return date.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatRelativeTime(fromMs: number, nowMs = Date.now()): string {
  const diffSec = Math.max(0, Math.floor((nowMs - fromMs) / 1000));
  if (diffSec < 5) {
    return 'just now';
  }
  if (diffSec < 60) {
    return `${diffSec}s ago`;
  }
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) {
    return `${diffMin}m ago`;
  }
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) {
    return `${diffHr}h ago`;
  }
  const diffDays = Math.floor(diffHr / 24);
  return `${diffDays}d ago`;
}
