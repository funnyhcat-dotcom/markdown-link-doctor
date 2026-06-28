# markdown-link-doctor

[![CI](https://github.com/funnyhcat-dotcom/markdown-link-doctor/actions/workflows/ci.yml/badge.svg)](https://github.com/funnyhcat-dotcom/markdown-link-doctor/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

Check Markdown local links, images, and anchors before they break on GitHub.

## Why

Broken README links make a project feel abandoned. This tiny CLI checks local Markdown links without needing network access.

It catches:

- missing local files
- missing local images
- broken `#anchors`
- broken anchors in linked Markdown files

## Try it

```bash
npx markdown-link-doctor
```

Alias after install:

```bash
mdlinkdoc .
```

## Usage

```bash
# scan current repo
npx markdown-link-doctor

# scan one README
npx markdown-link-doctor README.md

# fail CI if broken local links exist
npx markdown-link-doctor --fail-on broken

# generate a markdown report
npx markdown-link-doctor --format markdown > LINK_REPORT.md
```

## Example output

```text
Markdown Link Doctor: 4 broken findings across 2 markdown files
! README.md:3 docs/missing.md — Linked file does not exist.
! README.md:3 docs/guide.md#not-real — Anchor does not exist in target markdown file.
! README.md:6 docs/nope.png — Linked file does not exist.
! README.md:9 #missing-section — Anchor does not exist in this file.
```

## Options

| Option | Description |
|---|---|
| `--format text\|json\|markdown` | Output format |
| `--fail-on none\|broken\|any` | CI fail mode |
| `--include-external` | Show external links as informational entries, no network check |

## CI

```yaml
- run: npx markdown-link-doctor --fail-on broken
```

## License

MIT
