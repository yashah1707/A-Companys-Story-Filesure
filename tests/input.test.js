// Empty, wrong and very long input, and time zones.
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { checkFile, MAX_BYTES } from '../src/validate.js';
import { boxValue } from '../src/story.js';
import { money, readDate, readYear, fullRupees } from '../src/format.js';
import { fileText, original, run, tell, accounts, filing, company } from './helpers.js';

const BAD_WORDS = /NaN|undefined|Infinity|\[object|null/;
/** Every sentence the page could show (original records are left out). */
function sentences(story) {
  const out = [];
  const walk = (value, key) => {
    if (key === 'raw' || key === 'originals') return;
    if (typeof value === 'string') out.push(value);
    else if (value && typeof value === 'object') Object.entries(value).forEach(([k, v]) => walk(v, k));
  };
  walk(story);
  return out;
}

test('files we cannot use get a clear message', () => {
  for (const text of ['', '  \n', '{}', '[]', 'null', '5', 'hello', '{"filings":', '{"company":"A"}',
    '{"filings":[]}', '{"filings":"x"}', 'x'.repeat(MAX_BYTES + 1)]) {
    const result = checkFile(text);
    assert.equal(result.ok, false, text.slice(0, 20));
    assert.ok(result.title && result.message && result.next);
  }
  assert.equal(checkFile(fileText).ok, true);
});

test('bad filings are skipped with a reason and the rest of the story stays', () => {
  const bad = [
    accounts('2017-18', null), accounts('2017-18', 5, { profit: undefined }), accounts('2017-18', 5, { unit: 'dollars' }),
    accounts('2017-18', 5, { unit: 'constructor' }), accounts('2017-18', -5), accounts('2017-18', '5'), accounts('2017-18', 1e300),
    accounts('2017-18', 5, { financial_year: null }), accounts('2017-18', 5, { financial_year: '2017-19' }),
    accounts('2017-18', 5, { filed: '2023-02-31' }), accounts('2017-18', 5, { filed: '2099-01-01' }),
    accounts('2098-99', 5, { filed: '2020-01-01' }), filing('Mystery', '2020-01-01'), filing('Director left', '2010-01-01', { name: 'X' }),
    filing('Loan repaid', '2020-01-01'), null, 7, 'text', [],
  ];
  const data = original();
  data.filings.push(...bad);
  const story = tell(data);
  assert.equal(story.skipped.length, bad.length);
  assert.ok(story.skipped.every((item) => item.reason));
  assert.deepEqual(story.years, tell(original()).years);
});

test('no accounts, one year, zero revenue and nothing usable all read properly', () => {
  const start = filing('Incorporation', '2015-07-01');
  const cases = [
    company(start), company(accounts('2015-16', 0)), company(accounts('2015-16', 10)), company(null),
    company(start, accounts('2015-16', 0, { profit: -5 }), accounts('2016-17', 0), accounts('2017-18', 50), accounts('2018-19', 0)),
    { filings: [start] }, { company: 7, filings: [accounts('2015-16', 10, { id: undefined }), accounts('2017-18', 10, { id: null })] },
  ];
  for (const data of cases) {
    const text = sentences(tell(data));
    assert.ok(text.length > 2);
    for (const line of text) assert.doesNotMatch(line, BAD_WORDS);
  }
  assert.match(tell(company(start)).sentence, /no accounts we can use/);
});

test('500 random files never crash or produce broken text', () => {
  let seed = 42;
  const random = (n) => { seed = (seed * 1103515245 + 12345) % 2147483648; return Math.floor((seed / 2147483648) * n); };
  const pick = (list) => list[random(list.length)];
  const values = [undefined, '', '29/10/2019', '05/06/2018', '2020-02-30', '2018-10-01', '2021-12-01', 0, -4, 3.5, 8e9, 'lakhs', 'crores', '2017-18', '2019-20', [], {}, true, '<b>x</b>'];
  for (let i = 0; i < 500; i += 1) {
    const data = original();
    for (let change = 0; change < 6; change += 1) {
      const item = pick(data.filings);
      if (random(4) === 0) data.filings.splice(random(data.filings.length), 1);
      else item[pick(Object.keys(item))] = pick(values);
      if (!data.filings.length) break;
    }
    for (const line of sentences(tell(data))) assert.doesNotMatch(line, BAD_WORDS);
  }
});

test('500 filings over 30 years, with very long names', () => {
  const long = 'Very Long Name '.repeat(20);
  const list = Array.from({ length: 30 }, (_, i) => accounts(`${1994 + i}-${String((1995 + i) % 100).padStart(2, '0')}`, 100 + i * 10));
  for (let i = 0; i < 470; i += 1) list.push(filing('Director joined', `${1995 + (i % 30)}-06-01`, { name: `${long}${i}` }));
  const story = tell({ company: long, filings: list });
  assert.equal(story.years.length, 31);
  assert.equal(story.years[5].label, '1999-00');
});

test('dates and years', () => {
  assert.equal(readDate('29/10/2019').iso, '2019-10-29');
  assert.equal(readDate('10/29/2019').iso, '2019-10-29');
  assert.equal(readDate('29/02/2019'), null);
  assert.equal(readYear('1999-00'), 1999);
  assert.equal(readYear('2016-18'), null);
});

test('money in Indian style, with the right unit at the edges', () => {
  assert.equal(money(4500000), '₹45 lakh');
  assert.equal(money(41290000), '₹4.13 crore');
  assert.equal(money(9999999), '₹1 crore');
  assert.equal(money(300), '₹300');
  assert.equal(money(-310000), '₹3.1 lakh');
  assert.equal(fullRupees(12000000), '₹1,20,00,000');
});

test('the tallest stack always has 6 to 15 boxes', () => {
  assert.equal(boxValue(0), null);
  for (let value = 1; value < 1e15; value *= 1.01) {
    const boxes = value / boxValue(value);
    assert.ok(boxes >= 6 && boxes <= 15, `${value}`);
  }
});

test('the story is the same in India and New York', () => {
  const code = `import { tell, original } from './tests/helpers.js';
    console.log(new Date('2020-01-01T00:00:00Z').getTimezoneOffset() + '|' + JSON.stringify(tell(original())));`;
  const inZone = (TZ) => execFileSync(process.execPath, ['--input-type=module', '-e', code],
    { cwd: new URL('..', import.meta.url), env: { ...process.env, TZ }, encoding: 'utf8' }).split(/\|(.*)/s);
  const [indiaOffset, india] = inZone('Asia/Kolkata');
  const [newYorkOffset, newYork] = inZone('America/New_York');
  assert.equal(indiaOffset, '-330');
  assert.equal(newYorkOffset, '300');
  assert.equal(india, newYork);
  assert.match(india, /29 October 2019/);
});

const sample = (name) => readFileSync(new URL(`../samples/${name}.json`, import.meta.url), 'utf8');

test('the empty sample gets a message, not a story', () => {
  assert.match(checkFile(sample('empty')).title, /no filings yet/);
});

test('the sample with mistakes keeps the good years and lists every skipped record', () => {
  const story = tell(JSON.parse(sample('wrong')));
  assert.deepEqual(story.skipped.map((item) => item.id), ['W4', 'W6', 'W7', 'W11', 'W9', 'W10']);
  assert.deepEqual(story.years.filter((year) => year.accounts).map((year) => year.label), ['2018-19', '2019-20', '2021-22', '2024-25']);
  assert.deepEqual(story.years.filter((year) => year.status === 'unreadable').map((year) => year.label), ['2020-21', '2022-23', '2023-24']);
});

test('the very long sample is 500 filings over 30 years with a 300-character name', () => {
  const data = JSON.parse(sample('long'));
  const story = tell(data);
  assert.equal(data.filings.length, 500);
  assert.equal(data.company.length, 300);
  assert.equal(story.years.filter((year) => year.accounts).length, 30);
  assert.equal(story.skipped.length, 0);
  for (const line of sentences(story)) assert.doesNotMatch(line, BAD_WORDS);
});

test('when the newest accounts are skipped, their year stays and the headline does not trust a doubtful unit', () => {
  const data = original();
  data.filings.find((item) => item.id === 'S1266').revenue = -5;
  const story = tell(data);
  assert.equal(story.years.at(-1).label, '2024-25');
  assert.equal(story.years.at(-1).status, 'unreadable');
  assert.match(story.sentence, /10 times apart between 2022-23 and 2023-24/);
  assert.match(story.facts.accounts.doubt, /2022-23 or 2023-24/);
  assert.doesNotMatch(story.sentence, /fell|grew/);
  assert.doesNotMatch(tell(original()).sentence, /check/);
});
