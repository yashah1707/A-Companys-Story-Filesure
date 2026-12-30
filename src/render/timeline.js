// The year-by-year story, with the original filings one tap away.
import { el, icon, section, more } from './dom.js';
import { fullRupees, plural } from '../format.js';
import { unitSize } from '../validate.js';

const LABELS = {
  id: 'Filing ID', form: 'Form', filed: 'Filed on', financial_year: 'Financial year', unit: 'Unit', revenue: 'Revenue',
  profit: 'Profit', directors: 'Directors', capital_inr: 'Starting capital', shareholders: 'Shareholders', shares: 'Shares',
  raised_inr: 'Amount raised', lender: 'Lender', amount_inr: 'Amount', name: 'Name', note: 'Note',
};

/** One value from the file. Amounts also get whole rupees, using the unit written in the filing. */
function originalValue(key, value, raw) {
  if (value === null || value === undefined || value === '') return 'Not given';
  if (typeof value === 'number' && key.endsWith('_inr')) return fullRupees(value);
  if (typeof value === 'number' && (key === 'revenue' || key === 'profit') && unitSize(raw.unit)) {
    return `${value} ${raw.unit} (${fullRupees(Math.round(value * unitSize(raw.unit)))})`;
  }
  if (Array.isArray(value)) return value.map((item) => (typeof item === 'string' ? item : JSON.stringify(item))).join(', ');
  return typeof value === 'object' ? JSON.stringify(value) : String(value);
}

/** A filing exactly as the file gives it. */
export function originalFiling(raw) {
  if (raw === null || typeof raw !== 'object' || Array.isArray(raw)) return el('p', { class: 'raw' }, JSON.stringify(raw) ?? 'Nothing');
  return el('dl', { class: 'raw' }, Object.entries(raw).map(([key, value]) => el('div', {},
    el('dt', {}, Object.hasOwn(LABELS, key) ? LABELS[key] : key), el('dd', {}, originalValue(key, value, raw)))));
}

const flag = (text) => el('p', { class: 'flag' },
  icon([['path', { d: 'M12 4 21 20H3Z' }], ['path', { d: 'M12 10v4.5M12 17v.5' }]], 'flag-icon'),
  el('span', {}, el('span', { class: 'visually-hidden' }, 'Warning: '), text));
const aside = (text) => el('p', { class: 'aside' }, text);

const renderEvent = (event) => el('li', { class: 'event' },
  el('p', {}, event.text, event.corrected && el('span', { class: 'mark' }, 'Corrected')),
  el('p', { class: 'filed' }, event.filedText),
  event.warnings.map(flag), event.notes.map(aside));

function renderYear(year) {
  const originals = year.events.flatMap((event) => event.originals);
  return el('li', { class: `year ${year.status}` },
    el('p', { class: 'year-label' }, year.label),
    el('div', { class: 'year-body' },
      el('h3', {}, el('span', { class: 'visually-hidden' }, `${year.label}: `), year.headline),
      year.events.length > 0 && el('ul', { class: 'events' }, year.events.map(renderEvent)),
      year.warnings.map(flag), year.notes.map(aside),
      originals.length > 0 && more(originals.length === 1 ? 'See the original filing' : `See the ${plural(originals.length, 'original filing')}`,
        originals.map(originalFiling))));
}

export const renderTimeline = (story) => story.years.length > 0 && section('timeline', 'Year by year',
  el('p', { class: 'lead' }, 'Each year runs from April to March. Accounts and annual returns sit under the year they cover. Everything else sits under the year it was filed.'),
  el('ol', { class: 'timeline' }, story.years.map(renderYear)));
