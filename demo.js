import { mkdtempSync, copyFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';

const dir = mkdtempSync(join(tmpdir(), 'config-demo-'));
try {
  for (const [name, expected] of [['broken', 1], ['valid', 0]]) {
    for (const file of ['schema.json', name + '.sample'])
      copyFileSync(new URL('./examples/' + file, import.meta.url), join(dir, file));
    const result = spawnSync(process.execPath, [fileURLToPath(new URL('./check.js', import.meta.url)),
      'schema.json', name + '.sample', '--production'], { cwd: dir, encoding: 'utf8', env: {} });
    assert.equal(result.status, expected);
    console.log(name + ' (exit ' + result.status + ')');
    console.log((result.stderr + result.stdout).trim());
  }
} finally {
  rmSync(dir, { recursive: true, force: true });
}
