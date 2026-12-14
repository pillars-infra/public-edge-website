#!/usr/bin/env node
// Builds the deployable site in _site/: the reviewed static pages plus "live"
// pages generated from the product repository's GitHub Wiki, Discussions and
// Releases. Runs in GitHub Actions on push, on a schedule and on dispatch, so
// the custom domain serves fresh, crawlable HTML without a server.
//
// No dependencies. Markdown is rendered by the small renderer below, which
// escapes all raw HTML, so Wiki or Discussion content can never inject markup.

import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, relative } from 'node:path';

const ROOT = process.cwd();
const OUT = join(ROOT, process.env.LIVE_OUT || '_site');
let config = {};
const NOW = new Date(process.env.LIVE_NOW || Date.now());
const EXCLUDE = new Set(['.git', '.github', '_site', 'scripts', 'node_modules', 'live.config.json', 'README.md', 'AGENTS.md', 'CLAUDE.md', 'tests']);

// ---------------------------------------------------------------- utilities
export const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const slugify = name => name.toLowerCase().replace(/\.md$/, '').replace(/[^a-z0-9.\-]+/g, '-').replace(/\./g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '');
const anchor = text => text.toLowerCase().replace(/[^\p{L}\p{N}\s-]/gu, '').trim().replace(/\s+/g, '-');

// Drops HTML comments (for example dispatch markers). The result is escaped later
// in every path, so this only keeps hidden markers out of the visible text.
export function stripComments(text) {
  let out = '';
  let index = 0;
  for (;;) {
    const start = text.indexOf('<!--', index);
    if (start < 0) return out + text.slice(index);
    out += text.slice(index, start);
    const end = text.indexOf('-->', start + 4);
    if (end < 0) return out;
    index = end + 3;
  }
}
const isoDate = value => new Date(value).toISOString().slice(0, 10);

function write(path, text) {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, text);
}

// ---------------------------------------------------------------- markdown
function safeUrl(url) {
  const value = url.trim();
  if (/^(https?:|mailto:|#|\/|\.\.?\/)/i.test(value)) return value;
  if (/^[a-z][a-z0-9+.-]*:/i.test(value)) return '#'; // javascript:, data:, ...
  return value; // relative (wiki page names)
}

export function inline(text, link = u => u) {
  const codes = [];
  let s = text.replace(/`([^`]+)`/g, (_, code) => `\u0000${codes.push(code) - 1}\u0000`);
  s = esc(s);
  s = s.replace(/!\[([^\]]*)\]\(([^)\s]+)(?:\s+&quot;[^&]*&quot;)?\)/g, (_, alt, url) => `<img alt="${alt}" src="${esc(link(safeUrl(url.replace(/&amp;/g, '&'))))}" loading="lazy">`);
  s = s.replace(/\[([^\]]+)\]\(([^)\s]+)(?:\s+&quot;[^&]*&quot;)?\)/g, (_, label, url) => {
    const href = link(safeUrl(url.replace(/&amp;/g, '&')));
    const external = /^https?:/i.test(href);
    return `<a href="${esc(href)}"${external ? ' rel="noopener"' : ''}>${label}</a>`;
  });
  s = s.replace(/(^|[\s(])(https?:\/\/[^\s<)]+)/g, (_, pre, url) => `${pre}<a href="${url}" rel="noopener">${url}</a>`);
  s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>').replace(/__([^_]+)__/g, '<strong>$1</strong>');
  s = s.replace(/(^|[^*\w])\*([^*\s][^*]*)\*/g, '$1<em>$2</em>').replace(/(^|[^_\w])_([^_\s][^_]*)_(?!\w)/g, '$1<em>$2</em>');
  s = s.replace(/~~([^~]+)~~/g, '<del>$1</del>');
  return s.replace(/\u0000(\d+)\u0000/g, (_, i) => `<code>${esc(codes[i])}</code>`);
}

const splitRow = row => row.trim().replace(/^\||\|$/g, '').split(/(?<!\\)\|/).map(c => c.trim().replace(/\\\|/g, '|'));

export function markdown(source, link = u => u) {
  const lines = stripComments(source.replace(/\r\n?/g, '\n')).split('\n');
  const out = [];
  const headings = [];
  let i = 0;
  const para = [];
  const flush = () => { if (para.length) { out.push(`<p>${inline(para.join(' '), link)}</p>`); para.length = 0; } };
  while (i < lines.length) {
    const line = lines[i];
    let m;
    if (/^\s*$/.test(line)) { flush(); i++; continue; }
    if ((m = line.match(/^\s*(```+|~~~+)\s*([\w+-]*)/))) {
      flush();
      const fence = m[1];
      const body = [];
      for (i++; i < lines.length && !lines[i].trim().startsWith(fence); i++) body.push(lines[i]);
      i++;
      out.push(`<pre><code${m[2] ? ` class="language-${esc(m[2])}"` : ''}>${esc(body.join('\n'))}</code></pre>`);
      continue;
    }
    if ((m = line.match(/^(#{1,6})\s+(.*?)\s*#*\s*$/))) {
      flush();
      const level = Math.max(2, m[1].length); // the page title is the only h1
      const html = inline(m[2], link);
      const id = anchor(m[2]);
      headings.push({ level, id, text: m[2] });
      out.push(`<h${level} id="${esc(id)}">${html}</h${level}>`);
      i++;
      continue;
    }
    if (/^\s*([-*_])\s*(\1\s*){2,}$/.test(line)) { flush(); out.push('<hr>'); i++; continue; }
    if (line.includes('|') && i + 1 < lines.length && /^\s*\|?\s*:?-+:?\s*(\|\s*:?-+:?\s*)*\|?\s*$/.test(lines[i + 1])) {
      flush();
      const head = splitRow(line);
      const align = splitRow(lines[i + 1]).map(c => (c.startsWith(':') && c.endsWith(':') ? 'center' : c.endsWith(':') ? 'right' : ''));
      const rows = [];
      for (i += 2; i < lines.length && lines[i].includes('|') && lines[i].trim(); i++) rows.push(splitRow(lines[i]));
      const cell = (tag, text, j) => `<${tag}${align[j] ? ` style="text-align:${align[j]}"` : ''}>${inline(text, link)}</${tag}>`;
      out.push(`<div class="table"><table><thead><tr>${head.map((c, j) => cell('th', c, j)).join('')}</tr></thead><tbody>${rows.map(r => `<tr>${r.map((c, j) => cell('td', c, j)).join('')}</tr>`).join('')}</tbody></table></div>`);
      continue;
    }
    if (/^\s*>/.test(line)) {
      flush();
      const body = [];
      for (; i < lines.length && /^\s*>/.test(lines[i]); i++) body.push(lines[i].replace(/^\s*>\s?/, ''));
      out.push(`<blockquote>${markdown(body.join('\n'), link).html}</blockquote>`);
      continue;
    }
    if ((m = line.match(/^(\s*)([-*+]|\d+[.)])\s+/))) {
      flush();
      const ordered = /\d/.test(m[2]);
      const items = [];
      for (; i < lines.length; i++) {
        const item = lines[i].match(/^(\s*)([-*+]|\d+[.)])\s+(.*)$/);
        if (item && item[1].length <= m[1].length + 1) { items.push([item[3]]); continue; }
        if (items.length && /^\s{2,}\S/.test(lines[i])) { items[items.length - 1].push(lines[i]); continue; }
        break;
      }
      const render = parts => {
        const [first, ...rest] = parts;
        const task = first.match(/^\[([ xX])\]\s+(.*)$/);
        const text = task ? `<input type="checkbox" disabled${task[1].trim() ? ' checked' : ''}> ${inline(task[2], link)}` : inline(first, link);
        const nested = rest.length ? markdown(rest.map(r => r.replace(/^\s{2,4}/, '')).join('\n'), link).html : '';
        return `<li>${text}${nested}</li>`;
      };
      out.push(`<${ordered ? 'ol' : 'ul'}>${items.map(render).join('')}</${ordered ? 'ol' : 'ul'}>`);
      continue;
    }
    para.push(line.trim());
    i++;
  }
  flush();
  return { html: out.join('\n'), headings };
}

export function plainExcerpt(source, max = 220) {
  const text = stripComments(source).replace(/```[\s\S]*?```/g, ' ').replace(/!\[[^\]]*\]\([^)]*\)/g, '')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').replace(/(^|\s)[-+#>]+(?=\s)/g, ' ').replace(/[*_`|~#>]+/g, ' ').replace(/\s+/g, ' ').trim();
  return text.length > max ? `${text.slice(0, max - 1).replace(/\s+\S*$/, '')}…` : text;
}

// ---------------------------------------------------------------- sources
async function api(path) {
  if (process.env.LIVE_API === 'gh') {
    return JSON.parse(execFileSync('gh', ['api', path], { encoding: 'utf8', maxBuffer: 32 << 20 }));
  }
  const headers = { Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', 'User-Agent': `${config.product}-site-build` };
  if (process.env.GITHUB_TOKEN) headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  const response = await fetch(`https://api.github.com/${path}`, { headers });
  if (response.status === 404 || response.status === 410) return null;
  if (!response.ok) throw new Error(`GET ${path}: HTTP ${response.status}`);
  return response.json();
}

function loadWiki() {
  const dir = process.env.LIVE_WIKI_DIR || mkdtempSync(join(tmpdir(), 'wiki-'));
  if (!process.env.LIVE_WIKI_DIR) {
    try {
      execFileSync('git', ['clone', '--quiet', '--depth', '1', `https://github.com/${config.repo}.wiki.git`, dir], { stdio: 'pipe', env: { ...process.env, GIT_TERMINAL_PROMPT: '0' } });
    } catch {
      // A Wiki that was never initialised cannot be cloned. Fall back to the
      // reviewed Wiki source kept in the product repository (synced to the Wiki
      // by that repository's wiki-sync workflow).
      try {
        const src = mkdtempSync(join(tmpdir(), 'wiki-src-'));
        execFileSync('git', ['clone', '--quiet', '--depth', '1', '--filter=blob:none', '--sparse', `https://github.com/${config.repo}.git`, src], { stdio: 'pipe', env: { ...process.env, GIT_TERMINAL_PROMPT: '0' } });
        execFileSync('git', ['-C', src, 'sparse-checkout', 'set', config.wikiSource || 'wiki'], { stdio: 'pipe' });
        const fallback = join(src, config.wikiSource || 'wiki');
        if (!existsSync(fallback)) throw new Error('no wiki source directory');
        console.warn(`wiki: ${config.repo} Wiki is not initialised; using ${config.wikiSource || 'wiki'}/ from the repository`);
        return readWikiDir(fallback);
      } catch {
        console.warn(`wiki: ${config.repo} has no Wiki yet; publishing the placeholder page`);
        return [];
      }
    }
  }
  return readWikiDir(dir);
}

function readWikiDir(dir) {
  return readdirSync(dir).filter(f => f.endsWith('.md') && !f.startsWith('_') && f !== 'README.md').map(file => {
    const source = readFileSync(join(dir, file), 'utf8');
    const titleMatch = source.match(/^#\s+(.+)$/m);
    const name = file.replace(/\.md$/, '');
    const body = titleMatch && source.trimStart().startsWith('#') ? source.replace(/^\s*#\s+.+\n?/, '') : source;
    return { name, slug: name === 'Home' ? '' : slugify(name), title: titleMatch ? titleMatch[1].trim() : name.replace(/-/g, ' '), body, source,
      lang: /\.zh-CN$/i.test(name) || /[\u4e00-\u9fff]/.test(titleMatch?.[1] || '') ? 'zh-CN' : 'en' };
  });
}

async function loadDiscussions() {
  const items = await api(`repos/${config.repo}/discussions?per_page=50&sort=updated&direction=desc`).catch(error => {
    console.warn(`discussions: ${error.message}`);
    return null;
  });
  const allow = new Set((config.discussions?.categories || []).map(c => c.toLowerCase()));
  const markers = config.discussions?.excludeMarkers || [];
  return (items || []).filter(d => !d.locked && allow.has(String(d.category?.name || '').toLowerCase())
    && !markers.some(marker => String(d.body || '').includes(marker))).slice(0, config.discussions?.limit || 12);
}

async function loadReleases() {
  const items = await api(`repos/${config.repo}/releases?per_page=20`).catch(error => {
    console.warn(`releases: ${error.message}`);
    return null;
  });
  return (items || []).filter(r => !r.draft).slice(0, config.releases?.limit || 6);
}

// ---------------------------------------------------------------- pages
function page({ depth, path, title, description, body, lang = 'en', type = 'WebPage', extraHead = '' }) {
  const p = depth ? '../'.repeat(depth) : './';
  const url = `https://${config.domain}/${path}`;
  const nav = config.nav.map(item => ({ label: item.label, href: /^https?:/.test(item.href) ? item.href : `${p}${item.href}` }));
  const languages = [{ label: 'English', value: 'en', href: `${p}${config.home.en}` }, { label: '简体中文', value: 'zh-CN', href: `${p}${config.home['zh-CN']}` }];
  const ld = { '@context': 'https://schema.org', '@type': type, name: title, description, url, inLanguage: lang,
    isPartOf: { '@type': 'WebSite', name: config.brand, url: `https://${config.domain}/` },
    about: { '@type': 'SoftwareSourceCode', name: config.brand, codeRepository: `https://github.com/${config.repo}`, license: config.license } };
  return `<!DOCTYPE html>
<html data-site="${esc(config.product)}" data-theme="dark" data-theme-lock="dark" lang="${lang}">
<head>
<meta charset="utf-8"/>
<meta content="width=device-width, initial-scale=1" name="viewport"/>
<title>${esc(title)} — ${esc(config.brand)}</title>
<meta content="${esc(description)}" name="description"/>
<meta content="#000000" name="theme-color"/>
<meta content="${esc(config.brand)}" property="og:site_name"/>
<meta content="website" property="og:type"/>
<meta content="${esc(title)} — ${esc(config.brand)}" property="og:title"/>
<meta content="${esc(description)}" property="og:description"/>
<meta content="${esc(url)}" property="og:url"/>
<meta content="summary" name="twitter:card"/>
<link href="${esc(url)}" rel="canonical"/>
<link href="https://${config.domain}/sitemap.xml" rel="sitemap" title="Sitemap" type="application/xml"/>
<link href="${p}mark.svg" rel="icon" type="image/svg+xml"/>
<link href="${p}stage.css?v=${config.assetVersion}" rel="stylesheet"/><link href="${p}styles.css?v=${config.assetVersion}" rel="stylesheet"/><link href="${p}live.css?v=${config.assetVersion}" rel="stylesheet"/>
<link href="https://brand-assets.re8ch.com/dist/current/re8ch-navigator.css" rel="stylesheet"/>
<link href="https://brand-assets.re8ch.com/dist/current/re8ch-footer.css" rel="stylesheet"/>
<script src="${p}boot.js?v=${config.assetVersion}"></script>
<script defer="" src="https://brand-assets.re8ch.com/dist/current/re8ch-navigator.js"></script>
<script defer="" src="https://brand-assets.re8ch.com/dist/current/re8ch-footer.js"></script>
<script defer="" src="${p}site.js?v=${config.assetVersion}"></script>
<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>
${extraHead}</head>
<body class="stage live">
<div class="shell">
<re8ch-navigator brand="${esc(config.brand)}" extra-actions="[]" home-href="${esc(`${p}${config.home.en}`)}" language-mode="available" language-options='${esc(JSON.stringify(languages))}' links='${esc(JSON.stringify(nav))}' locale="en" product="${esc(config.product)}" theme="dark"></re8ch-navigator>
<main class="live-main">
${body}
</main>
<re8ch-footer brand-logo="https://brand-assets.re8ch.com/SVG/logo.svg" language-mode="available" language-options='${esc(JSON.stringify(languages))}' locale="en" theme="dark"></re8ch-footer>
</div>
</body>
</html>
`;
}

const stamp = () => `<p class="live-stamp">Rebuilt from GitHub <time datetime="${NOW.toISOString()}">${NOW.toISOString().replace('T', ' ').slice(0, 16)} UTC</time></p>`;

function wikiLinker(pages, depth) {
  const p = '../'.repeat(depth);
  const known = new Map(pages.map(pg => [pg.name.toLowerCase(), pg]));
  const wikiBase = new RegExp(`^https://github\\.com/${config.repo.replace('/', '\\/')}/wiki/?`, 'i');
  return url => {
    const local = url.replace(wikiBase, '');
    const [name, hash] = local.split('#');
    if (url !== local || (!/^[a-z]+:|^[#/.]/i.test(url))) {
      const target = known.get(decodeURIComponent(name || 'Home').toLowerCase());
      if (target) return `${p}${config.paths.wiki}${target.slug ? `${target.slug}/` : ''}${hash ? `#${hash}` : ''}`;
      if (url === local) return `https://github.com/${config.repo}/blob/main/${url}`; // repo-relative file
    }
    return url;
  };
}

function buildWiki(pages) {
  const base = config.paths.wiki;
  const urls = [];
  if (pages.length && !pages.some(pg => pg.slug === '')) {
    pages = [{ name: 'Home', slug: '', title: `${config.brand} Wiki`, lang: 'en',
      body: pages.map(pg => `- [${pg.title}](${pg.name})`).join('\n') }, ...pages];
  }
  const sorted = [...pages].sort((a, b) => (a.slug === '' ? -1 : b.slug === '' ? 1 : a.title.localeCompare(b.title)));
  const sidebar = depth => `<nav class="live-side" aria-label="Wiki pages"><strong>Wiki</strong><ul>${sorted.map(pg => `<li><a href="${'../'.repeat(depth)}${base}${pg.slug ? `${pg.slug}/` : ''}">${esc(pg.title)}</a></li>`).join('')}</ul><a class="more" href="https://github.com/${config.repo}/wiki" rel="noopener">Open on GitHub</a></nav>`;
  if (!pages.length) {
    write(join(OUT, base, 'index.html'), page({ depth: 1, path: base, title: 'Wiki', description: `${config.brand} documentation.`,
      body: `<header class="live-head"><p class="eyebrow">${esc(config.brand)} Wiki</p><h1>Documentation</h1><p class="lede">The Wiki is being prepared. Until then, the repository documentation is the reference.</p><div class="ctas"><a class="pill" href="https://github.com/${config.repo}#readme" rel="noopener">Read the README</a></div></header>` }));
    return [`${base}`];
  }
  for (const pg of sorted) {
    const depth = pg.slug ? 2 : 1;
    const path = `${base}${pg.slug ? `${pg.slug}/` : ''}`;
    const { html, headings } = markdown(pg.body, wikiLinker(pages, depth));
    const toc = headings.filter(h => h.level === 2);
    const description = plainExcerpt(pg.body, 155) || `${pg.title} — ${config.brand} documentation.`;
    const body = `<div class="live-grid">
${sidebar(depth)}
<article class="live-doc" lang="${pg.lang}">
<p class="eyebrow">${esc(config.brand)} Wiki</p>
<h1>${esc(pg.title)}</h1>
${toc.length > 2 ? `<nav class="live-toc" aria-label="On this page"><ul>${toc.map(h => `<li><a href="#${esc(h.id)}">${inline(h.text)}</a></li>`).join('')}</ul></nav>` : ''}
${html}
<footer class="live-doc-foot"><a class="more" href="https://github.com/${config.repo}/wiki/${encodeURIComponent(pg.name)}" rel="noopener">View or discuss this page on GitHub</a>${stamp()}</footer>
</article>
</div>`;
    write(join(OUT, path, 'index.html'), page({ depth, path, title: pg.title, description, body, lang: pg.lang, type: 'TechArticle' }));
    urls.push(path);
  }
  return urls;
}

function buildCommunity(discussions, releases) {
  const base = config.paths.community;
  const newUrl = `https://github.com/${config.repo}/discussions`;
  const cards = discussions.map(d => `<li class="live-card">
<a href="${esc(d.html_url)}" rel="noopener"><strong>${esc(d.title)}</strong></a>
<p>${esc(plainExcerpt(d.body || ''))}</p>
<small><span class="tag">${esc(d.category?.emoji ? '' : '')}${esc(d.category?.name || '')}</span> · ${esc(d.user?.login || '')} · <time datetime="${esc(d.updated_at)}">${isoDate(d.updated_at)}</time> · ${Number(d.comments || 0)} comments${d.answer_html_url ? ' · answered' : ''}</small>
</li>`).join('');
  const rel = releases.map(r => `<li class="live-card">
<a href="${esc(r.html_url)}" rel="noopener"><strong>${esc(r.name || r.tag_name)}</strong></a>
<small><code>${esc(r.tag_name)}</code> · <time datetime="${esc(r.published_at)}">${isoDate(r.published_at || r.created_at)}</time>${r.prerelease ? ' · pre-release' : ''}</small>
${r.body ? `<p>${esc(plainExcerpt(r.body, 180))}</p>` : ''}
</li>`).join('');
  const body = `<header class="live-head">
<p class="eyebrow">${esc(config.brand)} community</p>
<h1>Discussions and releases</h1>
<p class="lede">Questions, ideas and announcements from GitHub Discussions, and the latest signed releases. This page is rebuilt from GitHub several times a day.</p>
<div class="ctas"><a class="pill" href="${newUrl}/new/choose" rel="noopener">Start a discussion</a><a class="more" href="${newUrl}" rel="noopener">All discussions</a></div>
</header>
<section class="chapter"><h2>Discussions</h2>
${cards ? `<ul class="live-list">${cards}</ul>` : `<p class="live-empty">No public discussions yet. Ask a question or share how you run ${esc(config.brand)} in <a href="${newUrl}" rel="noopener">GitHub Discussions</a>.</p>`}
</section>
<section class="chapter"><h2>Releases</h2>
${rel ? `<ul class="live-list">${rel}</ul>` : '<p class="live-empty">No releases published yet.</p>'}
<div class="ctas"><a class="more" href="https://github.com/${config.repo}/releases" rel="noopener">All releases</a></div>
</section>
${stamp()}`;
  write(join(OUT, base, 'index.html'), page({ depth: 1, path: base, title: 'Community', description: `${config.brand} discussions, questions and releases from GitHub.`, body, type: 'CollectionPage' }));
  return [base];
}

function sitemap(paths) {
  const entries = [...new Set(paths)].map(path => {
    const alt = (config.alternates || {})[path];
    const links = alt ? Object.entries(alt).map(([lang, href]) => `\n    <xhtml:link rel="alternate" hreflang="${lang}" href="https://${config.domain}/${href}"/>`).join('') : '';
    return `  <url>\n    <loc>https://${config.domain}/${path}</loc>\n    <lastmod>${isoDate(NOW)}</lastmod>${links}\n  </url>`;
  });
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${entries.join('\n')}\n</urlset>\n`;
}

async function main() {
  config = JSON.parse(readFileSync(join(ROOT, 'live.config.json'), 'utf8'));
  rmSync(OUT, { recursive: true, force: true });
  mkdirSync(OUT, { recursive: true });
  for (const entry of readdirSync(ROOT)) {
    if (!EXCLUDE.has(entry)) cpSync(join(ROOT, entry), join(OUT, entry), { recursive: true });
  }
  const [wiki, discussions, releases] = [loadWiki(), await loadDiscussions(), await loadReleases()];
  const urls = [...config.staticPaths, ...buildWiki(wiki), ...buildCommunity(discussions, releases)];
  write(join(OUT, 'sitemap.xml'), sitemap(urls));
  write(join(OUT, 'robots.txt'), `User-agent: *\nAllow: /\n\nSitemap: https://${config.domain}/sitemap.xml\n`);
  write(join(OUT, 'CNAME'), `${config.domain}\n`);
  write(join(OUT, 'live.json'), `${JSON.stringify({ generatedAt: NOW.toISOString(), repo: config.repo,
    wiki: wiki.map(pg => ({ title: pg.title, path: `${config.paths.wiki}${pg.slug ? `${pg.slug}/` : ''}` })),
    discussions: discussions.length, releases: releases.map(r => r.tag_name) }, null, 2)}\n`);
  console.log(`built ${relative(ROOT, OUT)}: ${wiki.length} wiki pages, ${discussions.length} discussions, ${releases.length} releases, ${urls.length} sitemap URLs`);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch(error => { console.error(error); process.exit(1); });
}
