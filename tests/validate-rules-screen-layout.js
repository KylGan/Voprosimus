"use strict";
const fs = require("fs");
const path = require("path");
const root = path.resolve(__dirname, "..");
const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
const css = fs.readFileSync(path.join(root, "css/style.css"), "utf8");
const app = fs.readFileSync(path.join(root, "js/app.js"), "utf8");
const checks = [];
function check(name, fn) {
  try { fn(); checks.push({ name, ok: true }); }
  catch (error) { checks.push({ name, ok: false, error: error.message }); }
}
function assert(condition, message) { if (!condition) throw new Error(message); }
check("экран правил содержит видимый статический контент", () => {
  assert(/<section id="screen-info" class="screen"/.test(html), "нет секции screen-info");
  assert(/class="rules-intro"/.test(html), "нет вводного текста правил");
  assert((html.match(/class="rules-card(?: rules-card-wide)?"/g) || []).length >= 10, "не найдены карточки правил");
});
check("правила игры содержат последовательные разделы о компьютере и одиночном режиме", () => {
  const numbers = Array.from(html.matchAll(/<span class="rules-number">(\d{2})<\/span>/g), match => Number(match[1]));
  assert(numbers.length === 18, "ожидалось 18 разделов правил");
  assert(numbers.every((value, index) => value === index + 1), "номера правил должны идти подряд от 01 до 18");
  const botIndex = html.indexOf("> Игра с ботом</div>");
  const soloIndex = html.indexOf("> Одиночная игра</div>");
  const durationIndex = html.indexOf("> Продолжительность матча</div>");
  assert(botIndex > 0 && soloIndex > botIndex && durationIndex > soloIndex, "новые разделы должны стоять после формата игры и до продолжительности матча");
  assert(/сила[\s\S]*скорость[\s\S]*уверенность/i.test(html.slice(botIndex, soloIndex)), "раздел бота должен описывать три независимые характеристики");
  assert(/только <strong>Игрок \(P1\)<\/strong>[\s\S]*Скрытый прогноз/.test(html.slice(soloIndex, durationIndex)), "раздел соло должен описывать одного участника и отсутствие скрытого прогноза");
});
check("при открытии правил отдельный класс назначается app-shell", () => {
  assert(/appShell\.classList\.toggle\("rules-layout-open",\s*rulesScreenOpen\)/.test(app), "нет отдельного класса раскладки на app-shell");
});
check("шапка и правила принудительно размещаются в двух последовательных строках Grid", () => {
  const block = css.match(/body\.rules-screen-open \.app-shell\.rules-layout-open\s*\{([^}]*)\}/s);
  assert(block, "нет отдельного Grid-контейнера правил");
  assert(/display:\s*grid\s*!important/.test(block[1]), "app-shell не переводится в Grid");
  assert(/grid-template-rows:\s*max-content\s+max-content\s*!important/.test(block[1]), "нет двух строк автоматической высоты");
  assert(/align-content:\s*start\s*!important/.test(block[1]), "Grid может распределить свободную высоту");
  const header = css.match(/body\.rules-screen-open \.app-shell\.rules-layout-open > \.top-bar\s*\{([^}]*)\}/s);
  const rules = css.match(/body\.rules-screen-open \.app-shell\.rules-layout-open > #screen-info\.active\s*\{([^}]*)\}/s);
  assert(header && /grid-row:\s*1\s*!important/.test(header[1]), "шапка не закреплена в первой строке");
  assert(rules && /grid-row:\s*2\s*!important/.test(rules[1]), "правила не закреплены во второй строке");
});
check("экран правил и карточка не резервируют пустую высоту viewport", () => {
  const block = css.match(/body\.rules-screen-open \.app-shell\.rules-layout-open > #screen-info\.active\s*\{([^}]*)\}/s);
  assert(block, "нет правила раскладки screen-info");
  assert(/height:\s*auto\s*!important/.test(block[1]), "высота экрана не автоматическая");
  assert(/min-height:\s*0\s*!important/.test(block[1]), "не сброшена минимальная высота");
  assert(/position:\s*static\s*!important/.test(block[1]), "экран может оставаться позиционированным вне потока");
});
check("прокрутка сбрасывается после двух перерасчётов раскладки", () => {
  assert(/requestAnimationFrame\(function\s*\(\)\s*\{\s*global\.requestAnimationFrame\(resetPageScroll\)/.test(app), "нет двойного отложенного сброса прокрутки");
});
const failed = checks.filter(x => !x.ok);
for (const item of checks) console.log((item.ok ? "PASS " : "FAIL ") + item.name + (item.error ? " — " + item.error : ""));
console.log(`${checks.length - failed.length}/${checks.length} проверок пройдено`);
if (failed.length) process.exit(1);
