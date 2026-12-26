import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { join, relative } from 'node:path';
import { strict as assert } from 'node:assert';

function build() {
  mkdirSync('frontend/node_modules', { recursive: true });
  const dir = mkdtempSync('frontend/node_modules/.reproduce-');
  try {
    execFileSync(process.execPath, [process.env.npm_execpath, 'run', 'build', '--workspace', 'frontend', '--', '--outDir', relative('frontend', dir)], {
      env: { ...process.env, ASTRO_TELEMETRY_DISABLED: '1', TZ: 'UTC', PUBLIC_WORKER_URL: '', PUBLIC_TEAM_MODE: 'false' },
      stdio: ['ignore', 'ignore', 'inherit'],
    });
    const files = readdirSync(dir, { recursive: true, withFileTypes: true }).filter(f => f.isFile());
    const manifest = files.map(file => {
      const path = join(file.parentPath, file.name);
      return createHash('sha256').update(readFileSync(path)).digest('hex') + '  ' + relative(dir, path).replaceAll('\\', '/');
    }).sort();
    for (const name of ['index.html', 'testing/index.html', 'sw.js']) assert(manifest.some(row => row.slice(66) === name));
    return manifest;
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

const first = build();
assert.deepEqual(build(), first, 'Static builds differ');
console.log(first.join('\n'));
