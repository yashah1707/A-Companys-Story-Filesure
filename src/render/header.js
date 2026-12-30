// Company name, one-sentence story, key facts and the data notice.
import { el } from './dom.js';
import { money, profitText, dateText, listText, plural } from '../format.js';

const fact = (name, value, detail, kind = '') =>
  el('div', { class: `fact ${kind}` }, el('dt', {}, name), el('dd', {}, el('strong', {}, value), el('span', {}, detail)));

function directorsFact({ names, asOf, startKnown }) {
  if (!names.length) return fact('Directors', 'Not in this file', 'No names are given', 'people');
  return fact('Directors', listText(names),
    `${startKnown ? 'According to this file' : 'Those named in this file'}. Last filing about them: ${dateText(asOf)}`, 'people');
}

function noticeText({ problems, skipped }) {
  const parts = [];
  if (problems) parts.push(`We found ${plural(problems, 'problem')} in these filings and show how we handled ${problems === 1 ? 'it' : 'each one'}.`);
  if (skipped) parts.push(`${plural(skipped, 'record')} could not be used.`);
  return parts.join(' ') || 'We found no problems in these filings.';
}

export function renderHeader(story, madeUp) {
  const { accounts, directors } = story.facts;
  const year = accounts && `${accounts.year}, the latest accounts in this file${accounts.corrected ? ' (corrected)' : ''}`;
  return el('header', { class: 'wrap intro' },
    el('p', { class: 'tag' }, madeUp ? 'Made-up company' : 'Your file'),
    el('h1', {}, story.company),
    el('p', { class: 'sentence' }, story.sentence),
    el('dl', { class: 'facts' },
      accounts && fact('Latest revenue', money(accounts.revenue), year),
      accounts && fact(accounts.profit < 0 ? 'Latest result' : 'Latest profit',
        accounts.profit < 0 ? `Loss of ${money(accounts.profit)}` : money(accounts.profit), year),
      directorsFact(directors)),
    el('a', { class: 'notice', href: '#problems' }, noticeText(story.counts)));
}
