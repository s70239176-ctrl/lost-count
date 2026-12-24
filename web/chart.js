// How far the camera was from the clicks in every round, drawn from evidence/results.json.
const NS = 'http://www.w3.org/2000/svg', PAPER = '#ffffff', DIM = '#b9c1c9', GROUND = '#101418', BAND = '#232b33', LINE = '#39424b';
const make = (name, attributes, text) => {
  const e = document.createElementNS(NS, name);
  for (const [k, v] of Object.entries(attributes)) e.setAttribute(k, v);
  if (text !== undefined) e.textContent = text;
  return e;
};
const NAMES = [['First film, used to build it', 'First film'], ['Second film, kept closed until then', 'Second film'], ['Live in the app', 'Live']];
const apart = (d) => (d ? `${Math.abs(d)} ${d > 0 ? 'more' : 'fewer'}` : 'the same');

export function chart(host, sets) {
  const draw = () => {
    if (!host.clientWidth) return;   // hidden during a round
    const width = host.clientWidth, narrow = width < 620, left = narrow ? 58 : 112, step = 46, top = 16, row = (d) => top + (1.6 - d) * step;
    const height = row(-3.6) + 40, total = sets.reduce((n, s) => n + s.rounds.length, 0), gap = narrow ? 14 : 56, each = (width - left - 8 - gap * (sets.length - 1)) / total;
    const svg = make('svg', { viewBox: `0 0 ${width} ${height}`, role: 'img', 'aria-label': 'For each of 21 rounds, how many breaths apart the camera and the clicks were. Every round the app stood by was within one.' });
    svg.append(make('rect', { x: left, y: row(1.5), width: width - left, height: step * 3, fill: BAND }));
    for (const [d, words] of [[1, narrow ? '1 more' : 'Camera 1 more'], [0, narrow ? 'Same' : 'The same'], [-1, narrow ? '1 fewer' : 'Camera 1 fewer'], [-2, '2 fewer'], [-3, '3 fewer']]) {
      svg.append(make('line', { x1: left, x2: width, y1: row(d), y2: row(d), stroke: LINE }));
      svg.append(make('text', { x: 0, y: row(d) + 5, fill: DIM, 'font-size': narrow ? 13 : 15 }, words));
    }
    let x = left + 4;
    sets.forEach(({ rounds }, i) => {
      svg.append(make('text', { x: x + 2, y: height - 6, fill: PAPER, 'font-size': narrow ? 13 : 16, 'font-weight': 600 }, NAMES[i][narrow ? 1 : 0]));
      rounds.forEach((r, k) => {
        const cx = x + each * (k + 0.5), cy = row(r.camera - r.clicks), size = Math.min(9, each * 0.36);
        svg.append(make('circle', { cx, cy, r: size + 2, fill: GROUND }));
        svg.append(make('circle', { cx, cy, r: r.void ? size - 1 : size, fill: r.void ? GROUND : PAPER, stroke: PAPER, 'stroke-width': r.void ? 2 : 0 }));
        const hit = make('rect', { x: cx - each / 2, y: row(1.6), width: each, height: row(-3.6) - row(1.6), fill: 'transparent' });
        hit.addEventListener('pointerenter', () => show(cx, cy, `${NAMES[i][1]}, round ${k + 1}`, `${r.clicks} clicks, camera ${r.camera}${r.void ? '. Refused.' : ''}`));
        hit.addEventListener('pointerleave', () => { tip.hidden = true; });
        svg.append(hit);
      });
      x += each * rounds.length + gap;
    });
    picture.replaceChildren(svg);
  };
  const picture = document.createElement('div'), tip = document.createElement('div');
  tip.className = 'tip';
  tip.hidden = true;
  const show = (x, y, title, words) => {
    const strong = document.createElement('strong');
    strong.textContent = title;
    tip.replaceChildren(strong, document.createElement('br'), words);
    tip.hidden = false;
    const half = tip.offsetWidth / 2;
    tip.style.left = `${Math.min(host.clientWidth - half, Math.max(half, x))}px`;
    tip.style.top = `${y}px`;
  };

  const details = document.createElement('details'), summary = document.createElement('summary'), scroll = document.createElement('div'), table = document.createElement('table');
  summary.textContent = 'Every round as a table';
  scroll.className = 'scroll';
  const line = (tag, cells) => { const tr = document.createElement('tr'); tr.append(...cells.map((c) => { const td = document.createElement(tag); td.textContent = c; return td; })); return tr; };
  table.append(line('th', ['Round', 'Clicks', 'Camera', 'Camera was', 'Did it count?']), ...sets.flatMap((s, i) => s.rounds.map((r, k) => line('td', [`${NAMES[i][1]} ${k + 1}`, r.clicks, r.camera, apart(r.camera - r.clicks), r.void ? 'Refused' : 'Yes']))));
  scroll.append(table);
  details.append(summary, scroll);
  host.replaceChildren(picture, tip, details);
  new ResizeObserver(draw).observe(host);
}
