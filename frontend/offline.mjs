import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

export default {
  name: 'offline-review',
  hooks: {
    'astro:build:done'({ dir }) {
      const root = fileURLToPath(dir);
      const assets = readdirSync(root, { recursive: true }).filter(file =>
        file.endsWith('index.html') || /\.(js|css|svg|png|webmanifest|woff2)$/.test(file) && file !== 'sw.js'
      ).sort();
      const worker = readFileSync(new URL('./src/sw.js', import.meta.url), 'utf8');
      const hash = createHash('sha256').update(worker);
      for (const file of assets) hash.update(file).update(readFileSync(join(root, file)));
      const build = hash.digest('hex').slice(0, 16);
      writeFileSync(join(root, 'sw.js'), 'const build = ' + JSON.stringify(build) +
        ', assets = ' + JSON.stringify(assets) + ';\n' + worker);
    },
  },
};
