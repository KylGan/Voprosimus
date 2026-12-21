/* Регрессионные проверки случайных настроек и элементов интерфейса. */
"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const root = path.resolve(__dirname, "..");
const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
const app = fs.readFileSync(path.join(root, "js/app.js"), "utf8");
const game = fs.readFileSync(path.join(root, "js/game.js"), "utf8");
const css = fs.readFileSync(path.join(root, "css/style.css"), "utf8");
const checks = [];
function check(name, fn) { fn(); checks.push(name); }

check("скрытый прогноз имеет фиксированную/случайную частоту и случайный шанс", () => {
  assert.match(html, /data-setting-mode-group="hiddenPredictionFrequencyMode"[^>]*data-setting-mode="fixed"/);
  assert.match(html, /data-setting-mode-group="hiddenPredictionFrequencyMode"[^>]*data-setting-mode="random"/);
  assert.match(html, /id="input-hidden-prediction-chance-min"[^>]*data-setting-number="hiddenPredictionRandomChanceMinPercent"/);
  assert.match(html, /id="input-hidden-prediction-chance-max"[^>]*data-setting-number="hiddenPredictionRandomChanceMaxPercent"/);
  assert.match(html, /data-setting-mode-group="hiddenPredictionTimeMode"[^>]*data-setting-mode="random"/);
  assert.match(game, /_getRandomChanceDecision\("hiddenPredictionRoundDecisions"/);
  assert.match(game, /getHiddenPredictionDuration\(\)/);
});

check("серии побед и поражений имеют отдельные диапазоны случайного шанса", () => {
  assert.match(html, /id="input-win-streak-chance-min"[^>]*data-setting-number="winStreakRandomChanceMinPercent"/);
  assert.match(html, /id="input-win-streak-chance-max"[^>]*data-setting-number="winStreakRandomChanceMaxPercent"/);
  assert.match(html, /id="input-loss-streak-chance-min"[^>]*data-setting-number="lossStreakRandomChanceMinPercent"/);
  assert.match(html, /id="input-loss-streak-chance-max"[^>]*data-setting-number="lossStreakRandomChanceMaxPercent"/);
  assert.match(game, /winStreakRandomChanceMinPercent/);
  assert.match(game, /lossStreakRandomChanceMinPercent/);
});

check("у права на риск есть выбор фиксированного/случайного времени", () => {
  assert.match(html, /data-setting-mode-group="riskChoiceTimeMode"[^>]*data-setting-mode="fixed"/);
  assert.match(html, /data-setting-mode-group="riskChoiceTimeMode"[^>]*data-setting-mode="random"/);
  assert.match(game, /getRiskSelectionDuration\(\)/);
  assert.match(app, /"riskChoiceTimeMode"\].indexOf\(group\)/);
});

check("случайная выборка областей и сложностей допускает любую непустую величину пула", () => {
  assert.match(html, /id="chk-randomize-categories-on-match"/);
  assert.match(html, /id="chk-randomize-difficulties-on-match"/);
  assert.match(game, /_chooseRandomNonEmptySubset\(items\)/);
  assert.match(game, /randomizeCategoriesOnMatch/);
  assert.match(game, /randomizeDifficultiesOnMatch/);
});

check("секретные задания поддерживают шанс, случайный таймер и случайные категории", () => {
  assert.match(html, /id="chk-secret-assignments-random-chance"/);
  assert.match(html, /data-setting-mode-group="secretAssignmentsTimeMode"[^>]*data-setting-mode="random"/);
  assert.match(html, /id="chk-secret-assignments-randomize-categories"/);
  assert.match(game, /_sampleMatchChance\(/);
  assert.match(game, /_getSecretAssignmentSelectionDuration\(/);
  assert.match(game, /secretAssignmentsRandomizeCategories/);
});

check("у скрытого прогноза вертикальный список и игровая кнопка подтверждения", () => {
  assert.match(html, /id="hidden-prediction-list" class="hidden-prediction-list"/);
  assert.match(html, /id="btn-hidden-prediction-confirm" class="btn btn-primary hidden-prediction-confirm"/);
  assert.match(css, /\.hidden-prediction-list\s*\{[^}]*grid-template-columns:\s*minmax\(0,\s*1fr\)[^}]*grid-auto-flow:\s*row/s);
  assert.match(css, /\.hidden-prediction-confirm\s*\{[^}]*background:\s*var\(--accent-primary\)/s);
});

check("центральный таймер остаётся между игроками на узком экране и скрывается без активного таймера", () => {
  assert.match(css, /@media \(max-width: 900px\)\s*\{\s*#screen-round \.game-hud\s*\{[^}]*grid-template-columns:\s*minmax\(0,\s*1fr\) minmax\(84px,\s*\.58fr\) minmax\(0,\s*1fr\)/s);
  assert.match(app, /setCenterTimerVisible\(hasCenterTimer\)/);
  assert.match(app, /setCenterTimerVisible\(Number\(selection\.durationSec\) > 0\)/);
});

check("клавиши способностей наследуют шрифт интерфейса", () => {
  assert.match(css, /\.ability-hud button kbd\s*\{[^}]*font-family:\s*inherit !important/s);
});

check("три кнопки финального экрана находятся выше итогового заголовка", () => {
  const finalStart = html.indexOf('<section id="screen-final"');
  const finalEnd = html.indexOf('<section id="screen-', finalStart + 1);
  const finalScreen = html.slice(finalStart, finalEnd > 0 ? finalEnd : undefined);
  assert.ok(finalScreen.indexOf("final-action-buttons") >= 0);
  assert.ok(finalScreen.indexOf("final-action-buttons") < finalScreen.indexOf("final-screen-kicker"));
});

check("общая настройка времени раунда не отображается", () => {
  assert.doesNotMatch(html, /id="input-custom-timer"|Время одного раунда/);
  assert.doesNotMatch(game, /this\.matchState\.roundDurationSec/);
});

console.log(`Проверки случайных механик и UI: ${checks.length}/${checks.length} пройдено.`);
