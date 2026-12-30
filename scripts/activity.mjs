// Only these public projects count. Do not enumerate the account or use an API token.
import { writeFile } from 'node:fs/promises';
import { render } from './charts.mjs';

const user = 'MehediHossain95';
const projects = [
  'Cryptography-CTF-and-Python-Concepts',
  'DevOps',
  'DhakaCart-E-Commerce-Reliability-Challenge',
  'docker-volumes-guide',
  'Linux',
  'Mail-Server',
  'MehediHossain95.github.io',
  'Zextras-Carbonio-Zimbra-Let-s-Encrypt-Certificate-Deployment-Automation-Fix',
];
const languages = new Set([
  'Python', 'Shell', 'JavaScript', 'TypeScript', 'HTML', 'CSS', 'HCL', 'PowerShell',
  'Dockerfile', 'Jupyter Notebook', 'Makefile', 'Go', 'C', 'C++', 'Java', 'Ruby', 'PHP',
]);
const days = new Map();
const usage = new Map();
let active = 0;

async function read(url) {
  const response = await fetch(url, {
    redirect: 'error',
    headers: { Accept: 'application/vnd.github+json' },
    signal: AbortSignal.timeout(18000),
  });
  if (!response.ok) throw new Error('Public API unavailable (' + response.status + ')');
  return response.json();
}

for (const name of projects) {
  const url = 'https://api.github.com/repos/' + user + '/' + name;
  const repo = await read(url);
  if (repo.private !== false || repo.visibility !== 'public' || repo.fork ||
      repo.full_name.toLowerCase() !== (user + '/' + name).toLowerCase()) {
    throw new Error('Unexpected repository metadata');
  }
  const detected = await read(url + '/languages');
  for (const lang of Object.keys(detected)) {
    if (languages.has(lang)) usage.set(lang, (usage.get(lang) || 0) + 1);
  }
  let count = 0;
  for (let page = 1; ; page++) {
    const batch = await read(url + '/commits?per_page=100&author=' + user + '&page=' + page);
    if (!Array.isArray(batch)) throw new Error('Unexpected commit response');
    for (const item of batch) {
      if (item.author?.login?.toLowerCase() !== user.toLowerCase()) continue;
      const day = new Date(item.commit.author.date).toISOString().slice(0, 10);
      days.set(day, (days.get(day) || 0) + 1);
      count++;
    }
    if (batch.length < 100) break;
  }
  if (count) active++;
}
if (!days.size || !usage.size) throw new Error('Empty data, keeping last successful snapshot');
const stats = { days, active, languages: [...usage].sort(([a, x], [b, y]) => y - x || a.localeCompare(b)) };
for (const theme of ['dark', 'light']) {
  await writeFile(new URL('../assets/activity-' + theme + '.svg', import.meta.url), render(stats, theme));
}
console.log('Public project totals', active, 'active days', days.size, 'languages', stats.languages);
