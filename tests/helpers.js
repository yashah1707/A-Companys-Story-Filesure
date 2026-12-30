import { readFileSync } from 'node:fs';
import { clean } from '../src/clean.js';
import { buildStory } from '../src/story.js';

export const TODAY = '2026-12-30';
export const fileText = readFileSync(new URL('../data/filings.json', import.meta.url), 'utf8');

/** A fresh copy of the real file, so a test can change it safely. */
export const original = () => JSON.parse(fileText);
export const run = (data) => clean(data, TODAY);
export const tell = (data) => buildStory(run(data));
export const kinds = (result) => result.problems.map((problem) => problem.kind);
export const find = (result, kind) => result.problems.find((problem) => problem.kind === kind);

let next = 1;
export const accounts = (year, revenue, more = {}) => ({
  id: `T${next++}`, form: 'Accounts', filed: `${Number(year.slice(0, 4)) + 1}-10-20`, financial_year: year,
  unit: 'lakhs', revenue, profit: revenue / 10, ...more,
});
export const filing = (form, filed, more = {}) => ({ id: `T${next++}`, form, filed, financial_year: null, ...more });
export const company = (...filings) => ({ company: 'Test Private Limited', filings });
