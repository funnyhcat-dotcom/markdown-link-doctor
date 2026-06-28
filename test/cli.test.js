import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..');
const cli = join(root, 'bin', 'markdown-link-doctor.js');

test('CLI exits non-zero for broken links', () => {
  const result = spawnSync(process.execPath, [cli, join(root, 'examples'), '--fail-on', 'broken'], { encoding: 'utf8' });
  assert.equal(result.status, 1);
  assert.match(result.stdout, /missing/);
});

test('CLI emits valid JSON', () => {
  const result = spawnSync(process.execPath, [cli, join(root, 'examples'), '--format', 'json'], { encoding: 'utf8' });
  assert.equal(result.status, 0);
  const parsed = JSON.parse(result.stdout);
  assert.equal(parsed.summary.broken, 4);
});
