import { execFileSync } from 'node:child_process';
import { renderRestricted } from './charts.mjs';
import { readFile, writeFile } from 'node:fs/promises';

// Completed UTC days only. The account-wide calendar already includes eligible organization work.
const end = new Date();
end.setUTCHours(0, 0, 0, -1000);
const through = end.toISOString().slice(0, 10);
const from = through.slice(0, 4) + '-01-01';
const periods = Array.from({ length: end.getUTCMonth() + 1 }, (_, i) => {
  const start = from.slice(0, 5) + String(i + 1).padStart(2, '0') + '-01T00:00:00Z';
  const stop = new Date(Math.min(end.getTime(), Date.UTC(end.getUTCFullYear(), i + 1, 1) - 1000));
  return 'm' + i + ': contributionsCollection(from:"' + start + '",to:"' +
    stop.toISOString() + '"){restrictedContributionsCount}';
});
const query = `query($from:DateTime!, $to:DateTime!) {
  user(login:"MehediHossain95") {
    ${periods.join('\n')}
    contributionsCollection(from:$from, to:$to) {
      contributionCalendar { totalContributions }
      restrictedContributionsCount
    }
  }
}`;
const response = JSON.parse(execFileSync('gh', [
  'api', 'graphql', '-f', 'query=' + query, '-f', 'from=' + from + 'T00:00:00Z',
  '-f', 'to=' + end.toISOString(),
], { encoding: 'utf8', timeout: 30000, stdio: ['ignore', 'pipe', 'ignore'] }));
if (response.errors) throw new Error('Incomplete contribution totals');
const counts = response.data.user.contributionsCollection;
const total = counts.contributionCalendar.totalContributions;
const restricted = counts.restrictedContributionsCount;
if (![total, restricted].every(Number.isSafeInteger) || restricted < 0 || restricted > total) {
  throw new Error('Invalid contribution totals');
}

const monthly = periods.map((_, i) => response.data.user['m' + i].restrictedContributionsCount);
if (!monthly.every(n => Number.isSafeInteger(n) && n >= 0) ||
    monthly.reduce((sum, n) => sum + n, 0) !== restricted) {
  throw new Error('Monthly counts do not match the restricted total');
}

const date = end.toLocaleDateString('en-GB', {
  day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC',
});
const line = 'From 1 January to ' + date + ', GitHub recorded **' +
  total.toLocaleString('en-US') + ' contributions** across my work, including **' +
  restricted.toLocaleString('en-US') + ' private or restricted contributions**.';
const readme = await readFile('README.md', 'utf8');
const marker = /^From 1 January to [^\n]+ private or restricted contributions\*\*\.$/gm;
if (readme.match(marker)?.length !== 1) throw new Error('Missing or duplicate contribution summary');
await writeFile('README.md', readme.replace(marker, line));
await writeFile('assets/contributions.json', JSON.stringify({ from, through, total, restricted, monthly }) + '\n');
for (const theme of ['light', 'dark']) {
  await writeFile('assets/restricted-' + theme + '.svg', renderRestricted(monthly, date, theme));
}
