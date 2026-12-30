// Key moments, the short lines for each problem, the original filings and the page without JavaScript.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { original, tell, accounts, filing, company } from './helpers.js';
import { plainText, textInPage } from '../tools/plain-text.js';

const moments = (data) => tell(data).moments.map(({ label, text }) => `${label} ${text}`);
const sample = (name) => JSON.parse(readFileSync(new URL(`../samples/${name}.json`, import.meta.url), 'utf8'));

test('key moments for the real file', () => {
  assert.deepEqual(moments(original()), [
    '2016-17 The company started. Made a loss of ₹3.1 lakh.',
    '2018-19 Raised ₹45 lakh by issuing new shares.',
    '2019-20 Registered a loan of ₹1.2 crore. Made a loss of ₹22.6 lakh.',
    '2020-21 No accounts in this file. Arvind Rao left and Farah Khan joined as directors.',
    '2021-22 Back in profit, at ₹29.8 lakh.',
    '2024-25 Highest sales and profit in this file: ₹11.25 crore and ₹1.02 crore.',
  ]);
});

test('key moments follow another company, and never number more than 6', () => {
  const other = moments(company(
    filing('Incorporation', '2015-04-01', { directors: ['A', 'B'] }),
    filing('Loan registered', '2016-05-01', { lender: 'X', amount_inr: 100000 }),
    filing('Loan registered', '2016-06-01', { lender: 'Y', amount_inr: 200000 }),
    ...['C', 'D', 'E'].map((name) => filing('Director joined', '2017-05-01', { name })),
    accounts('2015-16', 10), accounts('2016-17', 12), accounts('2017-18', 11, { profit: 0 }),
  ));
  assert.deepEqual(other, ['2015-16 The company started.', '2016-17 Registered 2 loans, ₹3 lakh in total.',
    '2017-18 3 director changes. Sales of ₹11 lakh, with no profit or loss.']);
  const long = tell(sample('long')).moments;
  assert.equal(long.length, 6);
  assert.ok(long.every(({ text }) => text.split('. ').length <= 2), 'at most two events in a year');
  assert.deepEqual([long[0].label, long.at(-1).label], ['1995-96', '2024-25']);
});

test('key moments do not trust an amount whose unit may be wrong', () => {
  const data = original();
  data.filings.find((item) => item.id === 'S1204').unit = 'lakhs'; // now two wrong units in a row
  const lines = moments(data).join('\n');
  assert.match(lines, /2024-25 Sales of ₹11.25 crore, with a profit of ₹1.02 crore. Please check the unit\./);
  assert.match(lines, /2021-22 Back in profit\./);
  assert.doesNotMatch(lines, /Highest/);
});

test('each of the 8 problems has one short line for what was wrong and one for what we did', () => {
  const { problems } = tell(original());
  assert.equal(problems.length, 8);
  for (const { title, line } of problems) {
    for (const text of [line.wrong, line.did]) assert.ok(text.length > 10 && text.length <= 110 && !text.includes('\n'), `${title}: ${text}`);
  }
});

test('every kind of problem in awkward files has both lines', () => {
  const X = { id: 'X1', name: 'C' };
  const files = [sample('wrong'), sample('long'), company(accounts('2015-16', 1), accounts('2016-17', 120)),
    company(accounts('2015-16', 100, { filed: '05/06/2017' }), accounts('2015-16', 100, { filed: '2017-06-07' })),
    company(filing('Loan repaid', '2016-01-05', { lender: 'X', amount_inr: 5 })),
    company(filing('Director joined', '2016-01-05', X), filing('Director joined', '2016-01-05', { ...X, name: 'D' }))];
  for (const file of files) {
    for (const { title, line } of tell(file).problems) assert.ok(line?.wrong && line?.did, title);
  }
});

test('every record in the file is shown once with the original filings, including both copies of S1081', () => {
  const data = original();
  const shown = tell(data).years.flatMap((year) => year.events.flatMap((event) => event.originals));
  assert.equal(shown.length, data.filings.length);
  assert.deepEqual(new Set(shown), new Set(data.filings));
  assert.deepEqual(shown.filter((raw) => raw.id === 'S1081').map((raw) => raw.filed), ['29/10/2019', '2019-10-29']);
});

test('the text shown without JavaScript matches what the code produces', () => {
  const page = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.equal(textInPage(page), plainText(tell(original())), 'Run "npm run plain-text" to update index.html');
});

test('names cannot add HTML to the plain text', () => {
  const data = original();
  data.company = '<img src=x> & Sons';
  assert.match(plainText(tell(data)), /<h1>&lt;img src=x&gt; &amp; Sons<\/h1>/);
});
