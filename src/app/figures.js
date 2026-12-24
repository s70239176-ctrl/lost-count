// The game's own numerals. The camera's and yours are solid. The voice's ring, because you can't rely on them.
export const INK = '#101418', RED = '#d42a14', PAPER = '#ffffff', SOFT = '#58616b', RULE = '#cdd3d9';

/** Each numeral is one line, in a box 60 wide and 100 tall. e: half the line's thickness, so straight feet reach as low as round ones. */
const LINES = {
  0: 'M30 0A30 30 0 0 1 60 30V70A30 30 0 0 1 0 70V30A30 30 0 0 1 30 0Z',
  1: (e) => `M12 20L38 0V${100 + e}`,
  2: 'M0 30A30 30 0 0 1 60 30Q60 44 48 56L4 100H62',
  3: 'M2 0H56L29 40A30 30 0 1 1 0 72',
  4: (e) => `M44 ${100 + e}V0L0 72H${50 + e}`,
  5: 'M56 0H8V42H30A29 29 0 0 1 30 100H0',
  6: 'M46 -6C20 16 0 42 0 70A30 30 0 1 1 60 70A30 30 0 1 1 0 70',
  7: (e) => `M0 0H60L${22 - e * 0.38} ${100 + e}`,
  8: 'M30 46A23 23 0 1 1 30 0A23 23 0 1 1 30 46A27 27 0 1 1 30 100A27 27 0 1 1 30 46Z',
  9: 'M14 106C40 84 60 58 60 30A30 30 0 1 1 0 30A30 30 0 1 1 60 30',
  '-': 'M8 52H40',
};
const wide = (c) => (c === '-' ? 48 : c === '1' ? 42 : 60);

/** The line for a whole number, and how wide it is. between: the space from one numeral to the next. thick: how thick it will be drawn. */
export function outline(value, between, thick) {
  let x = 0;
  const parts = [...String(value)].map((c) => {
    const at = x - (c === '1' ? 10 : 0);
    x += wide(c) + between;
    const line = LINES[c];
    return `<path d="${typeof line === 'function' ? line(thick / 2) : line}" transform="translate(${at})"/>`;
  });
  const first = String(value)[0], half = thick / 2;
  return { parts: parts.join(''), width: x - between, left: { 1: -half * 0.4, 3: 0, 5: 8 - half, 7: 0 }[first] ?? -half };
}

/** A solid number. */
export function solid(value, { colour = INK, weight = 21 } = {}) {
  const { parts, width, left } = outline(value, 33, weight), edge = weight / 2 + 1;
  return `<svg xmlns="http://www.w3.org/2000/svg" class="figure" viewBox="${left} ${-edge} ${width + edge - left} ${100 + edge * 2}" aria-hidden="true"><g fill="none" stroke="${colour}" stroke-width="${weight}" stroke-linejoin="round">${parts}</g></svg>`;
}

/** A ringing number: the same line drawn again and again, thinner each time, in red and then paper. */
export function ringing(value, { colour = RED, paper = PAPER, rings = 4, line = 3.1 } = {}) {
  const full = (rings * 4 - 1) * line, { parts, width } = outline(value, 30, full), edge = full / 2 + line;
  const layers = [`<g stroke="${paper}" stroke-width="${full + line * 2}">${parts}</g>`];
  for (let i = 0; i < rings * 2; i++) layers.push(`<g stroke="${i % 2 ? paper : colour}" stroke-width="${full - i * line * 2}">${parts}</g>`);
  return `<svg xmlns="http://www.w3.org/2000/svg" class="figure" viewBox="${-edge} ${-edge} ${width + edge * 2} ${100 + edge * 2}" aria-hidden="true"><g fill="none" stroke-linejoin="round">${layers.join('')}</g></svg>`;
}

/** Puts a number in an element, only if it changed. */
export function put(host, draw, value, options) {
  const key = `${draw.name} ${value}`;
  if (host.dataset.shown === key) return;
  host.dataset.shown = key;
  host.innerHTML = value === null || value === '' ? '' : draw(value, options);
}
