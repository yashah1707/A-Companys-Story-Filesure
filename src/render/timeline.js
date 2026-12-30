// The year-by-year story, with the original filings one tap away.
import { el, icon, section, more, longList } from './dom.js';
import { fullRupees, plural } from '../format.js';
import { unitSize } from '../validate.js';

/** One icon per type of event, all on a 24 by 24 grid with the same line. */
const ICONS = {
  started: 'M5 21V4M5 5h13l-3 4 3 4H5',                                          // a flag
  accounts: 'M5 3h14v18H5ZM9 16v-3M12 16V8M15 16v-5',                            // a page with a small chart
  return: 'M5 5h14v16H5ZM9 3h6v4H9ZM9 12h6M9 16h6',                             // a clipboard
  shares: 'M12 3a9 9 0 1 0 9 9h-9ZM16 3.5A9 9 0 0 1 20.5 8H16Z',                 // a cut pie
  loan: 'M3 9 12 4l9 5ZM5 20h14M7 12v5M12 12v5M17 12v5',                         // a bank
  director: 'M12 4a4 4 0 1 0 0 8 4 4 0 0 0 0-8ZM4 21c0-4 3.5-6 8-6s8 2 8 6',     // a person
};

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
  if (raw === null) return el('p', { class: 'raw' }, 'This entry is empty.');
  if (typeof raw !== 'object' || Array.isArray(raw)) return el('p', { class: 'raw' }, JSON.stringify(raw) ?? 'Nothing');
  return el('dl', { class: 'raw' }, Object.entries(raw).map(([key, value]) => el('div', {},
    el('dt', {}, Object.hasOwn(LABELS, key) ? LABELS[key] : key), el('dd', {}, originalValue(key, value, raw)))));
}

export const flag = (text) => el('p', { class: 'flag' },
  icon('M12 4 21 20H3ZM12 10v4.5M12 17v.3', 'flag-icon'),
  el('span', {}, el('span', { class: 'visually-hidden' }, 'Warning: '), text));
const aside = (text) => el('p', { class: 'aside' }, text);

const renderEvent = (event) => el('li', { class: 'event' },
  icon(ICONS[event.type], 'event-icon'),
  el('div', {},
    el('p', {}, event.text, event.corrected && el('span', { class: 'mark' }, 'Corrected')),
    el('p', { class: 'filed' }, event.filedText),
    event.type !== 'accounts' && event.warnings.map(flag), // for accounts, shown under the year instead
    event.notes.map(aside)));

/** Closed: the headline, every event except the accounts, and the warnings. Everything else opens. */
function renderYear(year) {
  const accounts = year.events.filter((event) => event.type === 'accounts');
  const others = year.events.filter((event) => event.type !== 'accounts');
  const originals = year.events.flatMap((event) => event.originals);
  const filings = originals.length === 1 ? 'original filing' : plural(originals.length, 'original filing');
  let label = 'See the notes for this year';
  if (originals.length) label = accounts.length ? `See the accounts and ${filings}` : `See the ${filings}`;
  return el('li', { class: `year ${year.status}` },
    el('p', { class: 'year-label' }, year.label),
    el('div', { class: 'year-body' },
      el('h3', {}, el('span', { class: 'visually-hidden' }, `${year.label}: `), year.headline),
      others.length > 0 && longList('events', others.map(renderEvent)),
      [...accounts.flatMap((event) => event.warnings), ...year.warnings].map(flag),
      (originals.length > 0 || year.notes.length > 0) && more(label,
        accounts.length > 0 && el('ul', { class: 'events' }, accounts.map(renderEvent)),
        year.notes.map(aside), originals.map(originalFiling))));
}

export const renderTimeline = (story) => story.years.length > 0 && section('timeline', 'Year by year',
  el('p', { class: 'lead' }, 'Each year runs from April to March. Accounts and annual returns sit under the year they cover. Everything else sits under the year it was filed.'),
  el('ol', { class: 'timeline' }, story.years.map(renderYear)));
