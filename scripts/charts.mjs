const months = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ');
const palettes = {
  dark: ['#0b1016','#f3f7fa','#acb9c7','#27333e','#40dfed','#253540','#19242e','#101a24','#164255'],
  light: ['#f6f9fc','#0b1822','#4b6171','#cfdee6','#006d80','#d0e2ea','#aec5d0','#91abb8','#d1eff3'],
};

export function renderRestricted(values, date, theme) {
  const [bg, ink, soft, rule, accent] = palettes[theme];
  const peak = Math.max(1, ...values);
  const bars = values.map((n, i) => {
    const x = 58 + i * 72;
    const h = 144 * n / peak;
    return `<g transform="translate(${x} 0)">
      <rect x="-21" y="${232-h}" width="42" height="${h}" rx="3" fill="${accent}"/>
      <text y="${221-h}" fill="${ink}">${n}</text>
      <text y="260" fill="${soft}">${months[i]}</text>
    </g>`;
  });
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 908 284" font-family="monospace" font-size="17">
    <title>Private and restricted contributions through ${date}</title>
    <desc>${values.map((v,i) => months[i] + ' ' + v).join(', ')}</desc>
    <rect width="908" height="284" rx="10" fill="${bg}"/>
    <text x="28" y="38" fill="${accent}" font-weight="bold">MONTHLY CONTRIBUTIONS</text>
    <text x="880" y="38" text-anchor="end" fill="${soft}">Through ${date}</text>
    <path d="M24 88H884 M24 160H884 M24 232H884" stroke="${rule}"/>
    <g text-anchor="middle">${bars.join('')}</g>
  </svg>\n`;
}

export function render({ days, active, languages }, theme) {
  const [bg, ink, soft, rule, accent, idle, left, right, tint] = palettes[theme];
  const dates = [...days.keys()].sort();
  const latest = dates.at(-1);
  const year = Number(latest.slice(0, 4));
  const totals = new Map();
  let count = 0;
  for (const [date, value] of days) {
    const key = date.slice(0, 7);
    totals.set(key, (totals.get(key) || 0) + value);
    count += value;
  }
  const parts = [];
  function label(x, y, text, size = 16, color = soft, weight = 400, anchor = 'start') {
    parts.push(`<text x="${x}" y="${y}" font-size="${size}" fill="${color}" font-weight="${weight}" text-anchor="${anchor}">${text}</text>`);
  }
  const line = (d, stroke = rule) => parts.push(`<path d="${d}" stroke="${stroke}" fill="none"/>`);
  const rect = (x,y,w,h,fill) => parts.push(`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="3" fill="${fill}"/>`);
  const dateLabel = months[Number(latest.slice(5, 7)) - 1] + ' ' + Number(latest.slice(-2)) + ', ' + year;
  label(28, 39, 'PUBLIC COMMITS', 16, accent, 700);
  label(880, 39, 'Latest commit   /   ' + dateLabel, 16, soft, 400, 'end');
  line('M28 57H880 M28 148H880 M594 170V377 M28 401H880');
  const metrics = [[count,'Commits'],[active,'Projects'],[days.size,'Active days'],[Math.max(...days.values()),'Peak in one day']];
  metrics.forEach(([value,name], i) => {
    const x = 30 + 216 * i;
    label(x, 112, value, 40, ink, 700);
    label(x + Math.max(40, String(value).length * 23 + 14), 110, name, 17);
  });

  label(28, 188, 'Monthly activity', 22, ink, 600);
  label(566, 187, 'Taller = more commits', 15, soft, 400, 'end');
  const peak = Math.max(...totals.values());
  const start = year - 2;
  const monthly = [];
  // A month is a parallelogram with two shaded faces. Paint the back rows first.
  for (let row = 0; row < 3; row++) {
    const y = 254 + row * 39;
    const offset = 91 + (2 - row) * 27;
    label(offset - 30, y + 21, start + row, 15, soft, 600, 'end');
    months.forEach((m, i) => {
      const key = (start + row) + '-' + String(i + 1).padStart(2, '0');
      if (key > latest.slice(0, 7)) return;
      const value = totals.get(key) || 0;
      monthly.push(value);
      const x = offset + i * 36;
      const h = value ? 8 + Math.round(43 * Math.sqrt(value / peak)) : 4;
      parts.push(`<g transform="translate(${x} ${y - h})"><title>${m} ${start + row} · ${value} commits</title>
<path d="M0 0h32l-20 28h-32Z" fill="${value ? '#39dbe9' : idle}"/>
<path d="M-20 28h32v${h}h-32Z" fill="${value ? '#09889f' : left}"/>
<path d="M12 28l20-28v${h}l-20 28Z" fill="${value ? '#065c77' : right}"/></g>`);
    });
  }
  months.forEach((m,i) => label(96 + i * 36, 383, m, 14, soft, 400, 'middle'));

  label(620, 188, 'Languages', 22, ink, 600);
  label(880, 187, 'Projects', 15, soft, 400, 'end');
  const top = languages.slice(0, 6);
  top.forEach(([lang, n], i) => {
    const y = 220 + i * 31;
    label(620, y, lang, 16, ink);
    rect(764, y - 10, 86, 8, rule);
    rect(764, y - 10, Math.round(86 * n / top[0][1]), 8, accent);
    label(880, y, n, 16, ink, 600, 'end');
  });

  label(28, 439, 'Cumulative commits', 21, ink, 600);
  label(880, 439, 'Jan ' + start + ' – ' + dateLabel, 15, soft, 400, 'end');
  const sum = monthly.reduce((a,b) => a + b, 0);
  let total = count - sum;
  const scale = n => 538 - Math.round(76 * n / count);
  let path = 'M30 ' + scale(total);
  monthly.forEach((n, i) => {
    total += n;
    path += ' H' + Math.round(30 + 846 * (i + 1) / monthly.length) + ' V' + scale(total);
  });
  parts.push(`<path d="${path}V540H30Z" fill="${tint}"/>`);
  for (let i = 0; i < monthly.length; i += 3) {
    const x = Math.round(30 + 846 * i / monthly.length);
    line('M' + x + ' 459v81');
    if (monthly.length - i >= 2) label(x, 565, months[i % 12] + ' ’' + String(start + Math.floor(i / 12)).slice(-2), 14);
  }
  parts.push(`<path d="${path}" fill="none" stroke="${accent}" stroke-width="3" stroke-linejoin="round"/><circle cx="876" cy="462" r="5" fill="${accent}"/>`);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="908" height="588" viewBox="0 0 908 588" role="img" aria-labelledby="title desc">
<title id="title">Selected public projects · ${count} commits across ${active} projects</title>
<desc id="desc">${days.size} active days. Most recent commit on ${dateLabel}. Projects per language: ${top.map(([k,v]) => k + ' ' + v).join(', ')}.</desc>
<rect width="908" height="588" rx="16" fill="${bg}"/>
<g font-family="Arial, Helvetica, sans-serif">${parts.join('\n')}</g>
</svg>\n`;
}
