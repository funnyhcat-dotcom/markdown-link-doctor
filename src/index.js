import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { basename, dirname, extname, join, normalize, relative, resolve } from 'node:path';

const SKIP_DIRS = new Set(['node_modules', '.git', 'dist', 'build', 'coverage']);
const MD_RE = /\.mdx?$/i;
const INLINE_LINK_RE = /!?\[[^\]\n]*\]\(([^)\n]+)\)/g;
const REF_DEF_RE = /^\s*\[([^\]]+)\]:\s+(\S+)/gm;
const REF_LINK_RE = /!?\[[^\]\n]+\]\[([^\]\n]+)\]/g;

export function checkMarkdownLinks(input = '.', options = {}) {
  const root = resolve(input);
  const base = statSafe(root)?.isFile() ? dirname(root) : root;
  const files = collectMarkdownFiles(root);
  const findings = [];
  for (const file of files) findings.push(...checkFile(file, base, options));
  return { root: base, files: files.map((f) => relative(base, f)), summary: summarize(findings), findings };
}

function collectMarkdownFiles(input) {
  const stat = statSafe(input);
  if (!stat) return [];
  if (stat.isFile()) return MD_RE.test(input) ? [input] : [];
  const out = [];
  walk(input, (file) => { if (MD_RE.test(file)) out.push(file); });
  return out.sort();
}

function walk(dir, onFile) {
  for (const name of readdirSync(dir)) {
    if (SKIP_DIRS.has(name)) continue;
    const child = join(dir, name);
    const stat = statSafe(child);
    if (!stat) continue;
    if (stat.isDirectory()) walk(child, onFile);
    else if (stat.isFile()) onFile(child);
  }
}

function checkFile(file, root, options) {
  const text = readFileSync(file, 'utf8');
  const refs = parseRefDefs(text);
  const links = [...extractInlineLinks(text), ...extractReferenceLinks(text, refs)];
  const findings = [];
  for (const link of links) {
    const target = normalizeTarget(link.target);
    if (!target || target.startsWith('mailto:') || target.startsWith('tel:')) continue;
    if (isExternal(target)) {
      if (options.includeExternal) findings.push(finding('external', 'info', file, root, link.line, target, 'External link skipped (no network check).'));
      continue;
    }
    if (target.startsWith('#')) {
      const ok = anchorsFor(text).has(target.slice(1).toLowerCase());
      if (!ok) findings.push(finding('missing_anchor', 'broken', file, root, link.line, target, 'Anchor does not exist in this file.'));
      continue;
    }

    const [rawPath, rawHash] = splitHash(target);
    const decodedPath = decodeURIComponentSafe(rawPath);
    const resolved = resolve(dirname(file), decodedPath || '.');
    if (!existsSync(resolved)) {
      findings.push(finding('missing_file', 'broken', file, root, link.line, target, 'Linked file does not exist.'));
      continue;
    }
    if (rawHash) {
      const stat = statSafe(resolved);
      if (stat?.isFile() && MD_RE.test(resolved)) {
        const targetText = readFileSync(resolved, 'utf8');
        const ok = anchorsFor(targetText).has(rawHash.toLowerCase());
        if (!ok) findings.push(finding('missing_anchor', 'broken', file, root, link.line, target, 'Anchor does not exist in target markdown file.'));
      }
    }
  }
  return findings;
}

function extractInlineLinks(text) {
  const links = [];
  INLINE_LINK_RE.lastIndex = 0;
  let match;
  while ((match = INLINE_LINK_RE.exec(text))) {
    const raw = match[1].trim();
    const target = raw.split(/\s+["'][^"']*["']\s*$/)[0];
    links.push({ target, line: lineNumber(text, match.index) });
  }
  return links;
}

function parseRefDefs(text) {
  const refs = new Map();
  REF_DEF_RE.lastIndex = 0;
  let match;
  while ((match = REF_DEF_RE.exec(text))) refs.set(match[1].toLowerCase(), match[2]);
  return refs;
}

function extractReferenceLinks(text, refs) {
  const links = [];
  REF_LINK_RE.lastIndex = 0;
  let match;
  while ((match = REF_LINK_RE.exec(text))) {
    const id = match[1].toLowerCase();
    if (refs.has(id)) links.push({ target: refs.get(id), line: lineNumber(text, match.index) });
    else links.push({ target: `#missing-reference:${id}`, line: lineNumber(text, match.index), missingRef: true });
  }
  return links.map((link) => link.missingRef ? { ...link, target: '' } : link);
}

export function anchorsFor(text) {
  const anchors = new Set();
  const seen = new Map();
  for (const line of text.split(/\r?\n/)) {
    const heading = line.match(/^\s{0,3}#{1,6}\s+(.+?)\s*#*\s*$/);
    if (!heading) continue;
    const base = slugify(heading[1]);
    const count = seen.get(base) || 0;
    seen.set(base, count + 1);
    anchors.add(count === 0 ? base : `${base}-${count}`);
  }
  return anchors;
}

export function slugify(text) {
  return text
    .replace(/<[^>]+>/g, '')
    .replace(/[`*_~]/g, '')
    .trim()
    .toLowerCase()
    .replace(/[^\p{Letter}\p{Number}\s-]/gu, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-');
}

function normalizeTarget(target) {
  return String(target).trim().replace(/^<|>$/g, '');
}

function isExternal(target) {
  return /^[a-z][a-z0-9+.-]*:/i.test(target) || target.startsWith('//');
}

function splitHash(target) {
  const index = target.indexOf('#');
  if (index === -1) return [target, ''];
  return [target.slice(0, index), decodeURIComponentSafe(target.slice(index + 1)).toLowerCase()];
}

function decodeURIComponentSafe(value) {
  try { return decodeURIComponent(value); } catch { return value; }
}

function lineNumber(text, index) {
  return text.slice(0, index).split(/\r?\n/).length;
}

function statSafe(path) {
  try { return statSync(path); } catch { return null; }
}

function finding(rule, status, file, root, line, target, message) {
  return { rule, status, file: relative(root, file), line, target, message };
}

function summarize(findings) {
  return { total: findings.length, broken: findings.filter((f) => f.status === 'broken').length, info: findings.filter((f) => f.status === 'info').length };
}

export function formatText(result) {
  const lines = [`Markdown Link Doctor: ${result.summary.broken} broken finding${result.summary.broken === 1 ? '' : 's'} across ${result.files.length} markdown file${result.files.length === 1 ? '' : 's'}`];
  if (!result.findings.length) return `${lines[0]}\n✓ No broken local links found.`;
  for (const item of result.findings) lines.push(`${item.status === 'broken' ? '!' : '-'} ${item.file}:${item.line} ${item.target} — ${item.message}`);
  return lines.join('\n');
}

export function formatMarkdown(result) {
  const lines = ['# Markdown Link Doctor Report', '', `**${result.summary.broken}** broken · **${result.summary.info}** info · **${result.files.length}** files`, ''];
  if (!result.findings.length) return `${lines.join('\n')}No broken local links found.\n`;
  lines.push('| Status | Location | Target | Message |', '|---|---|---|---|');
  for (const item of result.findings) lines.push(`| ${item.status} | \`${item.file}:${item.line}\` | \`${escapePipes(item.target)}\` | ${escapePipes(item.message)} |`);
  return `${lines.join('\n')}\n`;
}

function escapePipes(value) {
  return String(value).replace(/\|/g, '\\|');
}
