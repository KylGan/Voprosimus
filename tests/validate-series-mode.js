/*
 * Проверки формата серии игр и независимого управления сериями правильных/неправильных ответов.
 * Запуск: node tests/validate-series-mode.js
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
global.setTimeout = function (fn, delay) {
  const task = { fn, delay: Number(delay) || 0, cancelled: false };
  pendingTasks.push(task);
  return task;
};
global.clearTimeout = function (task) { if (task) task.cancelled = true; };
function runTask(delay) {
  const index = pendingTasks.findIndex(task => !task.cancelled && (delay == null || task.delay === delay));
  assert.ok(index >= 0, "Не найден отложенный callback " + delay);
  const task = pendingTasks.splice(index, 1)[0];
  task.fn();
}

class MockTimer {
  constructor() { this.isRunning = false; this.isPaused = false; }
  stop() { this.isRunning = false; this.isPaused = false; }
  start(seconds) { this.durationMs = seconds * 1000; this.isRunning = true; this.isPaused = false; }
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
  rounds: 2, durationMode: "rounds", targetScore: 20, roundDurationSec: 15,
  enabledCategories: ["mathematics"], difficulty: ["easy", "medium", "hard"],
  autoNextRound: false, specialQuestionsEnabled: false, answerOrRefusalEnabled: false,
  riskEnabled: false, winStreakEnabled: true, lossStreakEnabled: true
};
function createEngine(overrides) {
  const cfg = Object.assign({}, baseConfig, overrides || {});
  const stats = new GeoStats.StatisticsManager();
  const timer = new MockTimer();
  const questions = new GeoQuestions.QuestionGenerator(QuestionCategoryRegistry);
  const controls = { setRoundInputActive() {} };
  const engine = new GeoGame.GameEngine({ settings: { state: cfg }, stats, questions, timer, controls, audio, ui: {} });
  return { engine, stats, timer };
}
function finishRound(ctx, p1Correct, p2Correct) {
  const e = ctx.engine;
  const q = e.roundState.question;
  e.handlePlayerInput(1, p1Correct ? q.correctIndex : (q.correctIndex + 1) % 4, 100);
  e.handlePlayerInput(2, p2Correct ? q.correctIndex : (q.correctIndex + 1) % 4, 200);
  runTask(550);
}

check("новый профиль выбирает одиночную игру, а серия по умолчанию содержит 3 игры", () => {
  storage.clear();
  const settings = new GeoSettings.SettingsManager();
  assert.equal(settings.state.competitionMode, "single");
  assert.equal(settings.state.seriesGames, 3);
  assert.equal(settings.state.seriesAutoContinue, false);
});
check("настройки формата серии, пропуска экрана настроек и обеих серий ответов сохраняются", () => {
  storage.clear();
  const settings = new GeoSettings.SettingsManager();
  settings.update({ competitionMode: "series", seriesGames: 7, seriesAutoContinue: true, winStreakEnabled: false, lossStreakEnabled: false });
  const restored = new GeoSettings.SettingsManager();
  assert.equal(restored.state.competitionMode, "series");
  assert.equal(restored.state.seriesGames, 7);
  assert.equal(restored.state.seriesAutoContinue, true);
  assert.equal(restored.state.winStreakEnabled, false);
  assert.equal(restored.state.lossStreakEnabled, false);
});
check("количество игр нормализуется в диапазон 2–20", () => {
  const settings = new GeoSettings.SettingsManager();
  settings.update({ seriesGames: 99 });
  assert.equal(settings.state.seriesGames, 20);
  settings.update({ seriesGames: 1 });
  assert.equal(settings.state.seriesGames, 2);
});
check("отключённая серия побед не даёт бонус и компенсацию за серию соперника", () => {
  const correct = { status: "answered", isCorrect: true, responseTimeMs: 100 };
  const wrong = { status: "answered", isCorrect: false, responseTimeMs: 200 };
  const result = GeoScoring.evaluateRound(correct, wrong, "hard", { p1: 5, p2: 0 }, null, null, 10, { winStreakEnabled: false });
  assert.equal(result.p1StreakBonus, 0);
  assert.equal(result.p1CompensatedPenalty, false);
  assert.equal(result.p2Delta, -1);
});
check("GameEngine фиксирует выбранные настройки обеих серий в состоянии игры", () => {
  const ctx = createEngine({ winStreakEnabled: false, lossStreakEnabled: false });
  ctx.engine.startMatch();
  assert.equal(ctx.engine.matchState.winStreakEnabled, false);
  assert.equal(ctx.engine.matchState.lossStreakEnabled, false);
  ctx.engine.abortMatch();
});
check("отключение серии побед обнуляет внутренний счётчик и бонусные показатели", () => {
  const ctx = createEngine({ rounds: 2, winStreakEnabled: false, lossStreakEnabled: true });
  ctx.engine.startMatch();
  finishRound(ctx, true, false);
  assert.deepEqual(ctx.engine.streaks, { p1: 0, p2: 0 });
  assert.equal(ctx.stats.currentMatch.p1.maxStreak, 0);
  assert.equal(ctx.stats.currentMatch.p1.streakBonusPoints, 0);
  ctx.engine.abortMatch();
});
check("отключение серии поражений прекращает накопление ошибок подряд", () => {
  const ctx = createEngine({ rounds: 2, winStreakEnabled: true, lossStreakEnabled: false });
  ctx.engine.startMatch();
  finishRound(ctx, false, false);
  assert.deepEqual(ctx.engine.wrongAnswerStreaks, { p1: 0, p2: 0 });
  assert.equal(ctx.stats.currentMatch.roundHistory.length, 1);
  assert.equal(ctx.stats.currentMatch.roundHistory[0].p1.wrongAnswerStreakBefore, null);
  assert.equal(ctx.stats.currentMatch.roundHistory[0].p1.wrongAnswerStreakAfter, null);
  ctx.engine.abortMatch();
});
check("HTML содержит выбор формата, количества игр, непрерывного продолжения и обоих чекбоксов серий", () => {
  const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
  assert.match(html, /data-competition-mode="single"/);
  assert.match(html, /data-competition-mode="series"/);
  assert.match(html, /id="input-series-games"/);
  assert.match(html, /id="chk-series-auto-continue"/);
  assert.match(html, /id="chk-win-streak-enabled"/);
  assert.match(html, /id="chk-loss-streak-enabled"/);
  assert.match(html, /id="screen-series-transition"/);
  assert.match(html, /id="series-overall-tbody"/);
});
check("ручной запуск следующей игры из экрана настроек начинает её сразу, без второго экрана-подтверждения", () => {
  const app = fs.readFileSync(path.join(root, "js/app.js"), "utf8");
  assert.match(app, /beginSeriesGame\(nextGame, false\);/);
  assert.match(app, /const seriesRoundPrefix = seriesState && seriesState\.enabled[\s\S]*?englishRoundUi \? "Game " : "Игра "/);
  const clearTimers = app.match(/function clearSeriesTimers\(\) \{([\s\S]*?)\n    \}/);
  assert.ok(clearTimers && !/setTimeout|setInterval/.test(clearTimers[1]), "между играми нет автоматического таймера");
});
check("сетевая синхронизация переносит серию между устройствами и сообщает переход к следующей игре", () => {
  const app = fs.readFileSync(path.join(root, "js/app.js"), "utf8");
  assert.match(app, /seriesState:\s*getPublicSeriesState\(\)/);
  assert.match(app, /lastNetworkFinishPayload\s*=\s*\{[\s\S]*?seriesState:\s*publicSeriesState/);
  assert.match(app, /network\.send\("MATCH_FINISH",\s*lastNetworkFinishPayload\)/);
  assert.match(app, /network\.send\("SERIES_TRANSITION"/);
  assert.match(app, /if \(type === "SERIES_TRANSITION"\)/);
  assert.match(app, /if \(type === "MATCH_FINISH"\)[\s\S]*?payload\.seriesState/);
});


check("завершение игры увеличивает счётчик завершённых матчей ровно на единицу", () => {
  const stats = new GeoStats.StatisticsManager();
  stats.recordMatchCompletion(1);
  assert.equal(stats.session.matchesCompleted, 1);
  stats.recordMatchCompletion(1);
  assert.equal(stats.session.matchesCompleted, 2);
});

console.log("Вопросимус — проверки серии игр и переключателей серий ответов");
console.log(JSON.stringify({ passed: true, totalChecks: checks.length, checks }, null, 2));
