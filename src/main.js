// Connects everything: load the file, check it, clean it, build the story, show the page.

import { checkFile } from './validate.js';
import { clean } from './clean.js';
import { buildStory } from './story.js';
import { renderHeader } from './render/header.js';
import { renderChart } from './render/chart.js';
import { renderTimeline } from './render/timeline.js';
import { renderProblems } from './render/problems.js';
import { renderMessage } from './render/states.js';

const page = document.querySelector('#story');

/** Today's date on the reader's own calendar, as "YYYY-MM-DD". */
function today() {
  const now = new Date();
  return [now.getFullYear(), now.getMonth() + 1, now.getDate()].map((part) => String(part).padStart(2, '0')).join('-');
}

function show(text, { madeUp }) {
  const file = checkFile(text);
  if (!file.ok) {
    page.replaceChildren(renderMessage(file, 'Back to the original company', loadOriginal));
    return;
  }
  const story = buildStory(clean(file.data, today()));
  document.title = `${story.company.slice(0, 80)}: a company’s story`;
  page.replaceChildren(...[
    renderHeader(story, madeUp), renderChart(story), renderTimeline(story), renderProblems(story),
  ].filter(Boolean));
}

async function loadOriginal() {
  let text;
  try {
    const response = await fetch('data/filings.json');
    if (!response.ok) throw new Error(`Status ${response.status}`);
    text = await response.text();
  } catch {
    page.replaceChildren(renderMessage({
      title: 'We could not load the filings',
      message: 'The file did not arrive. Your internet connection may have dropped.',
      next: 'Check your connection and try again.',
    }, 'Try again', loadOriginal));
    return;
  }
  show(text, { madeUp: true });
}

loadOriginal();
