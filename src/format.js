// Turns numbers and dates into words. No page access, no time zones.

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July',
  'August', 'September', 'October', 'November', 'December'];

export const LAKH = 100000;
export const CRORE = 10000000;
export const SMALL = 10000; // below this, lakh would round away too much, so show rupees

const indian = (number, decimals = 0) =>
  new Intl.NumberFormat('en-IN', { maximumFractionDigits: decimals }).format(number);

// ---------- Dates: always plain "YYYY-MM-DD" text, never a JavaScript Date ----------

// India's first company law is from 1850, so an earlier year is a typing mistake.
const isRealYear = (year) => year >= 1850 && year < 2200;

function isRealDate(year, month, day) {
  if (!isRealYear(year)) return false;
  if (month < 1 || month > 12 || day < 1) return false;
  const leap = (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
  const days = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  return day <= days[month - 1];
}

const toIso = (y, m, d) => `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;

/** Reads "2019-10-29" or "29/10/2019". Returns null if it is not a real date. */
export function readDate(text) {
  if (typeof text !== 'string') return null;
  let match = text.trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (match) {
    const [y, m, d] = match.slice(1).map(Number);
    return isRealDate(y, m, d) ? { iso: toIso(y, m, d), reformatted: false, ambiguous: false } : null;
  }
  match = text.trim().match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/);
  if (!match) return null;
  const [first, second, y] = match.slice(1).map(Number);
  const dayFirst = isRealDate(y, second, first);
  const monthFirst = isRealDate(y, first, second);
  if (!dayFirst && !monthFirst) return null;
  return {
    iso: dayFirst ? toIso(y, second, first) : toIso(y, first, second),
    reformatted: true,
    ambiguous: dayFirst && monthFirst && first !== second,
  };
}

/** "2019-10-29" -> "29 October 2019" */
export function dateText(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  return `${d} ${MONTHS[m - 1]} ${y}`;
}

// ---------- Financial years: stored as the starting year, so 2019 means 2019-20 ----------

export const yearText = (fy) => `${fy}-${String((fy + 1) % 100).padStart(2, '0')}`;

/** "2019-20" -> 2019. Returns null if the two halves do not follow each other. */
export function readYear(text) {
  const match = typeof text === 'string' && text.trim().match(/^(\d{4})-(\d{2})$/);
  if (!match) return null;
  const fy = Number(match[1]);
  return isRealYear(fy) && yearText(fy) === match[0] ? fy : null;
}

/** The financial year (April to March) that a date falls in. */
export function yearOfDate(iso) {
  const [y, m] = iso.split('-').map(Number);
  return m >= 4 ? y : y - 1;
}

// ---------- Money: always whole rupees until it is shown ----------

/** 41290000 -> "₹4.13 crore", 4500000 -> "₹45 lakh", 77000 -> "₹0.77 lakh", 300 -> "₹300". Never shows a minus sign: see profitText. */
export function money(rupees, decimals = 2) {
  const amount = Math.abs(rupees);
  if (amount < SMALL) return `₹${indian(amount, 2)}`;
  const lakhs = Number((amount / LAKH).toFixed(decimals));
  if (lakhs < 100) return `₹${indian(lakhs, decimals)} lakh`;
  return `₹${indian(amount / CRORE, decimals)} crore`;
}

/** Rounded for the headline: "₹96 lakh", "₹11.2 crore". */
export function roundMoney(rupees) {
  const amount = Math.abs(rupees);
  return money(rupees, amount >= 10 * LAKH && amount < 99.5 * LAKH ? 0 : 1);
}

/** For the table: every year in lakh with one decimal. */
export const lakhText = (rupees) => new Intl.NumberFormat('en-IN',
  { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(rupees / LAKH);

/** For the original filing: "₹1,20,00,000". */
export const fullRupees = (rupees) => `${rupees < 0 ? '-' : ''}₹${indian(Math.abs(rupees))}`;

export function profitText(rupees) {
  if (rupees === 0) return 'no profit or loss';
  return `${rupees < 0 ? 'loss' : 'profit'} of ${money(rupees)}`;
}

/** Profit divided by revenue, as a percentage. Null when there is no revenue. */
export const marginOf = (revenue, profit) => (revenue > 0 ? (profit / revenue) * 100 : null);

export const marginText = (margin) => `${margin.toFixed(1).replace(/^-0\.0$/, '0.0')}%`;

// ---------- Words ----------

export const plural = (count, one, many = `${one}s`) => `${indian(count)} ${count === 1 ? one : many}`;

export function listText(items) {
  if (items.length < 2) return items.join('');
  return `${items.slice(0, -1).join(', ')} and ${items.at(-1)}`;
}

/**
 * Compares sales in two years, for example "Sales grew about 40%".
 * A percentage is used only for two years in a row; otherwise the earlier year is named.
 */
export function salesChange(before, after) {
  if (before.revenue === 0 && after.revenue === 0) return 'No sales again';
  if (before.revenue === 0) return 'Sales started';
  if (after.revenue === 0) return 'No sales';

  const ratio = after.revenue / before.revenue;
  const times = indian(ratio, ratio < 10 ? 1 : 0);
  const near = Math.abs(ratio - 1) < 0.005;

  if (after.fy - before.fy === 1) {
    if (near) return 'Sales stayed about the same';
    if (ratio >= 3) return `Sales rose to about ${times} times the year before`;
    if (ratio >= 2.1) return 'Sales more than doubled';
    if (ratio >= 1.9) return 'Sales about doubled';
    const percent = Math.round(Math.abs(ratio - 1) * 100);
    if (percent === 100) return 'Sales fell by more than 99%';
    return `Sales ${ratio > 1 ? 'grew' : 'fell'} about ${percent}%`;
  }
  const label = yearText(before.fy);
  if (near) return `Sales were about the same as ${label}`;
  if (ratio >= 1.9 && ratio <= 2.1) return `Sales were about double ${label}`;
  if (ratio > 2.1) return `Sales were about ${times} times ${label}`;
  return `Sales were ${ratio > 1 ? 'higher' : 'lower'} than in ${label}`;
}
