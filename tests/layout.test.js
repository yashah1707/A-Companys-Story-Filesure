// The chart must tell the truth: heights in proportion, and gaps left as gaps.
import test from 'node:test';
import assert from 'node:assert/strict';
import { chartLayout, labelUnit } from '../src/layout.js';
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

test('chart labels use one unit', () => {
  assert.equal(labelUnit(112460000).name, '₹ crore');
  assert.equal(labelUnit(112460000).text(891000), '0.09');
  assert.equal(labelUnit(10230000).text(-2260000), '22.6');
});
