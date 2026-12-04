// Fails when a literal colour appears outside the primitive palette in src/styles.css.
// Literal colour values belong only between `palette:start` and `palette:end`.
// Everything else must use var(--token).
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

const roots = ['src', 'public'];
const extensions = /\.(css|scss|html|ts|svg)$/;
const named = 'white|black|red|green|blue|gray|grey|orange|yellow|purple|violet|pink|teal|navy|silver|maroon|olive|lime|aqua|fuchsia|indigo|brown|cyan|magenta|gold';
const patterns = [
  /#[0-9a-f]{3,8}\b/gi,
  /\b(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch)\(/gi,
  new RegExp(String.raw`(?:color|background(?:-color)?|fill|stroke|stop-color|border(?:-[a-z]+)?-color|outline-color|accent-color|caret-color)\s*[:=]\s*["']?(?:${named})\b`, 'gi'),
];

function files(dir) {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? files(path) : extensions.test(name) ? [path] : [];
  });
}

const problems = [];
for (const file of roots.flatMap(files)) {
  const isTokenFile = relative('.', file).split(sep).join('/') === 'src/styles.css';
  let inPalette = false;
  readFileSync(file, 'utf8').split(/\r?\n/).forEach((line, index) => {
    if (isTokenFile && line.includes('palette:start')) inPalette = true;
    if (isTokenFile && line.includes('palette:end')) inPalette = false;
    if (inPalette) return;
    const code = line.replace(/\/\*.*?\*\/|\/\/.*$/g, '').replace(/&#x?[0-9a-f]+;/gi, '');
    for (const pattern of patterns) {
      for (const match of code.matchAll(pattern)) problems.push(`${file}:${index + 1}  ${match[0]}`);
    }
  });
}

if (problems.length) {
  console.error(`Hard-coded colours found. Use a token from src/styles.css instead:\n${problems.join('\n')}`);
  process.exit(1);
}
console.log('check:colors: no hard-coded colours outside the palette.');
