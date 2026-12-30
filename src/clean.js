// Runs the rules in a fixed order. Later rules depend on earlier ones.

import {
  openFilings, readDates, sortByDate, removeDuplicates, convertUnits, chooseAccounts,
  fixUnitLabels, findMissingAccounts, findMissingReturns, checkLoans, checkFilingDates,
} from './rules.js';

const RULES = [
  openFilings,         // set aside records we cannot use
  readDates,           // before duplicates: two copies may only match once dates agree
  sortByDate,
  removeDuplicates,
  convertUnits,        // before anything compares amounts
  chooseAccounts,      // one set of accounts per year
  fixUnitLabels,       // compares each year with its neighbours
  findMissingAccounts,
  findMissingReturns,
  checkLoans,
  checkFilingDates,
];

// Most important first. Anything not listed goes after these, in the order found.
const IMPORTANCE = ['unit-label', 'check-unit', 'missing-accounts', 'loan-order', 'revised-accounts', 'missing-returns'];
const rank = (problem) => (IMPORTANCE.indexOf(problem.kind) + 1) || IMPORTANCE.length + 1;

/**
 * data: the parsed file. today: "YYYY-MM-DD", passed in so the result is always repeatable.
 * Each rule returns only what it changed, plus any problems, notes or skipped filings it found.
 */
export function clean(data, today) {
  let state = { today, filings: data.filings, problems: [], notes: [], skipped: [] };
  for (const rule of RULES) {
    const { problems = [], notes = [], skipped = [], ...changes } = rule(state);
    state = {
      ...state,
      ...changes,
      problems: [...state.problems, ...problems],
      notes: [...state.notes, ...notes],
      skipped: [...state.skipped, ...skipped],
    };
  }
  const byImportance = [...state.problems].sort((a, b) => rank(a) - rank(b));
  return {
    ...state,
    company: typeof data.company === 'string' && data.company.trim() ? data.company.trim() : 'Unnamed company',
    recordCount: data.filings.length,
    problems: [
      ...byImportance.filter((problem) => problem.group === 'story'),
      ...byImportance.filter((problem) => problem.group === 'cleanup'),
    ],
  };
}
