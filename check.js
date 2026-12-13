import { closeSync, constants, fstatSync, openSync, readSync } from 'node:fs';
import { check } from './src/check.js';

function read(path) {
  const fd = openSync(path, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK);
  try {
    if (!fstatSync(fd).isFile()) throw Error();
    const buffer = Buffer.alloc(1024 * 1024 + 1);
    let n = 0;
    while (n < buffer.length) {
      const bytes = readSync(fd, buffer, n, buffer.length - n, null);
      if (!bytes) break;
      n += bytes;
    }
    if (n === buffer.length) throw Error();
    const raw = new TextDecoder('utf-8', { fatal: true }).decode(buffer.subarray(0, n));
    if (raw.includes('\0')) throw Error();
    return raw;
  } finally {
    closeSync(fd);
  }
}

const usage = 'Usage: node check.js <schema.json> <env-file> [--production]';
const args = process.argv.slice(2);
if (args.length === 1 && args[0] === '--help') {
  console.log(usage);
} else if (![2, 3].includes(args.length) || args.slice(0, 2).some(x => x.startsWith('-')) ||
           (args.length === 3 && args[2] !== '--production')) {
  console.error(usage);
  process.exitCode = 2;
} else {
  let stage = 'schema file';
  try {
    const schema = read(args[0]);
    stage = 'environment file';
    const env = read(args[1]);
    stage = 'schema or environment syntax';
    const errors = check(schema, env, args.length === 3);
    if (errors.length) {
      console.error(errors.join('\n'));
      process.exitCode = 1;
    } else console.log('Configuration passed.');
  } catch {
    // Native exception messages can contain paths, JSON fragments or URL values.
    console.error('Check failed. Inspect ' + stage + '.');
    process.exitCode = 2;
  }
}
