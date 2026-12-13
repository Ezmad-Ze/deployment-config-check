# Deployment Config Check

Catch missing settings and local URLs before deploying a service. This CLI reads two local files and prints the names of failed settings without their values. It makes no network requests.

## Try it

Use Node.js 22 or 24 on Linux or macOS. There are no package dependencies or build steps. From the project root run

```sh
node demo.js
```

The demo runs two separate CLI processes in a fresh temporary directory. It removes the copies afterward. Expect

```text
broken (exit 1)
API_URL: local destination in production
SERVICE_TOKEN: missing or blank
PORT: expected port 1–65535
valid (exit 0)
Configuration passed.
```

## Check your project

Copy [the sample schema](examples/schema.json) and edit the required fields. Each JSON array entry pairs a unique variable name with its type. The order determines diagnostic order.

```json
[
  ["API_URL", "url"],
  ["SERVICE_TOKEN", "string"],
  ["PORT", "port"]
]
```

Run the check before your deploy command and stop on any nonzero exit.

```sh
node check.js examples/schema.json examples/valid.sample --production
```

Replace the second path with a private environment file. **Use --production explicitly** to reject local hosts. Omitting the flag permits local development URLs, even if NODE_ENV is production.

| Type | Rule |
| --- | --- |
| string | At least one non-whitespace character |
| port | Decimal integer 1–65535 without leading zeros |
| url | Absolute HTTP or HTTPS URL without whitespace or backslashes |

Exit 0 means all checks passed. Exit 1 reports failed fields on stderr. Exit 2 indicates bad arguments, unreadable files or invalid syntax. For exit 2, check both files against the grammar below. Run `node check.js --help` for usage.

## File format and privacy

- Use regular UTF-8 files up to 1 MiB each. The final path component cannot be a symlink. Use trusted parent directories.
- Supply at least one schema entry. Names are case-sensitive ASCII letters, digits and underscores, starting with a letter or underscore. Use only public setting names in the schema because diagnostics display them.
- Use one KEY=value per line with LF or CRLF. Blank lines and comments are fine. Surrounding spaces are trimmed. An unquoted # starts a comment. Quote the entire value with single or double quotes to keep a literal #.
- Duplicate keys, malformed lines and NUL bytes fail the check. Extra settings are parsed but do not require rules. No shell evaluation, interpolation, escape processing, export prefixes, multiline values or process environment fallback.
- Use synthetic examples in reviews. Keep real files outside version control. The checker cannot validate secret strength, DNS resolution, reachability or the behavior of your deployment system.

## Verify

```sh
npm ci --ignore-scripts --offline
npm test
npm run demo
```

[Architecture and limits](docs/architecture.md) · [Changelog](CHANGELOG.md)

AI assistance was used for implementation, tests and documentation.
