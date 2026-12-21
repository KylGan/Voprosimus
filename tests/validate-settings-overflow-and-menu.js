/* Проверка удаления выходящих за границы подсказок и кнопки возврата в меню. */
"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const root = path.resolve(__dirname, "..");
const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
const css = fs.readFileSync(path.join(root, "css/style.css"), "utf8");

const mathPanel = html.match(/<section class="risk-settings-panel math-settings-panel"[\s\S]*?<\/section>/);
assert.ok(mathPanel, "Блок математических раундов должен существовать");
assert.ok(!mathPanel[0].includes("Интервал разыгрывается заново"), "Удалена длинная подсказка о частоте математических раундов");
assert.ok(!mathPanel[0].includes("Лёгкий уровень: от 3 операций"), "Удалена длинная подсказка об уровнях математики");

const secretPanel = html.match(/<section class="secret-assignment-settings-panel"[\s\S]*?<\/section>/);
assert.ok(secretPanel, "Блок секретных заданий должен существовать");
assert.ok(!secretPanel[0].includes("Можно включить любую комбинацию категорий"), "Удалена длинная подсказка о категориях секретных заданий");

const transition = html.match(/<section id="screen-series-transition"[\s\S]*?<\/section>/);
assert.ok(transition, "Экран перехода между играми должен существовать");
assert.match(transition[0], /data-nav-screen="screen-menu"[^>]*>Вернуться в меню<\/button>/, "На экране перехода есть кнопка возврата в меню");
assert.match(css, /\.series-transition-actions[\s\S]*?justify-content:\s*center/);
console.log("OK: подсказки удалены, кнопка меню и её стили присутствуют.");
