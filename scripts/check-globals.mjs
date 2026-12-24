import fs from 'node:fs';
import path from 'node:path';

/**
 * Lightweight static check for unimported cross-module function calls in src/.
 * Prevents runtime ReferenceErrors (e.g. calling playSfx() without importing it)
 * even in environments where native tsc binaries are unavailable.
 */

function walk(dir) {
  let out = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) out = out.concat(walk(p));
    else if (/\.(ts|tsx)$/.test(e.name) && !/\.test\.ts$/.test(e.name)) out.push(p);
  }
  return out;
}

const files = walk('src');
const exported = new Map();

for (const f of files) {
  const txt = fs.readFileSync(f, 'utf8');
  for (const m of txt.matchAll(/export\s+(?:async\s+)?function\s+([A-Za-z_][A-Za-z0-9_]*)/g)) {
    const name = m[1];
    if (name.length <= 3) continue;
    if (!exported.has(name)) exported.set(name, []);
    exported.get(name).push(f);
  }
}

const IGNORE_NAMES = new Set([
  'get', 'set', 'find', 'load', 'save', 'reset', 'init', 'start', 'stop',
  'render', 'refresh', 'update', 'clear', 'close', 'open', 'show', 'hide',
  'check', 'validate', 'format', 'parse', 'calc', 'compute', 'build', 'create',
  'move', 'play', 'pause', 'tick', 'step', 'sync', 'fetch', 'send', 'post',
  'push', 'sort', 'filter', 'repair', 'takeJob', 'hitchTrailer', 'startRepair',
  'getPartEffectiveCost'
]);

const CSS_FUNCS = /(?:rgba|rgb|hsl|hsla|linear-gradient|radial-gradient|conic-gradient|calc|var|minmax|repeat|translate|translateX|translateY|scale|rotate|cubic-bezier|drop-shadow|blur|brightness|contrast|saturate|env|url|clamp)$/i;

const errors = [];

for (const f of files) {
  const raw = fs.readFileSync(f, 'utf8');
  const clean = raw.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '');
  const declared = new Set();

  for (const m of clean.matchAll(/import\s+(?:type\s+)?([\s\S]*?)\s+from\s+['"]/g)) {
    for (const tok of m[1].matchAll(/[A-Za-z_][A-Za-z0-9_]*/g)) declared.add(tok[0]);
  }
  for (const m of clean.matchAll(/(?:function|const|let|var|class|interface|type|enum)\s+([A-Za-z_][A-Za-z0-9_]*)/g)) {
    declared.add(m[1]);
  }

  const lines = clean.split('\n');
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    // Skip lines that are clearly template/prose text inside strings
    if (/description:|message:|subtitle:|label:|toast\(/.test(line) && /`/.test(line)) continue;
    for (const m of line.matchAll(/(?<![.\w$])([A-Za-z_][A-Za-z0-9_]{4,})\s*\(/g)) {
      const name = m[1];
      if (IGNORE_NAMES.has(name) || declared.has(name)) continue;
      if (!exported.has(name)) continue;
      if (CSS_FUNCS.test(name)) continue;
      const before = line.slice(Math.max(0, m.index - 12), m.index);
      if (/\b(?:function|class|new|get|set|async|static)\s+$/.test(before)) continue;
      // Ignore object/class method declarations ending with `{` on same line
      if (/^\s*(?:async\s+)?[A-Za-z_]\w*\s*\([^)]*\)\s*(?::\s*[^{]+)?\{/.test(line.slice(m.index))) continue;
      errors.push(`${f}:${i + 1} -> unimported call ${name}() (exported in ${exported.get(name)[0]})`);
    }
  }
}

if (errors.length > 0) {
  console.error('Missing import check FAILED:');
  for (const e of errors) console.error(' ', e);
  process.exit(1);
}
console.log(`check-globals: OK (${files.length} files scanned, 0 unimported calls)`);
