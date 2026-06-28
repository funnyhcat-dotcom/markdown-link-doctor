import test from 'node:test';
import assert from 'node:assert/strict';
import { anchorsFor, checkMarkdownLinks, formatMarkdown, formatText, slugify } from '../src/index.js';

test('slugifies GitHub-style headings', () => {
  assert.equal(slugify('Hello, World!'), 'hello-world');
  assert.equal(slugify('Use `code` & stuff'), 'use-code-stuff');
});

test('builds duplicate anchors', () => {
  const anchors = anchorsFor('# API\n## API\n');
  assert.equal(anchors.has('api'), true);
  assert.equal(anchors.has('api-1'), true);
});

test('detects missing files and anchors', () => {
  const result = checkMarkdownLinks('examples');
  const rules = result.findings.map((f) => f.rule);
  assert.equal(rules.includes('missing_file'), true);
  assert.equal(rules.includes('missing_anchor'), true);
  assert.equal(result.summary.broken, 4);
});

test('passes a single valid markdown file', () => {
  const result = checkMarkdownLinks('examples/docs/guide.md');
  assert.equal(result.summary.broken, 0);
});

test('formats text and markdown reports', () => {
  const result = checkMarkdownLinks('examples');
  assert.match(formatText(result), /Markdown Link Doctor/);
  assert.match(formatMarkdown(result), /Markdown Link Doctor Report/);
});
