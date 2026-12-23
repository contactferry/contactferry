// Zips dist into release/contactferry-<version>.zip, ready for the Chrome Web Store.
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { zipSync } from 'fflate';

const { version } = JSON.parse(readFileSync('package.json', 'utf8'));
const manifest = JSON.parse(readFileSync('dist/manifest.json', 'utf8'));
if (manifest.version !== version) {
  console.error(`Versions differ: package.json has ${version}, the manifest has ${manifest.version}`);
  process.exit(1);
}

const files = readdirSync('dist', { recursive: true, withFileTypes: true })
  .filter((entry) => entry.isFile())
  .map((entry) => join(entry.parentPath, entry.name));
const entries = files.map((file) => [file.replaceAll('\\', '/').replace(/^dist\//, ''), readFileSync(file)]);

mkdirSync('release', { recursive: true });
const target = `release/contactferry-${version}.zip`;
writeFileSync(target, zipSync(Object.fromEntries(entries), { level: 9 }));
console.log(`Wrote ${target} (${files.length} files)`);
