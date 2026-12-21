/* Проверка целостности HTML, локальных ресурсов и базовой доступности. */
"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const root = path.resolve(__dirname, "..");
const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
const readme = fs.readFileSync(path.join(root, "README.md"), "utf8");
const checks = [];
function check(name, fn) { fn(); checks.push(name); }
function count(pattern, text) { return (text.match(pattern) || []).length; }

check("основные контейнеры div и section сбалансированы", () => {
  assert.equal(count(/<div\b/gi, html), count(/<\/div\s*>/gi, html), "Количество div-тегов не совпадает");
  assert.equal(count(/<section\b/gi, html), count(/<\/section\s*>/gi, html), "Количество section-тегов не совпадает");
});
check("все ID HTML уникальны", () => {
  const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map(match => match[1]);
  assert.equal(new Set(ids).size, ids.length, "В index.html есть повторяющиеся id");
});
check("каждое числовое поле способности имеет доступное имя", () => {
  const fields = [...html.matchAll(/<input\b(?=[^>]*\bdata-ability-field="([^"]+)")[^>]*>/gi)];
  assert.equal(fields.length, 27, "Ожидается 27 полей настроек способностей");
  fields.forEach(match => assert.match(match[0], /\baria-label="[^"]+"/i, `Нет aria-label у ${match[1]}`));
});
check("сложности математики и ползунки громкости подписаны", () => {
  ["math-example-difficulty", "math-equation-difficulty", "range-music-vol", "range-sfx-vol"].forEach(id => {
    const tag = html.match(new RegExp(`<[^>]+\\bid="${id}"[^>]*>`, "i"));
    assert.ok(tag, `Не найден элемент ${id}`);
    assert.match(tag[0], /\baria-label="[^"]+"/i, `Нет доступного имени у ${id}`);
  });
});
check("метаданные страницы и favicon присутствуют", () => {
  assert.match(html, /<meta\s+name="description"/i);
  assert.match(html, /property="og:title"/i);
  assert.match(html, /href="assets\/favicon\.svg"/i);
  assert.ok(fs.existsSync(path.join(root, "assets", "favicon.svg")));
});
check("локальные CSS, JS и favicon-файлы существуют", () => {
  const refs = [...html.matchAll(/(?:src|href)="((?:css|js|assets)\/[^"#?]+)"/gi)].map(match => match[1]);
  assert.ok(refs.length > 0);
  refs.forEach(ref => assert.ok(fs.existsSync(path.join(root, ref)), `Отсутствует локальный ресурс ${ref}`));
});
check("описание сетевого режима раскрывает P2P-ограничения и риск IP-приватности", () => {
  assert.match(html, /публичный STUN Google/i);
  assert.match(html, /публичный IP-адрес/i);
  assert.match(readme, /публичный IP-адрес/i);
});
check("README не ссылается на отсутствующие P2P-документы", () => {
  assert.doesNotMatch(readme, /P2P_ПОДКЛЮЧЕНИЕ\.md|P2P_ВНЕДРЕНИЕ\.md/);
});

console.log(`OK: ${checks.length} проверок целостности документа.`);
