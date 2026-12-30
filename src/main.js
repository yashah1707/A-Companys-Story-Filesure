// Connects everything: load the file, check it, clean it, build the story, show the page.

import { checkFile, MAX_BYTES } from './validate.js';
import { clean } from './clean.js';
import { buildStory } from './story.js';
import { renderHeader } from './render/header.js';
import { renderChart } from './render/chart.js';
import { renderTimeline } from './render/timeline.js';
import { renderProblems } from './render/problems.js';
import { renderMessage, renderTryFile } from './render/states.js';

const page = document.querySelector('#story');

/** Today's date on the reader's own calendar, as "YYYY-MM-DD". */
function today() {
  const now = new Date();
  return [now.getFullYear(), now.getMonth() + 1, now.getDate()].map((part) => String(part).padStart(2, '0')).join('-');
}

const ORIGINAL = 'data/filings.json';
let latest = 0; // if the reader picks a second file quickly, the first one is ignored

const tryFile = () => renderTryFile({ onFile: openFile, onSample: open, onOriginal: () => open(ORIGINAL) });
const showMessage = (message) => page.replaceChildren(renderMessage(message, 'Back to the original company', () => open(ORIGINAL)), tryFile());

function show(text, madeUp) {
  const file = checkFile(text);
  if (!file.ok) { showMessage(file); return; }
  const story = buildStory(clean(file.data, today()));
  document.title = `${story.company.slice(0, 80)}: a company’s story`;
  page.replaceChildren(...[
    renderHeader(story, madeUp), renderChart(story), renderTimeline(story), renderProblems(story), tryFile(),
  ].filter(Boolean));
}

/** Shows a new file from the top. If anything unexpected happens, says so instead of leaving a blank page. */
function showNew(text, madeUp) {
  document.title = 'A company’s story';
  try {
    show(text, madeUp);
  } catch (error) {
    console.error(error);
    showMessage({
      title: 'We could not build a story from this file',
      message: 'Something in it is written in a way we did not expect.',
      next: 'Choose another file below, or go back to the original company.',
    });
  }
  window.scrollTo({ top: 0, behavior: 'instant' });
  page.focus({ preventScroll: true });
}

/** Opens one of our own files: the original company or a sample. */
async function open(address) {
  const turn = latest += 1;
  let text;
  try {
    const response = await fetch(address);
    if (!response.ok) throw new Error(`Status ${response.status}`);
    text = await response.text();
  } catch {
    if (turn !== latest) return;
    page.replaceChildren(renderMessage({
      title: 'We could not load the filings',
      message: 'The file did not arrive. Your internet connection may have dropped.',
      next: 'Check your connection and try again.',
    }, 'Try again', () => open(address)));
    return;
  }
  if (turn === latest) showNew(text, true);
}

/** Opens a file from the reader's computer. It is read here and never sent anywhere. */
async function openFile(file) {
  const turn = latest += 1;
  let text = '';
  try {
    text = file.size > MAX_BYTES ? null : await file.text();
  } catch {
    if (turn !== latest) return;
    showMessage({
      title: 'We could not open this file',
      message: 'Your browser could not read it. It may have been moved, renamed or deleted.',
      next: 'Choose it again below, or go back to the original company.',
    });
    return;
  }
  if (turn !== latest) return;
  if (text === null) showMessage(checkFile('', file.size)); // too large, so it is refused without being read
  else showNew(text, false);
}

open(ORIGINAL);
