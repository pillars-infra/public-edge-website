#!/usr/bin/env node
// Builds the deployable site in _site/: the reviewed static pages plus "live"
// pages generated from the product repository's GitHub Wiki, Discussions and
// Releases. Runs in GitHub Actions on push, on a schedule and on dispatch, so
// the custom domain serves fresh, crawlable HTML without a server.
//
// No runtime dependencies. Markdown is rendered by the small renderer below,
// which escapes all raw HTML except a fixed list of attribute-free tags GitHub
// also allows (details, summary, kbd, sub, sup, br), so Wiki or Discussion
// content can never inject markup. GitHub-only blocks follow the Wiki design
// standard: Mermaid and math stay as escaped text in the HTML (readable without
// JavaScript) and are drawn in the browser by self-hosted, pinned libraries.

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

const ALLOWED_INLINE = /&lt;(\/?)(kbd|sub|sup)&gt;|&lt;br\s*\/?&gt;/g;
let footnotes = null; // { order: [], defs: Map } while a top-level page renders

export function inline(text, link = u => u) {
  const codes = [];
  const maths = [];
  let s = text.replace(/\$`([^`]+)`\$/g, (_, tex) => `\u0001${maths.push(tex) - 1}\u0001`);
  s = s.replace(/`([^`]+)`/g, (_, code) => `\u0000${codes.push(code) - 1}\u0000`);
  s = s.replace(/(^|[^\\$\w])\$(?=[^\s$])([^$\n]*?[^\s\\$])\$(?![\w$])/g, (_, pre, tex) => `${pre}\u0001${maths.push(tex) - 1}\u0001`);
  s = esc(s);
  s = s.replace(ALLOWED_INLINE, (tag, close, name) => (name ? `<${close}${name}>` : '<br>'));
  s = s.replace(/\[\^([^\]\s]+)\]/g, (ref, id) => {
    if (!footnotes?.defs.has(id)) return ref;
    if (!footnotes.order.includes(id)) footnotes.order.push(id);
    const n = footnotes.order.indexOf(id) + 1;
    return `<sup class="fnref"><a href="#fn-${esc(id)}" id="fnref-${esc(id)}">${n}</a></sup>`;
  });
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
  s = s.replace(/\u0001(\d+)\u0001/g, (_, i) => `<span class="math" data-math="inline">${esc(maths[i])}</span>`);
  return s.replace(/\u0000(\d+)\u0000/g, (_, i) => `<code>${esc(codes[i])}</code>`);
}

const ALERTS = { NOTE: 'Note', TIP: 'Tip', IMPORTANT: 'Important', WARNING: 'Warning', CAUTION: 'Caution' };

const splitRow = row => row.trim().replace(/^\||\|$/g, '').split(/(?<!\\)\|/).map(c => c.trim().replace(/\\\|/g, '|'));

export function markdown(source, link = u => u) {
  let lines = stripComments(source.replace(/\r\n?/g, '\n')).split('\n');
  const top = footnotes === null;
  if (top) {
    footnotes = { order: [], defs: new Map() };
    const kept = [];
    let inFence = false;
    for (const line of lines) {
      if (/^\s*(```|~~~)/.test(line)) inFence = !inFence;
      const def = !inFence && line.match(/^\[\^([^\]\s]+)\]:\s*(.*)$/);
      if (def) footnotes.defs.set(def[1], def[2]);
      else kept.push(line);
    }
    lines = kept;
  }
  try {
    return render(lines, link, top);
  } finally {
    if (top) footnotes = null;
  }
}

function render(lines, link, top) {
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
      const lang = m[2].toLowerCase();
      if (lang === 'mermaid') out.push(`<pre class="mermaid" data-diagram="mermaid">${esc(body.join('\n'))}</pre>`);
      else if (lang === 'math') out.push(`<div class="math" data-math="display">${esc(body.join('\n'))}</div>`);
      else out.push(`<pre><code${m[2] ? ` class="language-${esc(m[2])}"` : ''}>${esc(body.join('\n'))}</code></pre>`);
      continue;
    }
    if (/^\s*\$\$/.test(line)) {
      flush();
      const first = line.trim().slice(2);
      const body = [];
      if (first.endsWith('$$') && first.length > 2) { body.push(first.slice(0, -2)); i++; }
      else {
        if (first) body.push(first);
        for (i++; i < lines.length && !lines[i].trim().endsWith('$$'); i++) body.push(lines[i]);
        if (i < lines.length) { const last = lines[i].trim().slice(0, -2); if (last) body.push(last); }
        i++;
      }
      out.push(`<div class="math" data-math="display">${esc(body.join('\n'))}</div>`);
      continue;
    }
    if ((m = line.match(/^\s*<(\/?)details( open)?>\s*$/))) { flush(); out.push(`<${m[1]}details${m[2] && !m[1] ? ' open' : ''}>`); i++; continue; }
    if ((m = line.match(/^\s*<summary>(.*)<\/summary>\s*$/))) { flush(); out.push(`<summary>${inline(m[1], link)}</summary>`); i++; continue; }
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
      const alert = body[0].match(/^\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION)\]\s*$/i);
      if (alert) {
        const kind = alert[1].toUpperCase();
        out.push(`<div class="alert alert-${kind.toLowerCase()}" role="note"><p class="alert-title">${ALERTS[kind]}</p>${markdown(body.slice(1).join('\n'), link).html}</div>`);
      } else out.push(`<blockquote>${markdown(body.join('\n'), link).html}</blockquote>`);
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
  if (top && footnotes.order.length) {
    const items = footnotes.order.map(id => `<li id="fn-${esc(id)}">${inline(footnotes.defs.get(id), link)} <a class="fnback" href="#fnref-${esc(id)}" aria-label="Back to reference">↩</a></li>`);
    out.push(`<section class="footnotes" aria-label="Footnotes"><ol>${items.join('')}</ol></section>`);
  }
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

// ---------------------------------------------------------------- i18n
// Every generated page exists in each site language (website design standard).
// The chrome follows the page language; Wiki text keeps its own `lang`.
export const LOCALES = ['en', 'zh-CN'];
const prefix = lang => (lang === 'en' ? '' : `${lang}/`);
const COPY = {
  en: {
    wiki: 'Wiki', docs: 'Documentation', openOnGitHub: 'Open on GitHub', pages: 'Wiki pages', onThisPage: 'On this page',
    viewOnGitHub: 'View or discuss this page on GitHub', rebuilt: 'Rebuilt from GitHub', untranslated: '',
    preparing: 'The Wiki is being prepared. Until then, the repository documentation is the reference.', readme: 'Read the README',
    community: 'community', communityTitle: 'Community', discussionsAndReleases: 'Discussions and releases',
    communityLede: 'Questions, ideas and announcements from GitHub Discussions, and the latest signed releases. This page is rebuilt from GitHub several times a day.',
    start: 'Start a discussion', all: 'All discussions', discussions: 'Discussions', releases: 'Releases', allReleases: 'All releases',
    comments: 'comments', answered: 'answered', prerelease: 'pre-release', noReleases: 'No releases published yet.',
    noDiscussions: brand => `No public discussions yet. Ask a question or share how you run ${brand} in`,
    communityDescription: brand => `${brand} discussions, questions and releases from GitHub.`, docsDescription: brand => `${brand} documentation.`,
    nav: {}
  },
  'zh-CN': {
    wiki: 'Wiki', docs: '文档', openOnGitHub: '在 GitHub 上打开', pages: 'Wiki 页面', onThisPage: '本页内容',
    viewOnGitHub: '在 GitHub 上查看或讨论本页', rebuilt: '从 GitHub 重新生成于', untranslated: '本页暂无中文版，以下为英文原文。',
    preparing: 'Wiki 正在准备中。在此之前，请以仓库文档为准。', readme: '阅读 README',
    community: '社区', communityTitle: '社区', discussionsAndReleases: '讨论与发布',
    communityLede: '来自 GitHub Discussions 的问题、想法和公告，以及最新的签名发布。本页每天从 GitHub 重新生成数次。',
    start: '发起讨论', all: '全部讨论', discussions: '讨论', releases: '发布', allReleases: '全部发布',
    comments: '条评论', answered: '已解答', prerelease: '预发布', noReleases: '尚未发布任何版本。',
    noDiscussions: brand => `还没有公开讨论。欢迎在 GitHub Discussions 提问或分享你如何运行 ${brand}：`,
    communityDescription: brand => `${brand} 在 GitHub 上的讨论、问答与发布。`, docsDescription: brand => `${brand} 文档。`,
    nav: { Overview: '概览', Wiki: 'Wiki', Community: '社区', GitHub: 'GitHub', Snapshot: '快照' }
  }
};
const t = lang => COPY[lang] || COPY.en;

// ---------------------------------------------------------------- pages
// `alternates` maps each locale to this page's path in that locale.
function page({ depth, path, title, description, body, lang = 'en', type = 'WebPage', extraHead = '', alternates = null }) {
  const p = depth ? '../'.repeat(depth) : './';
  const url = `https://${config.domain}/${path}`;
  const homeOf = l => (l === 'en' ? config.home.en : config.home['zh-CN']);
  const localHref = href => {
    if (/^https?:/.test(href)) return href;
    const pair = (config.alternates || {})[href];
    if (pair && pair[lang] !== undefined) return `${p}${pair[lang]}`;
    if (lang === 'en' || !href || Object.values(config.home).includes(href) || config.staticPaths.includes(href)) return `${p}${href || homeOf(lang)}`;
    return `${p}${prefix(lang)}${href}`;
  };
  const nav = config.nav.map(item => ({ label: t(lang).nav[item.label] || item.label,
    href: item.label === 'Overview' || item.href === config.home.en ? `${p}${homeOf(lang)}` : localHref(item.href) }));
  const alt = alternates || { en: config.home.en, 'zh-CN': config.home['zh-CN'] };
  const languages = [{ label: 'English', value: 'en', href: `${p}${alt.en}` }, { label: '简体中文', value: 'zh-CN', href: `${p}${alt['zh-CN']}` }];
  languages.push(...introductions.map(([value,label]) => ({ value, label, href: '/' + value + '/' })));
  // Keep the language picker complete, but only advertise actual translations to crawlers.
  const hreflang = alternates ? [...LOCALES.map(l => [l, alternates[l]]), ['x-default', alternates.en]]
    .map(([l, href]) => `<link href="https://${config.domain}/${href}" hreflang="${l}" rel="alternate"/>`).join('\n') + '\n' : '';
  const ld = { '@context': 'https://schema.org', '@type': type, name: title, description, url, inLanguage: lang,
    isPartOf: { '@type': 'WebSite', name: config.brand, url: `https://${config.domain}/` },
    about: { '@type': 'SoftwareSourceCode', name: config.brand, codeRepository: `https://github.com/${config.repo}`, license: config.license } };
  return `<!DOCTYPE html>
<html data-site="${esc(config.product)}" data-theme="dark" lang="${lang}">
<head>
<meta charset="utf-8"/>
<meta content="width=device-width, initial-scale=1" name="viewport"/>
<title>${esc(title)} — ${esc(config.brand)}</title>
<meta content="${esc(description)}" name="description"/>
<meta content="light dark" name="color-scheme"/>
<meta content="#ffffff" media="(prefers-color-scheme: light)" name="theme-color"/>
<meta content="#000000" media="(prefers-color-scheme: dark)" name="theme-color"/>
<meta content="${esc(config.brand)}" property="og:site_name"/>
<meta content="website" property="og:type"/>
<meta content="${esc(title)} — ${esc(config.brand)}" property="og:title"/>
<meta content="${esc(description)}" property="og:description"/>
<meta content="${esc(url)}" property="og:url"/>
<meta content="${lang === 'en' ? 'en_US' : 'zh_CN'}" property="og:locale"/>
<meta content="summary" name="twitter:card"/>
<link href="${esc(url)}" rel="canonical"/>
${hreflang}<link href="https://${config.domain}/sitemap.xml" rel="sitemap" title="Sitemap" type="application/xml"/>
<link href="https://brand-assets.re8ch.com/PRODUCTS/public-edge/SVG/icon-light.svg" rel="icon" type="image/svg+xml"/>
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
<re8ch-navigator brand="${esc(config.brand)}" extra-actions="[]" home-href="${esc(`${p}${homeOf(lang)}`)}" language-mode="available" language-options='${esc(JSON.stringify(languages))}' links='${esc(JSON.stringify(nav))}' locale="${lang}" product="${esc(config.product)}" theme="dark"></re8ch-navigator>
<main class="live-main">
${body}
</main>
<re8ch-footer active-product="public-edge" brand-logo="https://brand-assets.re8ch.com/SVG/logo.svg" language-mode="available" language-options='${esc(JSON.stringify(languages))}' locale="${lang}" theme="dark"></re8ch-footer>
</div>
</body>
</html>
`;
}

const stamp = lang => `<p class="live-stamp">${t(lang).rebuilt} <time datetime="${NOW.toISOString()}">${NOW.toISOString().replace('T', ' ').slice(0, 16)} UTC</time></p>`;

function wikiLinker(pages, depth, lang = 'en') {
  const p = '../'.repeat(depth);
  const known = new Map(pages.map(pg => [pg.name.toLowerCase(), pg]));
  const wikiBase = new RegExp(`^https://github\\.com/${config.repo.replace('/', '\\/')}/wiki/?`, 'i');
  return url => {
    const local = url.replace(wikiBase, '');
    const [name, hash] = local.split('#');
    if (url !== local || (!/^[a-z]+:|^[#/.]/i.test(url))) {
      const target = known.get(decodeURIComponent(name || 'Home').toLowerCase().replace(/\.zh-cn$/, ''));
      if (target) return `${p}${prefix(lang)}${config.paths.wiki}${target.slug ? `${target.slug}/` : ''}${hash ? `#${hash}` : ''}`;
      if (url === local) return `https://github.com/${config.repo}/blob/main/${url}`; // repo-relative file
    }
    return url;
  };
}

// Pages with diagrams or maths load the self-hosted renderers (see vendor()).
export function richHead(html, depth) {
  const p = '../'.repeat(depth);
  const math = html.includes('class="math"');
  if (!math && !html.includes('class="mermaid"')) return '';
  return `${math ? `<link href="${p}vendor/katex/katex.min.css" rel="stylesheet"/>\n` : ''}<script defer="" src="${p}rich.js?v=${config.assetVersion}" type="module"></script>\n`;
}

// `Page.zh-CN.md` is the Simplified Chinese copy of `Page.md`, not a page of its own.
export function groupWiki(pages) {
  const translations = new Map(pages.filter(pg => /\.zh-CN$/i.test(pg.name)).map(pg => [pg.name.replace(/\.zh-CN$/i, '').toLowerCase(), pg]));
  const base = pages.filter(pg => !/\.zh-CN$/i.test(pg.name)).map(pg => ({ ...pg, zh: translations.get(pg.name.toLowerCase()) || null }));
  for (const [name, pg] of translations) {
    if (!base.some(b => b.name.toLowerCase() === name)) base.push({ ...pg, name: pg.name.replace(/\.zh-CN$/i, ''), slug: slugify(pg.name.replace(/\.zh-CN$/i, '')), zh: pg });
  }
  return base;
}

function buildWiki(rawPages) {
  const base = config.paths.wiki;
  const urls = [];
  let pages = groupWiki(rawPages);
  if (pages.length && !pages.some(pg => pg.slug === '')) {
    pages = [{ name: 'Home', slug: '', title: `${config.brand} Wiki`, lang: 'en', zh: null,
      body: pages.map(pg => `- [${pg.title}](${pg.name})`).join('\n') }, ...pages];
  }
  const sorted = [...pages].sort((a, b) => (a.slug === '' ? -1 : b.slug === '' ? 1 : a.title.localeCompare(b.title)));
  const rel = (lang, pg) => `${prefix(lang)}${base}${pg.slug ? `${pg.slug}/` : ''}`;
  for (const lang of LOCALES) {
    const c = t(lang);
    const sidebar = depth => `<nav class="live-side" aria-label="${esc(c.pages)}"><strong>${c.wiki}</strong><ul>${sorted.map(pg => `<li><a href="${'../'.repeat(depth)}${rel(lang, pg)}">${esc(lang === 'en' ? pg.title : (pg.zh?.title || pg.title))}</a></li>`).join('')}</ul><a class="more" href="https://github.com/${config.repo}/wiki" rel="noopener">${c.openOnGitHub}</a></nav>`;
    if (!pages.length) {
      const path = `${prefix(lang)}${base}`;
      write(join(OUT, path, 'index.html'), page({ depth: path.split('/').length - 1, path, title: c.wiki, description: c.docsDescription(config.brand), lang,
        alternates: { en: base, 'zh-CN': `zh-CN/${base}` },
        body: `<header class="live-head"><p class="eyebrow">${esc(config.brand)} Wiki</p><h1>${c.docs}</h1><p class="lede">${c.preparing}</p><div class="ctas"><a class="pill" href="https://github.com/${config.repo}#readme" rel="noopener">${c.readme}</a></div></header>` }));
      urls.push(path);
      continue;
    }
    for (const pg of sorted) {
      const path = rel(lang, pg);
      const depth = path.split('/').length - 1;
      const source = lang === 'zh-CN' && pg.zh ? pg.zh : pg;
      const contentLang = lang === 'zh-CN' && pg.zh ? 'zh-CN' : (source.lang || 'en');
      const { html, headings } = markdown(source.body, wikiLinker(rawPages, depth, lang));
      const toc = headings.filter(h => h.level === 2);
      const description = plainExcerpt(source.body, 155) || `${source.title} — ${c.docsDescription(config.brand)}`;
      const notice = lang !== 'en' && contentLang === 'en' && c.untranslated ? `<p class="live-note">${c.untranslated}</p>` : '';
      const body = `<div class="live-grid">
${sidebar(depth)}
<article class="live-doc" lang="${contentLang}">
<p class="eyebrow">${esc(config.brand)} Wiki</p>
${notice}<h1>${esc(source.title)}</h1>
${toc.length > 2 ? `<nav class="live-toc" aria-label="${esc(c.onThisPage)}"><ul>${toc.map(h => `<li><a href="#${esc(h.id)}">${inline(h.text)}</a></li>`).join('')}</ul></nav>` : ''}
${html}
<footer class="live-doc-foot"><a class="more" href="https://github.com/${config.repo}/wiki/${encodeURIComponent(source.name)}" rel="noopener">${c.viewOnGitHub}</a>${stamp(lang)}</footer>
</article>
</div>`;
      write(join(OUT, path, 'index.html'), page({ depth, path, title: source.title, description, body, lang, type: 'TechArticle',
        extraHead: richHead(html, depth), alternates: { en: rel('en', pg), 'zh-CN': rel('zh-CN', pg) } }));
      urls.push(path);
    }
  }
  // Earlier builds published translations under their own slug; keep those URLs working.
  for (const pg of pages.filter(p => p.zh && p.zh.name !== p.name)) {
    const old = `${base}${slugify(pg.zh.name)}/`;
    const target = `https://${config.domain}/${rel('zh-CN', pg)}`;
    write(join(OUT, old, 'index.html'), `<!DOCTYPE html><html lang="zh-CN"><head><meta charset="utf-8"/><meta content="0; url=${target}" http-equiv="refresh"/><link href="${target}" rel="canonical"/><meta content="noindex" name="robots"/><title>${esc(pg.zh.title)}</title></head><body><p><a href="${target}">${esc(pg.zh.title)}</a></p></body></html>\n`);
  }
  return urls;
}

function buildCommunity(discussions, releases) {
  const base = config.paths.community;
  const newUrl = `https://github.com/${config.repo}/discussions`;
  const urls = [];
  for (const lang of LOCALES) {
    const c = t(lang);
    const cards = discussions.map(d => `<li class="live-card">
<a href="${esc(d.html_url)}" rel="noopener"><strong>${esc(d.title)}</strong></a>
<p>${esc(plainExcerpt(d.body || ''))}</p>
<small><span class="tag">${esc(d.category?.name || '')}</span> · ${esc(d.user?.login || '')} · <time datetime="${esc(d.updated_at)}">${isoDate(d.updated_at)}</time> · ${Number(d.comments || 0)} ${c.comments}${d.answer_html_url ? ` · ${c.answered}` : ''}</small>
</li>`).join('');
    const rel = releases.map(r => `<li class="live-card">
<a href="${esc(r.html_url)}" rel="noopener"><strong>${esc(r.name || r.tag_name)}</strong></a>
<small><code>${esc(r.tag_name)}</code> · <time datetime="${esc(r.published_at)}">${isoDate(r.published_at || r.created_at)}</time>${r.prerelease ? ` · ${c.prerelease}` : ''}</small>
${r.body ? `<p>${esc(plainExcerpt(r.body, 180))}</p>` : ''}
</li>`).join('');
    const body = `<header class="live-head">
<p class="eyebrow">${esc(config.brand)} ${c.community}</p>
<h1>${c.discussionsAndReleases}</h1>
<p class="lede">${c.communityLede}</p>
<div class="ctas"><a class="pill" href="${newUrl}/new/choose" rel="noopener">${c.start}</a><a class="more" href="${newUrl}" rel="noopener">${c.all}</a></div>
</header>
<section class="chapter"><h2>${c.discussions}</h2>
${cards ? `<ul class="live-list">${cards}</ul>` : `<p class="live-empty">${esc(c.noDiscussions(config.brand))} <a href="${newUrl}" rel="noopener">GitHub Discussions</a>.</p>`}
</section>
<section class="chapter"><h2>${c.releases}</h2>
${rel ? `<ul class="live-list">${rel}</ul>` : `<p class="live-empty">${c.noReleases}</p>`}
<div class="ctas"><a class="more" href="https://github.com/${config.repo}/releases" rel="noopener">${c.allReleases}</a></div>
</section>
${stamp(lang)}`;
    const path = `${prefix(lang)}${base}`;
    write(join(OUT, path, 'index.html'), page({ depth: path.split('/').length - 1, path, title: c.communityTitle, description: c.communityDescription(config.brand),
      body, lang, type: 'CollectionPage', alternates: { en: base, 'zh-CN': `zh-CN/${base}` } }));
    urls.push(path);
  }
  return urls;
}

// Pairs every URL with its translations: `x/` <-> `zh-CN/x/`, plus configured static pairs.
export function alternatesFor(path) {
  const homes = { ...config.home, ...Object.fromEntries(introductions.map(([lang]) => [lang,lang + '/'])) };
  if (Object.values(homes).includes(path)) return {...homes, 'x-default': config.home.en};
  const configured = (config.alternates || {})[path];
  if (configured) return configured;
  for (const home of Object.values(config.home)) if (path === home) return null;
  if (path.startsWith('zh-CN/')) { const en = path.slice(6); return { en, 'zh-CN': path, 'x-default': en }; }
  if (config.staticPaths.includes(path)) return null;
  return { en: path, 'zh-CN': `zh-CN/${path}`, 'x-default': path };
}

function sitemap(paths) {
  const entries = [...new Set(paths)].map(path => {
    const alt = alternatesFor(path);
    const links = alt ? Object.entries(alt).map(([lang, href]) => `\n    <xhtml:link rel="alternate" hreflang="${lang}" href="https://${config.domain}/${href}"/>`).join('') : '';
    return `  <url>\n    <loc>https://${config.domain}/${path}</loc>\n    <lastmod>${isoDate(NOW)}</lastmod>${links}\n  </url>`;
  });
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${entries.join('\n')}\n</urlset>\n`;
}

// llms.txt (https://llmstxt.org): a Markdown map of the site for AI agents.
function llms(wiki) {
  const home = readFileSync(join(ROOT, config.home.en || '', 'index.html'), 'utf8');
  const summary = home.match(/<meta content="([^"]*)" name="description"\/>/)?.[1] || config.brand;
  const site = `https://${config.domain}/`;
  const docs = groupWiki(wiki).sort((a, b) => (a.slug === "" ? -1 : b.slug === "" ? 1 : 0)).map(pg => `- [${pg.title}](${site}${config.paths.wiki}${pg.slug ? `${pg.slug}/` : ''}): ${plainExcerpt(pg.body, 140)}`);
  return `# ${config.brand}\n\n> ${summary.replace(/&amp;/g, '&')}\n\nEnglish pages are at ${site}${config.home.en}; Simplified Chinese pages are under ${site}zh-CN/.\n\n## Documentation\n\n${docs.join('\n') || `- [Wiki](${site}${config.paths.wiki})`}\n\n## Community and source\n\n- [Community](${site}${config.paths.community}): GitHub Discussions and releases\n- [Source code](https://github.com/${config.repo}): repository, issues and releases\n- [Sitemap](${site}sitemap.xml)\n`;
}

// Mermaid and KaTeX are pinned by version and npm integrity and served from
// this site, so pages need no third-party host at runtime.
const VENDOR = {
  mermaid: { version: '12.4.1', integrity: 'sha512-8uCLCSeow+N6CrNzAB54lbNFipC1DOPXZeOTeSlfvJaNUohg0A9eebmJNxs4Ik/OyEDqmF2thvyCzkwkmNnTtg==',
    files: ['dist/mermaid.esm.min.mjs', 'dist/chunks/mermaid.esm.min'] },
  katex: { version: '0.19.1', integrity: 'sha512-jG8uKntjSEcm2EpQOh0XturpPuuC9r3Sq5HLHdsFdWZT27E672SF19QEi+of0/YeOy15lDgRhKvr5614uRrEfA==',
    files: ['dist/katex.min.js', 'dist/katex.min.css', 'dist/fonts'] }
};

function vendor() {
  if (process.env.LIVE_VENDOR === 'skip') return;
  const work = mkdtempSync(join(tmpdir(), 'vendor-'));
  for (const [name, pkg] of Object.entries(VENDOR)) {
    const packed = JSON.parse(execFileSync('npm', ['pack', `${name}@${pkg.version}`, '--json', '--pack-destination', work], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }))[0];
    if (packed.integrity !== pkg.integrity) throw new Error(`vendor: ${name}@${pkg.version} integrity ${packed.integrity} does not match the pinned value`);
    const dir = join(work, name);
    mkdirSync(dir);
    execFileSync('tar', ['xzf', join(work, packed.filename), '-C', dir, '--strip-components=1']);
    for (const file of pkg.files) {
      cpSync(join(dir, file), join(OUT, 'vendor', name, file.replace(/^dist\//, '')), { recursive: true, filter: src => !src.endsWith('.map') });
    }
  }
}

// A live public snapshot (e.g. the AdvFab field snapshot published by network-gitops Pages)
// replaces the committed fallback only when it passes the same boundary as CI.
const PRIVATE = /(\b10\.|192\.168\.|172\.(1[6-9]|2[0-9]|3[01])\.|resourceVersion|"uid"|"namespace"|"peer"|"prefix"|"interface"|"asPath"|node-|tls-)/;
export function validSnapshot(doc) {
  const p = doc?.privacy || {};
  if (p.method !== 'SHA-256' || p.domain !== 'advfab.org/public-v1' || p.rawIdentifiersPublished !== false) return false;
  if (!Array.isArray(doc.pathAssessments) || doc.pathAssessments.length !== doc.totals?.pathAssessments) return false;
  const states = Object.values(doc.stateDistribution?.pathAssessments || {}).reduce((a, b) => a + b, 0);
  if (states !== doc.totals.pathAssessments) return false;
  if ([...doc.pathAssessments, ...(doc.triangles || [])].some(item => !/^[0-9a-f]{12}$/.test(item.id))) return false;
  if (!/^[0-9a-f]{12}$/.test(doc.source?.cluster || '') || Number.isNaN(Date.parse(doc.generatedAt))) return false;
  return !PRIVATE.test(JSON.stringify(doc));
}

async function liveSnapshot() {
  if (!config.snapshot) return 'none';
  const target = join(OUT, config.snapshot.path);
  try {
    const response = await fetch(config.snapshot.url, { signal: AbortSignal.timeout(15000), cache: 'no-store' });
    if (!response.ok) return `kept committed (HTTP ${response.status})`;
    const doc = await response.json();
    if (!validSnapshot(doc)) return 'kept committed (live snapshot failed validation)';
    const committed = JSON.parse(readFileSync(target, 'utf8'));
    if (Date.parse(doc.generatedAt) <= Date.parse(committed.generatedAt)) return 'kept committed (newer)';
    write(target, `${JSON.stringify(doc)}\n`);
    return `live ${doc.generatedAt}`;
  } catch (error) {
    return `kept committed (${error.message})`;
  }
}

// Short translated introductions. Wiki articles and discussions retain their source language.
const introductions = [
  [
    "zh-TW",
    "繁體中文",
    "依據健康檢查為 Kubernetes 選擇可用的公開入口。",
    "文件",
    "社群",
    "原始碼"
  ],
  [
    "es",
    "Español",
    "Elige puntos de entrada públicos para Kubernetes según su estado de salud.",
    "Documentación",
    "Comunidad",
    "Código fuente"
  ],
  [
    "ar",
    "العربية",
    "اختر نقاط الدخول العامة إلى Kubernetes بحسب نتائج فحص الجاهزية.",
    "التوثيق",
    "المجتمع",
    "الشيفرة المصدرية"
  ],
  [
    "hi",
    "हिन्दी",
    "स्वास्थ्य जाँच के आधार पर Kubernetes के सार्वजनिक प्रवेश बिंदु चुनें।",
    "दस्तावेज़",
    "समुदाय",
    "स्रोत कोड"
  ],
  [
    "pt-BR",
    "Português",
    "Escolha entradas públicas para Kubernetes com base nas verificações de integridade.",
    "Documentação",
    "Comunidade",
    "Código-fonte"
  ],
  [
    "bn",
    "বাংলা",
    "স্বাস্থ্য পরীক্ষার ভিত্তিতে Kubernetes এর জন্য সর্বজনীন প্রবেশপথ বেছে নিন।",
    "নথি",
    "সম্প্রদায়",
    "সোর্স কোড"
  ],
  [
    "ru",
    "Русский",
    "Выбирайте публичные точки входа Kubernetes по результатам проверки их доступности.",
    "Документация",
    "Сообщество",
    "Исходный код"
  ],
  [
    "ja",
    "日本語",
    "ヘルスチェックに基づいて Kubernetes の公開入口を選択します。",
    "ドキュメント",
    "コミュニティ",
    "ソースコード"
  ],
  [
    "fr",
    "Français",
    "Sélectionnez les points d’entrée publics de Kubernetes selon leur état de santé.",
    "Documentation",
    "Communauté",
    "Code source"
  ],
  [
    "de",
    "Deutsch",
    "Wählen Sie öffentliche Kubernetes-Zugänge anhand von Zustandsprüfungen aus.",
    "Dokumentation",
    "Community",
    "Quellcode"
  ],
  [
    "ko",
    "한국어",
    "상태 점검 결과에 따라 Kubernetes 공개 진입점을 선택합니다.",
    "문서",
    "커뮤니티",
    "소스 코드"
  ],
  [
    "id",
    "Bahasa Indonesia",
    "Pilih titik masuk publik Kubernetes berdasarkan hasil pemeriksaan kesehatan.",
    "Dokumentasi",
    "Komunitas",
    "Kode sumber"
  ],
  [
    "tr",
    "Türkçe",
    "Sağlık denetimlerine göre Kubernetes için genel giriş noktaları seçin.",
    "Belgeler",
    "Topluluk",
    "Kaynak kodu"
  ],
  [
    "vi",
    "Tiếng Việt",
    "Chọn điểm truy cập công khai cho Kubernetes theo kết quả kiểm tra tình trạng.",
    "Tài liệu",
    "Cộng đồng",
    "Mã nguồn"
  ],
  [
    "it",
    "Italiano",
    "Scegli i punti di ingresso pubblici di Kubernetes in base alle verifiche di integrità.",
    "Documentazione",
    "Comunità",
    "Codice sorgente"
  ],
  [
    "fa",
    "فارسی",
    "نقاط ورودی عمومی Kubernetes را بر اساس بررسی سلامت انتخاب کنید.",
    "مستندات",
    "انجمن",
    "کد منبع"
  ],
  [
    "ur",
    "اردو",
    "صحت کی جانچ کے مطابق Kubernetes کے عوامی داخلی راستے منتخب کریں۔",
    "دستاویزات",
    "برادری",
    "سورس کوڈ"
  ],
  [
    "th",
    "ไทย",
    "เลือกทางเข้าสาธารณะของ Kubernetes ตามผลตรวจสอบสถานะ",
    "เอกสาร",
    "ชุมชน",
    "ซอร์สโค้ด"
  ],
  [
    "pl",
    "Polski",
    "Wybierz publiczne punkty wejścia Kubernetes na podstawie kontroli ich stanu.",
    "Dokumentacja",
    "Społeczność",
    "Kod źródłowy"
  ]
];

function publishGuides() {
  const { brand, domain, product, repo, home, paths } = config;
  const origin = 'https://' + domain;
  const choices = [
    {value:'en', label:'English', href:'/' + home.en},
    {value:'zh-CN', label:'简体中文', href:'/' + home['zh-CN']},
    ...introductions.map(([value,label]) => ({value,label,href:'/' + value + '/'})),
  ];
  const options = esc(JSON.stringify(choices));
  const alternates = choices.map(({value,href}) =>
    `<link rel="alternate" hreflang="${value}" href="${origin}${href}"/>`
  ).join('\n') + `\n<link rel="alternate" hreflang="x-default" href="${origin}/${home.en}"/>`;
  const index = [];
  for (const {value,href} of choices.slice(0,2)) {
    const file = join(OUT, href, 'index.html');
    write(file, readFileSync(file,'utf8')
      .replace(/<link [^>]*hreflang="[^"]+"[^>]*>/g, '')
      .replace('</head>', alternates + '\n</head>')
      .replace(/language-options='[^']*'/g, `language-options='${options}'`));
    const references = [paths.wiki, paths.community].map(path => {
      const target = origin + '/' + (value === 'en' ? '' : 'zh-CN/') + path;
      return `- [${path.split('/')[0]}](${target})`;
    });
    if (href !== '/') {
      const summary = `# ${brand} (${value})\n\n${origin}${href}\n\n${references.join('\n')}\n`;
      for (const file of ['llm.txt','llms.txt']) write(join(OUT,href,file),summary);
    }
    index.push(`- [${brand} (${value})](${origin}${href})`);
  }
  for (const [lang, name, description, wiki, community, source] of introductions) {
    const url = origin + '/' + lang + '/';
    const links = [
      {label:wiki + ' · EN', href:'/' + paths.wiki},
      {label:community + ' · EN', href:'/' + paths.community},
      {label:source, href:'https://github.com/' + repo},
    ];
    const title = brand + ' — ' + description;
    const summary = `# ${brand} · ${name}\n\n${description}\n\n` +
      links.map(({label,href}) => `- [${label}](${new URL(href,origin)})`).join('\n') + '\n';
    index.push(`- [${brand} (${name})](${url}) — ${description}`);
    for (const file of ['llm.txt','llms.txt']) write(join(OUT,lang,file),summary);
    write(join(OUT,lang,'index.html'), `<!doctype html>
<html lang="${lang}" dir="${['ar','fa','ur'].includes(lang)?'rtl':'ltr'}">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title><meta name="description" content="${esc(description)}">
<link rel="canonical" href="${url}">${alternates}
<meta property="og:title" content="${esc(title)}"><meta property="og:url" content="${url}">
<link rel="icon" href="https://brand-assets.re8ch.com/PRODUCTS/${product}/SVG/icon.svg">
<script defer src="https://brand-assets.re8ch.com/dist/current/re8ch-navigator.js"></script>
<link rel="stylesheet" href="https://brand-assets.re8ch.com/dist/current/re8ch-footer.css">
<script defer src="https://brand-assets.re8ch.com/dist/current/re8ch-footer.js"></script>
<style>
body{margin:0;background:#f4f7fb;color:#162033;font:16px/1.6 system-ui}
:root[data-theme=dark] body{background:#0c1220;color:#edf5ff}
main{width:min(86%,960px);margin:10vh auto}
h1{font-size:clamp(40px,8vw,88px);line-height:1.1;margin:24px 0}
p{max-width:32em;font-size:clamp(20px,3vw,32px)}
main a{display:inline-block;color:inherit;padding:12px 20px;border:1px solid #8999ab80;border-radius:32px;text-decoration:none;margin:4px}
main a:hover{background:#649bfa30}
</style></head><body>
<re8ch-navigator product="${product}" brand="${brand}" locale="${lang}" home-href="/${lang}/" language-mode="available" language-options='${options}' links='${esc(JSON.stringify(links))}'></re8ch-navigator>
<main><small>RE8CH / ${name}</small><h1>${brand}</h1><p>${esc(description)}</p>
${links.map(({href,label})=>`<a href="${href}">${label} ↗</a>`).join('')}
</main><re8ch-footer active-product="${product}" brand-logo="https://brand-assets.re8ch.com/SVG/logo.svg" locale="${lang}"></re8ch-footer></body></html>\n`);
  }
  return index.join('\n');
}

async function main() {
  config = JSON.parse(readFileSync(join(ROOT, 'live.config.json'), 'utf8'));
  rmSync(OUT, { recursive: true, force: true });
  mkdirSync(OUT, { recursive: true });
  for (const entry of readdirSync(ROOT)) {
    if (!EXCLUDE.has(entry)) cpSync(join(ROOT, entry), join(OUT, entry), { recursive: true });
  }
  vendor();
  console.log(`snapshot: ${await liveSnapshot()}`);
  const [wiki, discussions, releases] = [loadWiki(), await loadDiscussions(), await loadReleases()];
  const urls = [...introductions.map(([lang]) => lang + "/"), ...config.staticPaths, ...buildWiki(wiki), ...buildCommunity(discussions, releases)];
  write(join(OUT, 'sitemap.xml'), sitemap(urls));
  const directory = llms(wiki) + '\n## Languages\n' + publishGuides() + '\n';
  for (const file of ['llm.txt','llms.txt']) write(join(OUT,file),directory);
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
