import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { recount, results, sum } from '../../evidence/report.js';
import { verdict } from '../../src/core/verdict.js';

const readme = fs.readFileSync(new URL('../../README.md', import.meta.url), 'utf8');

test('the published round still counts to 17 from its breathing line, and 15 is two short', () => {
  const { said, live, counted } = recount();
  assert.deepEqual([said, live, counted.n], [15, 17, 17]);
  assert.equal(verdict(said, { n: live, low: live, high: live, void: false }).note, 'You missed two.');
});

test('the table in the README matches the results', () => {
  for (const set of results()) {
    const s = sum(set);
    assert.ok(readme.includes(`| ${s.name} | ${s.rounds} | ${s.refused} | ${s.withinOne} of ${s.stood} | ${s.exact} of ${s.stood} |`), set.name);
  }
});

test('every link to a file in the documents goes somewhere', () => {
  const root = new URL('../../', import.meta.url);
  const pages = ['README.md', 'evidence/README.md', ...fs.readdirSync(new URL('docs/', root)).filter((f) => f.endsWith('.md')).map((f) => `docs/${f}`)];
  const slug = (heading) => heading.toLowerCase().replace(/[^\w\- ]/g, '').replaceAll(' ', '-');
  for (const name of pages) {
    const text = fs.readFileSync(new URL(name, root), 'utf8');
    for (const [, words, link] of text.matchAll(/\[([^\]]*)\]\(([^)\s]+)\)/g)) {
      if (/^https?:/.test(link)) continue;
      const [file, part] = link.split('#');
      const target = file ? new URL(file, new URL(name, root)) : new URL(name, root);
      assert.ok(fs.existsSync(target), `${name} links to ${link}`);
      const line = /^L(\d+)$/.exec(part)?.[1];
      if (line) assert.ok(fs.readFileSync(target, 'utf8').split('\n')[line - 1]?.includes(words.replaceAll('`', '')), `${name}: ${words} isn't on line ${line} of ${file}`);
      else if (part) assert.ok([...fs.readFileSync(target, 'utf8').matchAll(/^#+ (.+)$/gm)].some(([, h]) => slug(h) === part), `${name} links to ${link}`);
    }
  }
});
