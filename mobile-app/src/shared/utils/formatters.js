/**
 * Formats numbers using Indian lakh/crore grouping without relying on ICU locale support.
 */
export function formatINR(value, fractionDigits = 2) {
  const num = Number(value || 0);
  if (!Number.isFinite(num)) {
    return fractionDigits === 0 ? '₹0' : '₹0.00';
  }
  const sign = num < 0 ? '−' : '';
  const abs = Math.abs(num);
  const fixed = abs.toFixed(fractionDigits);
  const [integerPart, decimalPart] = fixed.split('.');

  let grouped = integerPart;
  if (integerPart.length > 3) {
    const lastThree = integerPart.slice(-3);
    const leading = integerPart.slice(0, -3);
    const withCommas = leading.replace(/\B(?=(\d{2})+(?!\d))/g, ',');
    grouped = `${withCommas},${lastThree}`;
  }

  return decimalPart !== undefined
    ? `${sign}₹${grouped}.${decimalPart}`
    : `${sign}₹${grouped}`;
}

export function formatQuantity(value) {
  const num = Number(value || 0);
  if (!Number.isFinite(num)) return '0';
  return Number(num.toFixed(3)).toString();
}

const MONTHS = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];

export function formatDateDisplay(isoDate) {
  if (!isoDate) return '—';
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(isoDate));
  if (!match) return String(isoDate);
  const year = match[1];
  const monthIdx = Number(match[2]) - 1;
  const day = match[3];
  return `${day} ${MONTHS[monthIdx] || match[2]} ${year}`;
}

export function localIsoDate(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getGreeting() {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}
