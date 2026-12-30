// Writes the plain-text story that index.html shows when JavaScript is off.
// Run "npm run plain-text" after changing a rule or a sentence. A test fails if the two stop matching.

import { readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { clean } from '../src/clean.js';
import { buildStory } from '../src/story.js';

const PAGE = new URL('../index.html', import.meta.url);
const START = '<!-- plain text: start -->';
const END = '<!-- plain text: end -->';

const safe = (text) => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');

/** The headline, key moments and problems as HTML. */
export function plainText(story) {
  return [
    `<h1>${safe(story.company)}</h1>`,
    `<p>${safe(story.sentence)}</p>`,
    '<h2>Key moments</h2>',
    '<ul>',
    ...story.moments.map(({ label, text }) => `  <li><strong>${label}</strong>: ${safe(text)}</li>`),
    '</ul>',
    `<h2>${story.problems.length} problems we found</h2>`,
    '<ol>',
    ...story.problems.map(({ title, line }) => `  <li><strong>${safe(title)}.</strong> ${safe(line.wrong)} What we did: ${safe(line.did)}</li>`),
    '</ol>',
  ].join('\n');
}

/** The text between the two marks in index.html, without the spaces used to line it up. */
export function textInPage(page) {
  return page.slice(page.indexOf(START) + START.length, page.indexOf(END)).replaceAll('\r', '').replace(/^ {8}/gm, '').trim();
}

// Only when run directly, not when a test imports it.
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const data = JSON.parse(readFileSync(new URL('../data/filings.json', import.meta.url), 'utf8'));
  const text = plainText(buildStory(clean(data, new Date().toISOString().slice(0, 10))));
  const page = readFileSync(PAGE, 'utf8');
  const lines = text.split('\n').map((line) => `        ${line}`).join('\n');
  writeFileSync(PAGE, `${page.slice(0, page.indexOf(START) + START.length)}\n${lines}\n        ${page.slice(page.indexOf(END))}`);
}
