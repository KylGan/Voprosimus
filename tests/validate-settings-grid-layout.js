/* UI-регрессия: ширина карточек, перенос подписей и единая вертикаль управляющих элементов. */
"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const root = path.resolve(__dirname, "..");
const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
const css = fs.readFileSync(path.join(root, "css/style.css"), "utf8");

assert.match(html, /class="difficulty-selector"/);
assert.match(html, /class="difficulty-timer-settings"/);
assert.match(css, /#screen-setup \.difficulty-timer-settings\s*\{[^}]*max-width:\s*none/s,
  "карточки таймеров должны использовать всю доступную ширину");
assert.match(css, /#screen-setup \.difficulty-timer-setting\s*\{[^}]*grid-template-columns:\s*minmax\(0,\s*1fr\)\s+158px/s,
  "все поля таймеров должны иметь общую вертикаль");
assert.match(css, /#screen-setup \.difficulty-timer-input-wrap\s*\{[^}]*grid-template-columns:\s*70px\s+minmax\(0,\s*1fr\)/s,
  "число и диапазон должны располагаться в отдельных фиксированных колонках");
assert.match(css, /grid-template-columns:\s*230px\s+308px\s+minmax\(250px,\s*1fr\)\s+minmax\(190px,\s*1fr\)/,
  "режимные кнопки должны начинаться в одной колонке во всех карточках механик");
assert.match(css, /grid-template-columns:\s*repeat\(auto-fit,\s*minmax\(min\(100%,\s*165px\),\s*1fr\)\)/,
  "карточки сложностей должны переноситься, а не создавать горизонтальное переполнение");
console.log("OK: сетка настроек расширена, поля и парные режимы выровнены.");
