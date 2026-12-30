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

/** A small drawing. shapes is a list of [tag, attributes]. Hidden from screen readers: text beside it says the same. */
export function icon(shapes, className) {
  const make = (tag, attributes) => {
    const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
    Object.entries(attributes).forEach(([name, value]) => node.setAttribute(name, value));
    return node;
  };
  const svg = make('svg', { viewBox: '0 0 24 24', class: className, 'aria-hidden': 'true' });
  svg.append(...shapes.map(([tag, attributes]) => make(tag, attributes)));
  return svg;
}

/** A section with a heading that screen readers can jump to. */
export const section = (id, title, ...children) =>
  el('section', { id, class: 'wrap', 'aria-labelledby': `${id}-title` }, el('h2', { id: `${id}-title` }, title), ...children);

/** Closed details that the reader can open. */
export const more = (label, ...children) =>
  el('details', {}, el('summary', {}, label), el('div', { class: 'details-body' }, ...children));
