// The header, footer and icons are this site's own: unchanged built files in shell/, and no
// page that names or loads the company that wrote them, apart from the exceptions below.
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const site = process.argv[2] || '_site';
const problems = [];

const { version, files } = JSON.parse(readFileSync('shell/shell.json', 'utf8'));
for (const [file, sha256] of Object.entries(files)) {
  if (createHash('sha256').update(readFileSync(join(site, 'shell', file))).digest('hex') !== sha256) problems.push(`shell/${file} was changed by hand`);
}

// Still provided by RE8CH: product inquiries and visit statistics.
const exceptions = [
  /https:\/\/re8ch\.com\/inquire\?[^"\s<]*/g,
  /<script defer src="https:\/\/brand-assets\.re8ch\.com\/dist\/contact\/v1\/card\.js"><\/script>/g,
  /<script defer referrerpolicy="no-referrer" src="https:\/\/re8ch\.com\/cdn\/analytics\/v1\.js"><\/script>/g,
  // The real name of a label in the product's API.
  /peering\.re8ch\.com\/advertise=true/g,
];
// Text that comes from the product's Wiki may name its API groups (*.re8ch.com). There, only
// what the page loads counts, so that an edit of the Wiki cannot stop a deployment.
const { paths } = JSON.parse(readFileSync('live.config.json', 'utf8'));
const generated = [paths.wiki, paths.community, 'wiki/', 'llm.txt', 'llms.txt', 'live.json'];

for (const file of readdirSync(site, { recursive: true })) {
  if (!/\.(html|js|css|json|txt|svg|xml)$/.test(file)) continue;
  let text = readFileSync(join(site, file), 'utf8');
  for (const exception of exceptions) text = text.replace(exception, '');
  if (generated.some((path) => path && `/${file}`.includes(`/${path}`))) text = (text.match(/<(script|link|site-header|site-footer)\b[^>]*>/gi) || []).join('\n');
  for (const [found] of text.matchAll(/.{0,60}re8ch.{0,60}/gi)) problems.push(`${file}: ${found}`);
  if (!file.endsWith('.html')) continue;
  for (const [, url] of text.matchAll(/["'](\/shell\/[^"']+)["']/g)) {
    const [path, query] = url.slice('/shell/'.length).split('?');
    if (!files[path]) problems.push(`${file}: ${url} does not exist`);
    if (query !== `v=${version}`) problems.push(`${file}: ${url} has no current version`);
  }
}

if (problems.length) {
  console.error(problems.join('\n'));
  process.exit(1);
}
console.log(`shell ${version}: ${Object.keys(files).length} files unchanged, pages clean`);
