const identifier = /^[A-Za-z_][A-Za-z0-9_]*$/;

function schemaRules(raw) {
  const rules = new Map();
  const rows = JSON.parse(raw);
  if (!Array.isArray(rows) || !rows.length) throw Error();
  for (const row of rows) {
    if (!Array.isArray(row) || row.length !== 2) throw Error();
    const [key, type] = row;
    if (typeof key !== 'string' || !identifier.test(key) || rules.has(key) ||
        !['string', 'url', 'port'].includes(type)) throw Error();
    rules.set(key, type);
  }
  return rules;
}

// Strict single-line subset. Never evaluate substitutions or source a shell.
function parseEnv(raw) {
  const entries = new Map();
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const split = trimmed.indexOf('=');
    if (split < 1) throw Error();
    const key = trimmed.slice(0, split).trim();
    if (!identifier.test(key) || entries.has(key)) throw Error();
    let value = trimmed.slice(split + 1).trim();
    const quote = value[0];
    if (quote === '"' || quote === "'") {
      const end = value.indexOf(quote, 1);
      if (end < 0 || !/^(?:#.*)?$/.test(value.slice(end + 1).trim())) throw Error();
      value = value.slice(1, end);
    } else {
      value = value.split('#', 1)[0].trim();
    }
    entries.set(key, value);
  }
  return entries;
}

function localHost(hostname) {
  // WHATWG normalizes IPv4 shorthand, case and compressed IPv6.
  let end = hostname.length;
  while (end && hostname[end - 1] === ".") end--;
  const h = hostname.slice(0, end);
  return h === 'localhost' || h.endsWith('.localhost') ||
    /^127\./.test(h) && /^\d+(?:\.\d+){3}$/.test(h) ||
    ['0.0.0.0', '[::]', '[::1]'].includes(h) ||
    /^\[::ffff:(?:7f[0-9a-f]{2}:[0-9a-f]+|0:0)\]$/.test(h);
}

function issue(type, value, production) {
  if (!value?.trim()) return 'missing or blank';
  if (type === 'port' && (!/^[1-9]\d{0,4}$/.test(value) || Number(value) > 65535))
    return 'expected port 1–65535';
  if (type === 'url') {
    if (!/^https?:\/\/[^/]/i.test(value) || /[\s\\]/.test(value) || !URL.canParse(value))
      return 'expected absolute HTTP(S) URL';
    if (production && localHost(new URL(value).hostname)) return 'local destination in production';
  }
}

export function check(schema, env, production) {
  const rules = schemaRules(schema);
  const values = parseEnv(env);
  const errors = [];
  for (const [key, type] of rules) {
    const reason = issue(type, values.get(key), production);
    if (reason) errors.push(key + ': ' + reason);
  }
  return errors;
}
