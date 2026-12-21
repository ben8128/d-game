// A file missing from the sw.js list breaks the game offline, so check it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';

const root = new URL('../public/', import.meta.url);

test('sw.js lists exactly the files in public/', () => {
  const onDisk = readdirSync(root, { recursive: true, withFileTypes: true })
    .filter((f) => f.isFile() && !f.name.startsWith('.'))
    .map((f) => `${f.parentPath}/${f.name}`.replace(/\/+/g, '/').split('/public/').pop())
    .filter((f) => f !== 'sw.js')
    .map((f) => (f === 'index.html' ? './' : `./${f}`));
  const list = readFileSync(new URL('sw.js', root), 'utf8').match(/FILES = \[([^\]]*)\]/)[1];
  const listed = [...list.matchAll(/'([^']+)'/g)].map((m) => m[1]);
  assert.deepEqual(listed.sort(), onDisk.sort());
});
