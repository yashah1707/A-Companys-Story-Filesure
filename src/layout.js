// Works out where everything in the chart goes, in pixels. Draws nothing, so it can be tested.

import { CRORE, LAKH, SMALL, listText, money } from './format.js';

/**
 * An amount for a chart label, as [number, unit]: ["₹1.02", "crore"]. Every label carries its own unit,
 * so a profit in lakh is never mistaken for more than a revenue in crore.
 */
export function chartMoney(rupees) {
  const amount = Math.abs(rupees);
  if (amount < SMALL) return [money(amount)];
  const show = (size, decimals) => `₹${new Intl.NumberFormat('en-IN', { maximumFractionDigits: decimals }).format(amount / size)}`;
  if (amount < 99.995 * LAKH) return [show(LAKH, 2), 'lakh'];
  if (amount < 100000 * CRORE) return [show(CRORE, amount < 100 * CRORE ? 2 : 0), 'crore'];
  return [show(100000 * CRORE, 2), 'lakh cr'];
}

/** The sets of accounts to draw for a year: one when cleaned, every one in the file when as filed. */
export function setsFor(year, view) {
  if (view === 'filed') return year.asFiled;
  return year.accounts ? [year.accounts] : [];
}

/** Years whose unit we corrected. In "As filed" they look like a sudden change in sales. */
const correctedYears = (years) => years.filter((year) => year.accounts?.corrected);

/** Which year to select after switching view: "As filed" opens on the latest corrected year, if there is one. */
export const yearToSelect = (years, view, selected) =>
  (view === 'filed' ? correctedYears(years).at(-1)?.fy ?? selected : selected);

/** The position to move to, or null at either end of the list. */
export function nextIndex(index, by, count) {
  const target = index + by;
  return target >= 0 && target < count ? target : null;
}

/** The line under the switch, saying what the reader is looking at. */
export function viewNote(years, view) {
  if (view === 'cleaned') return 'Copies removed, units matched and revised accounts used.';
  const note = 'Every set of accounts, copies included, converted from the unit written in each filing.';
  const labels = correctedYears(years).map((year) => year.label);
  return labels.length ? `${note} The sudden change in ${listText(labels)} is very likely a wrong unit, not a real change in sales.` : note;
}

const largest = (values) => Math.max(0, ...values);
const shorten = (id) => (id.length > 8 ? `${id.slice(0, 7)}…` : id);

export const LINE = 13; // height of one line of chart text

/**
 * The words above one stack. lines read across, the last one nearest the stack. sideways reads upwards
 * above them. marked: about a wrong unit, so it is drawn in the warning colour.
 */
function stackLabel(set, { which, id, thin, narrow, oneLine }) {
  const amount = chartMoney(set.revenue);
  if (which === 'filed' && set.corrected) { // say what the filing says, because the size alone misleads
    const says = `Filing says ${set.written}`;
    if (id) return { lines: [], sideways: `${id}: ${set.written}`, marked: true };
    return narrow ? { lines: [], sideways: says, marked: true } : { lines: ['Filing says', set.written], sideways: '', marked: true };
  }
  if (thin) return { lines: [], sideways: `${id}: ${amount.join(' ')}` };
  if (id) return { lines: [...amount, id], sideways: '' };
  const lines = oneLine ? [amount.join(' ')] : amount;
  if (which === 'cleaned' && set.corrected) {
    return narrow ? { lines, sideways: 'Corrected', marked: true } : { lines: ['Corrected', ...lines], sideways: '', marked: true };
  }
  return { lines, sideways: '' };
}

/**
 * story: from buildStory. view: "cleaned" or "filed". space: the width available.
 * Stack height is always revenue / tallest revenue * plot height, with nothing added or rounded.
 */
export function chartLayout(story, view, space) {
  const { years } = story;
  const count = years.length;
  // Up to 10 years always fit. More years keep 44px each, and the chart scrolls inside its box.
  const column = Math.min(150, count > 10 ? Math.max(44, space / count) : space / count);
  const start = Math.max(0, (space - column * count) / 2); // a few years sit in the middle
  const narrow = column < 64;   // too narrow for a word like "Corrected" to fit across
  const oneLine = column >= 84; // wide enough for "₹11.25 crore" on one line
  const plot = space < 600 ? 230 : 240;
  const profitPlot = space < 600 ? 100 : 120;

  const place = (which) => {
    const top = largest(years.flatMap((year) => setsFor(year, which).map((set) => set.revenue)));
    const stacks = years.flatMap((year, i) => {
      const sets = setsFor(year, which);
      const full = Math.min(column * 0.78, 84);
      const gap = sets.length > 1 ? 3 : 0;
      const width = (full - gap * (sets.length - 1)) / sets.length;
      return sets.map((set, n) => {
        const several = sets.length > 1;
        const id = several ? shorten(set.id) : '';
        const label = stackLabel(set, { which, id, thin: several && width < 38, narrow, oneLine });
        const labelSpace = 8 + label.lines.length * LINE + (label.sideways ? 6 + label.sideways.length * 7 : 0);
        return {
          key: `${year.fy}-${n}`, fy: year.fy, x: start + column * i + (column - full) / 2 + n * (width + gap), width,
          height: top > 0 ? (set.revenue / top) * plot : 0,
          revenue: set.revenue, profit: set.profit, id, label, labelSpace, thin: several && width < 38,
        };
      });
    });
    return { top, stacks };
  };

  // Room above the stacks is the same in both views, so the chart does not jump when switched.
  const headroom = Math.max(20, ...['cleaned', 'filed'].flatMap((which) =>
    place(which).stacks.map((stack) => stack.height + stack.labelSpace - plot)));

  const { top, stacks } = place(view);
  const profits = stacks.map((stack) => stack.profit);
  const highest = largest(profits);
  const lowest = largest(profits.map((profit) => -profit));
  const profitScale = highest + lowest > 0 ? profitPlot / (highest + lowest) : 0;
  const box = story.boxes[view === 'filed' ? 'asFiled' : 'cleaned'];

  const floor = 28 + headroom + plot;       // where the stacks stand
  const profitTop = floor + 48 + 66;        // below the year labels and the second title
  const zero = profitTop + highest * profitScale;
  return {
    view, width: Math.max(space, column * count), start, column, narrow, oneLine, floor, zero, box,
    height: zero + lowest * profitScale + 14 + LINE * 3,
    profitTitle: floor + 48 + 24,
    boxHeight: box ? (box / top) * plot : 0,
    columns: years.map((year, i) => ({ fy: year.fy, label: year.label, status: year.status, x: start + column * i, centre: start + column * (i + 0.5) })),
    stacks: stacks.map((stack) => ({ ...stack, profitHeight: stack.profit * profitScale })),
  };
}
