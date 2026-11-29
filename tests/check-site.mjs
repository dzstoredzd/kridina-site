// Dependency-free site checks. Run: node tests/check-site.mjs
// Verifies: internal links/assets resolve, lang/dir/title/description, AR<->FR parity,
// no root-absolute URLs (they break under the /kridina-site/ project subpath), no external resources.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const errors = [];
const fail = (m) => errors.push(m);

function walk(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.name.startsWith('.') || e.name === 'tests' || e.name === 'node_modules') continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, out); else out.push(p);
  }
  return out;
}
const rel = (p) => path.relative(ROOT, p).split(path.sep).join('/');
const all = walk(ROOT);
const htmlFiles = all.filter((f) => f.endsWith('.html'));

for (const req of ['404.html', 'sitemap.xml', 'robots.txt', 'index.html', 'fr/index.html', 'assets/style.css', 'assets/logo.svg', 'assets/play-icon.png']) {
  if (!fs.existsSync(path.join(ROOT, req))) fail(`missing required file: ${req}`);
}

const attrRe = /<(a|link|img|script|source|iframe)\b[^>]*?\b(href|src)\s*=\s*("([^"]*)"|'([^']*)')/gi;
const cssUrlRe = /url\(\s*['"]?([^'")]+)['"]?\s*\)/gi;

function resolveTarget(fromFile, url) {
  const clean = url.split('#')[0].split('?')[0];
  if (clean === '') return null; // pure fragment
  let target = path.resolve(path.dirname(fromFile), decodeURI(clean));
  if (clean.endsWith('/') || (fs.existsSync(target) && fs.statSync(target).isDirectory())) target = path.join(target, 'index.html');
  return target;
}
function checkUrl(file, url, what) {
  const u = url.trim();
  if (u === '' || u.startsWith('#') || /^(mailto|tel):/i.test(u)) return;
  if (/^data:/i.test(u)) return;
  // Plain navigation links to the official pages are allowed; resources
  // (img/src/link/script) from other hosts never are.
  if (what === 'a href' && /^https:\/\/(www\.facebook\.com|play\.google\.com)\//i.test(u)) return;
  if (/^(https?:)?\/\//i.test(u)) { fail(`${rel(file)}: external ${what} not allowed (no CDNs/trackers): ${u}`); return; }
  if (u.startsWith('/')) { fail(`${rel(file)}: root-absolute ${what} breaks under a subpath: ${u}`); return; }
  const t = resolveTarget(file, u);
  if (t && !t.startsWith(ROOT)) { fail(`${rel(file)}: ${what} escapes the site: ${u}`); return; }
  if (t && !fs.existsSync(t)) fail(`${rel(file)}: ${what} does not resolve: ${u}`);
}

for (const f of htmlFiles) {
  const src = fs.readFileSync(f, 'utf8');
  const r = rel(f);
  const isFr = r.startsWith('fr/');
  const lang = (src.match(/<html[^>]*\blang="([^"]+)"/i) || [])[1];
  const dir = (src.match(/<html[^>]*\bdir="([^"]+)"/i) || [])[1];
  if (!lang) fail(`${r}: missing html lang`);
  if (!dir) fail(`${r}: missing html dir`);
  if (r !== '404.html') {
    if (isFr && (lang !== 'fr' || dir !== 'ltr')) fail(`${r}: expected lang="fr" dir="ltr", got ${lang}/${dir}`);
    if (!isFr && (lang !== 'ar' || dir !== 'rtl')) fail(`${r}: expected lang="ar" dir="rtl", got ${lang}/${dir}`);
  }
  const title = (src.match(/<title>([^<]*)<\/title>/i) || [])[1];
  if (!title || !title.trim()) fail(`${r}: missing/empty <title>`);
  const desc = (src.match(/<meta\s+name="description"\s+content="([^"]*)"/i) || [])[1];
  if (!desc || desc.trim().length < 20) fail(`${r}: missing/short meta description`);
  if (!/<meta\s+name="viewport"/i.test(src)) fail(`${r}: missing viewport meta`);
  if (r !== '404.html') {
    if (!/<main\b/i.test(src)) fail(`${r}: missing <main>`);
    if ((src.match(/<h1\b/gi) || []).length !== 1) fail(`${r}: expected exactly one <h1>`);
    if (!/class="lang"[^>]*hreflang=/.test(src)) fail(`${r}: missing language switch link`);
  }
  for (const m of src.matchAll(/<img\b[^>]*>/gi)) if (!/\balt="[^"]+"/i.test(m[0])) fail(`${r}: <img> without alt: ${m[0].slice(0, 60)}`);
  for (const m of src.matchAll(attrRe)) checkUrl(f, m[4] ?? m[5] ?? '', `${m[1].toLowerCase()} ${m[2]}`);
  if (/<script[^>]+src=/i.test(src)) fail(`${r}: external script tag (site is script-free except inline 404 helper)`);
  for (const m of src.matchAll(cssUrlRe)) checkUrl(f, m[1], 'css url');
}
for (const f of all.filter((x) => x.endsWith('.css'))) {
  const css = fs.readFileSync(f, 'utf8');
  if (/@import/i.test(css)) fail(`${rel(f)}: @import not allowed`);
  for (const m of css.matchAll(cssUrlRe)) checkUrl(f, m[1], 'css url');
}

// AR <-> FR parity
const arPages = new Set(htmlFiles.map(rel).filter((r) => r !== '404.html' && !r.startsWith('fr/')));
const frPages = new Set(htmlFiles.map(rel).filter((r) => r.startsWith('fr/')).map((r) => r.slice(3)));
for (const p of arPages) if (!frPages.has(p)) fail(`parity: ${p} has no FR counterpart fr/${p}`);
for (const p of frPages) if (!arPages.has(p)) fail(`parity: fr/${p} has no AR counterpart ${p}`);

// Language switch must point at the counterpart page
for (const r of arPages) {
  for (const [from, other] of [[r, 'fr/' + r], ['fr/' + r, r]]) {
    const src = fs.readFileSync(path.join(ROOT, from), 'utf8');
    const href = (src.match(/class="lang"\s+href="([^"]+)"/) || [])[1];
    if (!href) continue;
    const t = resolveTarget(path.join(ROOT, from), href);
    if (t !== path.join(ROOT, other)) fail(`${from}: language switch points to ${href}, expected ${other}`);
  }
}

// Sitemap lists every page
const sitemap = fs.existsSync(path.join(ROOT, 'sitemap.xml')) ? fs.readFileSync(path.join(ROOT, 'sitemap.xml'), 'utf8') : '';
for (const r of [...arPages, ...[...frPages].map((p) => 'fr/' + p)]) {
  const url = 'https://yousoft.site/kridina-site/' + r.replace(/index\.html$/, '');
  if (!sitemap.includes(`<loc>${url}</loc>`)) fail(`sitemap.xml: missing ${url}`);
}

// No tracking
for (const f of htmlFiles) {
  const s = fs.readFileSync(f, 'utf8');
  if (/google-analytics|googletagmanager|fbq\(|connect\.facebook|gtag\(/i.test(s)) fail(`${rel(f)}: tracking code found`);
}

if (errors.length) {
  console.error(`FAIL: ${errors.length} problem(s)`);
  for (const e of errors) console.error(' - ' + e);
  process.exit(1);
}
console.log(`OK: ${htmlFiles.length} HTML pages checked (${arPages.size} AR + ${frPages.size} FR + 404); links, lang/dir, metadata, parity, sitemap all pass.`);
