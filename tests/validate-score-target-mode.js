/*
 * Интеграционные проверки режима матча «До определённого количества очков».
 * Запуск: node tests/validate-score-target-mode.js
 */
"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const root = path.resolve(__dirname, "..");

const storage = new Map();
global.window = global;
global.localStorage = {
  getItem(key) { return storage.has(key) ? storage.get(key) : null; },
  setItem(key, value) { storage.set(key, String(value)); },
  removeItem(key) { storage.delete(key); }
};
global.document = {
  hidden: false,
  activeElement: null,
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

const pendingTasks = [];
const nativeSetTimeout = global.setTimeout;
const nativeClearTimeout = global.clearTimeout;
let nextTaskId = 1;
global.setTimeout = function (fn, delay) {
  const task = { id: nextTaskId++, fn, delay: Number(delay) || 0, cancelled: false };
  pendingTasks.push(task);
  return task.id;
};
global.clearTimeout = function (id) {
  const task = pendingTasks.find(item => item.id === id);
  if (task) task.cancelled = true;
};
function runTask(delay) {
  const index = pendingTasks.findIndex(item => !item.cancelled && (delay == null || item.delay === delay));
  assert.ok(index >= 0, "Не найден отложенный callback: " + delay);
  const task = pendingTasks.splice(index, 1)[0];
  task.fn();
}
function clearPendingTasks() {
  pendingTasks.splice(0, pendingTasks.length);
}

class MockTimer {
  constructor() { this.isRunning = false; this.isPaused = false; this.callbacks = null; }
  stop() { this.isRunning = false; this.isPaused = false; }
  start(seconds, callbacks) { this.durationMs = seconds * 1000; this.callbacks = callbacks; this.isRunning = true; this.isPaused = false; }
  canAcceptAnswer() { return this.isRunning && !this.isPaused; }
  getElapsedMs(timestamp) { return Number.isFinite(timestamp) ? timestamp : 100; }
  pause() { this.isPaused = true; }
  resume() { this.isPaused = false; }
}

const audio = {
  startBackgroundMusic() {}, stopBackgroundMusic() {}, playSelect() {}, playTimeout() {},
  playCorrect() {}, playWrong() {}, playMatchFinish() {}, playTimerWarn() {}, playSpecialStart() {}
};
const baseConfig = {
  rounds: 1,
  durationMode: "score",
  targetScore: 100,
  roundDurationSec: 15,
  enabledCategories: ["mathematics"],
  difficulty: "easy",
  autoNextRound: false,
  autoNextDelaySec: 4,
  specialQuestionsEnabled: false,
  specialFrequencyMode: "fixed",
  specialFixedInterval: 5,
  specialIntervalMin: 3,
  specialIntervalMax: 7,
  specialTimeMode: "fixed",
  specialFixedDurationSec: 20,
  specialTimeMinSec: 15,
  specialTimeMaxSec: 30,
  riskEnabled: false,
  riskFrequencyMode: "fixed",
  riskFrequency: 1,
  riskChoiceDurationSec: 5,
  answerOrRefusalEnabled: false
};

function createEngine(overrides, questionAdapter) {
  const cfg = Object.assign({}, baseConfig, overrides || {});
  const stats = new GeoStats.StatisticsManager();
  const generator = questionAdapter || new GeoQuestions.QuestionGenerator(QuestionCategoryRegistry);
  const timer = new MockTimer();
  const eventLog = { finish: null, record: null, roundStarts: [], roundSummary: null };
  const controls = {
    setRoundInputActive(active) { this.active = Boolean(active); },
    setSoloMode(active) { this.soloMode = Boolean(active); }
  };
  const ui = {
    onRoundStart(matchState, roundState) { eventLog.roundStarts.push({ roundType: roundState.roundType, question: roundState.question }); },
    onRoundSummary(matchState, roundState, evaluation) { eventLog.roundSummary = { matchState, roundState, evaluation }; },
    onMatchFinish(summary, metrics, record) { eventLog.finish = summary; eventLog.record = record; }
  };
  const engine = new GeoGame.GameEngine({
    settings: { state: cfg }, stats, questions: generator, timer, controls, audio, ui
  });
  return { engine, cfg, stats, generator, timer, controls, eventLog };
}

function finishNormalRound(ctx, p1Action, p2Action) {
  const engine = ctx.engine;
  assert.equal(engine.roundState.roundType, "normal");
  assert.equal(engine.roundState.phase, "playing");
  const q = engine.roundState.question;
  const actions = [p1Action || "wrong", p2Action || "wrong"];
  actions.forEach((action, index) => {
    const player = index + 1;
    const option = action === "correct" ? q.correctIndex : (q.correctIndex + 1) % 4;
    const timestamp = action === "simultaneous" ? 100 + index * 10 : (index === 0 ? 100 : 160);
    if (action === "simultaneous" || action === "correct") {
      engine.handlePlayerInput(player, q.correctIndex, timestamp);
    } else {
      engine.handlePlayerInput(player, option, timestamp);
    }
  });
  assert.equal(engine.roundState.phase, "resolving");
  runTask(550);
  assert.equal(engine.roundState.phase, "summary");
}

// Настройки и миграция старых профилей.
check("по умолчанию режим продолжительности не выбран, цель по очкам равна 20", () => {
  storage.clear();
  const settings = new GeoSettings.SettingsManager();
  assert.equal(settings.state.durationMode, null);
  assert.equal(settings.state.targetScore, 20);
  assert.equal(settings.state.rounds, 10);
  assert.equal(settings.state.roundDurationSec, 15);
});
check("старый профиль без версии новой настройки безопасно открывается без выбранного режима", () => {
  storage.set("voprosimus_settings_v1", JSON.stringify({ rounds: 12, durationMode: "rounds", targetScore: 30, difficulty: "easy" }));
  const settings = new GeoSettings.SettingsManager();
  assert.equal(settings.state.rounds, 12);
  assert.equal(settings.state.durationMode, null);
  assert.equal(settings.state.targetScore, 30);
});
check("выбранный режим очков и целое значение сохраняются и восстанавливаются", () => {
  storage.clear();
  const settings = new GeoSettings.SettingsManager();
  settings.update({ durationMode: "score", targetScore: 17 });
  const restored = new GeoSettings.SettingsManager();
  assert.equal(restored.state.durationMode, "score");
  assert.equal(restored.state.targetScore, 17);
});
check("некорректная цель в SettingsManager нормализуется к безопасному значению по умолчанию", () => {
  storage.clear();
  const settings = new GeoSettings.SettingsManager();
  settings.update({ targetScore: 1000 });
  assert.equal(settings.state.targetScore, 20);
  settings.update({ targetScore: NaN });
  assert.equal(settings.state.targetScore, 20);
});
check("startMatch отклоняет нулевую, отрицательную и бесконечную цель", () => {
  [0, -1, Infinity, NaN, 1000000001].forEach(target => {
    const ctx = createEngine({ targetScore: target });
    assert.throws(() => ctx.engine.startMatch(), /цель матча/i);
  });
});
check("score-режим стартует даже если поле rounds равно 1 и в выбранной категории доступен пул вопросов", () => {
  const ctx = createEngine({ rounds: 1, targetScore: 100 });
  ctx.engine.startMatch();
  assert.equal(ctx.engine.matchState.active, true);
  assert.equal(ctx.engine.matchState.durationMode, "score");
  assert.equal(ctx.engine.roundState.phase, "playing");
  ctx.engine.abortMatch();
  clearPendingTasks();
});


// Соло использует тот же scoring pipeline, но только первый игровой профиль.
check("соло-режим завершает цель по очкам без второго участника и сохраняет запись матча", () => {
  const ctx = createEngine({ durationMode: "score", targetScore: 1, rounds: 1 });
  ctx.engine.startMatch({ solo: true });
  assert.equal(ctx.engine.matchState.soloMode, true);
  assert.equal(ctx.controls.soloMode, true);
  assert.equal(ctx.engine.roundState.phase, "playing");
  assert.equal(ctx.engine.roundState.p2.status, "interrupted");
  assert.match(ctx.engine.roundState.p2.selectedLabel, /не участвует/i);

  const question = ctx.engine.roundState.question;
  ctx.engine.handlePlayerInput(2, question.correctIndex, 110);
  assert.equal(ctx.engine.roundState.p2.status, "interrupted", "действия второго игрока не принимаются в соло");
  ctx.engine.handlePlayerInput(1, question.correctIndex, 120);
  assert.equal(ctx.engine.matchState.pendingMatchEnd.winner, "p1");
  runTask(550);
  assert.equal(ctx.engine.roundState.phase, "summary");
  assert.ok(ctx.eventLog.roundSummary.evaluation.p1Delta > 0);
  assert.equal(ctx.eventLog.roundSummary.evaluation.p2Delta, 0);
  assert.match(ctx.eventLog.roundSummary.evaluation.explanation, /Вы ответили правильно/);
  assert.doesNotMatch(ctx.eventLog.roundSummary.evaluation.explanation, /Правый игрок|Левый игрок|соперник|оба игрока/i);
  assert.equal(ctx.stats.currentMatch.p2.score, 0);
  assert.equal(ctx.engine.roundState.p2.status, "interrupted");

  ctx.engine.proceedAfterSummary();
  assert.equal(ctx.engine.matchState.active, false);
  assert.equal(ctx.eventLog.finish.soloMode, true);
  assert.equal(ctx.eventLog.finish.winner, "p1");
  assert.equal(ctx.eventLog.record.config.soloMode, true);
  assert.equal(ctx.eventLog.record.scoreAudit.scoreConsistent, true);
  clearPendingTasks();
});

check("выбор области и сложности в соло полностью проходит одним активным игроком", () => {
  const ctx = createEngine({
    durationMode: "score", targetScore: 100, topicSelectionEnabled: true,
    topicSelectionFrequencyMode: "fixed", topicSelectionFixedInterval: 1,
    topicSelectionCategoryMode: "selected", topicSelectionDifficultyMode: "selected"
  });
  ctx.engine.startMatch({ mode: "solo" });
  assert.equal(ctx.engine.roundState.phase, "topic-selection");
  assert.equal(ctx.engine.roundState.topicSelection.activePlayer, 1);
  assert.equal(ctx.engine.roundState.topicSelection.categoryPicker, 1);
  assert.equal(ctx.engine.roundState.topicSelection.difficultyPicker, 1);
  assert.equal(ctx.engine.confirmTopicSelection(2, 0), false);
  assert.equal(ctx.engine.confirmTopicSelection(1, 0), true);
  assert.equal(ctx.engine.roundState.phase, "topic-selection");
  assert.equal(ctx.engine.roundState.topicSelection.step, "difficulty");
  assert.equal(ctx.engine.roundState.topicSelection.activePlayer, 1);
  assert.equal(ctx.engine.confirmTopicSelection(2, 0), false);
  assert.equal(ctx.engine.confirmTopicSelection(1, 0), true);
  assert.equal(ctx.engine.roundState.phase, "playing");
  assert.equal(ctx.engine.roundState.p2.status, "interrupted");
  ctx.engine.abortMatch();
  clearPendingTasks();
});


check("право на риск в соло запрашивает решение только у одного игрока", () => {
  const ctx = createEngine({
    durationMode: "score", targetScore: 100, riskEnabled: true,
    riskFrequencyMode: "fixed", riskFrequency: 1, riskChoiceDurationSec: 5
  });
  ctx.engine.startMatch({ solo: true });
  assert.equal(ctx.engine.roundState.phase, "risk-selection");
  assert.equal(ctx.engine.roundState.confidenceSelection.choices.p1, null);
  assert.equal(ctx.engine.roundState.confidenceSelection.choices.p2, null);
  assert.equal(ctx.engine.selectPlayerConfidence(2, "confident"), false);
  assert.equal(ctx.engine.selectPlayerConfidence(1, "confident"), true);
  assert.equal(ctx.engine.roundState.phase, "playing");
  const q = ctx.engine.roundState.question;
  ctx.engine.handlePlayerInput(1, q.correctIndex, 110);
  runTask(550);
  assert.equal(ctx.eventLog.roundSummary.evaluation.p2Delta, 0);
  assert.equal(ctx.eventLog.roundSummary.evaluation.confidence.p1.choice, "confident");
  ctx.engine.abortMatch();
  clearPendingTasks();
});

check("скрытый прогноз полностью отключён в соло, даже если старый профиль сохранил его включённым", () => {
  const ctx = createEngine({
    durationMode: "score", targetScore: 100, hiddenPredictionEnabled: true,
    hiddenPredictionFrequencyMode: "fixed", hiddenPredictionFixedInterval: 1,
    hiddenPredictionTimeMode: "fixed", hiddenPredictionDurationSec: 5
  });
  ctx.engine.startMatch({ solo: true });
  assert.equal(ctx.engine.matchState.hiddenPredictionEnabled, false,
    "соло-режим принудительно выключает механику независимо от сохранённой настройки");
  assert.equal(ctx.engine.roundState.phase, "playing",
    "вместо фазы прогноза игрок сразу получает обычный вопрос");
  const q = ctx.engine.roundState.question;
  ctx.engine.handlePlayerInput(1, q.correctIndex, 110);
  runTask(550);
  assert.equal(ctx.eventLog.roundSummary.evaluation.p2Delta, 0);
  assert.equal(ctx.eventLog.roundSummary.evaluation.p1PredictionDelta || 0, 0);
  assert.equal(ctx.eventLog.roundSummary.evaluation.hiddenPrediction == null, true,
    "в результате соло-раунда не должно быть статистики скрытого прогноза");
  ctx.engine.abortMatch();
  clearPendingTasks();
});

// Режим очков не ограничивается значением rounds.
check("в score-режиме после условного последнего раунда rounds матч продолжает работу", () => {
  const ctx = createEngine({ rounds: 1, targetScore: 100 });
  ctx.engine.startMatch();
  finishNormalRound(ctx, "wrong", "wrong");
  ctx.engine.proceedAfterSummary();
  assert.equal(ctx.engine.matchState.active, true);
  assert.equal(ctx.engine.matchState.currentRoundNumber, 2);
  assert.equal(ctx.eventLog.finish, null);
  ctx.engine.abortMatch();
  clearPendingTasks();
});

// Обычный целевой матч: цель достигает только один игрок.
check("после полного раунда единственный игрок, достигший цели, становится победителем", () => {
  const ctx = createEngine({ targetScore: 1 });
  ctx.engine.startMatch();
  const q = ctx.engine.roundState.question;
  ctx.engine.handlePlayerInput(1, q.correctIndex, 100);
  assert.equal(ctx.engine.matchState.pendingMatchEnd, null, "нельзя определить победителя до действия второго игрока");
  assert.equal(ctx.engine.matchState.active, true);
  ctx.engine.handlePlayerInput(2, (q.correctIndex + 1) % 4, 160);
  assert.equal(ctx.engine.matchState.pendingMatchEnd.winner, "p1");
  runTask(550);
  assert.equal(ctx.engine.roundState.phase, "summary");
  assert.equal(ctx.engine.matchState.active, true, "экран резюме показывается до подтверждения завершения");
  ctx.engine.proceedAfterSummary();
  assert.equal(ctx.engine.matchState.active, false);
  assert.equal(ctx.eventLog.finish.winner, "p1");
  assert.equal(ctx.eventLog.finish.endReason, "score-target-reached");
  assert.equal(ctx.eventLog.record.config.durationMode, "score");
  assert.equal(ctx.eventLog.record.config.targetScore, 1);
  assert.equal(ctx.eventLog.record.scoreAudit.scoreConsistent, true);
});

check("при достижении цели только Правым игроком победителем становится Правый игрок", () => {
  const ctx = createEngine({ targetScore: 1 });
  ctx.engine.startMatch();
  const q = ctx.engine.roundState.question;
  ctx.engine.handlePlayerInput(1, (q.correctIndex + 1) % 4, 100);
  ctx.engine.handlePlayerInput(2, q.correctIndex, 160);
  assert.equal(ctx.engine.matchState.pendingMatchEnd.winner, "p2");
  runTask(550);
  ctx.engine.proceedAfterSummary();
  assert.equal(ctx.eventLog.finish.winner, "p2");
});

// Совпадающий счёт после достижения цели -> дополнительная игра.
check("одновременное достижение цели с равным счётом переводит матч в overtime", () => {
  const ctx = createEngine({ targetScore: 0.5 });
  ctx.engine.startMatch();
  finishNormalRound(ctx, "simultaneous", "simultaneous");
  assert.deepEqual(ctx.engine.matchState.overtimeStartScores, { p1: 0.5, p2: 0.5 });
  assert.equal(ctx.engine.matchState.overtimeActive, true);
  assert.equal(ctx.engine.matchState.overtimeStartRound, 1);
  assert.equal(ctx.engine.matchState.overtimeRounds, 0);
  assert.equal(ctx.engine.roundState.scoreOvertimeStarted, true);
  assert.equal(ctx.engine.matchState.pendingMatchEnd, null);
  ctx.engine.proceedAfterSummary();
  assert.equal(ctx.engine.roundState.isScoreOvertimeRound, true);
  assert.equal(ctx.engine.roundState.phase, "playing");
  ctx.engine.abortMatch();
  clearPendingTasks();
});

check("равный счёт в нескольких дополнительных раундах продолжает матч, преимущество после раунда завершает его", () => {
  const ctx = createEngine({ targetScore: 0.5 });
  ctx.engine.startMatch();
  finishNormalRound(ctx, "simultaneous", "simultaneous"); // 0.5 : 0.5, вход в overtime
  ctx.engine.proceedAfterSummary();
  finishNormalRound(ctx, "simultaneous", "simultaneous"); // 1 : 1, overtime продолжается
  assert.equal(ctx.engine.matchState.overtimeRounds, 1);
  assert.equal(ctx.engine.matchState.pendingMatchEnd, null);
  ctx.engine.proceedAfterSummary();
  finishNormalRound(ctx, "correct", "wrong"); // 2 : 0, P1 впереди
  assert.equal(ctx.engine.matchState.overtimeRounds, 2);
  assert.equal(ctx.engine.matchState.pendingMatchEnd.winner, "p1");
  ctx.engine.proceedAfterSummary();
  assert.equal(ctx.engine.matchState.active, false);
  assert.equal(ctx.eventLog.finish.winner, "p1");
  assert.equal(ctx.eventLog.finish.overtimeRounds, 2);
  assert.deepEqual(ctx.eventLog.finish.overtimeStartScores, { p1: 0.5, p2: 0.5 });
  assert.equal(ctx.eventLog.record.analytics.scoreTimeline.length, 4);
  assert.equal(ctx.eventLog.record.analytics.scoreTimeline[1].isOvertimeStart, true);
  assert.equal(ctx.eventLog.record.analytics.scoreTimeline[2].isScoreOvertimeRound, true);
  assert.equal(ctx.eventLog.record.analytics.scoreTimeline[3].isScoreOvertimeRound, true);
  assert.equal(ctx.eventLog.record.scoreAudit.scoreConsistent, true);
  assert.equal(ctx.eventLog.record.scoreAudit.historyComplete, true);
});

check("если оба достигли порога в одном раунде, но итоговые счета различаются, побеждает лидер без overtime", () => {
  const engine = Object.create(GeoGame.GameEngine.prototype);
  engine.matchState = {
    active: true, durationMode: "score", targetScore: 3,
    overtimeActive: false, overtimeStartRound: null, overtimeStartNormalRound: null,
    overtimeStartScores: null, overtimeRounds: 0, totalPlayedRounds: 4,
    currentRoundNumber: 3, pendingMatchEnd: null
  };
  engine.stats = { currentMatch: { p1: { score: 7 }, p2: { score: 3 } } };
  engine.roundState = { isScoreOvertimeRound: false, scoreMatchCheck: null, scoreOvertimeStarted: false };
  const result = engine._evaluateScoreTargetAfterRound();
  assert.equal(result.p1Reached, true);
  assert.equal(result.p2Reached, true);
  assert.equal(result.winner, "p1");
  assert.equal(engine.matchState.overtimeActive, false);
  assert.equal(engine.matchState.pendingMatchEnd.reason, "score-target-reached");
});

check("сравнение целевого счёта не округляет дробные значения и не считает недостигнутый порог достигнутым", () => {
  const engine = Object.create(GeoGame.GameEngine.prototype);
  engine.matchState = {
    active: true, durationMode: "score", targetScore: 0.5000000005,
    overtimeActive: false, overtimeStartRound: null, overtimeStartNormalRound: null,
    overtimeStartScores: null, overtimeRounds: 0, totalPlayedRounds: 1,
    currentRoundNumber: 1, pendingMatchEnd: null
  };
  engine.stats = { currentMatch: { p1: { score: 0.5 }, p2: { score: 0.5 } } };
  engine.roundState = { isScoreOvertimeRound: false, scoreMatchCheck: null, scoreOvertimeStarted: false };
  const result = engine._evaluateScoreTargetAfterRound();
  assert.equal(result.p1Reached, false);
  assert.equal(result.p2Reached, false);
  assert.equal(engine.matchState.overtimeActive, false);
  assert.equal(engine.matchState.pendingMatchEnd, null);
});

check("порог на контрольном вопросе проверяется после специального скоринга", () => {
  const engine = Object.create(GeoGame.GameEngine.prototype);
  engine.matchState = {
    active: true, durationMode: "score", targetScore: 3,
    overtimeActive: false, overtimeStartRound: null, overtimeStartNormalRound: null,
    overtimeStartScores: null, overtimeRounds: 0, totalPlayedRounds: 8,
    currentRoundNumber: 6, pendingMatchEnd: null
  };
  // Контрольный раунд начислил +7 и +3: оба достигли цели, но P1 впереди.
  engine.stats = { currentMatch: { p1: { score: 7 }, p2: { score: 3 } } };
  engine.roundState = { roundType: "special", isScoreOvertimeRound: false, scoreMatchCheck: null, scoreOvertimeStarted: false };
  const result = engine._evaluateScoreTargetAfterRound();
  assert.equal(result.winner, "p1");
  assert.equal(engine.matchState.pendingMatchEnd.winner, "p1");
});

check("интеграция: достижение цели внутри контрольного вопроса проверяется после начисления +7/+3", () => {
  const ctx = createEngine({ targetScore: 3, difficulty: "easy", specialQuestionsEnabled: true, specialFrequencyMode: "fixed", specialFixedInterval: 3 });
  ctx.engine.startMatch();
  finishNormalRound(ctx, "simultaneous", "simultaneous"); // 0.5 : 0.5
  ctx.engine.proceedAfterSummary();
  finishNormalRound(ctx, "wrong", "wrong"); // -0.5 : -0.5
  ctx.engine.proceedAfterSummary();
  finishNormalRound(ctx, "simultaneous", "simultaneous"); // 0 : 0, пора вставить контрольный вопрос
  ctx.engine.proceedAfterSummary();
  assert.equal(ctx.engine.roundState.roundType, "special");
  assert.equal(ctx.engine.roundState.phase, "intro");
  runTask(GeoGame.SPECIAL_INTRO_DURATION_MS);
  const q = ctx.engine.roundState.question;
  ctx.engine.handlePlayerInput(1, q.correctIndex, 100);
  ctx.engine.handlePlayerInput(2, q.correctIndex, 200);
  assert.deepEqual([ctx.stats.currentMatch.p1.score, ctx.stats.currentMatch.p2.score], [7, 3]);
  assert.equal(ctx.engine.matchState.pendingMatchEnd.winner, "p1");
  runTask(550);
  ctx.engine.proceedAfterSummary();
  assert.equal(ctx.eventLog.finish.winner, "p1");
  assert.equal(ctx.eventLog.finish.endReason, "score-target-reached");
  assert.equal(ctx.eventLog.record.roundHistory.at(-1).roundType, "special");
  assert.equal(ctx.eventLog.record.scoreAudit.scoreConsistent, true);
});

// При score-режиме лимит rounds игнорируется; при исчерпании no-repeat пула действует прозрачный fallback.
check("если конечный пул вопросов исчерпан до цели, матч завершается без повтора вопроса и с endReason", () => {
  const source = new GeoQuestions.QuestionGenerator(QuestionCategoryRegistry);
  source.resetAllBags();
  const onlyQuestion = source.generateQuestion(["mathematics"], "easy");
  let generated = false;
  const limitedGenerator = {
    resetAllBags() { generated = false; },
    getAvailableCount() { return 1; },
    generateQuestion() { if (generated) return null; generated = true; return onlyQuestion; },
    registerUsed() { return true; },
    selectSpecialQuestion() { return null; }
  };
  const ctx = createEngine({ targetScore: 100, rounds: 1 }, limitedGenerator);
  ctx.engine.startMatch();
  finishNormalRound(ctx, "wrong", "wrong");
  ctx.engine.proceedAfterSummary();
  assert.equal(ctx.engine.matchState.active, false);
  assert.equal(ctx.eventLog.finish.endReason, "question-pool-exhausted");
  assert.equal(ctx.eventLog.finish.rounds, 1);
  assert.equal(ctx.stats.currentMatch.roundHistory.length, 1);
  assert.equal(ctx.eventLog.finish.winner, "draw", "при равном счёте после исчерпания пула сохраняется ничья");
});

check("режим количества раундов по-прежнему завершает матч по прежнему лимиту", () => {
  const ctx = createEngine({ durationMode: "rounds", rounds: 1, targetScore: 0.5 });
  ctx.engine.startMatch();
  finishNormalRound(ctx, "wrong", "wrong");
  assert.equal(ctx.engine.matchState.pendingMatchEnd, null, "целевой счёт не активен в режиме раундов");
  ctx.engine.proceedAfterSummary();
  assert.equal(ctx.engine.matchState.active, false);
  assert.equal(ctx.eventLog.finish.endReason, "round-limit");
  assert.equal(ctx.eventLog.finish.durationMode, "rounds");
});

// Статические связи пользовательского интерфейса.
check("экран настройки содержит переключаемые режимы и пользовательские числовые поля без пресетов", () => {
  const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
  assert.match(html, /data-duration-mode="rounds"[^>]*aria-pressed="false"/);
  assert.match(html, /data-duration-mode="score"[^>]*aria-pressed="false"/);
  assert.match(html, /id="input-custom-rounds"[^>]*value="10"[^>]*maxlength="3"/);
  assert.match(html, /id="input-target-score"[^>]*value="20"[^>]*maxlength="3"/);
  assert.doesNotMatch(html, /id="input-custom-timer"/, "единый таймер раунда удалён: у типов вопросов собственное время");
  ["easy", "medium", "hard", "multiple", "sequence"].forEach(function (level) {
    assert.match(html, new RegExp('id="input-' + level + '-duration"[^>]*data-setting-number="' + level + 'DurationSec"'));
  });
  assert.match(html, /data-step-input="input-target-score"/);
  assert.doesNotMatch(html, /data-target-score-preset=/);
  assert.match(html, /id="target-score-settings-group"/);
  assert.match(html, /id="score-target-panel"/);
});
check("сложность выбирается независимыми кнопками с динамическими количествами вопросов", () => {
  const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
  const app = fs.readFileSync(path.join(root, "js/app.js"), "utf8");
  ["easy", "medium", "hard"].forEach(level => {
    assert.match(html, new RegExp('data-difficulty="' + level + '"'));
    assert.match(html, new RegExp('data-difficulty-count="' + level + '"'));
  });
  assert.match(app, /getAvailableCount\(selected, level, true, st\.sequenceVariants\)/);
  assert.match(app, /settings\.update\(\{ difficulty: next \}\)/);
});
check("генератор объединяет выбранные уровни сложности, а счётчики отражают выбранную область", () => {
  const generator = new GeoQuestions.QuestionGenerator(QuestionCategoryRegistry);
  const selected = ["mathematics"];
  assert.equal(generator.getAvailableCount(selected, "easy", true), 40);
  assert.equal(generator.getAvailableCount(selected, ["easy", "medium"], true), 75);
  assert.equal(generator.getAvailableCount(selected, ["easy", "medium", "hard"], true), 100);
  generator.resetAllBags();
  for (let i = 0; i < 10; i++) {
    const question = generator.generateQuestion(selected, ["easy", "hard"]);
    assert.ok(question);
    assert.ok(["easy", "hard"].includes(question.difficulty));
  }
});
check("главное меню содержит основные режимы и кнопки в заданном порядке", () => {
  const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
  const menuMatch = html.match(/<section id="screen-menu"[\s\S]*?<\/section>/);
  assert.ok(menuMatch, "экран главного меню найден");
  const menu = menuMatch[0];
  const labels = Array.from(menu.matchAll(/data-nav-screen="screen-[^"]+"[^>]*>([^<]+)<\/button>/g)).map(match => match[1].trim());
  assert.deepEqual(labels, ["Играть", "Играть с ботом", "Играть в одиночку", "Настройки", "Правила игры"]);
  assert.match(menu, /Интеллектуальная игра для одного или двух игроков\./);
  assert.match(menu, /data-game-mode="duo"/);
  assert.match(menu, /data-game-mode="bot"/);
  assert.match(menu, /data-game-mode="solo"/);
  assert.doesNotMatch(menu, /Игрок 1|Игрок 2|vs|last-match-banner|controls-preview/);
  assert.doesNotMatch(html, /id="screen-stats"|id="screen-archive"|Архив матчей/);
  assert.doesNotMatch(html, /Игрок 1|Игрок 2|Игроком 1|Игроком 2|И1|И2/);
  assert.doesNotMatch(html, /id="btn-top-menu"/);
  const setup = html.match(/<section id="screen-setup"[\s\S]*?<\/section>/)[0];
  assert.ok(setup.indexOf('id="btn-launch-match"') < setup.indexOf('class="match-setup-controls"'), "кнопка запуска должна быть выше настроек матча");
  assert.match(setup, /Начать Дуэль/);
  assert.match(html, /special-intro-card-simple[\s\S]*?<h2>Контрольный вопрос<\/h2>/);
  const game = fs.readFileSync(path.join(root, "js/game.js"), "utf8");
  assert.match(game, /SPECIAL_INTRO_DURATION_MS\s*=\s*3000/);
  assert.match(html, /aria-label="Левый игрок"/);
  assert.match(html, /aria-label="Правый игрок"/);
});
check("визуальный класс соло сбрасывается после завершения матча и возврата в дуо-меню", () => {
  const app = fs.readFileSync(path.join(root, "js/app.js"), "utf8");
  assert.match(app, /activeGameMode === "solo" \|\| \(game && game\.matchState && game\.matchState\.active && game\.matchState\.soloMode\)/);
});
check("прогресс-экран и график содержат отображение дополнительной игры", () => {
  const app = fs.readFileSync(path.join(root, "js/app.js"), "utf8");
  const analytics = fs.readFileSync(path.join(root, "js/match-analytics.js"), "utf8");
  assert.match(app, /scoreOvertimeStatus/);
  assert.match(app, /Дополнительная игра/);
  assert.match(analytics, /isOvertimeStart/);
  assert.match(analytics, /isScoreOvertimeRound/);
});

// Восстановить реальные таймеры для корректного завершения процесса тестов.
global.setTimeout = nativeSetTimeout;
global.clearTimeout = nativeClearTimeout;
console.log("Вопросимус — автоматические проверки режима «До определённого количества очков»");
console.log(JSON.stringify({ passed: true, totalChecks: checks.length, checks }, null, 2));
