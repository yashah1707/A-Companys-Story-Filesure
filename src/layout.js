// Works out where everything in the chart goes, in pixels. Draws nothing, so it can be tested.

import { CRORE, LAKH } from './format.js';

const UNITS = [[100000 * CRORE, 'lakh crore'], [CRORE, 'crore'], [LAKH, 'lakh'], [1, '']];

/** One unit for all the labels in a chart, picked from its largest amount. */
export function labelUnit(largest) {
  const [size, name] = UNITS.find(([unit]) => largest >= 10 * unit) ?? UNITS.at(-1);
  const decimals = largest / size >= 1000 ? 0 : largest / size >= 100 ? 1 : 2;
  const smallest = 10 ** -decimals;
  const text = (rupees) => {
    const amount = Math.abs(rupees) / size;
    if (amount === 0) return '0';
    if (amount < smallest / 2) return `<${smallest}`;
    return new Intl.NumberFormat('en-IN', { minimumFractionDigits: size === 1 ? 0 : decimals, maximumFractionDigits: decimals }).format(amount);
  };
  return { name: `₹${name ? ` ${name}` : ''}`, text };
}

/** The sets of accounts to draw for a year: one when cleaned, every one in the file when as filed. */
export function setsFor(year, view) {
  if (view === 'filed') return year.asFiled;
  return year.accounts ? [year.accounts] : [];
}

const largest = (values) => Math.max(0, ...values);
const shorten = (id) => (id.length > 8 ? `${id.slice(0, 7)}…` : id);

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
  const narrow = column < 64;
  const plot = space < 600 ? 230 : 290;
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
        const upright = several && width < 38;
        const id = several ? shorten(set.id) : '';
        const corrected = which === 'cleaned' && Boolean(set.corrected);
        let labelSpace = 20;
        if (several) labelSpace = upright ? 14 + (id.length + 7) * 7 : 34;
        else if (corrected) labelSpace = narrow ? 82 : 38;
        return {
          key: `${year.fy}-${n}`, fy: year.fy, x: start + column * i + (column - full) / 2 + n * (width + gap), width,
          height: top > 0 ? (set.revenue / top) * plot : 0,
          revenue: set.revenue, profit: set.profit, id, corrected, upright, labelSpace,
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
  const profitTop = floor + 48 + 52;        // below the year labels and the second title
  const zero = profitTop + highest * profitScale;
  return {
    view, width: Math.max(space, column * count), start, column, narrow, floor, zero, box,
    height: zero + lowest * profitScale + 38,
    profitTitle: floor + 48 + 24,
    boxHeight: box ? (box / top) * plot : 0,
    revenueUnit: labelUnit(top),
    profitUnit: labelUnit(Math.max(highest, lowest)),
    columns: years.map((year, i) => ({ fy: year.fy, label: year.label, status: year.status, x: start + column * i, centre: start + column * (i + 0.5) })),
    stacks: stacks.map((stack) => ({ ...stack, profitHeight: stack.profit * profitScale })),
  };
}
