/* Audits all static player-facing HTML text and translatable attributes. */
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.resolve(__dirname, '..');
const jsRoot = path.join(root, 'js');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8')
  .replace(/<!--[\s\S]*?-->/g, '')
  .replace(/<script\b[^>]*>[\s\S]*?<\/script\s*>/gi, '')
  .replace(/<style\b[^>]*>[\s\S]*?<\/style\s*>/gi, '');

const context = { console, setTimeout, clearTimeout, setInterval, clearInterval };
context.window = context;
context.globalThis = context;
vm.createContext(context);
function run(relativePath) {
  const file = path.join(jsRoot, relativePath);
  vm.runInContext(fs.readFileSync(file, 'utf8'), context, { filename: relativePath });
}
run('data.js');
run('flags.js');
run('i18n.js');
for (const file of fs.readdirSync(jsRoot)
  .filter((name) => /^i18n.*\.js$/.test(name) && name !== 'i18n.js')
  .sort()) run(file);
context.GameI18n.setLanguage('en');

function decodeEntities(value) {
  const named = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: '\u00a0' };
  return value.replace(/&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos|nbsp);/gi, (whole, entity) => {
    if (entity[0] !== '#') return named[entity.toLowerCase()] ?? whole;
    const hex = entity[1].toLowerCase() === 'x';
    const number = Number.parseInt(entity.slice(hex ? 2 : 1), hex ? 16 : 10);
    return Number.isFinite(number) ? String.fromCodePoint(number) : whole;
  });
}

const rows = [];
const cyrillic = /[А-Яа-яЁё]/;
const translatableAttributes = new Set([
  'title', 'aria-label', 'aria-description', 'placeholder', 'data-duo-text', 'data-solo-text',
  'data-duo-aria-label', 'data-solo-aria-label', 'data-duo-title', 'data-solo-title', 'alt', 'value'
]);
for (const match of html.matchAll(/>([^<]+)</g)) {
  const value = decodeEntities(match[1]);
  if (value.trim() && cyrillic.test(value)) rows.push({ where: 'text node', value });
}
for (const tag of html.matchAll(/<[a-z][^>]*>/gi)) {
  const tagName = (tag[0].match(/^<([a-z]+)/i) || [null, 'unknown'])[1];
  for (const attr of tag[0].matchAll(/([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)) {
    const name = attr[1].toLowerCase();
    if (!translatableAttributes.has(name)) continue;
    const value = decodeEntities(attr[2] ?? attr[3] ?? '');
    if (value && cyrillic.test(value)) rows.push({ where: `<${tagName} ${name}>`, value });
  }
}

const missing = [];
for (const row of rows) {
  const translated = context.GameI18n.t(row.value);
  if (cyrillic.test(translated)) missing.push({ ...row, translated });
}
if (missing.length) {
  console.error('Untranslated static HTML strings: ' + missing.length + ' / ' + rows.length);
  for (const row of missing.slice(0, 100)) console.error(JSON.stringify(row));
  process.exitCode = 1;
} else {
  console.log('HTML localisation audit passed: ' + rows.length + ' static text nodes and translatable attributes checked; 0 untranslated.');
}
