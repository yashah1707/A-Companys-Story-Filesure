// The problems we found, what else is worth knowing, and records we could not use.
import { el, section, more, longList } from './dom.js';
import { originalFiling } from './timeline.js';
import { plural } from '../format.js';

const pairs = (list) => el('dl', { class: 'pairs' }, list.map(([name, text]) => el('div', {}, el('dt', {}, name), el('dd', {}, text))));

/** What was wrong and what we did are always shown. The evidence is one tap away. */
const renderProblem = (problem, number) => el('li', { class: 'problem' },
  el('h4', {}, `${number}. ${problem.title}`),
  el('p', {}, problem.line.wrong),
  el('p', {}, el('strong', {}, 'What we did: '), problem.line.did),
  more(['See the evidence', el('span', { class: 'visually-hidden' }, ` for problem ${number}`)], pairs([
    ['What was wrong', problem.wrong], ['What the filing says', problem.says],
    ['What we did', problem.did], ['How sure we are', problem.sure]])));

export function renderProblems({ problems, notes, skipped, counts }) {
  const group = (title, name) => {
    const items = problems.flatMap((problem, i) => (problem.group === name ? [renderProblem(problem, i + 1)] : []));
    return items.length > 0 && [el('h3', {}, title), longList('problems', items)];
  };
  return section('problems', 'Problems we found',
    el('p', { class: 'lead' }, problems.length
      ? `We checked ${plural(counts.records, 'record')} and found ${plural(problems.length, 'problem')}. The original values are always kept.`
      : `We checked ${plural(counts.records, 'record')} and found no problems.`),
    group('Affects the story', 'story'),
    group('Small clean-ups', 'cleanup'),
    skipped.length > 0 && [
      el('h3', {}, 'Records we could not use'),
      el('p', {}, `We left out ${plural(skipped.length, 'record')}${skipped.length < counts.records ? ' and built the story from the rest' : ''}. To include ${skipped.length === 1 ? 'it' : 'them'}, correct the file and choose it again.`),
      longList('cleanups', skipped.map((item) => el('li', {}, more(`${item.form}, ${item.id}: ${item.reason}`, originalFiling(item.raw)))))],
    notes.length > 0 && [
      el('h3', {}, 'Also worth knowing'),
      longList('notes', notes.map((note) => el('li', {}, note.text)))]);
}
