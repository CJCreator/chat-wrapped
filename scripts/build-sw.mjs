import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

const OUT = 'out';
const SW = join(OUT, 'sw.js');

function walk(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = join(dir, entry.name);
    return entry.isDirectory() ? walk(full) : [full];
  });
}

function toUrl(file) {
  const path = '/' + relative(OUT, file).split(sep).join('/');
  if (path === '/index.html') return '/';
  if (path.endsWith('/index.html')) return path.slice(0, -'/index.html'.length);
  if (path.endsWith('.html')) return path.slice(0, -'.html'.length);
  return path;
}

const files = walk(OUT)
  .filter((file) => file !== SW)
  .map((file) => ({ file, url: toUrl(file) }))
  .sort((a, b) => (a.url < b.url ? -1 : a.url > b.url ? 1 : 0));

const hash = createHash('sha256');
for (const { file, url } of files) {
  hash.update(url);
  hash.update(readFileSync(file));
}
const version = hash.digest('hex').slice(0, 12);
const precache = [...new Set(files.map((f) => f.url))];

const source = readFileSync(SW, 'utf8');
const versionLine = /^const VERSION = .*\/\/ @build:version$/m;
const precacheLine = /^const PRECACHE = .*\/\/ @build:precache$/m;
if (!versionLine.test(source) || !precacheLine.test(source)) {
  console.error('build-sw: marker line missing in out/sw.js');
  process.exit(1);
}

writeFileSync(
  SW,
  source
    .replace(versionLine, () => `const VERSION = '${version}'; // @build:version`)
    .replace(precacheLine, () => `const PRECACHE = ${JSON.stringify(precache)}; // @build:precache`)
);
console.log(`build-sw: ${precache.length} files precached, version ${version}`);
