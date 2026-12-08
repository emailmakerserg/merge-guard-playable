// Build all networks: vite build -> inline into a single HTML -> requirement checks -> manifest.json -> showcase.
// Any failed check fails the build so CI never deploys a file that an ad network would reject.
import { build } from 'vite';
import { readFile, writeFile, rm, readdir, mkdir, copyFile } from 'node:fs/promises';
import { gzipSync } from 'node:zlib';
import { join } from 'node:path';
import { NETWORKS, BUDGET } from '../src/config.js';

const ROOT = new URL('..', import.meta.url).pathname.replace(/^\/(\w:)/, '$1');
const DIST = join(ROOT, 'dist');

await rm(DIST, { recursive: true, force: true });
const report = [];

for (const network of NETWORKS) {
  await build({ root: ROOT, mode: network, logLevel: 'warn' });
  const dir = join(DIST, 'play', network);
  const html = await inline(dir);
  const file = join(dir, 'index.html');
  await writeFile(file, html);
  await rm(join(dir, 'assets'), { recursive: true, force: true });

  const bytes = Buffer.byteLength(html);
  const gzip = gzipSync(html).length;
  const problems = check(html, bytes);
  report.push({ network, bytes, gzip, budget: BUDGET.htmlBytes, ok: problems.length === 0, problems });
  console.log(`${network.padEnd(8)} ${(bytes / 1024).toFixed(0).padStart(5)} KB  gzip ${(gzip / 1024).toFixed(0).padStart(4)} KB  ${problems.length ? `✗ ${problems.join('; ')}` : '✓'}`);
}

await writeFile(join(DIST, 'play', 'manifest.json'), JSON.stringify({ builtAt: new Date().toISOString(), budget: BUDGET, builds: report }, null, 2));
await mkdir(DIST, { recursive: true });
for (const name of await readdir(join(ROOT, 'showcase'))) await copyFile(join(ROOT, 'showcase', name), join(DIST, name));

if (report.some((r) => !r.ok)) {
  console.error('Build failed ad network requirement checks.');
  process.exit(1);
}

// Inline script and styles into the HTML. The script goes at the end of body as a plain <script> once the DOM is ready.
async function inline(dir) {
  let html = await readFile(join(dir, 'index.html'), 'utf8');
  const assets = await readdir(join(dir, 'assets'));
  const css = assets.filter((f) => f.endsWith('.css'));
  const js = assets.filter((f) => f.endsWith('.js'));
  if (js.length !== 1) throw new Error(`expected a single JS file, got ${js.length}: ${js.join(', ')}`);
  html = html.replace(/<link rel="stylesheet"[^>]*>\s*/g, '').replace(/<script type="module"[^>]*><\/script>\s*/g, '');
  const style = (await Promise.all(css.map((f) => readFile(join(dir, 'assets', f), 'utf8')))).join('\n');
  const script = (await readFile(join(dir, 'assets', js[0]), 'utf8')).replace(/<\/script/gi, '<\\/script');
  return html
    .replace('</head>', () => `<style>${style}</style>\n</head>`)
    .replace('</body>', () => `<script>${script}</script>\n</body>`);
}

// Common ad-network requirements: single file within budget and zero external requests in markup.
function check(html, bytes) {
  const problems = [];
  if (bytes > BUDGET.htmlBytes) problems.push(`size ${bytes} > budget ${BUDGET.htmlBytes}`);
  const external = html.match(/<(script|link|img|iframe|source)\b[^>]*\b(src|href)\s*=\s*["']?(https?:)?\/\//gi);
  if (external) problems.push(`external resources: ${external.length}`);
  if (/<script[^>]+src=/i.test(html)) problems.push('external <script src> remaining');
  if (/<link[^>]+stylesheet/i.test(html)) problems.push('external <link stylesheet> remaining');
  return problems;
}
