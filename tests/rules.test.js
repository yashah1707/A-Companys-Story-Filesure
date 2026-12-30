// Changed copies and other companies: the rules must follow the data, not this one file.
import test from 'node:test';
import assert from 'node:assert/strict';
import { original, run, tell, kinds, find, accounts, filing, company } from './helpers.js';
import { usualLastDate } from '../src/rules.js';

const start = filing('Incorporation', '2015-04-01', { directors: ['A One', 'B Two'], capital_inr: 100000 });

test('removing another year of accounts adds that year to the gap', () => {
  const data = original();
  data.filings = data.filings.filter((item) => !(item.form === 'Accounts' && item.financial_year === '2017-18'));
  assert.equal(find(run(data), 'missing-accounts').title, 'No accounts for 2017-18 and 2020-21');
});

test('another duplicate is found, and a file without the duplicate has one problem fewer', () => {
  const data = original();
  data.filings.push({ ...data.filings[0] });
  assert.deepEqual(find(run(data), 'duplicate').ids.sort(), ['S1001', 'S1081']);

  const without = original();
  without.filings.splice(without.filings.findIndex((item) => item.filed === '29/10/2019'), 1);
  assert.deepEqual(kinds(run(without)).filter((kind) => ['duplicate', 'date-format'].includes(kind)), []);
});

test('the order of the file does not change the numbers or problems', () => {
  const data = original();
  data.filings.reverse();
  assert.deepEqual(kinds(run(data)), kinds(run(original())));
  assert.deepEqual(run(data).accounts.map((a) => a.revenue), run(original()).accounts.map((a) => a.revenue));
});

test('a wrong unit is found in another year, in either direction', () => {
  const low = run(company(accounts('2015-16', 100), accounts('2016-17', 1.2), accounts('2017-18', 140)));
  assert.equal(low.accounts[1].revenue, 12000000);
  const high = run(company(accounts('2015-16', 100), accounts('2016-17', 120, { unit: 'crores' }), accounts('2017-18', 140)));
  assert.equal(high.accounts[1].revenue, 12000000);
});

test('two separate wrong units are both fixed, and the year between is left alone', () => {
  const result = run(company(accounts('2014-15', 100), accounts('2015-16', 1.1), accounts('2016-17', 120),
    accounts('2017-18', 1.3), accounts('2018-19', 140)));
  assert.deepEqual(result.accounts.map((a) => Boolean(a.corrected)), [false, true, false, true, false]);
});

test('real growth is not corrected, and no unit that fits means no change', () => {
  const growth = run(company(accounts('2015-16', 10), accounts('2016-17', 90), accounts('2017-18', 800)));
  assert.ok(growth.accounts.every((a) => !a.corrected));
  const noFit = run(company(accounts('2015-16', 1000), accounts('2016-17', 80), accounts('2017-18', 1000)));
  assert.ok(noFit.accounts.every((a) => !a.corrected));
});

test('first and last years are never corrected, only flagged with their neighbour', () => {
  const last = run(company(accounts('2015-16', 100), accounts('2016-17', 120), accounts('2017-18', 1.4)));
  assert.equal(last.accounts[2].revenue, 140000);
  assert.deepEqual(find(last, 'check-unit').fys, [2016, 2017]);
  const first = run(company(accounts('2015-16', 1), accounts('2016-17', 120), accounts('2017-18', 140)));
  assert.deepEqual(find(first, 'check-unit').fys, [2015, 2016]);
});

test('a date that can be read two ways is read day first and flagged', () => {
  const result = run(company(accounts('2017-18', 100, { filed: '05/06/2019' })));
  assert.equal(result.filings[0].filed, '2019-06-05');
  assert.equal(find(result, 'check-date').group, 'story');
  assert.ok(!kinds(run(company(accounts('2017-18', 100, { filed: '05/05/2019' })))).includes('check-date'));
});

test('one ID with different contents: both kept and flagged', () => {
  const result = run(company(start, filing('Director joined', '2016-01-05', { id: 'X1', name: 'C' }),
    filing('Director joined', '2016-01-05', { id: 'X1', name: 'D' })));
  assert.equal(result.filings.length, 3);
  assert.deepEqual(find(result, 'check-id').ids, ['X1']);
});

test('two sets of accounts with neither marked revised: the latest is used and flagged', () => {
  const result = run(company(accounts('2015-16', 100, { filed: '2016-10-01' }), accounts('2015-16', 110, { filed: '2016-12-01' })));
  assert.equal(result.accounts[0].revenue, 11000000);
  assert.equal(find(result, 'revised-accounts').sure, 'Please check');
});

test('loans: normal pairs are quiet, unpaid loans get no comment, unmatched repayments are flagged', () => {
  const loan = (form, filed, amount) => filing(form, filed, { lender: 'Bank', amount_inr: amount });
  const quiet = run(company(start, loan('Loan registered', '2016-01-01', 500000), loan('Loan repaid', '2017-01-01', 500000),
    loan('Loan registered', '2017-02-01', 900000)));
  assert.ok(!kinds(quiet).includes('loan-order'));
  const orphan = run(company(start, loan('Loan repaid', '2017-01-01', 700000)));
  assert.match(find(orphan, 'loan-order').title, /no matching loan/);
});

test('late filing: fair wording in extended years, plain wording in others, first year ignored', () => {
  const late = (year, filed) => run(company(start, accounts('2015-16', 90), accounts(year, 100, { filed })))
    .notes.find((note) => note.kind === 'filed-late')?.text;
  assert.match(late('2017-18', '2018-12-01'), /after the usual last date of 30 October 2018\.$/);
  assert.match(late('2020-21', '2021-12-15'), /two months.*may still have been on time/);
  assert.match(late('2019-20', '2022-05-01'), /later than that extension would usually allow/);
  assert.equal(run(company(start, accounts('2015-16', 90, { filed: '2017-03-01' }))).notes.some((n) => n.kind === 'filed-late'), false);
});

test('a company started in January to March may have its first year end the next March', () => {
  const result = run(company(filing('Incorporation', '2017-02-10'), accounts('2017-18', 50), accounts('2018-19', 90)));
  assert.equal(result.firstFy, 2017);
  assert.ok(!kinds(result).includes('missing-accounts'));
  assert.equal(usualLastDate('Accounts', 2017, 2017), '2019-01-30');
});

test('a year with unreadable accounts is not called missing', () => {
  const data = original();
  data.filings.find((item) => item.id === 'S1042').revenue = null;
  const story = tell(data);
  assert.deepEqual(find(story, 'missing-accounts').fys, [2020]);
  assert.equal(story.years.find((year) => year.label === '2017-18').status, 'unreadable');
});

/** The real file with these years marked lakhs, so they are 100 times too small. */
const markedLakhs = (...years) => {
  const data = original();
  for (const item of data.filings) if (item.form === 'Accounts' && years.includes(item.financial_year)) item.unit = 'lakhs';
  return data;
};
const everyWord = (story) => [story.sentence, story.chartSentence, story.facts.accounts.doubt, ...story.years.map((year) => year.headline)].join('\n');

test('two wrong units in a row: both jumps are flagged with both years, and nothing is guessed', () => {
  const data = markedLakhs('2022-23', '2023-24');
  const result = run(data);
  assert.ok(result.accounts.every((account) => !account.corrected));
  assert.deepEqual(result.problems.filter((problem) => problem.kind === 'check-unit').map((problem) => problem.fys), [[2021, 2022], [2023, 2024]]);
  const story = tell(data);
  const words = everyWord(story);
  assert.doesNotMatch(words, /98%|126 times|Sales (fell|grew) from|highest/);
  for (const pair of ['2021-22 and 2022-23', '2023-24 and 2024-25']) assert.match(story.sentence, new RegExp(pair));
  for (const fy of [2021, 2022, 2023, 2024]) {
    const event = story.years.find((year) => year.fy === fy).events.find((item) => item.type === 'accounts');
    assert.ok(event.warnings.some((text) => /Please check/.test(text)), String(fy));
  }
});

test('three wrong units in a row, or a jump no unit explains, are flagged the same way', () => {
  const three = run(company(accounts('2014-15', 100), accounts('2015-16', 1.1), accounts('2016-17', 1.2), accounts('2017-18', 1.3), accounts('2018-19', 140)));
  assert.ok(three.accounts.every((account) => !account.corrected));
  assert.deepEqual(three.problems.filter((problem) => problem.kind === 'check-unit').map((problem) => problem.fys), [[2014, 2015], [2017, 2018]]);
  const middle = run(company(accounts('2015-16', 1000), accounts('2016-17', 80), accounts('2017-18', 1000)));
  assert.deepEqual(middle.problems.filter((problem) => problem.kind === 'check-unit').map((problem) => problem.fys), [[2015, 2016], [2016, 2017]]);
});

test('the check starts at exactly 10 times', () => {
  const pair = (after) => kinds(run(company(accounts('2015-16', 10), accounts('2016-17', after)))).includes('check-unit');
  assert.equal(pair(99.9), false);
  assert.equal(pair(100), true);
});

test('the original file has exactly 8 problems and no unit left to check', () => {
  const story = tell(original());
  assert.equal(story.counts.problems, 8);
  assert.ok(!kinds(story).includes('check-unit'));
  assert.match(story.sentence, /^Sales grew from/);
});

/** The real file with the amounts for these years 100 times too small. */
const tooSmall = (...years) => {
  const data = original();
  for (const item of data.filings) {
    if (item.form === 'Accounts' && years.includes(item.financial_year)) { item.revenue /= 100; item.profit /= 100; }
  }
  return data;
};

test('a correct year between wrong ones is never changed', () => {
  const data = tooSmall('2019-20', '2021-22'); // 2023-24 is already wrong in the file, and 2022-23 is right
  const result = run(data);
  assert.ok(result.accounts.every((account) => !account.corrected));
  assert.equal(result.accounts.find((account) => account.fy === 2022).revenue, 63800000);
  assert.ok(kinds(result).includes('check-unit') && !kinds(result).includes('unit-label'));
  assert.doesNotMatch(everyWord(tell(data)), /Corrected|Sales (fell|grew) from/);
});

test('units are corrected only when no 10-times jump is left, whichever years are wrong', () => {
  const years = original().filings.filter((item) => item.form === 'Accounts').map((item) => item.financial_year);
  const all = [...new Set(years)];
  for (let pattern = 0; pattern < 2 ** all.length; pattern += 1) {
    const { accounts: list, problems } = run(tooSmall(...all.filter((_, i) => pattern & (2 ** i))));
    const jump = list.some((account, i) => i > 0 && Math.max(account.revenue / list[i - 1].revenue, list[i - 1].revenue / account.revenue) >= 10);
    assert.equal(problems.some((problem) => problem.kind === 'check-unit'), jump);
    if (jump) assert.ok(list.every((account) => !account.corrected && account.revenue === account.asFiled.revenue));
  }
});

test('a unit to check comes before the other problems', () => {
  assert.equal(kinds(run(markedLakhs('2022-23')))[0], 'check-unit');
});
