// Picks the few years that tell the whole story, and says each one in a line.

import { yearOfDate, yearText, money, profitText, listText } from './format.js';

const MOST = 6;
const MOST_IN_A_YEAR = 2; // keeps each moment to one short line
const SHORT_NAME = 40;
const total = (items, field) => items.reduce((sum, { raw }) => sum + raw[field], 0);

/** "Arvind Rao left and Farah Khan joined as directors" */
function directorWords(left, joined) {
  const count = left.length + joined.length;
  const names = [...left, ...joined].map(({ raw }) => raw.name.trim());
  if (count > 2 || names.some((name) => name.length > SHORT_NAME)) return count === 1 ? 'One director change' : `${count} director changes`;
  const who = (items, verb) => (items.length ? [`${listText(items.map(({ raw }) => raw.name.trim()))} ${verb}`] : []);
  return `${[...who(left, 'left'), ...who(joined, 'joined')].join(' and ')} as ${count === 1 ? 'a director' : 'directors'}`;
}

/** The latest accounts. doubtful: years whose unit may be wrong. */
function latestWords(accounts, doubtful) {
  const latest = accounts.at(-1);
  const plain = `Sales of ${money(latest.revenue)}, with ${latest.profit === 0 ? '' : 'a '}${profitText(latest.profit)}`;
  if (doubtful.has(latest.fy)) return `${plain}. Please check the unit`;
  const earlier = accounts.slice(0, -1);
  const best = !doubtful.size && earlier.length > 1 && latest.profit > 0
    && earlier.every((item) => item.revenue < latest.revenue && item.profit < latest.profit);
  return best ? `Highest sales and profit in this file: ${money(latest.revenue)} and ${money(latest.profit)}` : plain;
}

/** Up to 6 moments, oldest first: [{ label: "2018-19", text }]. The start and the latest accounts come before anything else. */
export function keyMoments({ filings, accounts, missingAccounts }, doubtful) {
  const years = new Map();
  const add = (fy, weight, text) => years.set(fy, [...(years.get(fy) ?? []), { weight, text }]);
  const byYear = (form) => {
    const found = new Map();
    for (const filing of filings.filter((item) => item.form === form)) {
      const fy = yearOfDate(filing.filed);
      found.set(fy, [...(found.get(fy) ?? []), filing]);
    }
    return found;
  };

  for (const fy of byYear('Incorporation').keys()) add(fy, 100, 'The company started');
  for (const [fy, items] of byYear('Share allotment')) add(fy, 72, `Raised ${money(total(items, 'raised_inr'))} by issuing new shares`);
  for (const [fy, items] of byYear('Loan registered')) {
    const amount = money(total(items, 'amount_inr'));
    add(fy, 70, items.length === 1 ? `Registered a loan of ${amount}` : `Registered ${items.length} loans, ${amount} in total`);
  }
  for (const fy of missingAccounts) add(fy, 65, 'No accounts in this file');
  const left = byYear('Director left');
  const joined = byYear('Director joined');
  for (const fy of new Set([...left.keys(), ...joined.keys()])) add(fy, 40, directorWords(left.get(fy) ?? [], joined.get(fy) ?? []));

  accounts.forEach((account, i) => {
    const amount = doubtful.has(account.fy) ? '' : money(account.profit); // the unit may be wrong, so leave the size out
    if (i === accounts.length - 1) add(account.fy, 100, latestWords(accounts, doubtful));
    else if (account.profit < 0) add(account.fy, 75, `Made a loss${amount && ` of ${amount}`}`);
    else if (account.profit > 0 && i > 0 && accounts[i - 1].profit < 0 && accounts.slice(0, i).some((item) => item.profit > 0)) {
      add(account.fy, 68, `Back in profit${amount && `, at ${amount}`}`);
    }
  });

  // A year is as important as its biggest event. Its other events only break ties.
  const score = (parts) => Math.max(...parts.map((part) => part.weight)) + parts.reduce((sum, part) => sum + part.weight, 0) / 1000;
  const main = (parts) => {
    const biggest = [...parts].sort((a, b) => b.weight - a.weight).slice(0, MOST_IN_A_YEAR);
    return parts.filter((part) => biggest.includes(part)).map((part) => part.text);
  };
  return [...years]
    .sort(([a, one], [b, two]) => score(two) - score(one) || b - a)
    .slice(0, MOST)
    .sort(([a], [b]) => a - b)
    .map(([fy, parts]) => ({ label: yearText(fy), text: `${main(parts).join('. ')}.` }));
}
