#!/usr/bin/env node
import { checkMarkdownLinks, formatText, formatMarkdown } from '../src/index.js';

const HELP = `markdown-link-doctor

Check Markdown local links, images, and anchors before they break on GitHub.

Usage:
  markdown-link-doctor [path] [options]
  mdlinkdoc [path] [options]

Options:
  --format <text|json|markdown> Output format (default: text)
  --fail-on <none|broken|any>   Exit non-zero for broken links or any finding (default: none)
  --include-external            Include external links as informational entries (no network checks)
  -h, --help                    Show help

Examples:
  mdlinkdoc
  mdlinkdoc README.md --fail-on broken
  mdlinkdoc . --format markdown > LINK_REPORT.md
`;

function parseArgs(argv) {
  const opts = { path: '.', format: 'text', failOn: 'none', includeExternal: false };
  let pathSet = false;
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    const next = () => {
      i += 1;
      if (i >= argv.length) throw new Error(`${arg} requires a value`);
      return argv[i];
    };
    if (arg === '-h' || arg === '--help') return { help: true };
    if (arg === '--format') opts.format = next();
    else if (arg === '--fail-on') opts.failOn = next();
    else if (arg === '--include-external') opts.includeExternal = true;
    else if (arg.startsWith('-')) throw new Error(`Unknown option: ${arg}`);
    else if (!pathSet) { opts.path = arg; pathSet = true; }
    else throw new Error(`Unexpected argument: ${arg}`);
  }
  if (!['text', 'json', 'markdown'].includes(opts.format)) throw new Error('--format must be text, json, or markdown');
  if (!['none', 'broken', 'any'].includes(opts.failOn)) throw new Error('--fail-on must be none, broken, or any');
  return opts;
}

try {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.help) {
    console.log(HELP);
    process.exit(0);
  }
  const result = checkMarkdownLinks(opts.path, opts);
  if (opts.format === 'json') console.log(JSON.stringify(result, null, 2));
  else if (opts.format === 'markdown') console.log(formatMarkdown(result));
  else console.log(formatText(result));

  if (opts.failOn === 'broken' && result.summary.broken > 0) process.exit(1);
  if (opts.failOn === 'any' && result.summary.total > 0) process.exit(1);
} catch (error) {
  console.error(`markdown-link-doctor: ${error.message}`);
  process.exit(2);
}
