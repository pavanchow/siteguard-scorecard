import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, lstatSync } from 'node:fs';
import { join } from 'node:path';

const root = 'docs/reports';
const versions = process.argv.length > 2 ? process.argv.slice(2) : readdirSync(root);
if (!versions.length) throw new Error('No release reports found');

for (const version of versions) {
  if (!/^v\d+\.\d+\.\d+$/.test(version)) throw new Error('Unexpected report version');
  const dir = join(root, version);
  if (!lstatSync(dir).isDirectory()) throw new Error('Expected report directory');
  const files = new Set(readdirSync(dir, { withFileTypes: true }).map(entry => {
    if (!entry.isFile()) throw new Error('Expected regular report files');
    return entry.name;
  }));
  if (!files.delete('SHA256SUMS') || !files.has('RELEASE.md')) throw new Error('Missing manifest or release notes');
  const lines = readFileSync(join(dir, 'SHA256SUMS'), 'utf8').trimEnd().split(/\r?\n/);
  for (const line of lines) {
    const match = /^([a-f0-9]{64})  ([A-Za-z0-9][A-Za-z0-9._-]*)$/.exec(line);
    if (!match || !files.delete(match[2])) throw new Error('Invalid, missing or duplicate report entry');
    const digest = createHash('sha256').update(readFileSync(join(dir, match[2]))).digest('hex');
    if (digest !== match[1]) throw new Error('Checksum mismatch for ' + match[2]);
  }
  if (files.size) throw new Error('Unlisted release files in ' + version);
  console.log(version + ' verified ' + lines.length + ' report files');
}
