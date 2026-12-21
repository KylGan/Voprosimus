/*
 * Регрессионные проверки компактного игрового экрана и отображения права на риск.
 * Запуск: node tests/validate-round-viewport.js
 */
"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const root = path.resolve(__dirname, "..");
const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
const css = fs.readFileSync(path.join(root, "css/style.css"), "utf8");
const app = fs.readFileSync(path.join(root, "js/app.js"), "utf8");
const checks = [];
function check(name, fn) { fn(); checks.push(name); }
check("нижняя подсказка по клавишам удалена с экрана раунда", () => {
  assert.doesNotMatch(html, /class=["']mouse-hint-bar["']/);
});
check("контрольный вопрос в игровом раунде отображается одной короткой надписью без пояснений", () => {
  assert.doesNotMatch(html, /special-round-banner|special-round-rules-hint/);
  assert.match(app, /englishRoundUi \? "Challenge Question · Round " : "Контрольный вопрос · раунд "/);
  assert.match(app, /matchState\.durationMode === "time"[\s\S]*?Challenge Question · Round /);
  assert.doesNotMatch(html, /Оба игрока могут получить очки за правильный ответ/);
});
check("кнопки отказа скрыты во время выбора уверенности", () => {
  assert.match(app, /if \(dom\.skipActions\) dom\.skipActions\.hidden = true;/);
  assert.match(css, /#screen-round\.is-confidence-selection #skip-actions\s*\{\s*display:\s*none\s*!important;/);
});
check("статусы уверенности расположены отдельно в HUD каждого игрока", () => {
  assert.match(html, /id="hud-p1-confidence" class="player-confidence-status p1"/);
  assert.match(html, /id="hud-p2-confidence" class="player-confidence-status p2"/);
  assert.match(app, /renderPlayerConfidenceLabels\(!isSpecial \? getNetworkViewerRoundState\(roundState, networkMode \? network\.localSide : null\)\.confidenceSelection : null\)/);
  assert.match(app, /item\.choice === "confident" \? "Уверенно" : "Осторожно"/);
  assert.doesNotMatch(html, /confidence-round-summary/);
});
check("при переключении вкладок сбрасывается прежняя позиция прокрутки", () => {
  assert.match(app, /global\.scrollTo\(0, 0\)/);
  assert.match(app, /document\.documentElement\.scrollTop = 0/);
});
check("для широкого экрана включена компоновка раунда в пределах высоты окна", () => {
  assert.match(css, /@media \(min-width: 901px\)\s*\{[\s\S]*?body:has\(#screen-round\.active\)[\s\S]*?height:\s*100vh/);
  assert.match(css, /#screen-round\s+\.answers-stack\s*\{[\s\S]*?min-height:\s*0/);
  assert.match(css, /#screen-round\s+\.answer-card\s*\{[\s\S]*?min-height:\s*0/);
});
console.log(`Проверки компактного экрана: ${checks.length}/${checks.length} пройдено.`);
