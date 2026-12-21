/* UI-регрессия для частоты выбора области/сложности и подсказки паузы в верхней панели. */
"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const root = path.resolve(__dirname, "..");
const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
const app = fs.readFileSync(path.join(root, "js/app.js"), "utf8");
const css = fs.readFileSync(path.join(root, "css/style.css"), "utf8");
const checks = [];
function check(name, fn) { fn(); checks.push(name); }

check("в настройках есть обе постоянно доступные кнопки частоты", () => {
  const fixed = html.match(/<button[^>]*data-setting-mode-group="topicSelectionFrequencyMode"[^>]*data-setting-mode="fixed"[^>]*>Фиксированная<\/button>/);
  const random = html.match(/<button[^>]*data-setting-mode-group="topicSelectionFrequencyMode"[^>]*data-setting-mode="random"[^>]*>Случайная<\/button>/);
  assert.ok(fixed, "нет кнопки фиксированного режима");
  assert.ok(random, "нет кнопки случайного режима");
});

check("случайный режим позволяет задать нижнюю и верхнюю границы шанса 0–100%", () => {
  assert.match(html, /id="input-topic-selection-chance-min"[^>]*data-setting-number="topicSelectionRandomChanceMinPercent"/);
  assert.match(html, /id="input-topic-selection-chance-max"[^>]*data-setting-number="topicSelectionRandomChanceMaxPercent"/);
  assert.match(html, /Шанс от/);
  assert.match(html, /Новый шанс проверяется перед каждым вопросом · 0–100%/);
});

check("обе кнопки частоты и времени скрытого прогноза остаются видимыми, а активная отмечается визуально", () => {
  assert.match(app, /const keepAllOptionsVisible[^;]*riskChoiceTimeMode/s);
  assert.match(app, /button\.hidden = Boolean\(mode && !selected && !keepAllOptionsVisible\)/);
  assert.match(app, /button\.classList\.toggle\("active", selected\)/);
});

check("переключение между фиксированной и случайной частотой выполняется одним нажатием", () => {
  assert.ok(app.includes('const nextMode = (["topicSelectionFrequencyMode", "mathFrequencyMode", "hiddenPredictionFrequencyMode", "hiddenPredictionTimeMode", "secretAssignmentsTimeMode", "secretAssignmentsOptionsMode", "riskChoiceTimeMode"].indexOf(group) !== -1)'));
  assert.match(app, /else if \(group === "hiddenPredictionFrequencyMode" \|\| group === "hiddenPredictionTimeMode"\) syncHiddenPredictionControls\(\)/);
  assert.match(app, /else if \(group === "topicSelectionFrequencyMode"\) syncTopicSelectionControls\(\)/);
});

check("после переключения видна только соответствующая строка ввода", () => {
  assert.match(app, /topicSelectionFrequencyFixedRow\.hidden = st\.topicSelectionFrequencyMode !== "fixed"/);
  assert.match(app, /topicSelectionFrequencyRandomRow\.hidden = st\.topicSelectionFrequencyMode !== "random"/);
  assert.match(css, /\.topic-selection-frequency-group \.special-setting-value-row\[hidden\]\s*\{\s*display:\s*none\s*!important;/);
});

check("варианты сложности отображаются вертикально на всю ширину, а выбор области сохраняет прежнюю сетку", () => {
  assert.match(app, /dom\.topicSelectionList\.classList\.toggle\("is-difficulty-step", !isCategoryStep\)/);
  assert.match(css, /#screen-topic-selection \.topic-selection-list\.is-difficulty-step\s*\{[^}]*grid-template-columns:\s*minmax\(0,\s*1fr\)/s);
  assert.match(css, /#screen-topic-selection \.topic-selection-list\s*\{[^}]*grid-template-columns:\s*repeat\(2,\s*minmax\(0,\s*1fr\)\)/s);
});

check("подсказка F9/F10 находится ровно один раз в верхней панели рядом с логотипом", () => {
  const idMatches = html.match(/id="round-hotkeys-hint"/g) || [];
  assert.equal(idMatches.length, 1);
  const headerStart = html.indexOf('<header class="top-bar">');
  const headerEnd = html.indexOf("</header>", headerStart);
  const hintPosition = html.indexOf('id="round-hotkeys-hint"');
  assert.ok(hintPosition > headerStart && hintPosition < headerEnd);
  assert.doesNotMatch(html.slice(html.indexOf('<section id="screen-round"'), html.indexOf('<section id="screen-round-result"')), /id="round-hotkeys-hint"/);
});

check("подсказка выравнивается по центру верхней строки и скрывается вне игрового вопроса", () => {
  assert.match(css, /\.top-bar-hotkeys-hint\s*\{[^}]*left:\s*50%[^}]*transform:\s*translate\(-50%,\s*-50%\)/s);
  assert.match(app, /dom\.roundHotkeysHint\.hidden = screenId !== "screen-round"/);
});

console.log("Вопросимус — UI-проверки частоты выбора и верхней панели");
console.log(JSON.stringify({ passed: true, totalChecks: checks.length, checks }, null, 2));
