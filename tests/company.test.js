// The real file: results must match the expected table.
import test from 'node:test';
import assert from 'node:assert/strict';
import { money } from '../src/format.js';
import { original, run, tell, kinds, find } from './helpers.js';

test('revenue and profit match the expected table, in whole rupees', () => {
  const rows = tell(original()).years.map((year) => [year.label, year.accounts?.revenue ?? null, year.accounts?.profit ?? null]);
  assert.deepEqual(rows, [
    ['2016-17', 1840000, -310000],
    ['2017-18', 9640000, 410000],
    ['2018-19', 21470000, 1820000],
    ['2019-20', 19830000, -2260000],
    ['2020-21', null, null],
    ['2021-22', 41290000, 2980000],
    ['2022-23', 63800000, 5400000],
    ['2023-24', 89100000, 7700000],
    ['2024-25', 112460000, 10230000],
  ]);
});

test('finds the eight problems, most important first', () => {
  const story = tell(original());
  assert.deepEqual(kinds(story), ['unit-label', 'missing-accounts', 'loan-order', 'revised-accounts',
    'missing-returns', 'date-format', 'duplicate', 'mixed-units']);
  assert.deepEqual(story.counts, { records: 19, used: 18, problems: 8, skipped: 0 });
});

test('only 2023-24 is corrected, and it keeps its original value, filing ID and reason', () => {
  const corrected = run(original()).accounts.filter((account) => account.corrected);
  assert.deepEqual(corrected.map((account) => account.fy), [2023]);
  assert.deepEqual(corrected[0].fixes[0], {
    field: 'revenue', from: 891000, to: 89100000, filingId: 'S1239', reason: 'crores fits the years before and after',
  });
  assert.equal(corrected[0].raw.revenue, 8.91);
});

test('missing years are listed, and the 2024-25 return is not called missing', () => {
  const result = run(original());
  assert.deepEqual(result.missingAccounts, [2020]);
  assert.deepEqual(result.missingReturns, [2018, 2019, 2020, 2021, 2023]);
  assert.ok(result.notes.some((note) => note.kind === 'not-yet-due' && note.fy === 2024));
  assert.ok(!JSON.stringify(tell(original())).includes('2025-26'));
});

test('the loan stays in January 2020 with the repayment attached as a warning', () => {
  const events = tell(original()).years.flatMap((year) => year.events.map((event) => ({ ...event, year: year.label })));
  const loans = events.filter((event) => event.type === 'loan');
  assert.equal(loans.length, 1);
  assert.equal(loans[0].year, '2019-20');
  assert.equal(loans[0].filed, '2020-01-20');
  assert.match(loans[0].warnings[0], /30 June 2019/);
  assert.deepEqual(loans[0].originals.map((raw) => raw.id), ['S1102', 'S1190']);
});

test('only the 2019-20 accounts are noted as later than usual', () => {
  const late = run(original()).notes.filter((note) => note.kind === 'filed-late');
  assert.deepEqual(late.map((note) => note.id), ['S1129']);
  assert.match(late[0].text, /may still have been on time/);
});

test('headline, directors and as-filed sets', () => {
  const story = tell(original());
  assert.equal(story.sentence, 'Sales grew from ₹96.4 lakh in its first full year (2017-18) to ₹11.25 crore in 2024-25, with a loss in 2019-20.');
  assert.ok(story.sentence.includes(money(story.facts.accounts.revenue)), 'the headline and the key fact show the same amount');
  assert.deepEqual(story.facts.directors.names, ['Meera Joshi', 'Farah Khan']);
  const sets = Object.fromEntries(story.years.map((year) => [year.label, year.asFiled.map((set) => `${set.id} ${set.revenue}`)]));
  assert.deepEqual(sets['2018-19'], ['S1081 21470000', 'S1081 21470000']);
  assert.deepEqual(sets['2021-22'], ['S1166 40290000', 'S1171 41290000']);
  assert.deepEqual(sets['2023-24'], ['S1239 891000']);
  assert.deepEqual(sets['2020-21'], []);
  assert.equal(story.boxes.cleaned, 10000000);
});

test('the original date and revised figures stay visible', () => {
  const story = tell(original());
  const event = story.years.flatMap((year) => year.events).find((item) => item.id === 'S1081');
  assert.equal(event.filedText, 'Filed on 29 October 2019 (written as 29/10/2019 in the file)');
  assert.match(find(story, 'revised-accounts').says, /402\.9 lakhs.*31\.5 lakhs.*412\.9 lakhs.*29\.8 lakhs/);
});

test('cleaning never changes the file it was given', () => {
  const data = original();
  tell(data);
  assert.deepEqual(data, original());
});
