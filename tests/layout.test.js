// The chart must tell the truth: heights in proportion, and gaps left as gaps.
import test from 'node:test';
import assert from 'node:assert/strict';
import { chartLayout, chartMoney, nextIndex, viewNote, yearToSelect } from '../src/layout.js';
import { money } from '../src/format.js';
import { original, tell, accounts, company } from './helpers.js';

const story = tell(original());

test('every stack is exactly in proportion to its revenue, in both views and at every width', () => {
  for (const view of ['cleaned', 'filed']) {
    for (const width of [328, 358, 736, 960]) {
      const { stacks, boxHeight, box } = chartLayout(story, view, width);
      for (const stack of stacks) {
        assert.ok(Math.abs(stack.height / boxHeight - stack.revenue / box) < 1e-9, `${stack.key} at ${width}`);
      }
    }
  }
});

test('profit bars share one scale, with losses below zero', () => {
  const { stacks } = chartLayout(story, 'cleaned', 328);
  const scale = stacks[0].profitHeight / stacks[0].profit;
  assert.ok(stacks.every((stack) => Math.abs(stack.profitHeight / stack.profit - scale) < 1e-12));
  assert.deepEqual(stacks.filter((stack) => stack.profitHeight < 0).map((stack) => stack.fy), [2016, 2019]);
});

test('the missing year has a column but no stack in either view', () => {
  for (const view of ['cleaned', 'filed']) {
    const layout = chartLayout(story, view, 328);
    assert.ok(layout.columns.some((column) => column.fy === 2020));
    assert.ok(!layout.stacks.some((stack) => stack.fy === 2020));
  }
});

test('as filed shows every set of accounts, side by side, with IDs', () => {
  const { stacks } = chartLayout(story, 'filed', 328);
  const ids = (fy) => stacks.filter((stack) => stack.fy === fy).map((stack) => stack.id);
  assert.deepEqual(ids(2018), ['S1081', 'S1081']);
  assert.deepEqual(ids(2021), ['S1166', 'S1171']);
  assert.equal(stacks.find((stack) => stack.fy === 2023).revenue, 891000);
});

test('nine years fit a phone, and only longer histories scroll', () => {
  assert.equal(chartLayout(story, 'cleaned', 328).width, 328);
  const long = tell(company(...Array.from({ length: 30 }, (_, i) => accounts(`${1995 + i}-${String((1996 + i) % 100).padStart(2, '0')}`, 100 + i))));
  assert.equal(chartLayout(long, 'cleaned', 328).column, 44);
});

test('zero sales and one year do not break the layout', () => {
  for (const data of [company(accounts('2015-16', 0)), company(accounts('2015-16', 10)), company(accounts('2015-16', 5, { profit: -9 }))]) {
    assert.doesNotMatch(JSON.stringify(chartLayout(tell(data), 'cleaned', 328)), /null,"boxHeight":[1-9]|NaN|Infinity/);
  }
});

test('every amount on the chart carries its own unit', () => {
  assert.deepEqual(chartMoney(112460000), ['₹11.25', 'crore']);
  assert.deepEqual(chartMoney(10230000), ['₹1.02', 'crore']);
  assert.deepEqual(chartMoney(7700000), ['₹77', 'lakh']);
  assert.deepEqual(chartMoney(-2260000), ['₹22.6', 'lakh']);
  assert.deepEqual(chartMoney(77000), ['₹0.77', 'lakh']);
  assert.deepEqual(chartMoney(9999999), ['₹1', 'crore']);
  assert.deepEqual(chartMoney(0), ['₹0']);
  for (const view of ['cleaned', 'filed']) {
    for (const width of [328, 736, 960]) {
      for (const { label } of chartLayout(story, view, width).stacks) {
        assert.match([...label.lines, label.sideways].join(' '), /lakh|crore/);
      }
    }
  }
});

test('phone labels are short enough for their columns', () => {
  for (const { label } of chartLayout(story, 'cleaned', 328).stacks) {
    assert.ok(label.lines.every((line) => line.length <= 6), label.lines.join(' '));
  }
});

// The same story with the wrong unit moved to another year, and with no wrong unit at all.
const withUnits = (wrongYear) => tell(company(...['2015-16', '2016-17', '2017-18', '2018-19']
  .map((year, i) => accounts(year, year === wrongYear ? (100 + i * 20) / 100 : 100 + i * 20))));

test('As filed selects the year whose unit was corrected, whichever it is', () => {
  assert.equal(yearToSelect(story.years, 'filed', 2024), 2023);
  assert.equal(yearToSelect(withUnits('2016-17').years, 'filed', 2018), 2016);
  assert.equal(yearToSelect(withUnits('2017-18').years, 'filed', 2018), 2017);
});

test('with no corrected unit, or in Cleaned, the selected year is kept', () => {
  assert.equal(yearToSelect(withUnits(null).years, 'filed', 2016), 2016);
  assert.equal(yearToSelect(story.years, 'cleaned', 2018), 2018);
});

test('the corrected year is labelled with the filing’s own words, only in As filed', () => {
  const label = (from, view, width, fy) => {
    const found = chartLayout(from, view, width).stacks.find((stack) => stack.fy === fy).label;
    return [...found.lines, found.sideways].filter(Boolean).join(' ');
  };
  for (const width of [328, 736, 960]) assert.equal(label(story, 'filed', width, 2023), 'Filing says 8.91 lakhs');
  assert.equal(label(withUnits('2016-17'), 'filed', 328, 2016), 'Filing says 1.2 lakhs');
  assert.match(label(story, 'cleaned', 960, 2023), /Corrected ₹8\.91 crore/);
  assert.ok(!JSON.stringify(chartLayout(withUnits(null), 'filed', 328)).includes('Filing says'));
});

test('the note under the switch is true and explains the jump', () => {
  assert.match(viewNote(story.years, 'filed'), /converted from the unit.*sudden change in 2023-24 is very likely a wrong unit/);
  assert.doesNotMatch(viewNote(withUnits(null).years, 'filed'), /wrong unit/);
  assert.doesNotMatch(viewNote(story.years, 'filed'), /exactly/i);
});

test('the chart and the panel show the same number for the same amount', () => {
  for (const amount of [0, 300, 9999, 10000, 77000, 99999, 310000, 7700000, 9999999, 10230000, 112460000]) {
    assert.equal(chartMoney(amount).join(' '), money(amount));
  }
  assert.equal(money(77000), '₹0.77 lakh');
});

test('the year buttons stop at both ends', () => {
  assert.deepEqual([nextIndex(0, -1, 9), nextIndex(0, 1, 9), nextIndex(8, 1, 9), nextIndex(8, -1, 9), nextIndex(0, 1, 1)], [null, 1, null, 7, null]);
});
