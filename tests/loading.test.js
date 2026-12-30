// The page must open on older phones, and say so if it cannot open at all.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { original, tell } from './helpers.js';

test('the story is the same in a browser without Object.groupBy', () => {
  const expected = JSON.stringify(tell(original()));
  const kept = Object.groupBy;
  delete Object.groupBy;
  try {
    assert.equal(JSON.stringify(tell(original())), expected);
  } finally {
    Object.groupBy = kept;
  }
});

/** Runs the small script written into index.html, with just enough of a page around it. */
function startPage() {
  const code = readFileSync(new URL('../index.html', import.meta.url), 'utf8').match(/<script>([\s\S]*?)<\/script>/)[1];
  const make = () => ({ children: [], setAttribute() {}, appendChild(child) { this.children.push(child); } });
  const page = { loading: { ...make(), textContent: 'Reading the filings…' }, reloads: 0 };
  const window = { addEventListener: (name, run) => { page.fail = (target) => run({ target: target ?? window }); } };
  vm.runInNewContext(code, {
    window,
    document: { getElementById: () => page.loading, createElement: make },
    location: { reload: () => { page.reloads += 1; } },
    setTimeout: (run) => { page.wait = run; },
  });
  return page;
}

test('a script that is missing, broken or very slow gives a message and a retry button', () => {
  for (const fault of [(page) => page.fail({ tagName: 'SCRIPT' }), (page) => page.fail(), (page) => page.wait()]) {
    const page = startPage();
    fault(page);
    assert.match(page.loading.textContent, /did not load fully.*try again/);
    page.loading.children.find((child) => child.onclick).onclick();
    assert.equal(page.reloads, 1);
  }
});

test('the loading message leaves an open page, or a missing font, alone', () => {
  const page = startPage();
  page.fail({ tagName: 'LINK' });
  assert.equal(page.loading.textContent, 'Reading the filings…');
  page.loading = null;
  page.wait();
  page.fail();
});
