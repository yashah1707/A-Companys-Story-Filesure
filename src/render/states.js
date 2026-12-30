// What the page shows when there is no story to show.
import { el } from './dom.js';

export const renderMessage = ({ title, message, next }, buttonText, onClick) => el('section', { class: 'wrap message', role: 'alert' },
  el('h1', {}, title), el('p', {}, message), el('p', {}, next),
  el('button', { type: 'button', onclick: onClick }, buttonText));
