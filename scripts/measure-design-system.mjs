import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import { join, sep } from 'node:path';

const baseline = process.argv[2] ?? 'ba2195e';
const git = args => execFileSync('git', args, { encoding: 'utf8', maxBuffer: 8_000_000 });
const extensions = /\.(ts|html|css)$/;
const before = git(['ls-tree', '-r', '--name-only', baseline, 'src']).split(/\r?\n/)
  .filter(file => extensions.test(file)).map(file => [file, git(['show', `${baseline}:${file}`])]);
const after = readdirSync('src', { recursive: true }).filter(file => extensions.test(file))
  .map(file => [`src/${file.split(sep).join('/')}`, readFileSync(join('src', file), 'utf8')]);

function count(files, matcher) {
  return files.reduce((total, [, source]) => total + Array.from(source.matchAll(matcher)).length, 0);
}

function measure(files) {
  const shared = files.filter(([path]) => path.startsWith('src/app/shared/') && path.endsWith('.ts'));
  const templates = files.filter(([path]) => path.endsWith('.html') && !path.includes('/design-system/'));
  const css = files.filter(([path]) => path.endsWith('.css'));
  const blocks = new Map();
  for (const [, source] of css) {
    for (const [, block] of source.replace(/\/\*[^]*?\*\//g, '').matchAll(/\{([^{}]+)\}/g)) {
      if ((block.match(/;/g) ?? []).length < 3) continue;
      const body = block.replace(/\s+/g, '');
      blocks.set(body, (blocks.get(body) ?? 0) + 1);
    }
  }
  return {
    sharedSelectors: count(shared, /^\s*(?:@Directive\(\{ )?selector: '\S[^']*'/gm),
    repeatedStringOptionLoops: count(templates, /@for \((\w+) of [\w.]+(?:\(\))?; track \1\) \{\s*<option \[value\]="\1">\{\{ \1 \}\}<\/option>\s*\}/g),
    pageHeadersUsingDirective: count(templates, /<header appPageHeader\b/g),
    migratedTemplates: templates.filter(([, source]) => /appPageHeader|appSelectOptions|<app-data-table\b/.test(source)).length,
    projectedTableUsages: count(templates, /<app-data-table\b[^>]*>\s*<table\b/g),
    configuredTableUsages: count(templates, /<app-data-table\b[^>]*\[columns\]=/g),
    duplicateCssBodies: [...blocks.values()].reduce((count, occurrences) => count + occurrences - 1, 0),
    literalFontSizes: count(css, /(?<![\w-])font-size:\s*\d+px\b/g),
  };
}

const previous = measure(before);
const current = measure(after);
console.table(Object.fromEntries(Object.keys(previous).map(key => [key, { before: previous[key], after: current[key] }])));
