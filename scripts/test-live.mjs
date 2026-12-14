// node --test scripts/test-live.mjs
import assert from 'node:assert/strict';
import test from 'node:test';
import { esc, inline, markdown, plainExcerpt, slugify } from './build-live.mjs';

test('raw HTML and script URLs are neutralised', () => {
  const { html } = markdown('<script>alert(1)</script>\n\n[x](javascript:alert(1)) <img src=x onerror=1>');
  assert.ok(!html.includes('<script'));
  assert.ok(!html.includes('<img src=x'));
  assert.ok(html.includes('href="#"'));
});

test('tables, fences, lists and headings render', () => {
  const { html, headings } = markdown('# Title\n\n| a | b |\n|---|--:|\n| 1 | `2` |\n\n```sh\necho <hi>\n```\n\n- one\n- [x] two\n  - nested\n\n1. first');
  assert.match(html, /<h2 id="title">Title<\/h2>/);
  assert.match(html, /<table>.*<td style="text-align:right"><code>2<\/code><\/td>/s);
  assert.match(html, /<pre><code class="language-sh">echo &lt;hi&gt;<\/code><\/pre>/);
  assert.match(html, /<li><input type="checkbox" disabled checked> two<ul><li>nested<\/li><\/ul><\/li>/);
  assert.match(html, /<ol><li>first<\/li><\/ol>/);
  assert.equal(headings[0].id, 'title');
});

test('links are rewritten by the linker and external links get rel', () => {
  const out = inline('[Arch](Architecture) and [gh](https://github.com)', u => (u === 'Architecture' ? '../arch/' : u));
  assert.equal(out, '<a href="../arch/">Arch</a> and <a href="https://github.com" rel="noopener">gh</a>');
});

test('helpers', () => {
  assert.equal(slugify('Multi-node-simulation-study.zh-CN'), 'multi-node-simulation-study-zh-cn');
  assert.equal(esc('<"&\'>'), '&lt;&quot;&amp;&#39;&gt;');
  assert.equal(plainExcerpt('# T\n\nSome **bold** [link](x) text.', 30), 'T Some bold link text.');
});

test('comments are removed, including unterminated ones', async () => {
  const { stripComments } = await import('./build-live.mjs');
  assert.equal(stripComments('a<!-- x -->b<!-- y'), 'ab');
  assert.equal(stripComments('<!--<!-- x -->-->z'), '-->z');
  assert.ok(!markdown('<!-- marker -->\ntext').html.includes('marker'));
});
