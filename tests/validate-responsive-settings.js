/* Структурные регрессионные проверки адаптивности экрана настроек. */
"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const root = path.resolve(__dirname, "..");
const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
const css = fs.readFileSync(path.join(root, "css/style.css"), "utf8");
const checks = [];
function check(name, fn) { fn(); checks.push(name); }

check("оба регулятора громкости имеют общий адаптивный класс", () => {
  assert.equal((html.match(/class="volume-control-row"/g) || []).length, 2);
  assert.match(html, /id="range-music-vol"/);
  assert.match(html, /id="range-sfx-vol"/);
});

check("узкая сетка настроек переопределяет минимальную ширину колонок", () => {
  assert.match(css, /@media\s*\(max-width:\s*640px\)[\s\S]*?#screen-settings\s+\.settings-grid\s*\{\s*grid-template-columns:\s*minmax\(0,\s*1fr\)/);
});

check("строки переназначения клавиш могут переносить содержимое на ширине до 1100 px", () => {
  assert.match(css, /@media\s*\(max-width:\s*1100px\)[\s\S]*?#screen-settings\s+\.keybind-row\s*\{[\s\S]*?flex-wrap:\s*wrap/);
  assert.match(css, /#screen-settings\s+\.keybind-row\s*>\s*div:last-child[\s\S]*?max-width:\s*100%/);
});

check("селектор звукового стиля и подписи ползунков не расширяют мобильный экран", () => {
  assert.match(css, /#screen-settings\s+label\[for="select-sound-style"\][\s\S]*?flex-wrap:\s*wrap/);
  assert.match(css, /#screen-settings\s+#select-sound-style\s*\{/);
  assert.match(css, /#screen-settings\s+\.volume-control-row\s*\{[\s\S]*?grid-template-columns:\s*minmax\(0,\s*1fr\)\s+auto/);
});

console.log(`Проверки адаптивности настроек: ${checks.length}/${checks.length} пройдено.`);
