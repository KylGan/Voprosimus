/* Интеграционные проверки механики «Скрытый прогноз». */
"use strict";
const assert = require("node:assert/strict");
const path = require("node:path");
const fs = require("node:fs");
const root = path.resolve(__dirname, "..");

const nativeSetTimeout = global.setTimeout;
const nativeClearTimeout = global.clearTimeout;
let taskId = 0;
const tasks = new Map();
global.setTimeout = function (fn, delay) { const id = ++taskId; tasks.set(id, { fn, delay }); return id; };
global.clearTimeout = function (id) { tasks.delete(id); };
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
  body: { classList: { add() {}, remove() {}, toggle() {} }, setAttribute() {}, removeAttribute() {} },
  addEventListener() {},
  querySelectorAll() { return []; }
};
global.addEventListener = function () {};

[
  "js/data.js", "js/flags.js", "js/scoring.js", "js/timer.js", "js/category-registry.js",
  "js/categories/mathematics.js", "js/categories/biology.js", "js/categories/physics.js", "js/categories/chemistry.js",
  "js/categories/astronomy.js", "js/categories/history.js", "js/categories/literature.js", "js/categories/informatics.js",
  "js/categories/geography.js", "js/categories/logic.js", "js/questions.js", "js/statistics.js",
  "js/match-analytics.js", "js/settings.js", "js/controls.js", "js/game.js"
].forEach(file => require(path.join(root, file)));

const checks = [];
function check(name, fn) { fn(); checks.push(name); }
class MockTimer {
  constructor() { this.isRunning = false; this.isPaused = false; this.durationMs = 0; this.callbacks = null; }
  start(seconds, callbacks) { this.stop(); this.durationMs = seconds * 1000; this.callbacks = callbacks || {}; this.isRunning = true; }
  stop() { this.isRunning = false; this.isPaused = false; }
  getElapsedMs(value) { return Number.isFinite(value) ? value : 100; }
  canAcceptAnswer() { return this.isRunning && !this.isPaused; }
  pause() { this.isPaused = true; }
  resume() { this.isPaused = false; }
}
const audio = {
  setMusicScene() {}, startBackgroundMusic() {}, stopBackgroundMusic() {}, stopAllTransientSounds() {},
  playSelect() {}, playCorrect() {}, playWrong() {}, playMatchFinish() {}, playSpecialStart() {},
  playRiskPrompt() {}, stopTimerCues() {}, setTimerPressure() {}
};
function baseSettings(overrides) {
  return Object.assign({
    rounds: 3, durationMode: "rounds", targetScore: 20, roundDurationSec: 15,
    enabledCategories: ["mathematics", "physics"], difficulty: ["easy"], sequenceVariants: ["2", "3", "4"],
    specialQuestionsEnabled: false, specialDifficulty: ["hard"], specialCategoryMode: "match", specialCategories: [],
    specialFrequencyMode: "fixed", specialFixedInterval: 3, specialIntervalMin: 2, specialIntervalMax: 3,
    specialTimeMode: "fixed", specialFixedDurationSec: 10, specialTimeMinSec: 10, specialTimeMaxSec: 10,
    riskEnabled: false, riskFrequencyMode: "fixed", riskFrequency: 1, riskRandomChanceMinPercent: 50, riskRandomChanceMaxPercent: 50,
    riskChoiceTimeMode: "fixed", riskChoiceDurationSec: 5, riskChoiceTimeMinSec: 3, riskChoiceTimeMaxSec: 7,
    answerOrRefusalEnabled: false, answerOrRefusalFrequencyMode: "fixed", answerOrRefusalFixedInterval: 1,
    answerOrRefusalIntervalMin: 2, answerOrRefusalIntervalMax: 3,
    hiddenPredictionEnabled: true, hiddenPredictionFrequencyMode: "fixed", hiddenPredictionFixedInterval: 1,
    hiddenPredictionIntervalMin: 2, hiddenPredictionIntervalMax: 4,
    hiddenPredictionRandomChanceMinPercent: 20, hiddenPredictionRandomChanceMaxPercent: 50,
    hiddenPredictionRoundDecisions: Object.create(null), hiddenPredictionHideFromOpponent: true,
    topicSelectionEnabled: false, topicSelectionCategoryMode: "selected", topicSelectionDifficultyMode: "selected",
    topicSelectionSingleChooser: false, topicSelectionOnlyCategory: false, topicSelectionOnlyDifficulty: false,
    topicSelectionFrequencyMode: "fixed", topicSelectionFixedInterval: 1, topicSelectionIntervalMin: 2, topicSelectionIntervalMax: 7,
    winStreakEnabled: true, lossStreakEnabled: true, autoNextRound: false, autoNextDelaySec: 4
  }, overrides || {});
}
function createEngine(overrides, randomFn, uiEvents) {
  const state = baseSettings(overrides);
  const stats = new GeoStats.StatisticsManager();
  const questions = new GeoQuestions.QuestionGenerator(QuestionCategoryRegistry);
  const timer = new MockTimer();
  const controls = {
    active: false,
    setRoundInputActive(value) { this.active = Boolean(value); },
    setHiddenPredictionActive(value, player) { this.hiddenPredictionActive = Boolean(value); this.hiddenPredictionPlayer = player || null; },
    setConfidenceSelectionActive(value) { this.confidenceSelectionActive = Boolean(value); },
    setTopicSelectionActive(value) { this.topicSelectionActive = Boolean(value); },
    setSecretAssignmentActive(value) { this.secretAssignmentActive = Boolean(value); }
  };
  const events = uiEvents || { prediction: 0, update: 0, complete: 0, roundStart: 0, result: null };
  const engine = new GeoGame.GameEngine({
    settings: { state }, stats, questions, timer, controls, audio,
    riskRandom: typeof randomFn === "function" ? randomFn : () => 0,
    ui: {
      onHiddenPredictionSelection() { events.prediction++; },
      onHiddenPredictionUpdate() { events.update++; },
      onHiddenPredictionComplete() { events.complete++; },
      onRoundStart() { events.roundStart++; },
      onRoundSummary(match, round, result) { events.result = result; },
      onMatchFinish() {}
    }
  });
  return { engine, stats, questions, timer, controls, settings: state, events };
}
function runTask(delay) {
  const entry = Array.from(tasks.entries()).find(([, task]) => task.delay === delay);
  assert.ok(entry, "expected scheduled task with delay " + delay);
  tasks.delete(entry[0]);
  entry[1].fn();
}
function selectForecast(engine, player, id) {
  const index = engine.roundState.hiddenPrediction.options.findIndex(item => item.id === id);
  assert.notEqual(index, -1, "forecast option must be present: " + id);
  return engine.confirmHiddenPrediction(player, index);
}
function answerBoth(engine, p1Index, p2Index) {
  assert.equal(engine.roundState.phase, "playing");
  assert.equal(engine.handlePlayerInput(1, p1Index, 100), true);
  assert.equal(engine.handlePlayerInput(2, p2Index, 120), true);
  assert.equal(engine.roundState.phase, "resolving");
  runTask(550);
  assert.equal(engine.roundState.phase, "summary");
}

check("настройки имеют безопасные значения по умолчанию и сохраняют fixed/random режим", () => {
  const defaults = new GeoSettings.SettingsManager().state;
  assert.equal(defaults.hiddenPredictionEnabled, false);
  assert.equal(defaults.hiddenPredictionFrequencyMode, "fixed");
  assert.equal(defaults.hiddenPredictionFixedInterval, 3);
  assert.equal(defaults.hiddenPredictionHideFromOpponent, true);
  const normalized = GeoSettings.normalizeHiddenPredictionSettings({
    hiddenPredictionEnabled: 1, hiddenPredictionFrequencyMode: "random",
    hiddenPredictionIntervalMin: 8, hiddenPredictionIntervalMax: 3,
    hiddenPredictionFixedInterval: 0, hiddenPredictionHideFromOpponent: false
  });
  assert.equal(normalized.hiddenPredictionEnabled, true);
  assert.equal(normalized.hiddenPredictionFrequencyMode, "random");
  assert.equal(normalized.hiddenPredictionIntervalMin, 8);
  assert.equal(normalized.hiddenPredictionIntervalMax, 8);
  assert.equal(normalized.hiddenPredictionFixedInterval, 1);
  assert.equal(normalized.hiddenPredictionHideFromOpponent, false);
});

check("при частоте 1 прогноз появляется до вопроса, запускает собственный таймер и не расходует раунд", () => {
  const x = createEngine();
  x.engine.startMatch();
  assert.equal(x.engine.roundState.phase, "prediction-selection");
  assert.equal(x.engine.roundState.hiddenPrediction.activePlayer, 1);
  assert.equal(x.engine.roundState.hiddenPrediction.durationSec, 5);
  assert.equal(x.engine.matchState.totalPlayedRounds, 0);
  assert.equal(x.timer.isRunning, true);
  assert.equal(x.timer.durationMs, 5000);
  assert.equal(x.events.prediction, 1);
  x.engine.abortMatch();
});

check("сначала прогнозирует Левый игрок, после него Правый; повторные и чужие подтверждения запрещены", () => {
  const x = createEngine();
  x.engine.startMatch();
  assert.equal(x.engine.confirmHiddenPrediction(2, 0), false);
  assert.equal(x.engine.moveHiddenPrediction(2, 1), false);
  assert.equal(selectForecast(x.engine, 1, "correct"), true);
  assert.equal(x.engine.roundState.hiddenPrediction.activePlayer, 2);
  assert.equal(x.timer.isRunning, true, "у второго игрока запускается отдельное время на прогноз");
  assert.equal(x.timer.durationMs, 5000);
  assert.equal(x.engine.confirmHiddenPrediction(1, 0), false);
  assert.equal(selectForecast(x.engine, 2, "wrong"), true);
  assert.equal(x.engine.roundState.hiddenPrediction.locked, true);
  assert.equal(x.engine.roundState.hiddenPrediction.activePlayer, null);
  assert.equal(x.events.complete, 1);
  assert.equal(x.engine.roundState.phase, "playing");
  x.engine.abortMatch();
});

check("подтверждение без переданного индекса использует текущую позицию курсора (в том числе в сетевом Enter/Space)", () => {
  const x = createEngine();
  x.engine.startMatch();
  assert.equal(selectForecast(x.engine, 1, "correct"), true);
  const p2 = x.engine.roundState.hiddenPrediction;
  const expectedId = p2.options[2].id;
  assert.equal(x.engine.moveHiddenPrediction(2, 2), true);
  assert.equal(x.engine.confirmHiddenPrediction(2, null), true);
  assert.equal(x.engine.roundState.hiddenPrediction.choices.p2, expectedId);
  x.engine.abortMatch();
});

check("прогноз проходит перед Правом на риск, а вопрос запускается только после двух выборов и уверенности", () => {
  const x = createEngine({ riskEnabled: true, riskFrequencyMode: "fixed", riskFrequency: 1 });
  x.engine.startMatch();
  assert.equal(x.engine.roundState.phase, "prediction-selection");
  selectForecast(x.engine, 1, "correct");
  selectForecast(x.engine, 2, "wrong");
  assert.equal(x.engine.roundState.phase, "risk-selection");
  assert.equal(x.engine.matchState.totalPlayedRounds, 0);
  assert.equal(x.engine.selectPlayerConfidence(1, "cautious", 100), true);
  assert.equal(x.engine.selectPlayerConfidence(2, "cautious", 120), true);
  assert.equal(x.engine.roundState.phase, "playing");
  assert.equal(x.engine.matchState.totalPlayedRounds, 1);
  x.engine.abortMatch();
});

check("фиксированная частота 2 срабатывает на каждом втором реально сформированном раунде", () => {
  const x = createEngine({ hiddenPredictionFixedInterval: 2, rounds: 3 });
  x.engine.startMatch();
  assert.equal(x.engine.roundState.phase, "playing");
  answerBoth(x.engine, x.engine.roundState.question.correctIndex, (x.engine.roundState.question.correctIndex + 1) % 4);
  x.engine.proceedAfterSummary();
  assert.equal(x.engine.roundState.phase, "prediction-selection");
  assert.equal(x.engine.matchState.hiddenPredictionAppearances, 1);
  x.engine.abortMatch();
});

check("случайный режим проверяет новый процентный шанс в каждом раунде", () => {
  const values = [0, 0.9, 0.999999, 0.5, 0.5, 0.99];
  let index = 0;
  const x = createEngine({
    hiddenPredictionFrequencyMode: "random",
    hiddenPredictionRandomChanceMinPercent: 50,
    hiddenPredictionRandomChanceMaxPercent: 100,
    rounds: 5
  }, () => values[Math.min(index++, values.length - 1)]);
  x.engine.startMatch();
  assert.equal(x.engine.roundState.phase, "playing");
  const firstKey = Object.keys(x.engine.matchState.hiddenPredictionRoundDecisions)[0];
  assert.equal(x.engine.matchState.hiddenPredictionRoundDecisions[firstKey].randomChancePercent, 50);
  assert.equal(x.engine.matchState.hiddenPredictionRoundDecisions[firstKey].selected, false);
  assert.equal(x.engine.matchState.hiddenPredictionAppearances, 0);
  answerBoth(x.engine, x.engine.roundState.question.correctIndex, (x.engine.roundState.question.correctIndex + 1) % 4);
  x.engine.proceedAfterSummary();
  assert.equal(x.engine.roundState.phase, "prediction-selection");
  const decisions = Object.values(x.engine.matchState.hiddenPredictionRoundDecisions);
  assert.equal(decisions.length, 2);
  assert.equal(decisions[1].randomChancePercent, 100);
  assert.equal(decisions[1].selected, true);
  assert.equal(x.engine.matchState.hiddenPredictionAppearances, 1);
  x.engine.abortMatch();
});

check("повторная проверка скрытого прогноза в одном слоте не делает новый случайный бросок", () => {
  let calls = 0;
  const x = createEngine({ hiddenPredictionFrequencyMode: "random", hiddenPredictionRandomChanceMinPercent: 40,
    hiddenPredictionRandomChanceMaxPercent: 60 }, (() => { const values = [0.55, 0.2]; return () => { calls += 1; return values[Math.min(calls - 1, 1)]; }; })());
  x.engine.matchState.active = true;
  x.engine.matchState.hiddenPredictionEnabled = true;
  x.engine.matchState.hiddenPredictionFrequencyMode = "random";
  x.engine.matchState.hiddenPredictionRandomChanceMinPercent = 40;
  x.engine.matchState.hiddenPredictionRandomChanceMaxPercent = 60;
  x.engine.matchState.currentRoundNumber = 1;
  x.engine.matchState.totalPlayedRounds = 0;
  assert.equal(x.engine.isHiddenPredictionDueForNextRound(), true);
  assert.equal(x.engine.isHiddenPredictionDueForNextRound(), true);
  assert.equal(calls, 2);
  assert.equal(x.engine.matchState.hiddenPredictionAppearances, 1);
  x.engine.abortMatch();
});

check("«Откажется» показывается только когда ручной отказ разрешён в этом раунде", () => {
  const x = createEngine({ answerOrRefusalEnabled: true, answerOrRefusalFixedInterval: 2 });
  x.engine.matchState.answerOrRefusalEnabled = true;
  assert.equal(x.engine._getHiddenPredictionOptions({ difficulty: "easy" }, false).some(item => item.id === "refuse"), false);
  assert.equal(x.engine._getHiddenPredictionOptions({ difficulty: "easy" }, true).some(item => item.id === "refuse"), true);
  x.engine.abortMatch();
});

check("частичный прогноз доступен только для множественной и последовательной сложности", () => {
  const x = createEngine();
  assert.equal(x.engine._getHiddenPredictionOptions({ difficulty: "easy" }, false).some(item => item.id === "partial"), false);
  assert.equal(x.engine._getHiddenPredictionOptions({ difficulty: "multiple" }, false).some(item => item.id === "partial"), true);
  assert.equal(x.engine._getHiddenPredictionOptions({ difficulty: "sequence" }, false).some(item => item.id === "partial"), true);
  x.engine.abortMatch();
});

check("правильный прогноз даёт +1, неправильный −1 дополнительно к базовым очкам вопроса", () => {
  const x = createEngine();
  x.engine.roundState = {
    question: { difficulty: "easy" },
    hiddenPrediction: { enabled: true, locked: true, choices: { p1: "correct", p2: "wrong" } },
    p1: { status: "answered", isCorrect: true },
    p2: { status: "answered", isCorrect: true }
  };
  const result = { p1Delta: 1, p2Delta: 1 };
  x.engine._applyHiddenPredictionResult(result);
  assert.equal(result.p1PredictionDelta, 1);
  assert.equal(result.p2PredictionDelta, -1);
  assert.deepEqual([result.p1Delta, result.p2Delta], [2, 0]);
  assert.equal(result.hiddenPrediction.details.p1.targetPlayer, "p2");
  assert.equal(result.hiddenPrediction.details.p2.targetPlayer, "p1");
  x.engine.abortMatch();
});

check("в фактический отказ и тайм-аут прогнозируются отдельные исходы", () => {
  const x = createEngine();
  const actuals = [
    [{ status: "skipped" }, "refuse"],
    [{ status: "timeout" }, "timeout"],
    [{ status: "interrupted" }, "timeout"],
    [{ status: "answered", isCorrect: true }, "correct"],
    [{ status: "answered", isCorrect: false }, "wrong"]
  ];
  actuals.forEach(([record, expected]) => assert.equal(x.engine._getActualHiddenPredictionOutcome(record, "easy"), expected));
  x.engine.abortMatch();
});

check("частичный множественный и последовательный ответ распознаётся отдельно от полной ошибки", () => {
  const x = createEngine();
  assert.equal(x.engine._getActualHiddenPredictionOutcome({ status: "answered", isCorrect: false, multipleSelectedCorrect: 1 }, "multiple"), "partial");
  assert.equal(x.engine._getActualHiddenPredictionOutcome({ status: "answered", isCorrect: false, multipleSelectedCorrect: 0 }, "multiple"), "wrong");
  assert.equal(x.engine._getActualHiddenPredictionOutcome({ status: "answered", isCorrect: false, sequenceCorrectPositions: 2 }, "sequence"), "partial");
  assert.equal(x.engine._getActualHiddenPredictionOutcome({ status: "answered", isCorrect: false, sequenceCorrectPositions: 0 }, "sequence"), "wrong");
  assert.equal(x.engine._getActualHiddenPredictionOutcome({ status: "answered", isCorrect: true, sequenceCorrectPositions: 3 }, "sequence"), "correct");
  x.engine.abortMatch();
});

check("прогнозные очки записываются в журнал раунда и конфигурацию матча", () => {
  const gameSource = fs.readFileSync(path.join(root, "js/game.js"), "utf8");
  assert.match(gameSource, /hiddenPrediction: evalResult\.hiddenPrediction \? JSON\.parse\(JSON\.stringify\(evalResult\.hiddenPrediction\)\) : null/);
  assert.match(gameSource, /hiddenPredictionEnabled: Boolean\(this\.matchState\.hiddenPredictionEnabled\)/);
  assert.match(gameSource, /p1PredictionDelta/);
  assert.match(gameSource, /p2PredictionDelta/);
});

check("сетевые команды проверяют фазу, игрока и roundId, снимок скрывает и выбор, и курсор", () => {
  const app = fs.readFileSync(path.join(root, "js/app.js"), "utf8");
  assert.match(app, /sendCommand\("PREDICTION_MOVE"/);
  assert.match(app, /sendCommand\("PREDICTION_CONFIRM"/);
  assert.match(app, /command === "PREDICTION_MOVE"/);
  assert.match(app, /command === "PREDICTION_CONFIRM"/);
  assert.match(app, /data\.roundId !== getNetworkRoundId\(\)/);
  assert.match(app, /choices\[opponentPredictorKey\] = null/);
  assert.match(app, /cursorIndex\[opponentPredictorKey\] = null/);
  assert.match(app, /maySeeActiveCursor/);
});

check("длинное описание скрытого прогноза не выводится на экран результата", () => {
  const app = fs.readFileSync(path.join(root, "js/app.js"), "utf8");
  const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
  assert.doesNotMatch(app, /resHiddenPredictionDetail|predictionLines\.push/);
  assert.doesNotMatch(app, /прогнозировали результат/);
  assert.ok(!html.includes('id="res-hidden-prediction-detail"'));
});

check("правила содержат краткое и детальное описание, а также обновлённые 16 комбинаций механик", () => {
  const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
  assert.ok(html.includes("13</span> Скрытый прогноз"));
  assert.ok(html.includes("включаются независимо друг от друга"));
  assert.ok(html.includes("16 возможных сочетаний"));
  assert.ok(html.includes("Клавиши перемещения и подтверждения назначаются в настройках"));
  assert.ok(html.includes("Ответит не в полном объёме"));
  assert.ok(html.includes("В сетевой игре скрывать мой прогноз от оппонента"));
});

check("клавиши скрытого прогноза управляются независимыми переназначаемыми привязками", () => {
  const manager = new GeoControls.ControlsManager({ state: { keybinds: { p1: ["KeyA", "KeyS", "KeyD", "KeyF"], p2: ["KeyJ", "KeyK", "KeyL", "KeyI"], skip: { p1: "KeyG", p2: "KeyO" } } } });
  const events = [];
  manager.onHiddenPredictionMove = (player, delta) => events.push(["move", player, delta]);
  manager.onHiddenPredictionConfirm = player => events.push(["confirm", player]);
  function key(code) {
    let prevented = false;
    manager._handleKeyDown({ code, repeat: false, preventDefault() { prevented = true; }, stopPropagation() {} });
    return prevented;
  }
  manager.setHiddenPredictionActive(true, 1);
  assert.equal(key("KeyT"), true);
  assert.equal(key("KeyY"), true);
  assert.equal(key("NumpadEnter"), true);
  manager.setHiddenPredictionActive(true, 2);
  assert.equal(key("Home"), true);
  assert.equal(key("End"), true);
  assert.equal(key("Backslash"), true);
  assert.deepEqual(events, [
    ["move", 1, -1], ["move", 1, 1], ["confirm", 1],
    ["move", 2, -1], ["move", 2, 1], ["confirm", 2]
  ]);
});

check("повторное перемещение и подтверждение после блокировки не меняют прогноз", () => {
  const x = createEngine();
  x.engine.startMatch();
  selectForecast(x.engine, 1, "correct");
  selectForecast(x.engine, 2, "wrong");
  const saved = JSON.stringify(x.engine.roundState.hiddenPrediction.choices);
  assert.equal(x.engine.moveHiddenPrediction(2, 1), false);
  assert.equal(x.engine.confirmHiddenPrediction(2, 0), false);
  assert.equal(JSON.stringify(x.engine.roundState.hiddenPrediction.choices), saved);
  x.engine.abortMatch();
});

// Check the score logic on a complete real engine round: p1 predicts p2 correctly,
// p2 predicts p1 incorrectly; both actual answers are correct.
check("полный раунд начисляет прогнозы в общий счёт и итоговую дельту", () => {
  const x = createEngine();
  x.engine.startMatch();
  selectForecast(x.engine, 1, "correct");
  selectForecast(x.engine, 2, "wrong");
  const q = x.engine.roundState.question;
  answerBoth(x.engine, q.correctIndex, q.correctIndex);
  const history = x.stats.currentMatch.roundHistory;
  assert.equal(history.length, 1);
  const record = history[0];
  assert.equal(record.p1PredictionDelta, 1);
  assert.equal(record.p2PredictionDelta, -1);
  assert.equal(record.hiddenPrediction.details.p1.matched, true);
  assert.equal(record.hiddenPrediction.details.p2.matched, false);
  assert.ok(x.stats.currentMatch.p1.score > x.stats.currentMatch.p2.score);
  x.engine.abortMatch();
});

global.setTimeout = nativeSetTimeout;
global.clearTimeout = nativeClearTimeout;
check("оба режима частоты и оба режима времени скрытого прогноза доступны для переключения", () => {
  const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
  const app = fs.readFileSync(path.join(root, "js/app.js"), "utf8");
  ["hiddenPredictionFrequencyMode", "hiddenPredictionTimeMode"].forEach(group => {
    assert.match(html, new RegExp('data-setting-mode-group="' + group + '"[^>]*data-setting-mode="fixed"'));
    assert.match(html, new RegExp('data-setting-mode-group="' + group + '"[^>]*data-setting-mode="random"'));
  });
  assert.ok(app.includes('group === "hiddenPredictionFrequencyMode" || group === "hiddenPredictionTimeMode"'));
  assert.ok(app.includes('"hiddenPredictionFrequencyMode", "hiddenPredictionTimeMode"'));
  assert.match(html, /id="input-hidden-prediction-duration"[^>]*data-setting-number="hiddenPredictionDurationSec"/);
  assert.match(html, /id="input-hidden-prediction-time-min"[^>]*data-setting-number="hiddenPredictionTimeMinSec"/);
  assert.match(html, /id="input-hidden-prediction-time-max"[^>]*data-setting-number="hiddenPredictionTimeMaxSec"/);
});

console.log("Вопросимус — проверки скрытого прогноза");
console.log(JSON.stringify({ passed: true, totalChecks: checks.length, checks }, null, 2));
