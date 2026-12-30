// The problems we found, what else is worth knowing, and records we could not use.
import { el, section, more, longList } from './dom.js';
import { originalFiling } from './timeline.js';
import { plural } from '../format.js';

const pairs = (list) => el('dl', { class: 'pairs' }, list.map(([name, text]) => el('div', {}, el('dt', {}, name), el('dd', {}, text))));

const bigProblem = (problem) => el('li', { class: 'problem' },
  el('h4', {}, problem.title),
  el('p', {}, problem.did),
  el('p', { class: 'sure' }, el('span', {}, 'How sure we are: '), problem.sure),
  more('What was wrong, and what the filing says', pairs([['What was wrong', problem.wrong], ['What the filing says', problem.says]])));

const smallProblem = (problem) => el('li', {},
  more(problem.title, pairs([['What was wrong', problem.wrong], ['What the filing says', problem.says],
    ['What we did', problem.did], ['How sure we are', problem.sure]])));

const group = (title, problems, className, render) => problems.length > 0 && [
  el('h3', {}, title), longList(className, problems.map(render))];

export function renderProblems({ problems, notes, skipped, counts }) {
  const inGroup = (name) => problems.filter((problem) => problem.group === name);
  return section('problems', 'Problems we found',
    el('p', { class: 'lead' }, problems.length
      ? `We checked ${plural(counts.records, 'record')} and found ${plural(problems.length, 'problem')}. The original values are always kept.`
      : `We checked ${plural(counts.records, 'record')} and found no problems.`),
    group('Affects the story', inGroup('story'), 'problems', bigProblem),
    group('Small clean-ups', inGroup('cleanup'), 'cleanups', smallProblem),
    skipped.length > 0 && [
      el('h3', {}, 'Records we could not use'),
      el('p', {}, `We left out ${plural(skipped.length, 'record')}${skipped.length < counts.records ? ' and built the story from the rest' : ''}. To include ${skipped.length === 1 ? 'it' : 'them'}, correct the file and choose it again.`),
      longList('cleanups', skipped.map((item) => el('li', {}, more(`${item.form}, ${item.id}: ${item.reason}`, originalFiling(item.raw)))))],
    notes.length > 0 && [
      el('h3', {}, 'Also worth knowing'),
      longList('notes', notes.map((note) => el('li', {}, note.text)))]);
}
