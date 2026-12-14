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

test('GitHub-native Wiki elements render (Wiki design standard)', async () => {
  const { richHead } = await import('./build-live.mjs');
  const src = [
    '```mermaid', 'flowchart LR', '  a["<b>x</b>"] --> b', '```', '',
    '> [!WARNING]', '> Do **not** skip this.', '',
    '> plain quote', '',
    '<details>', '<summary>Full log</summary>', '', '```text', 'line', '```', '', '</details>', '',
    'Press <kbd>Ctrl</kbd>+<kbd>C</kbd>, H<sub>2</sub>O, x<sup>2</sup><br>next. <details onclick=1>', '',
    'Energy $E = mc^2$ costs $5 and $6, and $`a<b`$.', '',
    '$$', '\\sum_{i=1}^n i', '$$', '',
    '```math', 'x^2', '```', '',
    'A claim[^src] and an unknown[^nope].', '',
    '[^src]: The **source**.'
  ].join('\n');
  const { html } = markdown(src);
  assert.match(html, /<pre class="mermaid" data-diagram="mermaid">flowchart LR\n  a\[&quot;&lt;b&gt;x&lt;\/b&gt;&quot;\] --&gt; b<\/pre>/);
  assert.match(html, /<div class="alert alert-warning" role="note"><p class="alert-title">Warning<\/p><p>Do <strong>not<\/strong> skip this.<\/p><\/div>/);
  assert.match(html, /<blockquote><p>plain quote<\/p><\/blockquote>/);
  assert.match(html, /<details>\n<summary>Full log<\/summary>\n<pre><code class="language-text">line<\/code><\/pre>\n<\/details>/);
  assert.match(html, /<kbd>Ctrl<\/kbd>\+<kbd>C<\/kbd>, H<sub>2<\/sub>O, x<sup>2<\/sup><br>next\. &lt;details onclick=1&gt;/);
  assert.match(html, /<span class="math" data-math="inline">E = mc\^2<\/span> costs \$5 and \$6, and <span class="math" data-math="inline">a&lt;b<\/span>/);
  assert.match(html, /<div class="math" data-math="display">\\sum_\{i=1\}\^n i<\/div>/);
  assert.match(html, /<div class="math" data-math="display">x\^2<\/div>/);
  assert.match(html, /A claim<sup class="fnref"><a href="#fn-src" id="fnref-src">1<\/a><\/sup> and an unknown\[\^nope\]\./);
  assert.match(html, /<section class="footnotes" aria-label="Footnotes"><ol><li id="fn-src">The <strong>source<\/strong>\./);
  assert.ok(!html.includes('[^src]:'));
  assert.ok(!/<details on|<script|onerror/.test(html));
  assert.equal(markdown('no footnotes[^x]').html, '<p>no footnotes[^x]</p>');
  assert.equal(richHead('<p>plain</p>', 1), '');
  assert.match(richHead(html, 2), /\.\.\/\.\.\/vendor\/katex\/katex\.min\.css.*rich\.js/s);
});

test('translations pair with their page and every page has both languages (website design standard)', async () => {
  const { groupWiki, LOCALES } = await import('./build-live.mjs');
  const pages = groupWiki([
    { name: 'Home', slug: '', title: 'Home', body: '' },
    { name: 'Study', slug: 'study', title: 'Study', body: '' },
    { name: 'Study.zh-CN', slug: 'study-zh-cn', title: '研究', body: '' },
    { name: 'Only.zh-CN', slug: 'only-zh-cn', title: '仅中文', body: '' }
  ]);
  assert.deepEqual(pages.map(p => [p.name, p.slug, p.zh?.title || null]), [['Home', '', null], ['Study', 'study', '研究'], ['Only', 'only', '仅中文']]);
  assert.deepEqual(LOCALES, ['en', 'zh-CN']);
});
