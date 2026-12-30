// Revenue and profit.
import { el, section } from './dom.js';
import { lakhText, money, profitText } from '../format.js';

const profitCell = (profit) => (profit < 0 ? `Loss ${lakhText(-profit)}` : lakhText(profit));

function row(year) {
  const { accounts } = year;
  if (!accounts) {
    const reason = { missing: 'No accounts in this file', unreadable: 'Accounts could not be used' }[year.status] ?? 'No accounts yet';
    return el('tr', { class: 'gap' }, el('th', { scope: 'row' }, year.label), el('td', { colspan: 3 }, reason));
  }
  const marks = [];
  if (accounts.corrected) marks.push(`Corrected. Filed as ${money(accounts.asFiled.revenue)}, with a ${profitText(accounts.asFiled.profit)}`);
  if (accounts.sets > 1) marks.push(`${accounts.sets} sets filed`);
  if (accounts.partYear) marks.push('Part year');
  return el('tr', { class: accounts.corrected ? 'corrected' : null },
    el('th', { scope: 'row' }, year.label, marks.map((mark) => el('small', {}, mark))),
    el('td', {}, lakhText(accounts.revenue)),
    el('td', { class: accounts.profit < 0 ? 'loss' : null }, profitCell(accounts.profit)),
    el('td', {}, accounts.margin === null ? '–' : accounts.marginText));
}

const table = (years) => el('table', {},
  el('caption', {}, 'All amounts in ₹ lakh. 100 lakh is 1 crore. Margin is profit divided by revenue.'),
  el('thead', {}, el('tr', {}, ['Year', 'Revenue', 'Profit', 'Margin'].map((name) => el('th', { scope: 'col' }, name)))),
  el('tbody', {}, years.map(row)));

export const renderChart = (story) => section('money', 'Revenue and profit',
  el('p', { class: 'lead' }, story.chartSentence),
  story.facts.accounts && table(story.years));
