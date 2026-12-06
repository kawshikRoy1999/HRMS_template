import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join, normalize } from 'node:path';
import ts from 'typescript';

const files = readdirSync('src/app', { recursive: true })
  .filter(file => file.endsWith('.ts'))
  .map(file => join('src/app', file));
const edges = new Map();
const problems = [];
const sharedSelectors = new Map();
const uiPrefix = normalize('src/app/shared/ui/');
const featurePrefixes = ['auth', 'platform', 'employees', 'attendance', 'leave', 'masters', 'settings', 'operations', 'dashboard', 'design-system']
  .map(feature => normalize(`src/app/${feature}/`));

for (const file of files) {
  const code = readFileSync(file, 'utf8');
  const source = ts.createSourceFile(file, code, ts.ScriptTarget.Latest);
  const targets = [];
  if (file.startsWith(normalize('src/app/shared/'))) {
    for (const [, selectors] of code.matchAll(/\bselector:\s*'([^']+)'/g)) {
      for (const selector of selectors.split(',').map(value => value.trim())) {
        if (sharedSelectors.has(selector)) problems.push(`Duplicate shared selector ${selector} in ${file} and ${sharedSelectors.get(selector)}.`);
        sharedSelectors.set(selector, file);
      }
    }
  }
  for (const statement of source.statements) {
    if (!ts.isImportDeclaration(statement) && !ts.isExportDeclaration(statement)) continue;
    const specifier = statement.moduleSpecifier;
    if (!specifier || !ts.isStringLiteral(specifier) || !specifier.text.startsWith('.')) continue;
    const base = join(dirname(file), specifier.text);
    const target = [base + '.ts', join(base, 'index.ts')].find(path => existsSync(path));
    if (!target) continue;
    if (file.startsWith(uiPrefix) && featurePrefixes.some(prefix => target.startsWith(prefix))) {
      problems.push(`${file} imports business feature ${target}`);
    }
    if (statement.isTypeOnly || statement.importClause?.isTypeOnly) continue;
    const bindings = statement.importClause?.namedBindings;
    if (!statement.importClause?.name && bindings && ts.isNamedImports(bindings) && bindings.elements.length
      && bindings.elements.every(element => element.isTypeOnly)) continue;
    targets.push(target);
  }
  edges.set(file, targets);
}

const retiredUi = /<\/?(?:app-table-region|app-status-chip)\b|\b(?:appIconButton|ui-button-danger)\b/g;
for (const template of readdirSync('src/app', { recursive: true }).filter(file => /\.(html|ts)$/.test(file))) {
  const file = join('src/app', template);
  const source = readFileSync(file, 'utf8');
  for (const match of source.matchAll(retiredUi)) {
    problems.push(`${file}: replace retired UI ${match[0]} with app-data-table, app-status or appButton.`);
  }
  if (file !== normalize('src/app/shared/ui/ui-file-picker.ts') && /<input\b[^>]*\btype\s*=\s*["']file["']/i.test(source)) {
    problems.push(`${file}: use app-file-picker for native file selection.`);
  }
  if (!file.endsWith('.html')) continue;
  for (const [, control, attributes] of source.matchAll(/<(select|dialog)\b((?:[^>"']|"[^"]*"|'[^']*')*)>/g)) {
    const required = control === 'select' ? /\bappControl\b/ : /\bappDialog\b/;
    if (!required.test(attributes)) problems.push(`${file}: use the shared ${control === 'select' ? 'appControl' : 'appDialog'} directive on <${control}>.`);
  }
}

const visited = new Set();
const active = new Set();
function visit(file) {
  if (active.has(file)) {
    problems.push(`Static import cycle: ${[...active].slice([...active].indexOf(file)).concat(file).join(' -> ')}`);
    return;
  }
  if (visited.has(file)) return;
  active.add(file);
  for (const dependency of edges.get(file) ?? []) visit(dependency);
  active.delete(file);
  visited.add(file);
}
for (const file of files) visit(file);

const styles = readFileSync('src/styles.css', 'utf8');
const defaultTokens = styles.slice(styles.indexOf(':root {'), styles.indexOf('\n}'));
const names = new Set();
for (const [, name, value] of defaultTokens.matchAll(/^\s*(--[\w-]+):\s*([^;]+);/gm)) {
  if (names.has(name)) problems.push(`Duplicate default token ${name}`);
  if (value === `var(${name})`) problems.push(`Self-referencing default token ${name}`);
  names.add(name);
}

if (problems.length) {
  console.error(problems.join('\n'));
  process.exitCode = 1;
} else {
  console.log(`check:architecture: ${files.length} files, ${sharedSelectors.size} unique shared selector forms, ${names.size} unique default tokens, no static import cycles or shared UI business imports.`);
}
