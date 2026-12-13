# Architecture

The CLI in check.js owns file access, argument parsing and exit codes. It opens each file once, checks the descriptor, reads at most 1 MiB plus one byte and closes it in a finally block. The extra byte distinguishes a file exactly at the limit from a truncated input.

The pure checker in src/check.js builds two maps. An ordered list of schema pairs lets the parser detect repeated rules that JSON object parsing could discard. A second map holds literal environment values. The checker walks only schema keys and returns fixed reasons alongside public names. The CLI suppresses raw exceptions because native errors can contain paths and input fragments.

Production checks use Node’s WHATWG URL parser to normalize hostnames before matching localhost, its subdomains, IPv4 loopback, IPv6 loopback, mapped IPv4 loopback and unspecified addresses. This catches shorthand such as 127.1 while leaving a path containing localhost alone. Private network addresses and arbitrary DNS aliases are outside this check. No DNS queries or HTTP requests occur.

Tests combine direct rule checks with real child processes, temporary files and sentinel values checked on both output streams. The demo uses its own copies of synthetic inputs and an empty child environment. CI repeats the clean install, tests and demo on Ubuntu and macOS with Node.js 22 and 24.
