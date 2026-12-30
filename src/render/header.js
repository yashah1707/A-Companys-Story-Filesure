// Company name, one-sentence story, key facts, key moments and the data notice.
import { el } from './dom.js';
import { money, profitText, dateText, listText, plural } from '../format.js';

const fact = (name, value, detail, kind = '') =>
  el('div', { class: `fact ${kind}` }, el('dt', {}, name), el('dd', {}, el('strong', {}, value), el('span', {}, detail)));

const short = (name) => (name.length > 60 ? `${name.slice(0, 57)}…` : name); // the timeline has it in full

/** Up to four names, so a long list does not push the story off the screen. */
function namesText(names) {
  if (names.length <= 4) return listText(names.map(short));
  return `${names.slice(0, 3).map(short).join(', ')} and ${names.length - 3} more`;
}

function directorsFact({ names, asOf, startKnown }) {
  if (!names.length) return fact('Directors', 'Not in this file', 'No names are given', 'people');
  return fact('Directors', namesText(names),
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
  const year = accounts && `${accounts.year}, the latest accounts in this file${accounts.corrected ? ' (corrected)' : ''}${accounts.doubt ? `. ${accounts.doubt}` : ''}`;
  return el('header', { class: 'wrap intro' },
    el('p', { class: 'tag' }, madeUp ? 'Made-up company' : 'Your file'),
    el('h1', { class: story.company.length > 60 ? 'long-name' : null }, story.company),
    el('p', { class: 'sentence' }, story.sentence),
    el('dl', { class: 'facts' },
      accounts && fact('Latest revenue', money(accounts.revenue), year),
      accounts && fact(accounts.profit < 0 ? 'Latest result' : 'Latest profit',
        accounts.profit < 0 ? `Loss of ${money(accounts.profit)}` : money(accounts.profit), year),
      directorsFact(directors)),
    story.moments.length > 1 && el('div', { class: 'moments' },
      el('h2', {}, 'Key moments'),
      el('ol', {}, story.moments.map(({ label, text }) => el('li', {}, el('strong', {}, label), el('span', {}, text))))),
    el('a', { class: story.counts.problems || story.counts.skipped ? 'notice' : 'notice good', href: '#problems' }, noticeText(story.counts)));
}
