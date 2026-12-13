import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync, symlinkSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { check } from '../src/check.js';

const schema = '[["URL","url"],["TOKEN","string"],["PORT","port"]]';
const secret = 'PRIVATE_SENTINEL';
const good = 'TOKEN=' + secret + '\nPORT=443\nURL=https://example.test';
const urls = '[["URL","url"]]';
const validate = (value, prod = true) => check(urls, 'URL=' + value, prod);
function run(t, input, status, spec = schema, args = ['schema', 'input', '--production']) {
  const dir = mkdtempSync(join(tmpdir(), 'config-test-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  writeFileSync(join(dir, 'schema'), spec);
  if (input === null) symlinkSync('schema', join(dir, 'input'));
  else writeFileSync(join(dir, 'input'), input);
  const cli = fileURLToPath(new URL('../check.js', import.meta.url));
  const r = spawnSync(process.execPath, [cli, ...args], {
    cwd: dir, encoding: 'utf8', env: { TOKEN: secret }, timeout: 5000
  });
  assert.equal(r.status, status);
  assert.ok(!(r.stdout + r.stderr).includes(secret));
  assert.equal(status ? r.stdout : r.stderr, '');
  assert.deepEqual(readdirSync(dir).sort(), ['input', 'schema']);
  return r.stdout + r.stderr;
}

test('success reveals no values', t => assert.equal(run(t, good, 0), 'Configuration passed.\n'));
test('all problems in schema order, ignoring process variables', t => {
  assert.equal(run(t, 'PORT=0\nURL=http://user:' + secret + '@localhost', 1),
    'URL: local destination in production\nTOKEN: missing or blank\nPORT: expected port 1–65535\n');
});
test('blank quoted string', t => run(t, good.replace(secret, '"   "'), 1));
test('comments, CRLF, quotes, equals and literal hashes', t =>
  run(t, "# heading\r\nTOKEN = '#=x' # comment\r\nPORT=1\r\nURL=https://example.test?a=b\r\n", 0));
test('port boundaries', () => {
  for (const p of ['65536', '-1', '01', '1.1', '1e2', '65535'])
    assert.equal(check(schema, good.replace('443', p), true).length, Number(p !== '65535'));
});
test('normalized local hosts', () => {
  for (const h of ['LOCALHOST.', 'a.localhost', '127.1', '127.0.0.2', '2130706433', '0x7f000001',
    '[0:0:0:0:0:0:0:1]', '[::ffff:127.0.0.1]', '0.0.0.0', '[::]', '%6cocalhost'])
    assert.deepEqual(validate('http://' + h + ':80/x'), ['URL: local destination in production']);
});
test('only host matters', () => {
  for (const h of ['localhost.example.test','127.example.test','example.test/localhost'])
    assert.deepEqual(validate('https://' + h), []);
});
test('local development', t => run(t, good.replace('example.test','localhost'), 0, schema, ['schema','input']));
test('invalid URLs stay private', t => run(t, good.replace('example.test', '[' + secret), 1));
test('scheme, whitespace, and relative URLs', () => {
  for (const url of ['file:///tmp', '/relative', 'https:///a', 'https://x y', 'https://'])
    assert.equal(validate(url).length, 1);
});
test('invalid JSON stays private', t => run(t, good, 2, secret));
test('empty, duplicate, invalid or unknown rules', () => {
  for (const spec of ['[]','{}','[["K","string"],["K","port"]]','[["K","typo"]]','[["a-b","url"]]'])
    assert.throws(() => check(spec, good, false));
});
test('malformed lines stay private', t => run(t, good + '\n' + secret, 2));
test('reject duplicate entries', t => run(t, good + '\nTOKEN=again', 2));
test('reject broken quotes', t => run(t, good + '\nOTHER="' + secret, 2));
test('no substitution or shell execution', t => run(t, good.replace(secret, '$(touch unexpected)'), 0));
test('invalid encoding and NUL', t => {
  run(t, Buffer.from([255]), 2);
  run(t, good + '\0', 2);
});
test('size bound', t => run(t, '#'.repeat(1048577), 2));
test('refuse symlink', t => run(t, null, 2));
test('missing file hides path', t => run(t, good, 2, schema, ['schema',secret]));
test('unknown option hides arguments', t => run(t, good, 2, schema, ['schema','input','--' + secret]));
test('help', t => assert.match(run(t, good, 0, schema, ['--help']), /Usage/));
