// Turns cleaned filings into what the page shows: a headline, key facts, years and events.
// Every sentence is built from the data.

import {
  yearText, yearOfDate, dateText, money, profitText, marginOf, marginText,
  salesChange, listText, plural,
} from './format.js';
import { keyMoments } from './moments.js';

const sameName = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase();
const names = (raw) => (Array.isArray(raw.directors) ? raw.directors.filter((name) => typeof name === 'string' && name.trim()) : []);
const isCount = (value) => typeof value === 'number' && Number.isFinite(value) && value >= 0;

/** True when a year is not a normal 12 months, so its growth should not be headlined. */
const isOddYear = (cleaned, fy) => fy === cleaned.firstFy && ['part', 'long'].includes(cleaned.firstYearLength);

/** Pairs of years at least 10 times apart that we could not explain. Changes across them are never stated as facts. */
const findJumps = (cleaned) => cleaned.problems.filter((problem) => problem.kind === 'check-unit').map((problem) => problem.fys);
const jumpsText = (jumps) => (jumps.length > 3 ? `in ${jumps.length} places` : listText(jumps.map(([from, to]) => `between ${yearText(from)} and ${yearText(to)}`)));

// ---------- Header ----------

function storySentence(cleaned) {
  const { accounts, filings } = cleaned;
  if (!filings.length) return `We could not use ${cleaned.recordCount === 1 ? 'the only record' : `any of the ${plural(cleaned.recordCount, 'record')}`} in this file, so there is no story to tell yet. The reasons are listed below.`;
  if (!accounts.length) {
    return `This file has no accounts we can use, so we cannot show sales or profit. It has ${plural(filings.length, 'other filing')}, filed between ${
      dateText(filings[0].filed)} and ${dateText(filings.at(-1).filed)}.`;
  }
  const latest = accounts.at(-1);
  const first = accounts.find((account) => !isOddYear(cleaned, account.fy)) ?? latest;
  const jumps = findJumps(cleaned);
  const doubt = jumps.length ? ` Please check the units first: revenue is at least 10 times apart ${jumpsText(jumps)}.` : '';
  if (first === latest) {
    return `Sales were ${money(latest.revenue)} in ${yearText(latest.fy)}, with ${latest.profit === 0 ? '' : 'a '}${profitText(latest.profit)}.${doubt}`;
  }

  const firstFull = cleaned.started !== null && first.fy === cleaned.firstFy + (isOddYear(cleaned, cleaned.firstFy) ? 1 : 0);
  const from = `${money(first.revenue)} in ${firstFull ? `its first full year (${yearText(first.fy)})` : yearText(first.fy)}`;
  const to = `${money(latest.revenue)} in ${yearText(latest.fy)}`;
  const ratio = latest.revenue / first.revenue;
  const verb = Math.abs(ratio - 1) < 0.005 || first.revenue === latest.revenue ? 'went' : latest.revenue > first.revenue ? 'grew' : 'fell';

  const span = accounts.filter((account) => account.fy >= first.fy);
  const losses = span.filter((account) => account.profit < 0).map((account) => yearText(account.fy));
  let ending = '';
  if (losses.length === span.length) ending = ', with a loss in every year that has accounts';
  else if (losses.length > 3) ending = `, with a loss in ${losses.length} of the ${span.length} years that have accounts`;
  else if (losses.length) ending = `, with ${losses.length === 1 ? 'a loss' : 'losses'} in ${listText(losses)}`;
  if (jumps.length) return `The filings give sales of ${from} and ${to}${ending}.${doubt}`;
  return `Sales ${verb} from ${from} to ${to}${ending}.${doubt}`;
}

/** The plain sentence above the chart. */
function chartSentence(cleaned) {
  const { accounts, missingAccounts } = cleaned;
  if (!accounts.length) return 'There are no accounts in this file that we can use, so there is nothing to draw.';
  const best = accounts.reduce((a, b) => (b.revenue > a.revenue ? b : a));
  const losses = accounts.filter((account) => account.profit < 0).map((account) => yearText(account.fy));
  const jumps = findJumps(cleaned);
  const parts = [jumps.length
    ? `Please check: the big change ${jumpsText(jumps)} may be a wrong unit, not a real change in sales.`
    : `Sales were highest in ${yearText(best.fy)}, at ${money(best.revenue)}.`];
  if (losses.length > 5) parts.push(`The company made a loss in ${losses.length} years.`);
  else if (losses.length) parts.push(`The company made a loss in ${listText(losses)}.`);
  if (missingAccounts.length > 5) parts.push(`${missingAccounts.length} years have no accounts, so they are gaps.`);
  else if (missingAccounts.length) parts.push(`There are no accounts for ${listText(missingAccounts.map(yearText))}, so we left a gap.`);
  return parts.join(' ');
}

function currentDirectors({ filings }) {
  let directors = [];
  let asOf = null;
  let startKnown = false;
  for (const { form, raw, filed } of filings) {
    if (form === 'Incorporation' && names(raw).length) {
      startKnown = true;
      directors.push(...names(raw));
    } else if (form === 'Director joined') {
      if (!directors.some((name) => sameName(name, raw.name))) directors.push(raw.name.trim());
    } else if (form === 'Director left') {
      directors = directors.filter((name) => !sameName(name, raw.name));
    } else continue;
    asOf = filed;
  }
  return { names: directors, asOf, startKnown };
}

function keyFacts(cleaned) {
  const latest = cleaned.accounts.at(-1);
  return {
    accounts: latest ? {
      year: yearText(latest.fy), revenue: latest.revenue, profit: latest.profit, corrected: Boolean(latest.corrected),
      doubt: findJumps(cleaned).filter((pair) => pair.includes(latest.fy)).map((pair) => `Please check: the unit for ${pair.map(yearText).join(' or ')} may be wrong`)[0] ?? '',
    } : null,
    directors: currentDirectors(cleaned),
  };
}

// ---------- Timeline ----------

/** Icon type and plain sentence for each form. */
const EVENTS = {
  Incorporation: ({ raw }) => {
    const parts = [];
    if (names(raw).length) parts.push(`with ${listText(names(raw))} as ${names(raw).length === 1 ? 'director' : 'directors'}`);
    if (isCount(raw.capital_inr)) parts.push(`${parts.length ? 'and ' : 'with '}starting capital of ${money(raw.capital_inr)}`);
    return ['started', ['The company was incorporated (officially formed)', ...parts].join(' ')];
  },
  Accounts: ({ revenue, profit }) => ['accounts', `Accounts: revenue of ${money(revenue)} and ${profit === 0 ? '' : 'a '}${profitText(profit)}`],
  'Annual return': ({ raw }) => ['return', isCount(raw.shareholders)
    ? `Annual return: ${plural(raw.shareholders, 'shareholder')} on record`
    : 'Annual return: number of shareholders not given'],
  'Share allotment': ({ raw }) => ['shares', `Raised ${money(raw.raised_inr)} by issuing ${plural(raw.shares, 'new share')}, ${
    raw.raised_inr % raw.shares ? 'about ' : ''}${money(raw.raised_inr / raw.shares)} each`],
  'Loan registered': ({ raw }) => ['loan', `Loan of ${money(raw.amount_inr)} from ${raw.lender.trim()} registered`],
  'Loan repaid': ({ raw }) => ['loan', `Repayment of ${money(raw.amount_inr)} to ${raw.lender.trim()} recorded`],
  'Director joined': ({ raw }) => ['director', `${raw.name.trim()} joined as a director`],
  'Director left': ({ raw }) => ['director', `${raw.name.trim()} left as a director`],
};

function toEvent(filing, cleaned) {
  const [type, text] = EVENTS[filing.form](filing);
  const early = cleaned.earlyRepayments.find(({ loan }) => loan === filing);
  const sources = [filing, ...(filing.replaced ?? []), ...(early ? [early.repayment] : [])];
  const dateFix = filing.fixes.find((fix) => fix.field === 'filed');
  return {
    type,
    text,
    id: filing.id,
    filed: filing.filed,
    filedText: `Filed on ${dateText(filing.filed)}${dateFix ? ` (written as ${dateFix.from} in the file)` : ''}`,
    corrected: Boolean(filing.corrected),
    warnings: cleaned.problems.filter((problem) => problem.short && problem.ids.includes(filing.id)).map((problem) => problem.short),
    notes: cleaned.notes.filter((note) => note.fy === filing.fy && sources.some((item) => item.id === note.id)).map((note) => note.short),
    originals: sources.flatMap((item) => [item, ...cleaned.duplicates.filter((copy) => copy.copyOf === item.position)]).map((item) => item.raw),
  };
}

function yearHeadline(cleaned, fy, status, events) {
  const { accounts } = cleaned;
  const index = accounts.findIndex((account) => account.fy === fy);
  const started = events.some((event) => event.type === 'started');
  if (index === -1) {
    const first = started ? 'The company started. ' : '';
    if (status === 'missing') return `${first}No accounts in this file`;
    if (status === 'unreadable') return `${first}The accounts could not be used`;
    return started ? 'The company started' : 'Other filings';
  }

  const account = accounts[index];
  const before = accounts[index - 1];
  const odd = isOddYear(cleaned, fy);
  const result = account.profit === 0 ? 'no profit or loss' : `a ${profitText(account.profit)}`;
  if (started || !before) {
    const length = odd ? (cleaned.firstYearLength === 'part' ? ' in a part year' : ' in a longer first year') : '';
    return `${started ? 'The company started, with' : 'First accounts in this file, with'} ${result}${length}`;
  }

  // A 10-times jump may only be a wrong unit, so ask instead of stating a rise or fall.
  const jumps = findJumps(cleaned);
  if (jumps.some(([, to]) => to === fy)) {
    return `${account.profit < 0 ? 'A loss this year. ' : ''}Please check the units for ${yearText(before.fy)} and ${yearText(fy)}`;
  }

  const earlier = accounts.slice(0, index);
  let profitWords = '';
  if (account.profit < 0) profitWords = before.profit < 0 ? 'another loss' : 'a loss';
  else if (account.profit > 0 && before.profit <= 0) {
    profitWords = earlier.some((item) => item.profit > 0) ? 'back in profit' : 'the first profit in this file';
  } else if (account.profit > 0 && index === accounts.length - 1 && index > 1 && !jumps.length
    && earlier.every((item) => item.profit < account.profit)) profitWords = 'the highest profit in this file';

  // Growth from a part first year would mislead, so it is left out.
  if (isOddYear(cleaned, before.fy)) {
    return `Sales of ${money(account.revenue)}, with ${profitWords.startsWith('back') ? result : profitWords || result}`;
  }
  const sales = salesChange(before, account);
  if (!profitWords) return sales;
  return profitWords === 'back in profit' ? `Back in profit. ${sales}` : `${sales}, with ${profitWords}`;
}

function buildYears(cleaned) {
  const { filings, accounts, missingAccounts, earlyRepayments, skipped } = cleaned;
  const replaced = accounts.flatMap((account) => account.replaced);
  const attached = [...replaced, ...earlyRepayments.map(({ repayment }) => repayment)];
  const shown = filings.filter((filing) => !attached.includes(filing))
    .map((filing) => (filing.form === 'Accounts' ? accounts.find((account) => account.fy === filing.fy) : filing));
  const placed = shown.map((filing) => ({ fy: filing.fy ?? yearOfDate(filing.filed), filing }));

  // Accounts we had to skip still get their year, unless that year is outside the life of this file.
  const unreadable = skipped.filter((item) => item.form === 'Accounts' && item.fy !== null && item.fy >= cleaned.firstFy
    && cleaned.endOfFile && item.fy <= yearOfDate(cleaned.endOfFile)).map((item) => item.fy);
  const numbers = [...placed.map((item) => item.fy), ...missingAccounts, ...cleaned.missingReturns, ...unreadable];
  if (!numbers.length) return [];

  const years = [];
  for (let fy = Math.min(...numbers); fy <= Math.max(...numbers); fy += 1) {
    const account = accounts.find((item) => item.fy === fy);
    let status = 'none';
    if (account) status = 'accounts';
    else if (unreadable.includes(fy)) status = 'unreadable';
    else if (missingAccounts.includes(fy)) status = 'missing';

    const forYear = cleaned.problems.filter((problem) => problem.short && !problem.ids.length && problem.fys.includes(fy));
    const quiet = (problem) => problem.kind === 'missing-returns'; // common, so shown as a plain note
    const events = placed.filter((item) => item.fy === fy).map((item) => toEvent(item.filing, cleaned));
    years.push({
      fy,
      label: yearText(fy),
      status,
      headline: yearHeadline(cleaned, fy, status, events),
      events,
      warnings: forYear.filter((problem) => !quiet(problem)).map((problem) => problem.short),
      notes: [...forYear.filter(quiet).map((problem) => problem.short), ...cleaned.notes.filter((note) => note.fy === fy && !note.id).map((note) => note.short)],
      accounts: account ? accountsView(account, cleaned) : null,
      asFiled: asFiledSets(cleaned, fy),
    });
  }
  return years;
}

function accountsView(account, cleaned) {
  const margin = marginOf(account.revenue, account.profit);
  return {
    id: account.id,
    revenue: account.revenue,
    profit: account.profit,
    margin,
    marginText: margin === null ? 'no sales' : marginText(margin),
    corrected: Boolean(account.corrected),
    sets: account.replaced.length + 1,
    partYear: isOddYear(cleaned, account.fy) && cleaned.firstYearLength === 'part',
    asFiled: account.asFiled,
  };
}

/** Every set of accounts for a year exactly as the file gives it, copies included. */
const asFiledSets = ({ filings, duplicates, accounts }, fy) => [...filings, ...duplicates]
  .filter((filing) => filing.form === 'Accounts' && filing.fy === fy)
  .sort((a, b) => a.position - b.position)
  .map(({ id, asFiled, raw, position }) => ({
    id,
    ...asFiled,
    written: `${raw.revenue} ${raw.unit.trim()}`, // the filing's own words
    corrected: accounts.some((account) => account.corrected && account.position === position),
  }));

// ---------- Chart scale ----------

/** The value of one box: 1, 2 or 5 times a power of ten, so the tallest stack has 6 to 15 boxes. */
export function boxValue(largest) {
  if (!(largest > 0)) return null;
  const power = 10 ** Math.floor(Math.log10(largest));
  const sizes = [0.01, 0.1, 1].flatMap((scale) => [1, 2, 5].map((step) => step * scale * power));
  return sizes.findLast((size) => largest / size >= 6 && largest / size <= 15) ?? null;
}

// ---------- Everything together ----------

export function buildStory(cleaned) {
  const years = buildYears(cleaned);
  return {
    company: cleaned.company,
    sentence: storySentence(cleaned),
    facts: keyFacts(cleaned),
    moments: keyMoments(cleaned, new Set(findJumps(cleaned).flat())),
    chartSentence: chartSentence(cleaned),
    counts: { records: cleaned.recordCount, used: cleaned.filings.length, problems: cleaned.problems.length, skipped: cleaned.skipped.length },
    years,
    boxes: {
      cleaned: boxValue(Math.max(0, ...cleaned.accounts.map((account) => account.revenue))),
      asFiled: boxValue(Math.max(0, ...years.flatMap((year) => year.asFiled.map((set) => set.revenue)))),
    },
    problems: cleaned.problems,
    notes: cleaned.notes,
    skipped: cleaned.skipped,
  };
}
