/*
 * Регрессионные и интеграционные проверки механики «Ответ или отказ».
 * Запуск: node tests/validate-answer-or-refusal.js
 */
"use strict";
const assert = require("node:assert/strict");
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
  documentElement: { setAttribute() {} },
  body: { classList: { add() {}, remove() {} } },
  addEventListener() {}
};
global.addEventListener = function () {};

[
  "js/scoring.js", "js/settings.js", "js/controls.js", "js/statistics.js",
  "js/match-analytics.js", "js/game.js"
].forEach(file => require(path.join(root, file)));

const checks = [];
function check(name, fn) { fn(); checks.push(name); }
function answer(correct, ms) {
  return { status: "answered", selectedIndex: 0, selectedLabel: correct ? "Верный ответ" : "Неверный ответ", isCorrect: Boolean(correct), responseTimeMs: ms };
}
function timeout() {
  return { status: "timeout", selectedIndex: null, selectedLabel: "Время вышло", isCorrect: false, responseTimeMs: null };
}
function skipped(penalty, type) {
  return { status: "skipped", selectedIndex: null, selectedLabel: "Отказ от ответа", isCorrect: false,
    responseTimeMs: null, skipPenalty: penalty, skipPenaltyType: type || "free" };
}
function makeInput() {
  return {
    status: "pending", selectedIndex: null, selectedLabel: "Нет ответа", isCorrect: false,
    responseTimeMs: null, skipTimeMs: null, skipPenalty: 0, skipPenaltyType: null,
    skipStreakBefore: 0, skipStreakAfter: 0, skipResetReason: null, skipSelectedAt: null,
    skipFreeAllowanceConsumed: false
  };
}
function makeEngine(roundType) {
  const engine = Object.create(GeoGame.GameEngine.prototype);
  engine.matchState = { active: true, answerOrRefusalEnabled: true, riskEnabled: false, riskConfig: { confidentCorrectBonus: 0.5, cautiousWrongPenalty: 1, confidentWrongPenalty: 1.5 }, totalPlayedRounds: 1, currentRoundNumber: 1, matchId: "skip-test", completedNormalRoundsSinceSpecial: 0 };
  engine.roundState = {
    phase: "playing", roundType: roundType || "normal", evaluated: false,
    question: { id: "q-skip", categoryId: "mathematics", categoryName: "Математика", difficulty: "easy", question: "Тестовый вопрос", correctIndex: 0,
      options: [{ text: "Верно" }, { text: "B" }, { text: "C" }, { text: "D" }] },
    confidenceSelection: { enabled: false, choices: { p1: null, p2: null }, autoSelected: { p1: false, p2: false }, choiceTimesMs: { p1: null, p2: null }, selectedAt: { p1: null, p2: null } },
    p1: makeInput(), p2: makeInput()
  };
  engine.skipStreaks = { p1: 0, p2: 0 };
  engine.wrongAnswerStreaks = { p1: 0, p2: 0 };
  engine.streaks = { p1: 0, p2: 0 };
  engine.timer = { isPaused: false, isRunning: true, canAcceptAnswer: () => true, getElapsedMs: () => 125, stop() {} };
  engine.controls = { active: true, setRoundInputActive(value) { this.active = Boolean(value); } };
  engine.audio = { playSelect() {}, playTimeout() {}, playWrong() {}, playCorrect() {} };
  engine.stats = { currentMatch: { p1: { score: 0 }, p2: { score: 0 } }, recordRoundResult() {}, recordSpecialRoundResult() {}, recordRoundHistoryEntry() {} };
  engine.ui = { onPlayerSkipped() {}, onPlayerLocked() {}, onRoundRevealCards() {} };
  engine._finalizeCount = 0;
  engine._finalizeRound = function () { this._finalizeCount += 1; this.roundState.evaluated = true; this.roundState.phase = "resolving"; };
  return engine;
}

// Базовый алгоритм размеров отказа.
check("первый обычный отказ бесплатный", () => {
  const r = GeoScoring.evaluateRound(skipped(0, "free"), timeout(), "easy", { p1: 4, p2: 0 });
  assert.equal(r.p1Delta, 0);
  assert.equal(r.p1StreakBonus, 0);
  assert.equal(r.p1CompensatedPenalty, false);
  assert.equal(r.streaks.p1, 0);
});
check("каждый повторный осторожный отказ стоит ровно −0,5", () => {
  const r = GeoScoring.evaluateRound(skipped(-0.5, "repeat"), timeout(), "medium", { p1: 5, p2: 0 });
  assert.equal(r.p1Delta, -0.5);
  assert.equal(r.p1CompensatedPenalty, false);
});
check("уверенный отказ получает ровно −1 без дополнительного модификатора риска", () => {
  const confidence = { enabled: true, choices: { p1: "confident", p2: "cautious" } };
  const r = GeoScoring.evaluateRound(skipped(-1, "confident"), timeout(), "hard", { p1: 0, p2: 0 }, confidence);
  assert.equal(r.p1Delta, -1);
  assert.equal(r.p1ConfidenceDelta, 0);
  assert.equal(r.confidence.p1.outcome, "skipped");
});
check("отказ не получает компенсацию за серию соперника", () => {
  const r = GeoScoring.evaluateRound(answer(true, 100), skipped(-0.5, "repeat"), "easy", { p1: 3, p2: 0 });
  assert.equal(r.p2Delta, -0.5);
  assert.equal(r.p2CompensatedPenalty, false);
  assert.equal(r.p2StreakBonus, 0);
});
check("итог раунда учитывает, что бесплатный отказ лучше ошибки −1", () => {
  const r = GeoScoring.evaluateRound(skipped(0, "free"), answer(false, 100), "easy", { p1: 0, p2: 0 });
  assert.equal(r.p1Delta, 0);
  assert.equal(r.p2Delta, -1);
  assert.equal(r.roundOutcome, "p1_win");
});
check("итог раунда учитывает окончательный штраф повторного отказа", () => {
  const r = GeoScoring.evaluateRound(skipped(-0.5, "repeat"), timeout(), "easy", { p1: 0, p2: 0 });
  assert.equal(r.p1Delta, -0.5);
  assert.equal(r.p2Delta, -1);
  assert.equal(r.roundOutcome, "p1_win");
});
check("обычный отказ сбрасывает положительную серию, но не изменяет результат правильного ответа соперника", () => {
  const r = GeoScoring.evaluateRound(skipped(0, "free"), answer(true, 100), "easy", { p1: 5, p2: 0 });
  assert.equal(r.streaks.p1, 0);
  assert.equal(r.streaks.p2, 1);
  assert.equal(r.p1StreakBroken, true);
});
check("специальный отказ всегда −3 и не получает второй штраф −5", () => {
  const r = GeoScoring.evaluateSpecialRound(skipped(-3, "special"), answer(false, 200));
  assert.equal(r.p1Delta, -3);
  assert.equal(r.p2Delta, -5);
  assert.equal(r.p1Skipped, true);
  assert.equal(r.p2Skipped, false);
  assert.equal(r.roundOutcome, "p1_win");
});
check("два отказа в контрольном вопросе дают −3 каждому", () => {
  const r = GeoScoring.evaluateSpecialRound(skipped(-3, "special"), skipped(-3, "special"));
  assert.deepEqual([r.p1Delta, r.p2Delta], [-3, -3]);
});
check("контрольный отказ не изменяет правила награды второго игрока", () => {
  const r = GeoScoring.evaluateSpecialRound(skipped(-3, "special"), answer(true, 100));
  assert.deepEqual([r.p1Delta, r.p2Delta], [-3, 10]);
});

// Проверка состояния игрового движка: независимые цепочки, блокировка и тайм-аут.
check("первый отказ фиксируется один раз и блокирует повторное действие игрока", () => {
  const e = makeEngine("normal");
  assert.equal(e.handlePlayerSkip(1, 125), true);
  assert.equal(e.roundState.p1.status, "skipped");
  assert.equal(e.roundState.p1.skipPenalty, 0);
  assert.equal(e.skipStreaks.p1, 1);
  assert.equal(e.handlePlayerSkip(1, 130), false);
  assert.equal(e.handlePlayerInput(1, 0, 130), false);
  assert.equal(e.roundState.p1.status, "skipped");
  assert.equal(e.skipStreaks.p1, 1);
});
check("счётчик отказов игроков независим", () => {
  const e = makeEngine("normal");
  e.skipStreaks.p1 = 1;
  assert.equal(e.getPlayerSkipPenalty(1), -0.5);
  assert.equal(e.getPlayerSkipPenalty(2), 0);
  assert.equal(e.handlePlayerSkip(1, 125), true);
  assert.equal(e.handlePlayerSkip(2, 125), true);
  assert.deepEqual(e.skipStreaks, { p1: 2, p2: 1 });
  assert.deepEqual([e.roundState.p1.skipPenalty, e.roundState.p2.skipPenalty], [-0.5, 0]);
  assert.equal(e._finalizeCount, 1);
});
check("уверенный отказ стоит −1 независимо от предыдущего счётчика", () => {
  const e = makeEngine("normal");
  e.skipStreaks.p1 = 8;
  e.roundState.confidenceSelection.enabled = true;
  e.roundState.confidenceSelection.choices.p1 = "confident";
  assert.equal(e.getPlayerSkipPenalty(1), -1);
  assert.equal(e.handlePlayerSkip(1, 125), true);
  assert.equal(e.roundState.p1.skipPenalty, -1);
  assert.equal(e.roundState.p1.skipPenaltyType, "confident");
  assert.equal(e.skipStreaks.p1, 9);
});
check("контрольный отказ стоит −3 независимо от бесплатной возможности и риска", () => {
  const e = makeEngine("special");
  e.skipStreaks.p1 = 0;
  e.roundState.confidenceSelection.enabled = true;
  e.roundState.confidenceSelection.choices.p1 = "confident";
  assert.equal(e.getPlayerSkipPenalty(1), -3);
  assert.equal(e.handlePlayerSkip(1, 125), true);
  assert.equal(e.roundState.p1.skipPenalty, -3);
  assert.equal(e.roundState.p1.skipPenaltyType, "special");
});
check("после отказа второй игрок может ответить и завершить раунд", () => {
  const e = makeEngine("normal");
  e.handlePlayerSkip(1, 125);
  e.handlePlayerInput(2, 0, 200);
  assert.equal(e.roundState.p2.status, "answered");
  assert.equal(e._finalizeCount, 1);
});
check("тайм-аут после отказа не перезаписывает отказ и сбрасывает только счётчик ожидавшего игрока", () => {
  const e = makeEngine("normal");
  e.handlePlayerSkip(1, 125);
  e.skipStreaks.p2 = 2;
  e._finalizeRound = function () { this._finalizeCount += 1; };
  e._handleRoundTimeout();
  assert.equal(e.roundState.p1.status, "skipped");
  assert.equal(e.roundState.p2.status, "timeout");
  assert.equal(e.skipStreaks.p1, 1);
  assert.equal(e.skipStreaks.p2, 0);
  assert.equal(e.roundState.p2.skipResetReason, "timeout");
});
check("ответ сбрасывает последовательность отказов независимо от правильности", () => {
  const e = makeEngine("normal");
  e.skipStreaks.p1 = 3;
  e.handlePlayerInput(1, 0, 125);
  assert.equal(e.roundState.p1.status, "answered");
  assert.equal(e.skipStreaks.p1, 0);
  assert.equal(e.roundState.p1.skipResetReason, "answer");
});
check("тайм-аут срабатывает отдельно и восстанавливает бесплатный отказ", () => {
  const e = makeEngine("normal");
  e.skipStreaks.p1 = 2;
  e._handleRoundTimeout();
  assert.equal(e.roundState.p1.status, "timeout");
  assert.equal(e.skipStreaks.p1, 0);
  assert.equal(e.roundState.p1.skipResetReason, "timeout");
});
check("выключенная механика не разрешает ручной отказ и не меняет счётчик", () => {
  const e = makeEngine("normal");
  e.matchState.answerOrRefusalEnabled = false;
  assert.equal(e.handlePlayerSkip(1, 125), false);
  assert.equal(e.roundState.p1.status, "pending");
  assert.equal(e.skipStreaks.p1, 0);
});
check("пауза и неактивная фаза блокируют отказ", () => {
  const e = makeEngine("normal");
  e.timer.isPaused = true;
  assert.equal(e.handlePlayerSkip(1, 125), false);
  e.timer.isPaused = false;
  e.roundState.phase = "risk-selection";
  assert.equal(e.handlePlayerSkip(1, 125), false);
});

// Настройки и совместимость старых пользовательских профилей.
check("механика по умолчанию выключена, новые клавиши отказа назначены отдельно", () => {
  storage.clear();
  const settings = new GeoSettings.SettingsManager();
  assert.equal(settings.state.answerOrRefusalEnabled, false);
  assert.equal(settings.state.keybinds.skip.p1, "KeyG");
  assert.equal(settings.state.keybinds.skip.p2, "KeyO");
});
check("старый профиль мигрирует конфликтующие клавиши отказа, не меняя старые клавиши ответов", () => {
  storage.set("voprosimus_settings_v1", JSON.stringify({ keybinds: { p1: ["KeyG", "KeyS", "KeyD", "KeyF"], p2: ["KeyJ", "KeyK", "KeyL", "KeyI"] } }));
  const settings = new GeoSettings.SettingsManager();
  assert.equal(settings.state.answerOrRefusalEnabled, false);
  assert.deepEqual(settings.state.keybinds.p1, ["KeyG", "KeyS", "KeyD", "KeyF"]);
  assert.notEqual(settings.state.keybinds.skip.p1, "KeyG");
  assert.notEqual(settings.state.keybinds.skip.p1, settings.state.keybinds.skip.p2);
});
check("настройка отказа сохраняется и восстанавливается", () => {
  const settings = new GeoSettings.SettingsManager();
  settings.update({ answerOrRefusalEnabled: true });
  settings.update({ keybinds: Object.assign({}, settings.state.keybinds, { skip: { p1: "KeyR", p2: "KeyP" } }) });
  const restored = new GeoSettings.SettingsManager();
  assert.equal(restored.state.answerOrRefusalEnabled, true);
  assert.deepEqual(restored.state.keybinds.skip, { p1: "KeyR", p2: "KeyP", solo: "KeyG" });
});
check("управление отклоняет конфликт с клавишей ответа и разрешает свободную клавишу отказа", () => {
  const settings = new GeoSettings.SettingsManager();
  const controls = new GeoControls.ControlsManager(settings);
  const conflict = controls.validateAndAssignKey("p1", null, settings.state.keybinds.p1[0], "skip");
  assert.equal(conflict.ok, false);
  const ok = controls.validateAndAssignKey("p1", null, "NumpadEqual", "skip");
  assert.equal(ok.ok, true);
  assert.equal(settings.state.keybinds.skip.p1, "NumpadEqual");
  const crossPlayerConflict = controls.validateAndAssignKey("p2", null, "NumpadEqual", "skip");
  assert.equal(crossPlayerConflict.ok, false);
});

// Аналитика, график и типы действий строятся по журналу без изменения счёта.
function historyRound(id, type, p1, p2, d1, d2, confidence1, confidence2) {
  return {
    roundId: id, roundNumber: Number(id.slice(1)), roundType: type, categoryId: "mathematics", categoryName: "Математика",
    difficulty: "hard", questionText: "Вопрос " + id, p1, p2, p1Delta: d1, p2Delta: d2,
    p1ScoreAfter: d1, p2ScoreAfter: d2,
    p1Confidence: confidence1 || null, p2Confidence: confidence2 || null,
    p1Streak: type === "normal" ? { before: 2, after: 0, bonus: 0, reached: false, compensated: false } : null,
    p2Streak: type === "normal" ? { before: 0, after: 0, bonus: 0, reached: false, compensated: false } : null
  };
}
const confidence = { enabled: true, choice: "confident", modifier: 0, outcome: "skipped" };
const history = [
  historyRound("r1", "normal", Object.assign(skipped(0, "free"), { skipStreakBefore: 0, skipStreakAfter: 1 }), answer(true, 100), 0, 2, confidence, null),
  historyRound("r2", "normal", Object.assign(skipped(-1, "confident"), { skipStreakBefore: 1, skipStreakAfter: 2 }), timeout(), -1, -1, confidence, null),
  historyRound("r3", "normal", Object.assign(answer(false, 300), { skipStreakBefore: 2, skipStreakAfter: 0, skipResetReason: "answer" }), answer(true, 120), -1, 1, null, null),
  historyRound("r4", "special", Object.assign(skipped(-3, "special"), { skipStreakBefore: 0, skipStreakAfter: 1 }), answer(true, 100), -3, 10, null, null),
  historyRound("r5", "normal", Object.assign(timeout(), { skipStreakBefore: 1, skipStreakAfter: 0, skipResetReason: "timeout" }), answer(false, 250), -1, -1, null, null)
];
const analytics = GeoMatchAnalytics.build(history, { skipEnabled: true });
check("общая точность включает ответы, ошибки, ручные отказы и тайм-ауты", () => {
  const p1 = analytics.players.p1.overall;
  assert.equal(p1.questions, 5);
  assert.equal(p1.correct, 0);
  assert.equal(p1.wrong, 1);
  assert.equal(p1.refused, 3);
  assert.equal(p1.timeouts, 1);
  assert.equal(p1.accuracyPercent, 0);
});
check("среднее время ответа исключает ручные отказы и тайм-ауты", () => {
  assert.equal(analytics.players.p1.overall.averageTimeMs, 300);
  assert.equal(analytics.players.p1.overall.averageWrongTimeMs, 300);
});
check("статистика отказов разделяет бесплатные, уверенные, повторные и специальные отказы", () => {
  const skip = analytics.skip.players.p1;
  assert.equal(skip.total, 3);
  assert.equal(skip.free, 1);
  assert.equal(skip.confident, 2);
  assert.equal(skip.special, 1);
  assert.equal(skip.repeated, 0);
  assert.equal(skip.penaltyPoints, 4);
});
check("аналитика фиксирует восстановление бесплатного отказа после ответа и тайм-аута", () => {
  const skip = analytics.skip.players.p1;
  assert.equal(skip.resetsAfterAnswer, 1);
  assert.equal(skip.resetsAfterTimeout, 1);
});
check("отказы входят в статистику категории и высокой сложности", () => {
  const category = analytics.players.p1.categories.find(item => item.id === "mathematics");
  assert.equal(category.refused, 3);
  assert.equal(category.questions, 5);
  assert.equal(analytics.players.p1.difficulties.hard.refused, 3);
});
check("контрольный отказ входит в отдельную статистику контрольных вопросов, а не в штраф −5", () => {
  const special = analytics.players.p1.special;
  assert.equal(special.refused, 1);
  assert.equal(special.penalty5, 0);
  assert.equal(special.netPoints, -3);
});
check("уверенный отказ считается отказом в статистике риска, но не неудачной ставкой", () => {
  const risk = analytics.players.p1.risk.confident;
  assert.equal(risk.choices, 2);
  assert.equal(risk.refusals, 2);
  assert.equal(risk.wrong, 0);
  assert.equal(analytics.players.p1.risk.failedConfident, 0);
});
check("график хранит статус отказа и фактический штраф каждого раунда", () => {
  const point = analytics.scoreTimeline[1];
  assert.equal(point.p1Status, "skipped");
  assert.equal(point.p1SkipPenalty, 0);
  assert.equal(analytics.scoreTimeline[4].p1SkipPenalty, -3);
});
check("механика отказа остаётся включённой даже при одном бесплатном отказе с нулевым штрафом", () => {
  const onlyFree = GeoMatchAnalytics.build([history[0]], { skipEnabled: false });
  assert.equal(onlyFree.skip.enabled, true);
  assert.equal(onlyFree.skip.players.p1.total, 1);
});
check("аналитика отдельно считает отказы после выбора «Осторожно»", () => {
  const cautiousRound = historyRound("r6", "normal", Object.assign(skipped(0, "free"), { skipStreakBefore: 0, skipStreakAfter: 1 }), timeout(), 0, -1,
    { enabled: true, choice: "cautious", modifier: 0, outcome: "skipped" }, null);
  const result = GeoMatchAnalytics.build([cautiousRound], { skipEnabled: true });
  assert.equal(result.skip.players.p1.cautious, 1);
  assert.equal(result.skip.players.p1.confident, 0);
  assert.equal(result.skip.players.p1.withoutRisk, 0);
});
check("аналитика отдельно считает отказы в обычных раундах без активного выбора уверенности", () => {
  const plainRound = historyRound("r7", "normal", Object.assign(skipped(0, "free"), { skipStreakBefore: 0, skipStreakAfter: 1 }), timeout(), 0, -1, null, null);
  const result = GeoMatchAnalytics.build([plainRound], { skipEnabled: true });
  assert.equal(result.skip.players.p1.withoutRisk, 1);
  assert.equal(result.skip.players.p1.cautious, 0);
  assert.equal(result.skip.players.p1.confident, 0);
});
check("пустая аналитика не создаёт NaN и не показывает фиктивные отказы", () => {
  const empty = GeoMatchAnalytics.build([], { skipEnabled: false });
  assert.equal(empty.skip.enabled, false);
  assert.equal(empty.players.p1.overall.accuracyPercent, null);
  assert.equal(empty.players.p1.skip.total, 0);
});

check("полная фиксация раунда сохраняет серию неправильных ответов до и после отказа", () => {
  const e = makeEngine("normal");
  e.settings = { state: { autoNextRound: false } };
  e.matchState.riskEnabled = false;
  e.matchState.totalPlayedRounds = 1;
  e.matchState.currentRoundNumber = 1;
  e.matchState.matchId = "wrong-streak-audit";
  e.matchState.completedNormalRoundsSinceSpecial = 0;
  e.roundState.question.correctOption = { text: "Верно" };
  e.roundState.question.explanation = "Пояснение";
  e.streaks = { p1: 4, p2: 0 };
  e.wrongAnswerStreaks = { p1: 3, p2: 2 };
  const history = [];
  e.stats = {
    currentMatch: { p1: { score: 0 }, p2: { score: 0 }, roundHistory: [] },
    recordRoundResult(p1, p2, result) {
      this.currentMatch.p1.score += result.p1Delta;
      this.currentMatch.p2.score += result.p2Delta;
    },
    recordRoundHistoryEntry(entry) { history.push(entry); }
  };
  e._completedRoundKeys = new Set();
  e._finalizeRound = GeoGame.GameEngine.prototype._finalizeRound;
  e.ui = { onRoundRevealCards() {} };
  e.handlePlayerSkip(1, 125);
  e._handleRoundTimeout();
  assert.equal(e.wrongAnswerStreaks.p1, 3);
  assert.equal(e.wrongAnswerStreaks.p2, 0);
  assert.equal(e.streaks.p1, 0);
  assert.equal(history.length, 1);
  assert.equal(history[0].p1.wrongAnswerStreakBefore, 3);
  assert.equal(history[0].p1.wrongAnswerStreakAfter, 3);
  assert.equal(history[0].p1.status, "skipped");
  assert.equal(history[0].p2.status, "timeout");
  e.matchState.active = false;
});
check("специальный отказ не меняет положительную серию, поскольку контрольные вопросы независимы от системы серий", () => {
  const r = GeoScoring.evaluateSpecialRound(skipped(-3, "special"), answer(true, 100));
  assert.equal(Object.prototype.hasOwnProperty.call(r, "streaks"), false);
  assert.equal(r.p1Delta, -3);
});
check("учёт отказа не смешивает ручной отказ с тайм-аутом в статистике текущего матча", () => {
  const manager = new GeoStats.StatisticsManager();
  manager.recordRoundResult(skipped(0, "free"), timeout(), { p1Delta: 0, p2Delta: -1, roundOutcome: "draw", streaks: { p1: 0, p2: 0 }, previousStreaks: { p1: 0, p2: 0 }, p1StreakBonus: 0, p2StreakBonus: 0, p1CompensatedPenalty: false, p2CompensatedPenalty: false });
  const computed = manager.getComputedMetrics("match");
  assert.equal(computed.p1.refusalCount, 1);
  assert.equal(computed.p1.timeoutCount, 0);
  assert.equal(computed.p2.refusalCount, 0);
  assert.equal(computed.p2.timeoutCount, 1);
});

console.log("Вопросимус — проверки механики «Ответ или отказ»");
console.log(JSON.stringify({ passed: true, totalChecks: checks.length, checks }, null, 2));
