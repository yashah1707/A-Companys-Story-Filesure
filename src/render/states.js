// What the page shows when there is no story, and the "Try another file" section.
import { el, section } from './dom.js';

export const renderMessage = ({ title, message, next }, buttonText, onClick) => el('section', { class: 'wrap message', role: 'alert' },
  el('h1', {}, title), el('p', {}, message), el('p', {}, next),
  el('button', { type: 'button', onclick: onClick }, buttonText));

const SAMPLES = [['samples/empty.json', 'Empty file'], ['samples/wrong.json', 'File with mistakes'], ['samples/long.json', 'Very long file']];

/** onFile gets the chosen File. onSample gets the address of a sample file. onOriginal goes back. */
export function renderTryFile({ onFile, onSample, onOriginal }) {
  const input = el('input', {
    type: 'file', id: 'file', class: 'visually-hidden', accept: '.json,application/json',
    onchange: () => { if (input.files[0]) onFile(input.files[0]); },
  });
  const button = (text, onclick) => el('button', { type: 'button', class: 'quiet', onclick }, text);
  return section('try', 'Try another file',
    el('p', { class: 'lead' }, 'See the story of another company, if you have its filings as a .json file. Your file stays in your browser and is not sent anywhere.'),
    el('div', { class: 'choices' }, input, el('label', { for: 'file', class: 'button' }, 'Choose a file')),
    el('p', { class: 'lead' }, 'Or see how the page handles difficult files:'),
    el('div', { class: 'choices' }, SAMPLES.map(([address, name]) => button(name, () => onSample(address))),
      button('Original company', onOriginal)));
}
