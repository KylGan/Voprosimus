/* Регрессия оформления и параметров одиночного режима. */
"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const root = path.resolve(__dirname, "..");
const read = file => fs.readFileSync(path.join(root, file), "utf8");
const html = read("index.html");
const css = read("css/style.css");
const app = read("js/app.js");
const game = read("js/game.js");

global.window = global;
global.localStorage = { getItem() { return null; }, setItem() {}, removeItem() {} };
global.document = { documentElement: { setAttribute() {} }, body: { classList: { add() {}, remove() {} } } };
require(path.join(root, "js/secret-assignments.js"));
const SecretAssignments = global.GeoSecretAssignments;

const checks = [];
function check(name, fn) { fn(); checks.push(name); }

check("сетевая приватность размечена как сетевые параметры и скрывается в соло на всём интерфейсе", () => {
  [
    "hidden-prediction-network-privacy network-only-setting",
    "secret-assignment-visibility-options network-only-setting",
    "ability-privacy-options network-only-setting",
    'class="network-only-setting">В сетевой игре паузой' 
  ].forEach(part => assert.ok(html.includes(part), "Не найдена сетевая настройка: " + part));
  assert.match(css, /\.app-shell\.is-solo-mode \.network-only-setting,\s*\.app-shell\.is-solo-mode #screen-setup \.duo-only-setting,[\s\S]*?\.app-shell\.is-bot-mode \.network-only-setting\s*\{[^}]*display:\s*none\s*!important/s);
  assert.ok(css.includes(".app-shell.is-solo-mode #screen-setup .duo-only-setting,"), "дуэльные настройки должны скрываться в соло");
});

check("механика «Скрытый прогноз» недоступна в настройках и игровом процессе соло", () => {
  assert.match(html, /class="[^"]*hidden-prediction-settings-panel[^"]*duo-only-setting[^"]*"/);
  assert.ok(css.includes(".app-shell.is-solo-mode #screen-setup .duo-only-setting,"), "дуэльные настройки должны скрываться в соло");
  assert.match(game, /if \(!soloMode && cfg\.hiddenPredictionEnabled\)/);
  assert.match(game, /hiddenPredictionEnabled:\s*!soloMode && Boolean\(cfg\.hiddenPredictionEnabled\)/);
  assert.match(app, /playerKey === "solo" && group\.title === "Скрытый прогноз"/);
});

check("результат одиночного раунда заполняет viewport и не требует прокрутки", () => {
  assert.match(css, /\.app-shell\.is-solo-mode #screen-round-result\.active\s*\{[^}]*height:\s*0[^}]*overflow:\s*hidden/s);
  assert.match(css, /\.app-shell\.is-solo-mode #screen-round-result \.round-result-box\s*\{[^}]*width:\s*100%[^}]*max-width:\s*none[^}]*height:\s*100%[^}]*overflow:\s*hidden/s);
  assert.match(css, /\.app-shell\.is-solo-mode #screen-round-result \.duel-comparison-grid\s*\{[^}]*grid-template-columns:\s*minmax\(0,\s*1fr\)[^}]*overflow:\s*hidden/s);
});

check("экраны выбора области и сложности показывают весь список в двухколоночной сетке без скролла", () => {
  assert.match(css, /#screen-topic-selection \.topic-selection-list\s*\{[^}]*display:\s*grid[^}]*grid-template-columns:\s*repeat\(2,\s*minmax\(0,\s*1fr\)\)[^}]*overflow:\s*hidden/s);
  assert.match(css, /#screen-topic-selection\.active\s*\{[^}]*height:\s*0[^}]*overflow:\s*hidden/s);
  assert.match(css, /#screen-topic-selection \.topic-selection-card\s*\{[^}]*height:\s*100%[^}]*max-height:\s*100%[^}]*overflow:\s*hidden/s);
  assert.match(css, /@media \(max-height:\s*620px\)/);
});

check("дуэльный выбор одного общего назначающего скрывается, а движок принудительно использует одного выбирающего в соло", () => {
  assert.match(html, /topic-selection-check-option[^\"]*duo-only-setting/);
  assert.match(game, /topicSelectionSingleChooser:\s*soloMode\s*\|\|\s*Boolean\(cfg\.topicSelectionSingleChooser\)/);
  assert.match(game, /topicSelectionNextCategoryPicker:[^\n]*!soloMode[^\n]*:\s*1/);
});

check("соло-интерфейс использует полноширинный HUD и полноширинные кликабельные варианты", () => {
  assert.ok(/\.app-shell\.is-solo-mode #screen-round #hud-p1-card\s*\{[^}]*width:\s*100%/s.test(css), "HUD P1 должен занимать всю ширину одноколоночной игровой области");
  assert.ok(/\.app-shell\.is-solo-mode #screen-round \.answer-card \.zone-p1\s*\{[^}]*width:\s*100%/s.test(css), "зона ответа должна занимать всю ширину карточки");
  assert.ok(/\.app-shell\.is-solo-mode #screen-round \.answer-card \.zone-p2/.test(css));
  assert.ok(/\.app-shell\.is-solo-mode #screen-round-result \.duel-comparison-grid\s*\{[^}]*grid-template-columns:\s*minmax\(0,\s*1fr\)/s.test(css));
  assert.ok(/\.app-shell\.is-solo-mode #screen-round-result \.duel-comparison-grid\s*\{[^}]*flex:\s*0 0 auto/s.test(css), "карточка результата соло не должна растягиваться на высоту дуэльной сетки");
  assert.ok(/\.app-shell\.is-solo-mode #screen-round #hud-p2-card/.test(css));
});

check("соло-раунд адаптируется под высоту окна и не оставляет вертикальную прокрутку на десктопе", () => {
  assert.match(css, /body:has\(\.app-shell\.is-solo-mode #screen-round\.active\) \{[^}]*height:\s*100vh[^}]*overflow:\s*hidden/s);
  assert.match(css, /\.app-shell\.is-solo-mode #screen-round\.active \{[^}]*min-height:\s*0[^}]*overflow:\s*hidden/s);
  assert.match(css, /\.app-shell\.is-solo-mode #screen-round \.answers-stack \{[^}]*flex:\s*1 1 0[^}]*min-height:\s*0/s);
  assert.match(css, /\.app-shell\.is-solo-mode #screen-round \.answer-card \{[^}]*min-height:\s*0/s);
  assert.match(css, /@media \(min-width:\s*601px\) and \(max-height:\s*600px\)/);
  assert.match(css, /overflow-wrap:\s*anywhere/);
});

check("соло HUD, вопрос и активные механики используют ширину и высоту игрового окна", () => {
  assert.match(css, /grid-template-columns:\s*minmax\(0,\s*1fr\) minmax\(210px,/);
  assert.match(css, /\.app-shell\.is-solo-mode #screen-round \.question-stage \{[^}]*max-height:\s*25vh/s);
});

check("профиль соло адаптирует название игрока, подсказки секретных заданий и график результата", () => {
  assert.match(app, /const soloLabel = englishUI \? "Player 1" : \(activeGameMode === "solo" \? "Игрок" : "Левый игрок"\)/);
  assert.match(app, /game\.matchState\.soloMode\s*\?\s*"Спрогнозируйте собственный результат следующего ответа/);
  assert.match(app, /Выберите одну личную цель из " \+ countLabel/);
  assert.match(app, /const soloChart = Boolean\(game && game\.matchState && game\.matchState\.soloMode\)/);
  assert.ok(/const allScores = points\.reduce\(function \(values, point\)[\s\S]*?if \(!soloChart\) values\.push\(point\.p2Score\)/.test(app), "соло-график должен строить шкалу только по очкам одного игрока");
});

check("соло-генератор предлагает пять личных, а не сопернических целей", () => {
  const config = {
    durationMode: "rounds", rounds: 1,
    secretAssignmentsIncludeCategories: true,
    secretAssignmentsIncludeDifficulties: false,
    secretAssignmentsIncludeMechanics: false,
    secretAssignmentsIncludeUniversal: false
  };
  const options = SecretAssignments.generateOptions(config, {
    estimatedRounds: 1,
    categories: [{ id: "physics", name: "Физика" }],
    difficulties: [],
    soloMode: true
  }, () => 0.1);
  assert.equal(options.length, 5);
  assert.equal(new Set(options.map(option => option.id)).size, 5);
  assert.ok(options.every(option => option.type.startsWith("category_")));
  assert.ok(options.every(option => !/соперник|выиграть/i.test(option.title + " " + option.description)));
  assert.ok(options.some(option => option.type === "category_fast_answers"));
  assert.ok(options.some(option => option.type === "category_positive_rounds"));
});

check("соло-прогресс личных целей учитывает личный результат и скорость без сравнения со вторым участником", () => {
  const tasks = [
    { id: "positive", type: "positive_rounds", target: 2 },
    { id: "fast", type: "fast_answers", target: 2 }
  ];
  const state = {
    enabled: true, soloMode: true, phase: "active",
    options: tasks, selectedIds: { p1: "positive", p2: null },
    progress: { p1: 0, p2: 0 }, completed: { p1: false, p2: false },
    correctStreak: { p1: 0, p2: 0 }, scopedStreaks: { p1: {}, p2: {} }
  };
  SecretAssignments.recordRound(state, {
    question: { categoryId: "physics", difficulty: "easy" },
    roundType: "normal",
    p1: { status: "answered", isCorrect: true, responseTimeMs: 4000 },
    p2: { status: "interrupted", isCorrect: false, responseTimeMs: null }
  }, { p1Delta: 1.5, p2Delta: 0 }, 10);
  assert.equal(state.progress.p1, 1);
  assert.equal(state.completed.p1, false);
  state.selectedIds.p1 = "fast";
  SecretAssignments.recordRound(state, {
    question: { categoryId: "physics", difficulty: "easy" },
    roundType: "normal",
    p1: { status: "answered", isCorrect: false, responseTimeMs: 7000 },
    p2: { status: "interrupted", isCorrect: false, responseTimeMs: null }
  }, { p1Delta: -1, p2Delta: 0 }, 10);
  assert.equal(state.progress.p1, 2);
});

check("финальный результат секретного задания в соло содержит только одного участника", () => {
  const summary = SecretAssignments.buildFinalSummary({
    enabled: true, soloMode: true,
    options: [{ id: "target", title: "Личная цель", description: "Описание", target: 1 }],
    selectedIds: { p1: "target", p2: null },
    progress: { p1: 1, p2: 0 }, completed: { p1: true, p2: false }
  });
  assert.equal(summary.soloMode, true);
  assert.equal(summary.p1.player, "Игрок");
  assert.equal(summary.p1.completed, true);
  assert.equal(summary.p2, null);
  assert.match(app, /if \(p2Card\) p2Card\.hidden = isSolo/);
});

console.log("Вопросимус — проверки оформления и параметров соло");
console.log(JSON.stringify({ passed: true, totalChecks: checks.length, checks }, null, 2));
