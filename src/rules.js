// One small function per rule. Each takes the state so far and returns only what it changes,
// plus the problems, notes or skipped filings it found. No rule changes the original records:
// every filing keeps its untouched original in `raw`.
//
// A problem has: kind, group ("story" or "cleanup"), title, wrong, says, did, sure,
// line (what was wrong and what we did, one short sentence each, always shown),
// short (the warning shown beside the event), ids (filings) and fys (financial years).
// A note also has a full `text` and, if it belongs to one year, a `short` version for the timeline.

import {
  readDate, dateText, readYear, yearText, yearOfDate, money, profitText, salesChange,
  marginOf, marginText, listText, plural,
} from './format.js';
import { filingFault, unitSize } from './validate.js';

/** Only text and numbers make a usable ID. */
const idText = (raw) => (['string', 'number'].includes(typeof raw?.id) && String(raw.id).trim() ? String(raw.id).trim() : 'no ID');
const unique = (items) => [...new Set(items)];
/** Object.groupBy does the same, but phones from before 2024 do not have it. */
function groupBy(items, keyOf) {
  const groups = {};
  for (const item of items) (groups[keyOf(item)] ??= []).push(item);
  return groups;
}
const only = (filings, form) => filings.filter((filing) => filing.form === form);

function skip(raw, reason) {
  const form = raw && typeof raw.form === 'string' ? raw.form : 'Unknown form';
  return { id: idText(raw), form, fy: readYear(raw?.financial_year), reason, raw };
}

// ---------- 0. Set aside records we cannot use ----------

export function openFilings({ filings }) {
  const usable = [];
  const skipped = [];
  filings.forEach((raw, position) => {
    const reason = filingFault(raw);
    if (reason) skipped.push(skip(raw, reason));
    else usable.push({ id: idText(raw), form: raw.form, fy: readYear(raw.financial_year), position, fixes: [], raw });
  });
  return { filings: usable, skipped };
}

// ---------- 1. Dates ----------

export function readDates({ filings, today }) {
  const dated = [];
  const skipped = [];
  for (const filing of filings) {
    const date = readDate(filing.raw.filed);
    if (!date) skipped.push(skip(filing.raw, 'The filing date is missing or is not a real date.'));
    else if (date.iso > today) skipped.push(skip(filing.raw, 'The filing date is in the future.'));
    else if (filing.fy !== null && date.iso <= `${filing.fy + 1}-03-31`) {
      skipped.push(skip(filing.raw, 'It was filed before the year it covers had ended.'));
    } else {
      const fixes = date.reformatted ? [{
        field: 'filed', from: filing.raw.filed, to: date.iso, filingId: filing.id, reason: 'Date written in a different format',
      }] : [];
      dated.push({ ...filing, filed: date.iso, ambiguousDate: date.ambiguous, fixes });
    }
  }

  // Nothing can be filed before the company existed.
  const started = only(dated, 'Incorporation')[0]?.filed ?? null;
  const tooEarly = (filing) => started !== null
    && (filing.filed < started || (filing.fy !== null && filing.fy < yearOfDate(started)));
  skipped.push(...dated.filter(tooEarly).map((filing) => skip(filing.raw, 'It is dated before the company started.')));
  const kept = dated.filter((filing) => !tooEarly(filing));

  const problems = [];
  const clear = kept.filter((filing) => filing.fixes.length && !filing.ambiguousDate);
  if (clear.length) {
    problems.push({
      kind: 'date-format', group: 'cleanup', title: 'Date written in a different format',
      line: {
        wrong: clear.length === 1 ? `${clear[0].id} is dated ${clear[0].raw.filed}, unlike the other dates.` : `${clear.length} filings have dates like ${clear[0].raw.filed}, unlike the others.`,
        did: clear.length === 1 ? `Read it as ${dateText(clear[0].filed)}.` : 'Read each one as the only real date it can be.',
      },
      wrong: 'Most dates in this kind of file look like 2019-10-29. These do not.',
      says: clear.map((filing) => `${filing.id}: ${filing.raw.filed}`).join('; '),
      did: `Read as ${listText(unique(clear.map((filing) => dateText(filing.filed))))}.`,
      sure: 'Certain', ids: unique(clear.map((filing) => filing.id)), fys: [],
    });
  }
  for (const filing of kept.filter((item) => item.ambiguousDate)) {
    problems.push({
      kind: 'check-date', group: 'story', title: 'Please check: a date that can be read two ways',
      line: { wrong: `${filing.id} is dated ${filing.raw.filed}, so the day and month could be swapped.`, did: `Read it with the day first, as ${dateText(filing.filed)}.` },
      wrong: 'The day and the month could be swapped.',
      says: `${filing.id} is dated ${filing.raw.filed}.`,
      did: `Read with the day first, as ${dateText(filing.filed)}.`,
      sure: 'Please check', short: `Please check: the file says ${filing.raw.filed}, which can be read two ways.`,
      ids: [filing.id], fys: [],
    });
  }
  return { filings: kept, started, problems, skipped };
}

// ---------- 2. Sort by date ----------

/**
 * The company's first financial year. Under section 2(41) of the Companies Act, a company
 * started in January to March can run its first year to 31 March of the following year.
 */
function firstYear(filings, started) {
  const covered = filings.filter((filing) => filing.fy !== null).map((filing) => filing.fy);
  if (started === null) return { firstFy: covered.length ? Math.min(...covered) : null, firstYearLength: 'unknown' };
  const fy = yearOfDate(started);
  if (started.slice(5) < '04-01' && !covered.includes(fy)) return { firstFy: fy + 1, firstYearLength: 'long' };
  return { firstFy: fy, firstYearLength: started.endsWith('-04-01') ? 'full' : 'part' };
}

export function sortByDate({ filings, started }) {
  const sorted = [...filings].sort((a, b) => a.filed.localeCompare(b.filed) || a.position - b.position);
  const { firstFy, firstYearLength } = firstYear(sorted, started);
  const notes = [];
  if (sorted.some((filing, i) => i > 0 && filing.position < sorted[i - 1].position)) {
    notes.push({ kind: 'order', text: 'The filings are not listed in date order in the file, so we sorted them.' });
  }
  if (only(sorted, 'Accounts').some((filing) => filing.fy === firstFy)) {
    if (firstYearLength === 'part') {
      notes.push({ kind: 'first-year', fy: firstFy, short: 'These accounts cover only part of a year.', text: `The ${yearText(firstFy)} accounts cover only part of a year, because the incorporation record is dated ${dateText(started)}.` });
    } else if (firstYearLength === 'long') {
      notes.push({ kind: 'first-year', fy: firstFy, short: 'These accounts may cover more than 12 months.', text: `The ${yearText(firstFy)} accounts may cover more than 12 months, because the incorporation record is dated ${dateText(started)}.` });
    }
  }
  const endOfFile = sorted.at(-1)?.filed ?? null;
  if (endOfFile) {
    notes.push({ kind: 'end-of-file', text: `The newest filing in this file was filed on ${dateText(endOfFile)}. Anything after that is not covered here.` });
  }
  return { filings: sorted, firstFy, firstYearLength, endOfFile, notes };
}

// ---------- 3. Duplicates ----------

/** The filing as text, with the cleaned date and fields in a fixed order, so copies compare equal. */
function fingerprint(filing) {
  const record = { ...filing.raw, filed: filing.filed };
  return JSON.stringify(Object.keys(record).sort().map((key) => [key, record[key]]));
}

export function removeDuplicates({ filings }) {
  const seen = new Map(); // each filing's text, and the position of the first copy
  const kept = [];
  const duplicates = [];
  for (const filing of filings) {
    const print = fingerprint(filing);
    if (seen.has(print)) {
      duplicates.push({ ...filing, copyOf: seen.get(print) });
    } else {
      seen.set(print, filing.position);
      kept.push(filing);
    }
  }

  const problems = [];
  if (duplicates.length) {
    const ids = unique(duplicates.map((filing) => filing.id));
    problems.push({
      kind: 'duplicate', group: 'cleanup', title: 'Same filing listed more than once',
      line: {
        wrong: ids.length === 1 ? `${ids[0]} is in the file ${1 + duplicates.length} times.` : `${ids.length} filings are in the file more than once.`,
        did: `Counted ${ids.length === 1 ? 'it' : 'each'} once. Every copy is kept with the original filings.`,
      },
      wrong: 'Counting a copy as a second filing would be wrong.',
      says: ids.map((id) => `${id} appears ${1 + duplicates.filter((filing) => filing.id === id).length} times`).join('; '),
      did: 'Counted once. Apart from how the date is written, the copies are the same.',
      sure: 'Certain', ids, fys: [],
    });
  }
  const named = kept.filter((filing) => filing.id !== 'no ID').map((filing) => filing.id);
  for (const id of unique(named.filter((value, i) => named.indexOf(value) !== i))) {
    problems.push({
      kind: 'check-id', group: 'story', title: 'Please check: one ID used for different filings',
      line: { wrong: `${id} is used for filings with different contents.`, did: 'Kept them all, because we cannot tell which is right.' },
      wrong: 'Each filing should have its own ID.',
      says: `${id} is used ${named.filter((value) => value === id).length} times, and the contents are not the same.`,
      did: 'Kept them all, because we cannot tell which is right.',
      sure: 'Please check', short: `Please check: the ID ${id} is used for filings with different contents.`,
      ids: [id], fys: [],
    });
  }
  return { filings: kept, duplicates, problems };
}

// ---------- 4. Units ----------

/** Adds revenue and profit in whole rupees. `asFiled` never changes after this. */
function inRupees(filing) {
  if (filing.form !== 'Accounts') return filing;
  const size = unitSize(filing.raw.unit);
  const amounts = { revenue: Math.round(filing.raw.revenue * size), profit: Math.round(filing.raw.profit * size) };
  return { ...filing, ...amounts, asFiled: amounts };
}

export function convertUnits({ filings, duplicates }) {
  const accounts = only(filings, 'Accounts');
  const groups = groupBy(accounts, (filing) => filing.raw.unit.trim().toLowerCase());
  const problems = [];
  if (new Set(accounts.map((filing) => unitSize(filing.raw.unit))).size > 1) {
    problems.push({
      kind: 'mixed-units', group: 'cleanup', title: 'Amounts written in different units',
      line: { wrong: `The accounts are in ${listText(Object.keys(groups))}, so the years cannot be compared.`, did: 'Converted every amount to rupees before comparing.' },
      wrong: 'The years cannot be compared until every amount is in the same unit. One lakh is 1,00,000 and one crore is 100 lakh.',
      says: Object.entries(groups).map(([unit, list]) => `${unit}: ${plural(list.length, 'set')} of accounts`).join('; '),
      did: 'Converted every amount to rupees before comparing.',
      sure: 'Certain', ids: accounts.map((filing) => filing.id), fys: [],
    });
  }
  return { filings: filings.map(inRupees), duplicates: duplicates.map(inRupees), problems };
}

// ---------- 5. Revised accounts ----------

const isRevised = (filing) => typeof filing.raw.note === 'string' && /revised/i.test(filing.raw.note);

/** The amounts in the filing's own numbers and unit. */
const asWritten = ({ raw }) => `revenue of ${raw.revenue} ${raw.unit} and ${raw.profit < 0 ? 'loss' : 'profit'} of ${Math.abs(raw.profit)} ${raw.unit}`;

export function chooseAccounts({ filings }) {
  const byYear = groupBy(only(filings, 'Accounts'), (filing) => filing.fy);
  const accounts = [];
  const problems = [];
  for (const sets of Object.values(byYear)) {
    const marked = sets.filter(isRevised);
    const chosen = (marked.length ? marked : sets).at(-1); // filings are in date order, so the last is the latest
    const others = sets.filter((filing) => filing !== chosen);
    accounts.push({ ...chosen, replaced: others });
    if (!others.length) continue;

    const year = yearText(chosen.fy);
    const original = others.at(-1);
    problems.push({
      kind: 'revised-accounts', group: 'story',
      title: `${marked.length ? '' : 'Please check: '}${sets.length === 2 ? 'Two' : sets.length} sets of accounts for ${year}`,
      line: {
        wrong: `Each year should have one set of accounts, but ${year} has ${sets.length}.`,
        did: marked.length ? `Used ${chosen.id}, marked “${chosen.raw.note}”, and still show the earlier figures.` : `Used ${chosen.id}, the latest filed, because none is marked as revised.`,
      },
      wrong: `There should be one set of accounts to rely on for each year. This file has ${sets.length} for ${year}.`,
      says: `${sets.map((filing) => `${filing.id}: ${asWritten(filing)}`).join('; ')}.`,
      did: marked.length
        ? `Used ${chosen.id}, which is marked “${chosen.raw.note}”. The earlier figures are still shown.`
        : `None is marked as revised, so we used ${chosen.id}, the latest one filed.`,
      sure: marked.length ? 'Certain' : 'Please check',
      short: marked.length
        ? `These accounts were revised. ${original.id} first gave revenue of ${money(original.revenue)} and a ${profitText(original.profit)}.`
        : `Please check: ${sets.length} sets of accounts, none marked as revised. We used the latest.`,
      ids: sets.map((filing) => filing.id), fys: [chosen.fy],
    });
  }
  return { accounts: accounts.sort((a, b) => a.fy - b.fy), problems };
}

// ---------- 6. Wrong unit label ----------

const FAR = 10;  // at least 10 times out from its neighbours looks wrong
const NEAR = 5;  // within 5 times of its neighbours looks right
const OTHER_UNITS = ['rupees', 'lakhs', 'crores'];
const timesApart = (a, b) => Math.max(a / b, b / a);

const inUnit = (account, unit) => ({
  ...account,
  revenue: Math.round(account.raw.revenue * unitSize(unit)),
  profit: Math.round(account.raw.profit * unitSize(unit)),
});

/** The one other unit that fits both neighbours, or null. */
function betterUnit(before, account, after) {
  const { revenue } = account;
  const outOfLine = (revenue >= FAR * before.revenue && revenue >= FAR * after.revenue)
    || (revenue * FAR <= before.revenue && revenue * FAR <= after.revenue);
  if (!outOfLine) return null;
  const fits = OTHER_UNITS.filter((unit) => {
    if (unitSize(unit) === unitSize(account.raw.unit)) return false;
    const changed = inUnit(account, unit).revenue;
    return changed > 0 && [before, after].every((near) => timesApart(changed, near.revenue) <= NEAR);
  });
  return fits.length === 1 ? fits[0] : null;
}

function unitProblem(before, account, after, fixed, unit) {
  const year = yearText(account.fy);
  const lower = (text) => text[0].toLowerCase() + text.slice(1);
  const path = (middle) => `${lower(salesChange(before, middle))} in ${year}, then ${lower(salesChange(middle, after))} in ${yearText(after.fy)}`;
  const margins = [before, account, after].map((item) => marginOf(item.revenue, item.profit));
  const steady = Math.abs(margins[1] - margins[0]) < 5 && Math.abs(margins[1] - margins[2]) < 5;
  return {
    kind: 'unit-label', group: 'story', title: `The unit for ${year} looks wrong`,
    line: {
      wrong: `The filing says ${account.raw.revenue} ${account.raw.unit}, which is far too ${account.revenue < before.revenue ? 'small' : 'big'} next to the years around it.`,
      did: `Read it as ${account.raw.revenue} ${unit}, which fits those years. This is very likely right.`,
    },
    wrong: `As filed, ${path(account)}. In ${unit}, ${path(fixed)}.${steady
      ? ` The profit margin of ${marginText(margins[1])} is close to the years around it (${marginText(margins[0])} and ${marginText(margins[2])}), so the numbers look right and only the unit looks wrong.` : ''}`,
    says: `${account.id} says ${asWritten(account)}.`,
    did: `Treated the amounts as ${unit}: revenue of ${money(fixed.revenue)} and a ${profitText(fixed.profit)}. Marked “Corrected” wherever they appear.`,
    sure: 'Very likely',
    short: `The filing says ${account.raw.revenue} ${account.raw.unit}, but ${unit} fits the years around it, so we corrected the unit.`,
    ids: [account.id], fys: [account.fy],
  };
}

function jumpProblem(before, after) {
  const [from, to] = [yearText(before.fy), yearText(after.fy)];
  const says = (account) => `${account.id} (${yearText(account.fy)}) says revenue of ${account.raw.revenue} ${account.raw.unit}, which is ${money(account.asFiled.revenue)}`;
  return {
    kind: 'check-unit', group: 'story', title: `Please check the units for ${from} and ${to}`,
    line: { wrong: `Revenue in one of these years is at least ${FAR} times the other, so a unit may be wrong.`, did: 'Corrected nothing, because the file does not show which year is wrong.' },
    wrong: `Revenue in one of these years is at least ${FAR} times the other. One of the units may be wrong, or sales may really have changed that much.`,
    says: `${says(before)}. ${says(after)}.`,
    did: 'Did not guess. Nothing in the file shows clearly which year is wrong, so we corrected no units and do not call this a rise or fall in sales.',
    sure: 'Please check',
    short: `Please check: revenue is at least ${FAR} times apart between ${from} and ${to}. The unit for one of them may be wrong.`,
    ids: [before.id, after.id], fys: [before.fy, after.fy],
  };
}

/** Neighbouring years whose revenue is at least 10 times apart. */
const jumpsIn = (accounts) => accounts.slice(1).map((after, i) => [accounts[i], after])
  .filter(([before, after]) => timesApart(before.revenue, after.revenue) >= FAR);

/**
 * Corrects wrong units, but only if that explains every 10-times jump in the file. If a jump is left,
 * a neighbour we relied on may itself be wrong, so correct nothing and ask the reader to check.
 */
export function fixUnitLabels({ accounts }) {
  const asFiled = accounts.filter((account) => account.revenue > 0); // zero cannot be compared
  const checked = [...asFiled];
  const problems = [];

  // Only years with a neighbour on both sides can be corrected.
  for (let i = 1; i < checked.length - 1; i += 1) {
    const [before, account, after] = checked.slice(i - 1, i + 2);
    const unit = betterUnit(before, account, after);
    if (!unit) continue;
    const fixed = inUnit(account, unit);
    const reason = `${unit} fits the years before and after`;
    fixed.corrected = true;
    fixed.fixes = [...account.fixes, ...['revenue', 'profit'].map((field) => ({
      field, from: account.asFiled[field], to: fixed[field], filingId: account.id, reason,
    }))];
    problems.push(unitProblem(before, account, after, fixed, unit));
    checked[i] = fixed;
  }

  if (jumpsIn(checked).length) {
    return { accounts, problems: jumpsIn(asFiled).map(([before, after]) => jumpProblem(before, after)) };
  }
  const fixedById = new Map(checked.map((account) => [account.fy, account]));
  return { accounts: accounts.map((account) => fixedById.get(account.fy) ?? account), problems };
}

// ---------- 7. Missing accounts and annual returns ----------

/**
 * The usual last date to file. Accounts are due 30 days after the annual meeting and the
 * annual return 60 days after. The meeting is due by 30 September, or within 9 months
 * of the year end for a company's first year.
 */
export function usualLastDate(form, fy, firstFy) {
  const accounts = form === 'Accounts';
  if (fy === firstFy) return `${fy + 2}-${accounts ? '01-30' : '03-01'}`;
  return `${fy + 1}-${accounts ? '10-30' : '11-29'}`;
}

/** Years with no such form in the file, split by whether it was due before the file ends. */
function yearsWithout(form, { filings, skipped, firstFy, endOfFile }) {
  const known = filings.filter((filing) => filing.fy !== null).map((filing) => filing.fy);
  const result = { missing: [], notYetDue: [] };
  if (firstFy === null || !endOfFile) return result;
  // A record we had to skip is still in the file, so its year is not missing.
  const present = new Set([...filings, ...skipped].filter((filing) => filing.form === form).map((filing) => filing.fy));
  for (let fy = firstFy; fy <= yearOfDate(endOfFile); fy += 1) {
    if (present.has(fy)) continue;
    if (usualLastDate(form, fy, firstFy) <= endOfFile) result.missing.push(fy);
    else if (known.includes(fy)) result.notYetDue.push(fy);
  }
  return result;
}

const notDueNote = (what) => (fy) => ({
  kind: 'not-yet-due', fy, short: `The ${what} not in this file, but may not have been due yet.`, text: `The ${yearText(fy)} ${what} not in this file, but may not have been due yet when the file ends.`,
});

export function findMissingAccounts(state) {
  const { missing, notYetDue } = yearsWithout('Accounts', state);
  const years = listText(missing.map(yearText));
  const problems = missing.length ? [{
    kind: 'missing-accounts', group: 'story', title: `No accounts for ${missing.length > 3 ? plural(missing.length, 'year') : years}`,
    line: { wrong: 'We cannot tell what the company sold or earned without them.', did: 'Left a gap. We did not estimate or use zero.' },
    wrong: `Accounts are filed every year. We cannot say how much the company sold or earned without them.`,
    says: `There are no accounts in this file for ${years}.`,
    did: 'Left a gap. We did not estimate or use zero.',
    sure: 'Certain', short: 'No accounts in this file for this year. We left a gap and did not estimate.',
    ids: [], fys: missing,
  }] : [];
  return { missingAccounts: missing, problems, notes: notYetDue.map(notDueNote('accounts are')) };
}

export function findMissingReturns(state) {
  const { missing, notYetDue } = yearsWithout('Annual return', state);
  const years = listText(missing.map(yearText));
  const problems = missing.length ? [{
    kind: 'missing-returns', group: 'story', title: `Annual returns missing for ${plural(missing.length, 'year')}`,
    line: {
      wrong: missing.length > 6 ? 'These forms list who owns and runs the company.' : `There is no annual return in this file for ${years}.`,
      did: 'Listed the years. The file does not show whether the forms were filed.',
    },
    wrong: 'An annual return is a yearly form that lists who owns and runs the company. Without it, we do not know the number of shareholders that year.',
    says: `There is no annual return in this file for ${years}.`,
    did: 'Listed the years. They are not in this file, which does not tell us whether they were filed.',
    sure: 'Certain they are not in this file', short: 'Annual return not in this file.',
    ids: [], fys: missing,
  }] : [];
  return { missingReturns: missing, problems, notes: notYetDue.map(notDueNote('annual return is')) };
}

// ---------- 8. Loan order ----------

const sameLoan = (a, b) => a.raw.amount_inr === b.raw.amount_inr
  && a.raw.lender.trim().toLowerCase() === b.raw.lender.trim().toLowerCase();

/** A weak hint: the filings with the nearest IDs, if both were filed after the loan. */
function idHint(repayment, loan, filings) {
  const number = (filing) => Number(filing.id.match(/^\D*(\d+)$/)?.[1] ?? NaN);
  const own = number(repayment);
  const others = filings.filter((filing) => filing !== repayment && !Number.isNaN(number(filing)))
    .sort((a, b) => number(a) - number(b));
  const before = others.findLast((filing) => number(filing) < own);
  const after = others.find((filing) => number(filing) > own);
  if (!before || !after || before.filed <= loan.filed || after.filed <= loan.filed) return '';
  return ` One weak hint: the ID ${repayment.id} falls between ${before.id} (filed on ${dateText(before.filed)}) and ${
    after.id} (filed on ${dateText(after.filed)}). IDs are not always in date order, so this is not proof.`;
}

export function checkLoans({ filings }) {
  const unused = new Set(only(filings, 'Loan registered'));
  const take = (repayment, fits) => {
    const loan = [...unused].find((item) => sameLoan(item, repayment) && fits(item));
    unused.delete(loan);
    return loan;
  };
  // Pair every repayment that has an earlier loan first, then look at what is left.
  const unpaired = only(filings, 'Loan repaid').filter((repayment) => !take(repayment, (loan) => loan.filed <= repayment.filed));

  const problems = [];
  const earlyRepayments = [];
  for (const repayment of unpaired) {
    const { lender } = repayment.raw;
    const amount = money(repayment.raw.amount_inr);
    const loan = take(repayment, () => true);
    if (!loan) {
      problems.push({
        kind: 'loan-order', group: 'story', title: `Repayment to ${lender} with no matching loan`,
        line: { wrong: `No loan in this file matches this repayment of ${amount}.`, did: 'Showed it with a warning. This file cannot settle it.' },
        wrong: 'A loan should be registered before it is repaid. No loan with this lender and amount is left to match it.',
        says: `${repayment.id} records ${amount} repaid to ${lender}, filed on ${dateText(repayment.filed)}.`,
        did: 'Showed it with a warning. The loan may be from before this file starts, or under other details.',
        sure: 'Cannot be settled from this file', short: 'No matching loan in this file.',
        ids: [repayment.id], fys: [],
      });
      continue;
    }
    earlyRepayments.push({ loan, repayment });
    problems.push({
      kind: 'loan-order', group: 'story', title: `Loan from ${lender} repaid before it was registered`,
      line: { wrong: `The repayment was filed on ${dateText(repayment.filed)}, but the loan on ${dateText(loan.filed)}.`, did: 'Changed nothing and added a warning. This file cannot settle it.' },
      wrong: 'The repayment is dated before the loan was registered, which is the wrong way round. Either a date is wrong, or the repayment belongs to an earlier loan that is not in this file.',
      says: `${repayment.id} records ${amount} repaid to ${lender}, filed on ${dateText(repayment.filed)}. ${
        loan.id} registers a loan of the same amount from the same lender, filed on ${dateText(loan.filed)}.`,
      did: `Changed nothing. We show the repayment as a warning on the loan.${idHint(repayment, loan, filings)}`,
      sure: 'Cannot be settled from this file',
      short: `A repayment of the same amount (${repayment.id}) was filed on ${dateText(repayment.filed)}, before this loan was registered. Either a date is wrong, or it belongs to an earlier loan not in this file.`,
      ids: [loan.id, repayment.id], fys: [],
    });
  }
  return { earlyRepayments, problems };
}

// ---------- 9. Filing dates ----------

/**
 * The one legal fact written into the code. Registrars extended the last date for the annual
 * meeting, where accounts are approved, for these years. Forms are due after that meeting:
 * accounts within 30 days and the annual return within 60.
 */
const EXTENSIONS = {
  2019: { by: 'three months', meeting: '2020-12-31', Accounts: '2021-01-30', 'Annual return': '2021-03-01' },
  2020: { by: 'two months', meeting: '2021-11-30', Accounts: '2021-12-30', 'Annual return': '2022-01-29' },
};

const lateShort = (filing) => (EXTENSIONS[filing.fy]
  ? 'Filed later than usual, but that year’s deadline was extended.' : 'Filed after the usual last date.');

function lateText(filing, usual) {
  const what = `The ${yearText(filing.fy)} ${filing.form === 'Accounts' ? 'accounts were' : 'annual return was'} filed on ${dateText(filing.filed)}`;
  const extension = EXTENSIONS[filing.fy];
  if (!extension) return `${what}, after the usual last date of ${dateText(usual)}.`;
  const start = `${what}, later than the usual last date of ${dateText(usual)}. But registrars extended that year’s deadline for the annual meeting, where accounts are approved, by ${
    extension.by}. For most companies that meant ${dateText(extension.meeting)}`;
  return filing.filed <= extension[filing.form]
    ? `${start}, so this may still have been on time.`
    : `${start}. This was filed later than that extension would usually allow.`;
}

export function checkFilingDates({ filings, firstFy }) {
  const notes = [];
  const seen = new Set();
  for (const filing of filings) { // in date order, so the first one seen is the first filed
    if (filing.form !== 'Accounts' && filing.form !== 'Annual return') continue;
    const key = `${filing.form} ${filing.fy}`;
    if (seen.has(key) || isRevised(filing)) continue;
    seen.add(key);
    const usual = usualLastDate(filing.form, filing.fy, firstFy);
    if (filing.fy === firstFy || filing.filed <= usual) continue;
    notes.push({ kind: 'filed-late', fy: filing.fy, id: filing.id, short: lateShort(filing), text: lateText(filing, usual) });
  }
  return { notes };
}
