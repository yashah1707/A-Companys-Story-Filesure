// Revenue as stacks of boxes, profit and loss below, and the same numbers as a table.
import { el, svg, section, more } from './dom.js';
import { flag } from './timeline.js';
import { chartLayout, chartMoney, nextIndex, setsFor, viewNote, yearToSelect, LINE } from '../layout.js';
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

// ---------- Drawing ----------

const words = (text, x, y, more = {}) => {
  const node = svg('text', { x, y, 'text-anchor': 'middle', ...more });
  node.textContent = text;
  return node;
};
/** Text turned on its side, reading upwards from (x, y). For columns too narrow for a normal label. */
const upright = (text, x, y, className) =>
  words(text, 0, 0, { 'text-anchor': 'start', class: className, transform: `translate(${x + 4} ${y}) rotate(-90)` });

/** Cardboard boxes from the floor up. The top box is cut off at the exact height. */
function drawStack({ x, width, height }, floor, boxHeight) {
  const parts = [];
  for (let bottom = 0; boxHeight > 0 && bottom < height - 0.01; bottom += boxHeight) {
    const tall = Math.min(boxHeight, height - bottom);
    parts.push(svg('rect', { class: 'box', x, y: floor - bottom - tall, width, height: tall }));
    const tape = tall - boxHeight * 0.55; // tape covers the upper part of a full box
    if (tape > 0) parts.push(svg('rect', { class: 'tape', x: x + width * 0.4, y: floor - bottom - tall, width: width * 0.2, height: tape }));
    if (bottom > 0) parts.push(svg('path', { class: 'edge', d: `M${x} ${floor - bottom}h${width}` }));
  }
  // The outline sits inside the stack, so it does not add height.
  if (height > 3) parts.push(svg('rect', { class: 'edge', x: x + 0.5, y: floor - height + 0.5, width: width - 1, height: height - 1 }));
  else if (height > 0) parts.push(svg('rect', { class: 'sliver', x, y: floor - height, width, height }));
  return parts;
}

function drawStackLabel({ x, width, height, label }, layout) {
  const middle = x + width / 2;
  const bottom = layout.floor - height - 6;
  const { lines, sideways, marked } = label;
  const isMark = (i) => marked && (layout.view === 'filed' || lines[i] === 'Corrected');
  return [
    lines.map((line, i) => words(line, middle, bottom - (lines.length - 1 - i) * LINE, { class: isMark(i) ? 'fixed' : 'value' })),
    // A stack too thin for sideways text leaves its label out. The panel below lists every amount.
    sideways && width >= 11 && upright(sideways, middle, bottom - lines.length * LINE, marked ? 'fixed' : 'value'),
  ];
}

const GAP_WORDS = { missing: ['No accounts', 'in file'], unreadable: ['Accounts', 'not usable'], none: ['No accounts', 'yet'] };

/** A dashed outline of a fixed size: it stands for "nothing to show", not for an amount. */
function drawGap(column, layout) {
  const width = Math.min(layout.column * 0.78, 84);
  const thin = width < 74; // too thin for the words to fit across
  const height = thin ? 128 : 64;
  const lines = GAP_WORDS[column.status] ?? GAP_WORDS.none;
  return [
    svg('rect', { class: 'outline', x: column.centre - width / 2, y: layout.floor - height, width, height }),
    thin ? upright(lines.join(' '), column.centre, layout.floor - 8)
      : lines.map((line, i) => words(line, column.centre, layout.floor - height / 2 - 4 + i * 16)),
  ];
}

function drawProfit({ x, width, profit, profitHeight, thin }, layout) {
  const loss = profit < 0;
  const end = layout.zero - profitHeight;
  const bar = svg('rect', { class: loss ? 'loss-bar' : 'profit-bar', x, y: loss ? layout.zero : end, width, height: Math.abs(profitHeight) });
  if (thin) return [bar]; // the exact amounts are in the panel below the chart
  const amount = chartMoney(profit);
  const lines = [...(layout.oneLine && width > 60 ? [amount.join(' ')] : amount), ...(loss ? ['loss'] : [])];
  const first = loss ? end + 14 : end - 6 - (lines.length - 1) * LINE;
  return [bar, ...lines.map((line, i) => words(line, x + width / 2, first + i * LINE, { class: 'value' }))];
}

/** left: how far the chart is scrolled, so the titles stay in sight. */
function draw(layout, stacks, selected, left) {
  const chosen = layout.columns.find((column) => column.fy === selected);
  const empty = layout.columns.filter((column) => !stacks.some((stack) => stack.fy === column.fy));
  const lines = `M0 ${layout.floor + 0.5}h${layout.width}M0 ${layout.zero + 0.5}h${layout.width}`;
  return [
    svg('rect', { class: 'chosen', x: chosen.x, y: 26, width: layout.column, height: layout.height - 26, rx: 6 }),
    words('Revenue', left, 14, { 'text-anchor': 'start', class: 'title' }),
    words('Profit or loss (drawn on its own scale)', left, layout.profitTitle, { 'text-anchor': 'start', class: 'title' }),
    empty.flatMap((column) => drawGap(column, layout)),
    stacks.flatMap((stack) => [drawStack(stack, layout.floor, layout.boxHeight), drawStackLabel(stack, layout), drawProfit(stack, layout)]).flat(),
    svg('path', { class: 'floor', d: lines }),
    layout.columns.flatMap(({ label, centre }) => (layout.column >= 56
      ? words(label, centre, layout.floor + 20)
      : [words(label.slice(0, 4), centre, layout.floor + 17), words(label.slice(4), centre, layout.floor + 32)])),
  ].flat(3).filter(Boolean);
}

// ---------- The panel for one year ----------

const amounts = (revenue, profit) => `Revenue of ${money(revenue)} and ${profit === 0 ? '' : 'a '}${profitText(profit)}`;

function yearPanel(year, view) {
  const warnings = [...year.events.filter((event) => event.type === 'accounts').flatMap((event) => event.warnings), ...year.warnings];
  const sets = setsFor(year, view);
  let body;
  if (!sets.length) body = !warnings.length && el('p', {}, 'No accounts to show for this year.');
  else if (view === 'filed') body = el('ul', {}, sets.map((set) => el('li', {}, el('strong', {}, set.id), `: ${amounts(set.revenue, set.profit)}`)));
  else {
    body = el('dl', { class: 'numbers' }, [
      ['Revenue', money(year.accounts.revenue)],
      [year.accounts.profit < 0 ? 'Loss' : 'Profit', money(year.accounts.profit)],
      ['Profit margin', year.accounts.marginText],
    ].map(([name, value]) => el('div', {}, el('dt', {}, name), el('dd', {}, value))));
  }
  return [el('h3', {}, year.label, view === 'cleaned' && year.accounts?.corrected && el('span', { class: 'mark' }, 'Corrected')), body, warnings.map(flag)];
}

/** What a screen reader says for a year. */
const spoken = (year, view) => {
  const sets = setsFor(year, view).map((set) => `${view === 'filed' ? `${set.id}, ` : ''}${amounts(set.revenue, set.profit)}`);
  return `${year.label}: ${sets.join('; ') || 'no accounts to show'}`;
};

// ---------- The whole chart ----------

const VIEWS = { cleaned: 'Cleaned', filed: 'As filed' };
const DURATION = 700;

function boxChart(story) {
  const { years } = story;
  let view = 'cleaned';
  let selected = years.findLast((year) => year.accounts).fy;
  let layout = null;
  let drawn = []; // the stacks as they are on screen now
  let run = 0;

  const drawing = svg('svg', { role: 'img' });
  const hits = el('div', { class: 'hits' });
  const canvas = el('div', { class: 'canvas' }, drawing, hits);
  const scroller = el('div', { class: 'scroller', onscroll: () => paint() }, canvas);
  const panel = el('div', { class: 'panel', 'aria-live': 'polite' });
  const legend = el('p', { class: 'legend' });
  const about = el('p', { class: 'about' });

  const paint = () => drawing.replaceChildren(...draw(layout, drawn, selected, scroller.scrollLeft));

  /** Moves the stacks from where they are to where they should be. */
  function moveTo(target, animate) {
    const before = drawn;
    const turn = run += 1;
    const finish = () => { if (turn === run) { run += 1; drawn = target; paint(); } };
    if (!animate || matchMedia('(prefers-reduced-motion: reduce)').matches) { finish(); return; }
    const from = target.map((stack) => before.find((old) => old.key === stack.key)
      ?? before.find((old) => old.fy === stack.fy) ?? { ...stack, height: 0, profitHeight: 0 });
    const started = performance.now();
    const step = (now) => {
      if (turn !== run) return;
      const time = Math.min(1, Math.max(0, now - started) / DURATION);
      if (time === 1) { finish(); return; }
      const eased = 1 - (1 - time) ** 3;
      drawn = target.map((stack, i) => {
        const between = (name) => from[i][name] + (stack[name] - from[i][name]) * eased;
        return { ...stack, x: between('x'), width: between('width'), height: between('height'), profitHeight: between('profitHeight') };
      });
      paint();
      requestAnimationFrame(step);
    };
    step(started);
    setTimeout(finish, DURATION + 100); // in case the browser pauses animation
  }

  function update(animate) {
    layout = chartLayout(story, view, scroller.clientWidth);
    canvas.style.width = `${layout.width}px`;
    hits.style.paddingInline = `${layout.start}px`;
    drawing.setAttribute('viewBox', `0 0 ${layout.width} ${layout.height}`);
    drawing.setAttribute('width', layout.width);
    drawing.setAttribute('height', layout.height);
    drawing.setAttribute('aria-label', view === 'cleaned' ? `Chart. ${story.sentence}`
      : `Chart of every set of accounts, before cleaning. ${viewNote(years, view)}`);
    legend.replaceChildren(...(layout.box ? [el('span', { class: 'swatch' }), `1 box = ${money(layout.box)} of revenue`] : ['No sales to draw']));
    about.textContent = viewNote(years, view);
    drawing.classList.toggle('small', layout.narrow);
    moveTo(layout.stacks, animate);
  }

  function select(fy) {
    selected = fy;
    const index = years.findIndex((year) => year.fy === fy);
    buttons.forEach((button, i) => {
      button.setAttribute('aria-pressed', i === index);
      button.setAttribute('aria-label', spoken(years[i], view));
      button.tabIndex = i === index ? 0 : -1;
    });
    // Not "disabled": that would drop the keyboard focus when the last year is reached.
    back.setAttribute('aria-disabled', nextIndex(index, -1, years.length) === null);
    next.setAttribute('aria-disabled', nextIndex(index, 1, years.length) === null);
    panel.replaceChildren(...yearPanel(years[index], view).flat().filter(Boolean));
    if (layout) paint();
  }

  /** Moves the choice by one or more years. */
  function move(by, focus) {
    const index = nextIndex(years.findIndex((year) => year.fy === selected), by, years.length);
    if (index === null) return;
    select(years[index].fy);
    if (focus) buttons[index].focus();
    reveal(index);
  }

  /** With many years, scrolls the chart so the chosen one is in sight. */
  function reveal(index) {
    const { x, centre } = layout.columns[index];
    if (x < scroller.scrollLeft || x + layout.column > scroller.scrollLeft + scroller.clientWidth) {
      scroller.scrollLeft = centre - scroller.clientWidth / 2;
    }
  }

  // One Tab stop for the chart. The arrow keys move between years.
  const KEYS = { ArrowLeft: -1, ArrowRight: 1 };
  const buttons = years.map((year) => el('button', {
    type: 'button',
    onclick: () => select(year.fy),
    onfocus: () => select(year.fy),
    onpointerenter: (event) => { if (event.pointerType === 'mouse') select(year.fy); },
    onkeydown: (event) => {
      if (!KEYS[event.key]) return;
      event.preventDefault();
      move(KEYS[event.key], true);
    },
  }));
  hits.append(...buttons);
  const arrow = (path, label, by) => el('button', { type: 'button', class: 'step', 'aria-label': label, onclick: () => move(by) },
    svg('svg', { viewBox: '0 0 24 24', class: 'icon', 'aria-hidden': 'true' }, svg('path', { d: path })));
  const back = arrow('M15 5l-7 7 7 7', 'Previous year', -1);
  const next = arrow('M9 5l7 7-7 7', 'Next year', 1);

  const choice = ([name, label]) => el('label', {},
    el('input', {
      type: 'radio', name: 'view', value: name, checked: name === view,
      onchange: () => {
        view = name;
        update(true);
        select(yearToSelect(years, view, selected));
        reveal(years.findIndex((year) => year.fy === selected));
      },
    }), el('span', {}, label));

  select(selected);
  let lastWidth = 0;
  new ResizeObserver(() => {
    const width = scroller.clientWidth;
    if (!width || width === lastWidth) return;
    const first = lastWidth === 0;
    lastWidth = width;
    update(first); // boxes stack up once, when the page opens
    if (first) scroller.scrollLeft = scroller.scrollWidth; // with many years, start at the latest
  }).observe(scroller);

  return el('div', { class: 'chart' },
    el('fieldset', { class: 'switch' }, el('legend', { class: 'visually-hidden' }, 'Which figures to show'), Object.entries(VIEWS).map(choice)),
    about, legend,
    years.length > 10 && el('p', { class: 'about' }, 'Swipe or scroll the chart sideways to see every year.'),
    scroller,
    el('div', { class: 'chosen-year' }, back, panel, next));
}

export const renderChart = (story) => section('money', 'Revenue and profit',
  el('p', { class: 'lead' }, story.chartSentence),
  story.facts.accounts && [boxChart(story), more('View as table', table(story.years))]);
