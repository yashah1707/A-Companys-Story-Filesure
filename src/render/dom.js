// Builds page elements. Text is always added as text, never as HTML, so names in a file cannot run code.

/** Keeps "2019-20" and "₹4.13 crore" on one line. */
const UNBROKEN = /(\d{4}-\d{2}\b|₹[\d,.]+ (?:lakh|crore))/;
function wrapText(child) {
  if (typeof child !== 'string') return child;
  return child.split(UNBROKEN).map((part, i) => {
    if (i % 2 === 0) return part;
    const span = document.createElement('span');
    span.className = 'unbroken';
    span.textContent = part;
    return span;
  });
}

/** el('p', { class: 'note' }, 'Hello', otherElement). Empty children are ignored. */
export function el(tag, attributes = {}, ...children) {
  const element = document.createElement(tag);
  for (const [name, value] of Object.entries(attributes)) {
    if (value === null || value === undefined || value === false) continue;
    if (name.startsWith('on')) element.addEventListener(name.slice(2), value);
    else element.setAttribute(name, value === true ? '' : value);
  }
  element.append(...children.flat().filter((child) => child !== null && child !== undefined && child !== false).flatMap(wrapText));
  return element;
}

/** The same idea for drawings: svg('rect', { x: 0 }). */
export function svg(tag, attributes = {}, ...children) {
  const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [name, value] of Object.entries(attributes)) {
    if (value !== null && value !== undefined && value !== false) node.setAttribute(name, value);
  }
  node.append(...children.flat().filter(Boolean));
  return node;
}

/** A small line drawing. Hidden from screen readers, because the text beside it says the same. */
export const icon = (path, className) =>
  svg('svg', { viewBox: '0 0 24 24', class: `icon ${className}`, 'aria-hidden': 'true' }, svg('path', { d: path }));

/** A section with a heading that screen readers can jump to. */
export const section = (id, title, ...children) =>
  el('section', { id, class: 'wrap', 'aria-labelledby': `${id}-title` }, el('h2', { id: `${id}-title` }, title), ...children);

/** A long list: the first few items, with the rest one tap away. */
export function longList(className, items, limit = 8) {
  const list = (part) => el('ul', { class: className }, part);
  if (items.length <= limit + 1) return [list(items)];
  return [list(items.slice(0, limit)), more(`Show ${items.length - limit} more`, list(items.slice(limit)))];
}

/** Closed details that the reader can open. */
export const more = (label, ...children) =>
  el('details', {}, el('summary', {}, ...[label].flat()), el('div', { class: 'details-body' }, ...children));
