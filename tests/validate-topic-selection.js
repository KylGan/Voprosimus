/* Полные проверки механики «Выбор области знаний и сложности». */
"use strict";
const assert = require("node:assert/strict");
const path = require("node:path");
const fs = require("node:fs");
const root = path.resolve(__dirname, "..");
const nativeSetTimeout = global.setTimeout;
const nativeClearTimeout = global.clearTimeout;
global.setTimeout = function () { return 1; };
global.clearTimeout = function () {};
const storage = new Map();
global.window = global;
global.localStorage = {
  getItem(key) { return storage.has(key) ? storage.get(key) : null; },
  setItem(key, value) { storage.set(key, String(value)); },
  removeItem(key) { storage.delete(key); }
};
global.document = {
  hidden: false,
  documentElement: { setAttribute() {} },
  body: { classList: { add() {}, remove() {} } },
  addEventListener() {}
};
global.addEventListener = function () {};
[
  "js/data.js", "js/flags.js", "js/scoring.js", "js/timer.js", "js/category-registry.js",
  "js/categories/mathematics.js", "js/categories/biology.js", "js/categories/physics.js", "js/categories/chemistry.js",
  "js/categories/astronomy.js", "js/categories/history.js", "js/categories/literature.js", "js/categories/informatics.js",
  "js/categories/geography.js", "js/categories/logic.js", "js/questions.js", "js/statistics.js",
  "js/match-analytics.js", "js/settings.js", "js/game.js"
].forEach(file => require(path.join(root, file)));

const checks = [];
function check(name, fn) { fn(); checks.push(name); }
class MockTimer {
  constructor() { this.isRunning = false; this.isPaused = false; this.durationMs = 0; this.callbacks = null; }
  start(seconds, callbacks) { this.stop(); this.durationMs = seconds * 1000; this.callbacks = callbacks || {}; this.isRunning = true; }
  stop() { this.isRunning = false; this.isPaused = false; }
  canAcceptAnswer() { return this.isRunning && !this.isPaused; }
  getElapsedMs(value) { return typeof value === "number" ? value : 50; }
  pause() { this.isPaused = true; }
  resume() { this.isPaused = false; }
}
const audio = { setMusicScene() {}, playMatchFinish() {}, playSelect() {}, playRoundStart() {}, playSpecialStart() {} };
function buildEngine(overrides, randomValues) {
  const state = Object.assign({
    rounds: 4, durationMode: "rounds", targetScore: 20, roundDurationSec: 15,
    enabledCategories: ["mathematics", "physics"], difficulty: ["easy"], sequenceVariants: ["2", "3", "4"],
    specialQuestionsEnabled: false, specialDifficulty: ["hard"], specialCategoryMode: "match", specialCategories: [],
    specialFrequencyMode: "fixed", specialFixedInterval: 3, specialIntervalMin: 2, specialIntervalMax: 3,
    specialTimeMode: "fixed", specialFixedDurationSec: 10, specialTimeMinSec: 10, specialTimeMaxSec: 10,
    riskEnabled: false, riskFrequencyMode: "fixed", riskFrequency: 1,
    riskChoiceTimeMode: "fixed", riskChoiceDurationSec: 5,
    answerOrRefusalEnabled: false, answerOrRefusalFrequencyMode: "fixed", answerOrRefusalFixedInterval: 1,
    topicSelectionEnabled: true, topicSelectionCategoryMode: "selected", topicSelectionDifficultyMode: "selected",
    topicSelectionSingleChooser: false, topicSelectionFrequencyMode: "fixed", topicSelectionFixedInterval: 1,
    topicSelectionIntervalMin: 2, topicSelectionIntervalMax: 7, autoNextRound: false
  }, overrides || {});
  const stats = new GeoStats.StatisticsManager();
  const questions = new GeoQuestions.QuestionGenerator(QuestionCategoryRegistry);
  const timer = new MockTimer();
  const controls = {
    active: false, topicActive: false, topicPlayer: null,
    setRoundInputActive(value) { this.active = Boolean(value); },
    setTopicSelectionActive(value, player) { this.topicActive = Boolean(value); this.topicPlayer = player || null; }
  };
  const seen = { topicStates: [], normalStarts: [], specialIntros: [] };
  let randomIndex = 0;
  const randomFn = randomValues ? () => randomValues[Math.min(randomIndex++, randomValues.length - 1)] : () => 0;
  const engine = new GeoGame.GameEngine({
    settings: { state }, stats, questions, timer, controls, audio, riskRandom: randomFn,
    ui: {
      onTopicSelectionState(round) { seen.topicStates.push(JSON.parse(JSON.stringify(round.topicSelection))); },
      onRoundStart(match, round) { seen.normalStarts.push({ type: round.roundType, phase: round.phase }); },
      onSpecialRoundIntro(match, round) { seen.specialIntros.push({ type: round.roundType, phase: round.phase }); }
    }
  });
  return { engine, state, stats, questions, timer, controls, seen };
}

check("новые настройки имеют безопасные значения по умолчанию и нормализуются", () => {
  const defaults = new GeoSettings.SettingsManager().state;
  assert.equal(defaults.topicSelectionEnabled, false);
  assert.equal(defaults.topicSelectionCategoryMode, "selected");
  assert.equal(defaults.topicSelectionDifficultyMode, "selected");
  assert.equal(defaults.topicSelectionSingleChooser, false);
  assert.equal(defaults.topicSelectionFrequencyMode, "fixed");
  assert.equal(defaults.topicSelectionFixedInterval, 1);
  const normalized = GeoSettings.normalizeTopicSelectionSettings({
    topicSelectionEnabled: 1, topicSelectionCategoryMode: "bad", topicSelectionDifficultyMode: "all",
    topicSelectionFrequencyMode: "random", topicSelectionIntervalMin: 8, topicSelectionIntervalMax: 3
  });
  assert.equal(normalized.topicSelectionEnabled, true);
  assert.equal(normalized.topicSelectionCategoryMode, "selected");
  assert.equal(normalized.topicSelectionDifficultyMode, "all");
  assert.deepEqual([normalized.topicSelectionIntervalMin, normalized.topicSelectionIntervalMax], [8, 8]);
});

check("механика появляется перед первым вопросом при интервале 1 и не запускает таймер вопроса", () => {
  const x = buildEngine();
  x.engine.startMatch();
  assert.equal(x.engine.roundState.phase, "topic-selection");
  assert.equal(x.engine.matchState.totalPlayedRounds, 0);
  assert.equal(x.timer.isRunning, false);
  assert.equal(x.engine.roundState.question, null);
  assert.equal(x.engine.roundState.topicSelection.step, "category");
  assert.equal(x.engine.roundState.topicSelection.activePlayer, 1);
  assert.equal(x.engine.roundState.topicSelection.difficultyPicker, 2);
});

check("режим выбора только области автоматически подбирает допустимую сложность", () => {
  const x = buildEngine({ topicSelectionOnlyCategory: true });
  x.engine.startMatch();
  const selection = x.engine.roundState.topicSelection;
  assert.equal(selection.onlyCategory, true);
  assert.equal(selection.onlyDifficulty, false);
  assert.equal(selection.step, "category");
  const chosenCategory = selection.categories[0].id;
  assert.equal(x.engine.confirmTopicSelection(selection.activePlayer, 0), true);
  assert.equal(x.engine.roundState.phase, "playing");
  assert.equal(x.engine.roundState.topicSelectionResult.categoryId, chosenCategory);
  assert.ok(["easy", "medium", "hard", "multiple", "sequence"].includes(x.engine.roundState.question.difficulty));
});

check("режим выбора только сложности автоматически подбирает допустимую область", () => {
  const x = buildEngine({ topicSelectionOnlyDifficulty: true });
  x.engine.startMatch();
  const selection = x.engine.roundState.topicSelection;
  assert.equal(selection.onlyDifficulty, true);
  assert.equal(selection.onlyCategory, false);
  assert.equal(selection.step, "difficulty");
  const chosenDifficulty = selection.difficultyOptions[0].id;
  assert.equal(x.engine.confirmTopicSelection(selection.activePlayer, 0), true);
  assert.equal(x.engine.roundState.phase, "playing");
  assert.equal(x.engine.roundState.topicSelectionResult.difficulty, chosenDifficulty);
  assert.ok(["mathematics", "physics"].includes(x.engine.roundState.question.categoryId));
});

check("сначала область выбирает первый игрок, затем сложность выбирает второй", () => {
  const x = buildEngine();
  x.engine.startMatch();
  const selection = x.engine.roundState.topicSelection;
  assert.deepEqual(selection.categories.map(item => item.id).sort(), ["mathematics", "physics"]);
  const categoryToken = selection.token;
  assert.equal(x.engine.confirmTopicSelection(selection.activePlayer, 0), true);
  assert.equal(x.engine.roundState.topicSelection.step, "difficulty");
  assert.notEqual(x.engine.roundState.topicSelection.token, categoryToken, "новый шаг должен иметь новый сетевой token");
  assert.equal(x.engine.confirmTopicSelection(1, 0), false, "повторное подтверждение первого игрока не должно выбирать сложность");
  assert.equal(x.engine.roundState.topicSelection.activePlayer, 2);
  assert.equal(x.engine.roundState.topicSelection.selectedCategoryId, selection.categories[0].id);
  assert.equal(x.engine.confirmTopicSelection(2, 0), true);
  assert.equal(x.engine.roundState.phase, "playing");
  assert.equal(x.engine.roundState.roundType, "normal");
  assert.equal(x.engine.roundState.topicSelectionResult.categoryId, selection.categories[0].id);
  assert.equal(x.engine.roundState.topicSelectionResult.difficulty, "easy");
  assert.equal(x.engine.roundState.question.categoryId, selection.categories[0].id);
  assert.equal(x.engine.roundState.question.difficulty, "easy");
  assert.equal(x.timer.isRunning, true);
});

check("перемещение курсора ограничено списком и поддерживает переход на указанный индекс", () => {
  const x = buildEngine();
  x.engine.startMatch();
  const player = x.engine.roundState.topicSelection.activePlayer;
  const count = x.engine.roundState.topicSelection.categories.length;
  assert.equal(x.engine.moveTopicSelection(player, count - 1), true);
  assert.equal(x.engine.roundState.topicSelection.cursorIndex, count - 1);
  assert.equal(x.engine.moveTopicSelection(player, 1), true);
  assert.equal(x.engine.roundState.topicSelection.cursorIndex, count - 1);
  assert.equal(x.engine.moveTopicSelection(player === 1 ? 2 : 1, -1), false);
});

check("после выбора области и сложности сначала запускается Право на риск, и только затем игровой вопрос", () => {
  const x = buildEngine({ riskEnabled: true, riskFrequencyMode: "fixed", riskFrequency: 1 });
  x.engine.startMatch();
  assert.equal(x.engine.roundState.phase, "topic-selection");
  const first = x.engine.roundState.topicSelection.activePlayer;
  const categoryId = x.engine.roundState.topicSelection.categories[0].id;
  x.engine.confirmTopicSelection(first, 0);
  const second = x.engine.roundState.topicSelection.activePlayer;
  x.engine.confirmTopicSelection(second, 0);
  assert.equal(x.engine.roundState.phase, "risk-selection");
  assert.equal(x.engine.roundState.question.categoryId, categoryId);
  assert.equal(x.timer.isRunning, true);
  assert.equal(x.timer.durationMs, 5000);
  assert.equal(x.engine.roundState.confidenceSelection.enabled, true);
  assert.equal(x.engine.selectPlayerConfidence(1, "cautious"), true);
  assert.equal(x.engine.roundState.phase, "risk-selection");
  assert.equal(x.engine.selectPlayerConfidence(2, "confident"), true);
  assert.equal(x.engine.roundState.phase, "playing");
  assert.equal(x.engine.roundState.question.categoryId, categoryId);
});

check("подтверждение без явного индекса использует выделенную позицию (в том числе для сетевого null)", () => {
  const x = buildEngine({ enabledCategories: ["mathematics", "physics", "biology"], difficulty: ["easy"] });
  x.engine.startMatch();
  const selection = x.engine.roundState.topicSelection;
  const picker = selection.activePlayer;
  x.engine.moveTopicSelection(picker, 1);
  const expectedCategory = selection.categories[1].id;
  assert.equal(x.engine.confirmTopicSelection(picker, null), true);
  assert.equal(x.engine.roundState.topicSelection.selectedCategoryId, expectedCategory);
  const difficultyPicker = x.engine.roundState.topicSelection.activePlayer;
  x.engine.moveTopicSelection(difficultyPicker, 0);
  assert.equal(x.engine.confirmTopicSelection(difficultyPicker, null), true);
  assert.equal(x.engine.roundState.topicSelectionResult.categoryId, expectedCategory);
});

check("режим одного выбирающего оставляет активного игрока тем же на обоих шагах", () => {
  const x = buildEngine({ topicSelectionSingleChooser: true });
  x.engine.startMatch();
  const player = x.engine.roundState.topicSelection.activePlayer;
  x.engine.confirmTopicSelection(player, 0);
  assert.equal(x.engine.roundState.topicSelection.activePlayer, player);
  x.engine.confirmTopicSelection(player, 0);
  assert.equal(x.engine.roundState.phase, "playing");
  assert.equal(x.engine.roundState.topicSelectionResult.singleChooser, true);
});

check("следующее появление передаёт право первого выбора другому игроку", () => {
  const x = buildEngine();
  x.engine.startMatch();
  const first = x.engine.roundState.topicSelection.activePlayer;
  x.engine.confirmTopicSelection(first, 0);
  x.engine.confirmTopicSelection(2, 0);
  // Имитируем завершённый вопрос и штатный запуск следующего раунда.
  x.engine.roundState.phase = "summary";
  x.engine.proceedAfterSummary();
  assert.equal(x.engine.roundState.phase, "topic-selection");
  assert.equal(x.engine.roundState.topicSelection.activePlayer, first === 1 ? 2 : 1);
});

check("случайная частота выбирает новый шанс на каждом раунде и не перебрасывает его при повторной проверке", () => {
  const x = buildEngine({ topicSelectionFrequencyMode: "random", topicSelectionRandomChanceMinPercent: 50, topicSelectionRandomChanceMaxPercent: 100 });
  x.engine.startMatch();
  const values = [0, 0.9, 0.999999, 0.5]; let index = 0;
  x.engine.riskRandom = () => values[Math.min(index++, values.length - 1)];
  x.engine.matchState.topicSelectionRoundDecisions = Object.create(null);
  x.engine.matchState.currentRoundNumber = 1; x.engine.matchState.totalPlayedRounds = 0;
  assert.equal(x.engine.isTopicSelectionDueForNextRound(), false);
  assert.equal(x.engine.isTopicSelectionDueForNextRound(), false, "повторная проверка не перебрасывает вероятность");
  assert.equal(x.engine.matchState.topicSelectionRoundDecisions["1:1"].randomChancePercent, 50);
  x.engine.matchState.currentRoundNumber = 2; x.engine.matchState.totalPlayedRounds = 1;
  assert.equal(x.engine.isTopicSelectionDueForNextRound(), true);
  assert.equal(x.engine.matchState.topicSelectionRoundDecisions["2:2"].randomChancePercent, 100);
});

check("случайная комбинация областей и сложностей может выбрать ровно одну или весь исходный набор", () => {
  const config = { rounds: 1, enabledCategories: ["mathematics", "physics", "biology"],
    difficulty: ["easy", "medium", "hard"], randomizeCategoriesOnMatch: true, randomizeDifficultiesOnMatch: true };
  const one = buildEngine(config, Array(80).fill(0));
  one.engine.startMatch();
  assert.equal(one.engine.matchState.enabledCategories.length, 1);
  assert.equal(one.engine.matchState.difficulty.length, 1);
  assert.ok(one.engine.matchState.enabledCategories.every(id => config.enabledCategories.includes(id)));
  assert.ok(one.engine.matchState.difficulty.every(id => config.difficulty.includes(id)));

  const all = buildEngine(config, Array(80).fill(0.999999));
  all.engine.startMatch();
  assert.deepEqual(new Set(all.engine.matchState.enabledCategories), new Set(config.enabledCategories));
  assert.deepEqual(new Set(all.engine.matchState.difficulty), new Set(config.difficulty));
});

check("режим всех областей и всех сложностей расширяет обычный пул без пустых пар", () => {
  const x = buildEngine({
    enabledCategories: ["mathematics"], difficulty: ["easy"],
    topicSelectionCategoryMode: "all", topicSelectionDifficultyMode: "all"
  });
  x.engine.startMatch();
  const selection = x.engine.roundState.topicSelection;
  assert.ok(selection.categories.length >= 1);
  assert.ok(selection.pairs.length >= selection.categories.length);
  assert.ok(selection.pairs.every(pair => QuestionCategoryRegistry.get(pair.categoryId)));
  assert.ok(selection.pairs.every(pair => ["easy", "medium", "hard", "multiple", "sequence"].includes(pair.difficulty)));
});

check("для контрольного раунда область и сложность выбираются только из контрольного пула", () => {
  const x = buildEngine({
    topicSelectionFixedInterval: 99,
    specialQuestionsEnabled: true,
    specialDifficulty: ["hard"],
    specialCategoryMode: "custom",
    specialCategories: ["physics"]
  });
  x.engine.startMatch();
  x.engine.matchState.topicSelectionNextInterval = 1;
  x.engine.matchState.topicSelectionRoundsSinceAppearance = 0;
  x.engine._queueIncomingRound("special");
  assert.equal(x.engine.roundState.phase, "topic-selection");
  assert.deepEqual(x.engine.roundState.topicSelection.categories.map(item => item.id), ["physics"]);
  const first = x.engine.roundState.topicSelection.activePlayer;
  x.engine.confirmTopicSelection(first, 0);
  assert.equal(x.engine.roundState.topicSelection.difficultyOptions.length, 1);
  assert.equal(x.engine.roundState.topicSelection.difficultyOptions[0].id, "hard");
  const second = x.engine.roundState.topicSelection.activePlayer;
  x.engine.confirmTopicSelection(second, 0);
  assert.equal(x.engine.roundState.roundType, "special");
  assert.equal(x.engine.roundState.phase, "intro");
  assert.equal(x.engine.roundState.question.categoryId, "physics");
  assert.equal(x.engine.roundState.question.difficulty, "hard");
});

check("если включён выбор только из выбранных сложностей, недоступные типы не показываются", () => {
  const x = buildEngine({ difficulty: ["easy"], topicSelectionDifficultyMode: "selected" });
  x.engine.startMatch();
  x.engine.confirmTopicSelection(x.engine.roundState.topicSelection.activePlayer, 0);
  const levels = x.engine.roundState.topicSelection.difficultyOptions.map(item => item.id);
  assert.deepEqual(levels, ["easy"]);
});

check("сетевые команды выбора и отдельный экран подключены в интерфейсе", () => {
  const app = fs.readFileSync(path.join(root, "js/app.js"), "utf8");
  const controls = fs.readFileSync(path.join(root, "js/controls.js"), "utf8");
  const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
  assert.match(app, /sendCommand\("TOPIC_MOVE"/);
  assert.match(app, /sendCommand\("TOPIC_CONFIRM"/);
  assert.match(app, /command === "TOPIC_MOVE"/);
  assert.match(app, /command === "TOPIC_CONFIRM"/);
  assert.match(app, /payload\.event === "TOPIC_SELECTION"/);
  assert.match(controls, /topicUp/);
  assert.match(controls, /topicDown/);
  assert.match(controls, /topicConfirm/);
  ["screen-topic-selection", "chk-topic-selection-enabled", "topic-selection-frequency-random-row", "btn-topic-selection-confirm"]
    .forEach(id => assert.match(html, new RegExp("id=\\\"" + id + "\\\"")));
});

global.setTimeout = nativeSetTimeout;
global.clearTimeout = nativeClearTimeout;
console.log("Вопросимус — проверки выбора области знаний и сложности");
console.log(JSON.stringify({ passed: true, totalChecks: checks.length, checks }, null, 2));
