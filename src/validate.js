// Is this file usable, and is each filing in it usable?

import { readYear } from './format.js';

export const MAX_BYTES = 2 * 1024 * 1024;

const HOW_TO = 'Choose another file below, or go back to the original company.';
const fail = (title, message) => ({ ok: false, title, message, next: HOW_TO });

/** Checks the whole file. Returns { ok: true, data } or a friendly explanation. */
export function checkFile(text, bytes = new TextEncoder().encode(text).length) {
  if (bytes > MAX_BYTES) return fail('This file is too large', 'We can read files up to 2 MB, which is thousands of filings. Check that you picked the right file.');
  if (text.trim() === '') return fail('This file is empty', 'There is nothing inside it. It may not have finished downloading or saving.');

  let data;
  try {
    data = JSON.parse(text);
  } catch {
    return fail('We could not read this file', 'It is damaged, or it is a different kind of file, such as a PDF or an Excel sheet. We need a filings file, with a name ending in .json.');
  }
  if (data === null || typeof data !== 'object' || Array.isArray(data)) {
    return fail('This is not a filings file', 'We could open it, but it does not hold a company name and a list of its filings.');
  }
  if (Object.keys(data).length === 0) return fail('This file is empty', 'We could open it, but it has no company and no filings in it.');
  if (!Array.isArray(data.filings)) {
    return fail('This file has no list of filings', 'We could open it, but it needs a list called “filings”, and we did not find one.');
  }
  if (data.filings.length === 0) {
    return fail('There are no filings yet', 'The file is fine, but its list of filings is empty, so there is no story to tell.');
  }
  return { ok: true, data };
}

// ---------- One filing at a time ----------

/** The units we understand, in rupees. */
const UNITS = {
  rupee: 1, rupees: 1, lakh: 100000, lakhs: 100000, crore: 10000000, crores: 10000000,
};
export const unitSize = (unit) =>
  (typeof unit === 'string' && Object.hasOwn(UNITS, unit.trim().toLowerCase())
    ? UNITS[unit.trim().toLowerCase()] : null);

const isText = (value) => typeof value === 'string' && value.trim() !== '';
const isNumber = (value) => typeof value === 'number' && Number.isFinite(value);
const isAmount = (value) => isNumber(value) && value > 0 && value <= Number.MAX_SAFE_INTEGER;

function accountsFault(raw) {
  if (readYear(raw.financial_year) === null) return 'It does not say clearly which financial year it covers.';
  if (!isNumber(raw.revenue)) return 'The revenue is missing or is not a number.';
  if (!isNumber(raw.profit)) return 'The profit is missing or is not a number.';
  if (raw.revenue < 0) return 'The revenue is below zero, which cannot be right.';
  const size = unitSize(raw.unit);
  if (size === null) return 'We do not know the unit its amounts are written in.';
  if (Math.max(raw.revenue, Math.abs(raw.profit)) * size > Number.MAX_SAFE_INTEGER) {
    return 'The amounts are too large to be real.';
  }
  return null;
}

/** For each form we know, what it must contain. Each check returns a reason, or null if it is fine. */
const FORMS = {
  Incorporation: () => null,
  Accounts: accountsFault,
  'Annual return': (raw) =>
    (readYear(raw.financial_year) === null ? 'It does not say clearly which financial year it covers.' : null),
  'Share allotment': (raw) =>
    (isAmount(raw.shares) && isAmount(raw.raised_inr) ? null : 'The number of shares or the amount raised is missing.'),
  'Loan registered': (raw) =>
    (isText(raw.lender) && isAmount(raw.amount_inr) ? null : 'The lender or the amount is missing.'),
  'Loan repaid': (raw) =>
    (isText(raw.lender) && isAmount(raw.amount_inr) ? null : 'The lender or the amount is missing.'),
  'Director joined': (raw) => (isText(raw.name) ? null : 'The director’s name is missing.'),
  'Director left': (raw) => (isText(raw.name) ? null : 'The director’s name is missing.'),
};

/** Why a filing cannot be used, or null if it can. Dates are checked later, by the date rule. */
export function filingFault(raw) {
  if (raw === null || typeof raw !== 'object' || Array.isArray(raw)) return 'This entry is empty or is not a filing.';
  if (!Object.hasOwn(FORMS, String(raw.form))) return 'We do not know this type of form.';
  return FORMS[raw.form](raw);
}
