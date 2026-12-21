/*
 * Интеграционные и регрессионные тесты механики «Право на риск».
 * Запуск: node tests/validate-risk-mechanic.js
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

const files = [
  "js/data.js", "js/flags.js", "js/scoring.js", "js/timer.js", "js/category-registry.js",
  "js/categories/mathematics.js", "js/categories/biology.js", "js/categories/physics.js", "js/categories/chemistry.js",
  "js/categories/astronomy.js", "js/categories/history.js", "js/categories/literature.js", "js/categories/informatics.js",
  "js/categories/geography.js", "js/categories/logic.js", "js/questions.js", "js/statistics.js",
  "js/match-analytics.js", "js/settings.js", "js/game.js"
];
files.forEach(file => require(path.join(root, file)));

const checks = [];
function check(name, fn) { fn(); checks.push(name); }
function answer(correct, ms) {
  return { status: "answered", selectedIndex: 0, selectedLabel: correct ? "Верный ответ" : "Неверный ответ", isCorrect: Boolean(correct), responseTimeMs: ms };
}
function timeout() {
  return { status: "timeout", selectedIndex: null, selectedLabel: "Время вышло", isCorrect: false, responseTimeMs: null };
}
function risk(choices, autoSelected, choiceTimesMs, selectedAt) {
  return { enabled: true, choices: choices || {}, autoSelected: autoSelected || {}, choiceTimesMs: choiceTimesMs || {}, selectedAt: selectedAt || {} };
}

// В тестах время ответа подаётся в тех же миллисекундах, которые возвращает
// PrecisionRoundTimer для уже запущенного таймера.
const directCases = [
  ["easy", 1], ["medium", 1.5], ["hard", 2]
];
directCases.forEach(([difficulty, base]) => {
  check("уверенный правильный ответ " + difficulty + " даёт стандартную награду +0,5", () => {
    const r = GeoScoring.evaluateRound(answer(true, 100), answer(false, 200), difficulty, { p1: 0, p2: 0 }, risk({ p1: "confident", p2: "cautious" }));
    assert.equal(r.p1Delta, base + 0.5);
  });
});
check("осторожная ошибка сохраняет стандартный штраф −1", () => {
  const r = GeoScoring.evaluateRound(answer(true, 100), answer(false, 200), "easy", {}, risk({ p1: "cautious", p2: "cautious" }));
  assert.equal(r.p2Delta, -1);
});
check("уверенная ошибка заменяет штраф −1 на −1,5, а не складывает их", () => {
  const r = GeoScoring.evaluateRound(answer(true, 100), answer(false, 200), "easy", {}, risk({ p1: "cautious", p2: "confident" }));
  assert.equal(r.p2Delta, -1.5);
  assert.equal(r.p2ConfidenceDelta, -0.5);
});
check("уверенный тайм-аут получает тот же базовый штраф −1 и нулевой модификатор", () => {
  const r = GeoScoring.evaluateRound(answer(true, 100), timeout(), "easy", {}, risk({ p1: "cautious", p2: "confident" }));
  assert.equal(r.p2Delta, -1);
  assert.equal(r.p2ConfidenceDelta, 0);
  assert.equal(r.confidence.p2.outcome, "timeout");
});
check("уверенный более медленный правильный ответ получает +0,5 даже без очков за скорость", () => {
  const r = GeoScoring.evaluateRound(answer(true, 100), answer(true, 120), "medium", { p1: 0, p2: 0 }, risk({ p1: "cautious", p2: "confident" }));
  assert.equal(r.p1Delta, 1.5);
  assert.equal(r.p2PreRiskDelta, 0);
  assert.equal(r.p2Delta, 0.5);
});
check("при одновременном правильном ответе бонус уверенности складывается с +0,5 за одновременность", () => {
  const r = GeoScoring.evaluateRound(answer(true, 100), answer(true, 110), "hard", {}, risk({ p1: "cautious", p2: "confident" }));
  assert.deepEqual([r.p1Delta, r.p2Delta], [0.5, 1]);
});
check("разница 10,1 мс остаётся быстрым/медленным ответом, риск не меняет порог", () => {
  const r = GeoScoring.evaluateRound(answer(true, 100), answer(true, 110.1), "easy", {}, risk({ p1: "cautious", p2: "confident" }));
  assert.equal(r.situationCode, "BOTH_CORRECT_P1_FASTER");
  assert.deepEqual([r.p1Delta, r.p2Delta], [1, 0.5]);
});
check("два ошибочных ответа получают независимые штрафы по собственному выбору", () => {
  const r = GeoScoring.evaluateRound(answer(false, 100), answer(false, 200), "easy", {}, risk({ p1: "cautious", p2: "confident" }));
  assert.deepEqual([r.p1Delta, r.p2Delta], [-1, -1.5]);
});
check("компенсация действующей серии применяется ровно один раз поверх базового штрафа уверенной ошибки", () => {
  const r = GeoScoring.evaluateRound(answer(true, 100), answer(false, 200), "hard", { p1: 3, p2: 2 }, risk({ p1: "cautious", p2: "confident" }));
  assert.equal(r.p2CompensatedPenalty, true);
  assert.equal(r.p2PreRiskDelta, -0.5);
  assert.equal(r.p2ConfidenceDelta, -0.5);
  assert.equal(r.p2Delta, -1);
  assert.equal(r.streaks.p2, 0);
});
check("компенсация старых правил сохраняется для timeout и право на риск не добавляет штраф", () => {
  const r = GeoScoring.evaluateRound(answer(true, 100), timeout(), "hard", { p1: 3, p2: 2 }, risk({ p1: "cautious", p2: "confident" }));
  assert.equal(r.p2CompensatedPenalty, true);
  assert.equal(r.p2PreRiskDelta, -0.5);
  assert.equal(r.p2Delta, -0.5);
  assert.equal(r.p2ConfidenceDelta, 0);
});
check("выключенная механика не меняет старые награды и штрафы и не создаёт ставки", () => {
  const r = GeoScoring.evaluateRound(answer(true, 100), answer(false, 200), "medium", { p1: 0, p2: 0 }, null);
  assert.deepEqual([r.p1Delta, r.p2Delta], [1.5, -1]);
  assert.equal(r.confidenceEnabled, false);
  assert.equal(r.confidence.p1, null);
});
check("контрольный вопрос полностью игнорирует данные выбора уверенности", () => {
  const r = GeoScoring.evaluateSpecialRound(answer(true, 100), answer(false, 200));
  assert.deepEqual([r.p1Delta, r.p2Delta], [10, -5]);
  assert.equal("confidence" in r, false);
  assert.equal(r.p1StreakBonus, 0);
});

// Настройки, миграция старых профилей и сохранение переключателя.
check("новая механика по умолчанию отключена, выбор длится 5 секунд", () => {
  storage.clear();
  const settings = new GeoSettings.SettingsManager();
  assert.equal(settings.state.riskEnabled, false);
  assert.equal(settings.state.riskFrequency, 1);
  assert.equal(settings.state.riskFrequencyMode, null);
  assert.equal(settings.state.riskChoiceDurationSec, 5);
  assert.equal(settings.state.riskConfidentCorrectBonus, 0.5);
  assert.equal(settings.state.riskConfidentWrongPenalty, 1.5);
});
check("старые настройки без полей права на риск загружаются с безопасным выключенным значением", () => {
  storage.set("voprosimus_settings_v1", JSON.stringify({ rounds: 8, difficulty: "medium", specialQuestionsEnabled: true }));
  const settings = new GeoSettings.SettingsManager();
  assert.equal(settings.state.rounds, 8);
  assert.equal(settings.state.riskEnabled, false);
  assert.equal(settings.state.riskFrequency, 1);
  assert.equal(settings.state.riskFrequencyMode, null);
  assert.equal(settings.state.riskChoiceDurationSec, 5);
});
check("настройка периодичности риска сохраняется и восстанавливается", () => {
  const settings = new GeoSettings.SettingsManager();
  settings.update({ riskEnabled: true, riskFrequencyMode: "random", riskFrequency: 4, riskChoiceDurationSec: 7 });
  const restored = new GeoSettings.SettingsManager();
  assert.equal(restored.state.riskEnabled, true);
  assert.equal(restored.state.riskFrequencyMode, "random");
  assert.equal(restored.state.riskFrequency, 4);
  assert.equal(restored.state.riskChoiceDurationSec, 7);
});
check("фиксированная периодичность риска ограничивается диапазоном 1–999", () => {
  const below = GeoSettings.normalizeRiskSettings({ riskFrequency: 0 });
  const above = GeoSettings.normalizeRiskSettings({ riskFrequency: 5000 });
  const fractional = GeoSettings.normalizeRiskSettings({ riskFrequency: 2.9 });
  const missing = GeoSettings.normalizeRiskSettings({});
  assert.equal(below.riskFrequency, 1);
  assert.equal(above.riskFrequency, 999);
  assert.equal(fractional.riskFrequency, 2);
  assert.equal(missing.riskFrequency, 1);
});
check("неизвестный режим периодичности не выбирает режим за пользователя", () => {
  const invalid = GeoSettings.normalizeRiskSettings({ riskFrequencyMode: "chaos", riskFrequency: 3 });
  assert.equal(invalid.riskFrequencyMode, null);
  assert.equal(invalid.riskFrequency, 3);
});
check("границы случайного шанса права на риск сохраняются и ограничиваются диапазоном 0–100", () => {
  const valid = GeoSettings.normalizeRiskSettings({ riskRandomChanceMinPercent: 20, riskRandomChanceMaxPercent: 40 });
  assert.deepEqual([valid.riskRandomChanceMinPercent, valid.riskRandomChanceMaxPercent], [20, 40]);
  const invalid = GeoSettings.normalizeRiskSettings({ riskRandomChanceMinPercent: 0, riskRandomChanceMaxPercent: 120 });
  assert.deepEqual([invalid.riskRandomChanceMinPercent, invalid.riskRandomChanceMaxPercent], [0, 100]);
  const zero = GeoSettings.normalizeRiskSettings({ riskRandomChanceMinPercent: 0, riskRandomChanceMaxPercent: 0 });
  assert.deepEqual([zero.riskRandomChanceMinPercent, zero.riskRandomChanceMaxPercent], [0, 0]);
  const reversed = GeoSettings.normalizeRiskSettings({ riskRandomChanceMinPercent: 70, riskRandomChanceMaxPercent: 30 });
  assert.deepEqual([reversed.riskRandomChanceMinPercent, reversed.riskRandomChanceMaxPercent], [70, 70]);
});
check("некорректное время выбора нормализуется в допустимый диапазон", () => {
  const state = GeoSettings.normalizeRiskSettings({ riskEnabled: true, riskChoiceDurationSec: 999, riskConfidentCorrectBonus: -4, riskCautiousWrongPenalty: 1, riskConfidentWrongPenalty: 0.2 });
  assert.equal(state.riskChoiceDurationSec, 180);
  assert.equal(state.riskConfidentCorrectBonus, 0.5);
  assert.equal(state.riskCautiousWrongPenalty, 1);
  assert.equal(state.riskConfidentWrongPenalty, 1.5);
});
check("фиксированный и случайный режим времени выбора уверенности нормализуются независимо", () => {
  const fixed = GeoSettings.normalizeRiskSettings({ riskChoiceTimeMode: "fixed", riskChoiceDurationSec: 12 });
  assert.equal(fixed.riskChoiceTimeMode, "fixed");
  assert.equal(fixed.riskChoiceDurationSec, 12);
  const random = GeoSettings.normalizeRiskSettings({ riskChoiceTimeMode: "random", riskChoiceTimeMinSec: 4, riskChoiceTimeMaxSec: 18 });
  assert.equal(random.riskChoiceTimeMode, "random");
  assert.deepEqual([random.riskChoiceTimeMinSec, random.riskChoiceTimeMaxSec], [4, 18]);
  const reversed = GeoSettings.normalizeRiskSettings({ riskChoiceTimeMinSec: 30, riskChoiceTimeMaxSec: 10 });
  assert.deepEqual([reversed.riskChoiceTimeMinSec, reversed.riskChoiceTimeMaxSec], [30, 30]);
});

// Аналитика считается исключительно по журналу, специальные события в неё не попадают.
function analyticsRound(id, type, category, difficulty, p1, p2, p1Delta, p2Delta, confidence1, confidence2) {
  return {
    roundId: id, roundNumber: Number(id.slice(1)), roundType: type, categoryId: category, categoryName: category,
    difficulty, questionText: "Вопрос " + id, p1, p2, p1Delta, p2Delta,
    p1ScoreAfter: 0, p2ScoreAfter: 0,
    p1Confidence: confidence1 || null, p2Confidence: confidence2 || null,
    p1Streak: type === "normal" ? { before: 0, after: 0, bonus: 0, reached: false, compensated: false } : null,
    p2Streak: type === "normal" ? { before: 0, after: 0, bonus: 0, reached: false, compensated: false } : null
  };
}
const confidenceHistory = [
  analyticsRound("r1", "normal", "mathematics", "easy", answer(true, 100), answer(true, 110), 1.5, 0.5,
    { enabled: true, choice: "confident", modifier: 0.5, outcome: "correct", choiceTimeMs: 250, selectedAt: "2026-11-25T10:00:00.000Z" },
    { enabled: true, choice: "cautious", modifier: 0, outcome: "correct" }),
  analyticsRound("r2", "normal", "mathematics", "medium", answer(false, 300), answer(true, 400), -1.5, 2,
    { enabled: true, choice: "confident", modifier: -0.5, outcome: "wrong" },
    { enabled: true, choice: "confident", modifier: 0.5, outcome: "correct" }),
  analyticsRound("r3", "normal", "physics", "hard", timeout(), timeout(), -1, -1,
    { enabled: true, choice: "cautious", modifier: 0, outcome: "timeout" },
    { enabled: true, choice: "confident", modifier: 0, outcome: "timeout" }),
  analyticsRound("r4", "special", "biology", "hard", answer(true, 1000), answer(false, 1200), 10, -5,
    { enabled: true, choice: "confident", modifier: 0.5, outcome: "correct" },
    { enabled: true, choice: "confident", modifier: -0.5, outcome: "wrong" })
];
const analytics = GeoMatchAnalytics.build(confidenceHistory, { riskEnabled: true });
check("аналитика учитывает только 3 обычных риск-раунда, а не контрольный раунд", () => {
  assert.equal(analytics.risk.rounds, 3);
  assert.equal(analytics.risk.players.p1.confident.choices, 2);
  assert.equal(analytics.risk.players.p2.confident.choices, 2);
});
check("точность по выбору включает тайм-ауты в знаменатель, но не среднее время", () => {
  const p1 = analytics.risk.players.p1;
  assert.equal(p1.cautious.choices, 1);
  assert.equal(p1.cautious.timeouts, 1);
  assert.equal(p1.cautious.accuracyPercent, 0);
  assert.equal(p1.cautious.choicePercent, 33.33333333333333);
  assert.equal(p1.confident.choicePercent, 66.66666666666666);
  assert.equal(p1.cautious.averageTimeMs, null);
  assert.equal(p1.confident.correct, 1);
  assert.equal(p1.confident.wrong, 1);
  assert.equal(p1.confident.averageTimeMs, 200);
});
check("дополнительные бонусы, потери и чистый баланс рассчитываются без обычной награды", () => {
  const p1 = analytics.risk.players.p1;
  assert.equal(p1.bonusPoints, 0.5);
  assert.equal(p1.additionalLossPoints, 0.5);
  assert.equal(p1.netImpact, 0);
  assert.equal(p1.successfulConfident, 1);
  assert.equal(p1.failedConfident, 1);
});
check("разрез по категориям и сложности использует только фактические варианты выбора", () => {
  const p1 = analytics.risk.players.p1;
  assert.equal(p1.byCategory.mathematics.confident.choices, 2);
  assert.equal(p1.byCategory.physics.cautious.timeouts, 1);
  assert.equal(p1.byDifficulty.easy.confident.correct, 1);
  assert.equal(p1.byDifficulty.hard.cautious.timeouts, 1);
});
check("случайный режим без единого выпадения остаётся включённым и честно показывает только пропуски", () => {
  const history = [1, 2, 3, 4, 5].map(function (n) {
    const round = analyticsRound("m" + n, "normal", "mathematics", "easy", answer(false, 100), timeout(), -1, -1, null, null);
    round.riskOpportunity = { enabled: true, mode: "random", selected: false, normalRoundNumber: n, randomChance: 0.5, randomRoll: 0.7 };
    return round;
  });
  const result = GeoMatchAnalytics.build(history, { riskEnabled: true, riskFrequencyMode: "random", riskRandomChance: 0.5 });
  assert.equal(result.risk.enabled, true);
  assert.equal(result.risk.rounds, 0);
  assert.equal(result.risk.randomEligibleRounds, 5);
  assert.equal(result.risk.randomSelectedRounds, 0);
  assert.equal(result.risk.randomSkippedRounds, 5);
  assert.equal(result.risk.players.p1.cautious.choices, 0);
  assert.equal(result.risk.players.p1.confident.choices, 0);
});
check("аналитический график хранит выбор уверенности обычного события", () => {
  assert.equal(analytics.scoreTimeline[1].p1Confidence.choice, "confident");
  assert.equal(analytics.scoreTimeline[4].p1Confidence, null);
});
check("матч без записей уверенности не формирует фиктивную статистику", () => {
  const emptyRisk = GeoMatchAnalytics.build([analyticsRound("r1", "normal", "mathematics", "easy", answer(true, 100), timeout(), 1, -1)], { riskEnabled: false, riskFrequency: 4 });
  assert.equal(emptyRisk.risk.frequency, 4);
  assert.equal(emptyRisk.risk.enabled, false);
  assert.equal(emptyRisk.risk.rounds, 0);
  assert.equal(emptyRisk.risk.players.p1.confident.choices, 0);
});

// Детерминированная модель таймера для проверки переходов фаз без браузерного RAF.
class MockTimer {
  constructor() { this.isRunning = false; this.isPaused = false; this.elapsedMs = 0; this.durationMs = 0; this.callbacks = null; }
  start(seconds, callbacks) { this.stop(); this.durationMs = seconds * 1000; this.elapsedMs = 0; this.callbacks = callbacks || {}; this.isRunning = true; }
  stop() { this.isRunning = false; this.isPaused = false; }
  getElapsedMs(value) { return typeof value === "number" ? value : this.elapsedMs; }
  canAcceptAnswer() { return this.isRunning && !this.isPaused && this.elapsedMs <= this.durationMs; }
  pause() { if (this.isRunning) this.isPaused = true; }
  resume() { if (this.isRunning) this.isPaused = false; }
  triggerTimeout() { if (!this.isRunning || this.isPaused) return; const callback = this.callbacks && this.callbacks.onTimeout; this.stop(); if (callback) callback(); }
}
let taskId = 0;
let tasks = [];
const nativeSetTimeout = global.setTimeout;
const nativeClearTimeout = global.clearTimeout;
global.setTimeout = function (fn, delay) { const id = ++taskId; tasks.push({ id, fn, delay }); return id; };
global.clearTimeout = function (id) { tasks = tasks.filter(item => item.id !== id); };
function runTask(delay) {
  const index = tasks.findIndex(item => item.delay === delay);
  assert.notEqual(index, -1, "ожидаемая отложенная задача не найдена: " + delay);
  const item = tasks.splice(index, 1)[0];
  item.fn();
}
const audio = {
  startBackgroundMusic() {}, stopBackgroundMusic() {}, playSelect() {}, playTimeout() {}, playCorrect() {},
  playWrong() {}, playMatchFinish() {}, playTimerWarn() {}, playSpecialStart() {}
};
const controls = { active: false, setRoundInputActive(value) { this.active = Boolean(value); } };
function baseSettings(overrides) {
  return Object.assign({
    rounds: 1, durationMode: "rounds", targetScore: 20, roundDurationSec: 15, enabledCategories: ["mathematics"], difficulty: "easy",
    specialQuestionsEnabled: false, specialFrequencyMode: "fixed", specialFixedInterval: 3,
    specialIntervalMin: 3, specialIntervalMax: 3, specialTimeMode: "fixed", specialFixedDurationSec: 20,
    specialTimeMinSec: 15, specialTimeMaxSec: 30, riskEnabled: true, riskFrequencyMode: "fixed", riskFrequency: 1, riskRandomChanceMinPercent: 50, riskRandomChanceMaxPercent: 50, riskChoiceDurationSec: 5,
    riskConfidentCorrectBonus: 0.5, riskCautiousWrongPenalty: 1, riskConfidentWrongPenalty: 1.5,
    autoNextRound: false, autoNextDelaySec: 4
  }, overrides || {});
}
function createEngine(overrides, events, riskRandomFn) {
  const state = baseSettings(overrides);
  const stats = new GeoStats.StatisticsManager();
  const questions = new GeoQuestions.QuestionGenerator(QuestionCategoryRegistry);
  const timer = new MockTimer();
  const controlStub = { active: false, setRoundInputActive(value) { this.active = Boolean(value); } };
  const ev = events || { selection: 0, updates: 0, completed: 0, roundStarts: [], finish: null, record: null };
  const engine = new GeoGame.GameEngine({
    settings: { state }, stats, questions, timer, controls: controlStub, audio,
    riskRandom: typeof riskRandomFn === "function" ? riskRandomFn : undefined,
    ui: {
      onConfidenceSelection() { ev.selection += 1; },
      onConfidenceSelectionUpdate() { ev.updates += 1; },
      onConfidenceSelectionComplete() { ev.completed += 1; },
      onRoundStart(ms, rs) { ev.roundStarts.push({ roundType: rs.roundType, phase: rs.phase }); },
      onMatchFinish(summary, metrics, record) { ev.finish = summary; ev.record = record; }
    }
  });
  return { engine, stats, questions, timer, controls: controlStub, settings: state, events: ev };
}
check("включённая механика ставит отдельную фазу перед вопросом, не расходуя сыгранный раунд", () => {
  const x = createEngine();
  x.engine.startMatch();
  assert.equal(x.engine.roundState.phase, "risk-selection");
  assert.equal(x.timer.durationMs, 5000);
  assert.equal(x.engine.matchState.totalPlayedRounds, 0);
  assert.equal(x.events.roundStarts.length, 0);
  assert.equal(x.questions.getUsedRegistrySnapshot().ids.length, 0);
  x.engine.abortMatch();
});
check("выборы независимы, скрыты до второго решения и после фиксации не меняются", () => {
  const x = createEngine();
  x.engine.startMatch();
  x.timer.elapsedMs = 125;
  assert.equal(x.engine.selectPlayerConfidence(1, "confident"), true);
  assert.equal(x.engine.roundState.confidenceSelection.choices.p1, "confident");
  assert.equal(x.engine.roundState.confidenceSelection.choices.p2, null);
  assert.equal(x.engine.selectPlayerConfidence(1, "cautious"), false);
  assert.equal(x.events.roundStarts.length, 0);
  x.timer.elapsedMs = 250;
  assert.equal(x.engine.selectPlayerConfidence(2, "cautious"), true);
  assert.equal(x.engine.roundState.phase, "playing");
  assert.equal(x.engine.roundState.confidenceSelection.locked, true);
  assert.equal(x.timer.durationMs, 15000);
  assert.equal(x.engine.matchState.totalPlayedRounds, 1);
  assert.equal(x.events.completed, 1);
  assert.equal(x.events.roundStarts.length, 1);
  assert.equal(x.engine.selectPlayerConfidence(2, "confident"), false);
  assert.match(x.engine.roundState.confidenceSelection.selectedAt.p1, /^\d{4}-/);
  assert.equal(x.engine.roundState.confidenceSelection.choiceTimesMs.p1, 125);
  x.engine.abortMatch();
});
check("выбор после истечения 5 секунд блокируется даже до следующего callback таймера", () => {
  const x = createEngine();
  x.engine.startMatch();
  x.timer.elapsedMs = 5001;
  assert.equal(x.engine.selectPlayerConfidence(1, "confident"), false);
  x.timer.triggerTimeout();
  assert.equal(x.engine.roundState.confidenceSelection.choices.p1, "cautious");
  assert.equal(x.engine.roundState.confidenceSelection.autoSelected.p1, true);
  x.engine.abortMatch();
});
check("потеря фокуса при выборе приостанавливает timer; выбор нельзя сделать на паузе", () => {
  const x = createEngine();
  x.engine.startMatch();
  x.engine.pauseRoundOnFocusLoss();
  assert.equal(x.timer.isPaused, true);
  assert.equal(x.engine.selectPlayerConfidence(1, "cautious"), false);
  x.engine.resumeRoundFromPause();
  assert.equal(x.timer.isPaused, false);
  assert.equal(x.engine.selectPlayerConfidence(1, "cautious"), true);
  x.engine.abortMatch();
});
check("невыбранный вариант автоматически становится осторожным без штрафа за сам выбор", () => {
  const x = createEngine();
  x.engine.startMatch();
  x.engine.selectPlayerConfidence(1, "confident");
  x.timer.triggerTimeout();
  const selection = x.engine.roundState.confidenceSelection;
  assert.equal(x.engine.roundState.phase, "playing");
  assert.equal(selection.choices.p1, "confident");
  assert.equal(selection.choices.p2, "cautious");
  assert.equal(selection.autoSelected.p1, false);
  assert.equal(selection.autoSelected.p2, true);
  assert.equal(x.engine.matchState.totalPlayedRounds, 1);
  x.engine.abortMatch();
});
check("сквозная интеграция: текущий матч сохраняет единый итоговый журнал без архива матчей", () => {
  const x = createEngine();
  x.engine.startMatch();
  const q = x.engine.roundState.question;
  x.engine.selectPlayerConfidence(1, "confident");
  x.engine.selectPlayerConfidence(2, "cautious");
  x.engine.handlePlayerInput(1, q.correctIndex, 100);
  x.engine.handlePlayerInput(2, (q.correctIndex + 1) % 4, 130);
  runTask(550);
  assert.deepEqual([x.stats.currentMatch.p1.score, x.stats.currentMatch.p2.score], [1.5, -1]);
  const entry = x.stats.currentMatch.roundHistory[0];
  assert.equal(entry.p1Confidence.choice, "confident");
  assert.equal(entry.p2Confidence.choice, "cautious");
  assert.equal(entry.p1ConfidenceDelta, 0.5);
  assert.equal(entry.p1Delta, 1.5);
  assert.ok(entry.p1Confidence.selectedAt);
  x.engine.proceedAfterSummary();
  assert.equal(x.events.record.scoreAudit.scoreConsistent, true);
  assert.equal(x.events.record.scoreAudit.historyComplete, true);
  assert.equal(x.events.record.analytics.risk.rounds, 1);
  assert.equal(x.events.record.analytics.risk.frequency, 1);
  assert.equal(x.events.record.config.riskFrequency, 1);
  assert.equal(x.events.record.analytics.risk.players.p1.netImpact, 0.5);
  assert.equal(x.events.record.roundHistory[0].p1Confidence.choice, "confident");
  assert.equal("getArchivedMatch" in x.stats, false);
});
check("периодичность 3 показывает выбор только перед обычными раундами 3, 6 и т. д.", () => {
  const x = createEngine({ rounds: 6, riskFrequency: 3 });
  x.engine.startMatch();
  for (let roundNumber = 1; roundNumber <= 6; roundNumber++) {
    const shouldAsk = roundNumber % 3 === 0;
    assert.equal(x.engine.matchState.currentRoundNumber, roundNumber);
    assert.equal(x.engine.roundState.phase, shouldAsk ? "risk-selection" : "playing");
    assert.equal(x.engine.roundState.confidenceSelection.enabled, shouldAsk);
    if (shouldAsk) {
      assert.equal(x.engine.selectPlayerConfidence(1, "cautious"), true);
      assert.equal(x.engine.selectPlayerConfidence(2, "confident"), true);
    }
    const q = x.engine.roundState.question;
    x.engine.handlePlayerInput(1, q.correctIndex, 100);
    x.engine.handlePlayerInput(2, (q.correctIndex + 1) % 4, 140);
    runTask(550);
    if (roundNumber < 6) x.engine.proceedAfterSummary();
  }
  assert.equal(x.events.selection, 2);
  assert.equal(x.stats.currentMatch.roundHistory.filter(r => r.p1Confidence && r.p1Confidence.enabled).length, 2);
  x.engine.proceedAfterSummary();
  assert.equal(x.events.record.config.riskFrequency, 3);
  assert.equal(x.events.record.analytics.risk.frequency, 3);
  assert.equal(x.events.record.analytics.risk.rounds, 2);
  x.engine.abortMatch();
});
check("случайный режим принимает независимое решение на каждом обычном раунде", () => {
  // Первые десять значений меньше 0,5, следующие пять — больше или равны 0,5.
  // Это моделирует допустимые длинные серии выпадений и невыпадений.
  const rolls = Array(10).fill(0.2).concat(Array(5).fill(0.8));
  let rollIndex = 0;
  const x = createEngine({ rounds: 15, riskFrequencyMode: "random" }, null, function () { return rolls[rollIndex++]; });
  x.engine.startMatch();
  for (let roundNumber = 1; roundNumber <= 15; roundNumber++) {
    const shouldAsk = roundNumber <= 10;
    assert.equal(x.engine.matchState.currentRoundNumber, roundNumber);
    assert.equal(x.engine.roundState.phase, shouldAsk ? "risk-selection" : "playing");
    assert.equal(x.engine.roundState.confidenceSelection.enabled, shouldAsk);
    if (shouldAsk) {
      x.engine.selectPlayerConfidence(1, "cautious");
      x.engine.selectPlayerConfidence(2, "confident");
    }
    const q = x.engine.roundState.question;
    x.engine.handlePlayerInput(1, q.correctIndex, 100);
    x.engine.handlePlayerInput(2, (q.correctIndex + 1) % 4, 140);
    runTask(550);
    if (roundNumber < 15) x.engine.proceedAfterSummary();
  }
  assert.equal(rollIndex, 15, "должен быть ровно один случайный бросок на обычный раунд");
  assert.equal(x.events.selection, 10);
  const opportunities = x.stats.currentMatch.roundHistory.map(round => round.riskOpportunity);
  assert.equal(opportunities.filter(item => item && item.selected).length, 10);
  assert.equal(opportunities.filter(item => item && item.selected === false).length, 5);
  assert.ok(opportunities.slice(0, 10).every(item => item.randomRoll < 0.5));
  assert.ok(opportunities.slice(10).every(item => item.randomRoll >= 0.5));
  x.engine.proceedAfterSummary();
  assert.equal(x.events.record.config.riskFrequencyMode, "random");
  assert.equal(x.events.record.analytics.risk.frequencyMode, "random");
  assert.equal(x.events.record.analytics.risk.randomChancePercent, 50);
  assert.equal(x.events.record.analytics.risk.randomEligibleRounds, 15);
  assert.equal(x.events.record.analytics.risk.randomSelectedRounds, 10);
  assert.equal(x.events.record.analytics.risk.randomSkippedRounds, 5);
  assert.equal(x.events.record.analytics.risk.rounds, 10);
  x.engine.abortMatch();
});
check("случайное время выбора уверенности заново определяется для каждого выпавшего права на риск", () => {
  const durations = [0, 0.999999999];
  let durationRoll = 0;
  const x = createEngine({
    rounds: 2,
    riskFrequencyMode: "fixed",
    riskFrequency: 1,
    riskChoiceTimeMode: "random",
    riskChoiceTimeMinSec: 3,
    riskChoiceTimeMaxSec: 7
  }, null, function () { return durations[durationRoll++]; });
  x.engine.startMatch();
  assert.equal(x.engine.roundState.confidenceSelection.durationSec, 3);
  assert.equal(x.timer.durationMs, 3000);
  x.engine.selectPlayerConfidence(1, "cautious");
  x.engine.selectPlayerConfidence(2, "confident");
  let q = x.engine.roundState.question;
  x.engine.handlePlayerInput(1, q.correctIndex, 100);
  x.engine.handlePlayerInput(2, (q.correctIndex + 1) % 4, 140);
  runTask(550);
  x.engine.proceedAfterSummary();
  assert.equal(x.engine.roundState.confidenceSelection.durationSec, 7);
  assert.equal(x.timer.durationMs, 7000);
  assert.equal(durationRoll, 2);
  x.engine.abortMatch();
});

check("случайный процент права на риск заново выбирается и проверяется в каждом обычном раунде", () => {
  const rolls = [0.1, 0.21, 0.9, 0.4]; // 22%, выпадение; затем 38%, не выпадение.
  let calls = 0;
  const x = createEngine({ rounds: 2, riskFrequencyMode: "random", riskRandomChanceMinPercent: 20, riskRandomChanceMaxPercent: 40 }, null, function () {
    return rolls[calls++];
  });
  x.engine.startMatch();
  assert.equal(x.engine.roundState.confidenceSelection.schedule.randomChancePercent, 22);
  assert.equal(x.engine.roundState.phase, "risk-selection");
  x.engine.selectPlayerConfidence(1, "cautious");
  x.engine.selectPlayerConfidence(2, "confident");
  let q = x.engine.roundState.question;
  x.engine.handlePlayerInput(1, q.correctIndex, 100);
  x.engine.handlePlayerInput(2, (q.correctIndex + 1) % 4, 140);
  runTask(550);
  x.engine.proceedAfterSummary();
  assert.equal(x.engine.roundState.confidenceSelection.schedule.randomChancePercent, 38);
  assert.equal(x.engine.roundState.phase, "playing");
  q = x.engine.roundState.question;
  x.engine.handlePlayerInput(1, q.correctIndex, 100);
  x.engine.handlePlayerInput(2, (q.correctIndex + 1) % 4, 140);
  runTask(550);
  assert.equal(calls, 4);
  const history = x.stats.currentMatch.roundHistory;
  assert.deepEqual(history.map(r => [r.riskOpportunity.randomChancePercent, r.riskOpportunity.selected]), [[22, true], [38, false]]);
  x.engine.proceedAfterSummary();
  assert.deepEqual([x.events.record.analytics.risk.randomActualMinPercent, x.events.record.analytics.risk.randomActualMaxPercent], [22, 38]);
  assert.equal(x.events.record.analytics.risk.randomChanceAveragePercent, 30);
  assert.equal(x.events.record.analytics.risk.randomEligibleRounds, 2);
  x.engine.abortMatch();
});
check("случайное решение раунда кешируется и не пересчитывается при повторной подготовке вопроса", () => {
  let calls = 0;
  const x = createEngine({ rounds: 1, riskFrequencyMode: "random" }, null, function () { calls += 1; return 0.1; });
  x.engine.startMatch();
  const first = x.engine.roundState.confidenceSelection.schedule;
  const second = x.engine.getRiskSelectionDecision(1);
  assert.equal(calls, 1);
  assert.equal(first.selected, true);
  assert.equal(second.selected, true);
  assert.equal(second.randomRoll, first.randomRoll);
  x.engine.abortMatch();
});
check("контрольные раунды не расходуют случайные броски и не входят в статистику случайных возможностей", () => {
  const rolls = [0.9, 0.1, 0.9, 0.1];
  let rollIndex = 0;
  const x = createEngine({ rounds: 5, difficulty: "all", specialQuestionsEnabled: true, specialFixedInterval: 3, riskFrequencyMode: "random" }, null, function () { return rolls[rollIndex++]; });
  x.engine.startMatch();
  for (let normalRound = 1; normalRound <= 3; normalRound++) {
    const selected = normalRound === 2;
    assert.equal(x.engine.roundState.phase, selected ? "risk-selection" : "playing");
    if (selected) { x.engine.selectPlayerConfidence(1, "cautious"); x.engine.selectPlayerConfidence(2, "cautious"); }
    const q = x.engine.roundState.question;
    x.engine.handlePlayerInput(1, q.correctIndex, 100);
    x.engine.handlePlayerInput(2, (q.correctIndex + 1) % 4, 140);
    runTask(550);
    x.engine.proceedAfterSummary();
  }
  assert.equal(x.engine.roundState.roundType, "special");
  assert.equal(x.engine.roundState.phase, "intro");
  runTask(GeoGame.SPECIAL_INTRO_DURATION_MS);
  assert.equal(x.engine.roundState.phase, "playing");
  assert.equal(x.engine.roundState.confidenceSelection.enabled, false);
  const specialQuestion = x.engine.roundState.question;
  x.engine.handlePlayerInput(1, specialQuestion.correctIndex, 100);
  x.engine.handlePlayerInput(2, (specialQuestion.correctIndex + 1) % 4, 140);
  runTask(550);
  x.engine.proceedAfterSummary();
  assert.equal(x.engine.matchState.currentRoundNumber, 4);
  assert.equal(x.engine.roundState.phase, "risk-selection");
  assert.equal(rollIndex, 4, "случайный бросок должен быть выполнен для 4 обычных, а не 5 всех событий");
  x.engine.abortMatch();
});

check("контрольный вопрос не сдвигает периодичность права на риск", () => {
  const x = createEngine({ rounds: 6, difficulty: "all", specialQuestionsEnabled: true, specialFixedInterval: 3, riskFrequency: 2 });
  x.engine.startMatch();
  // Первые три обычных вопроса: право на риск должно быть только на втором.
  for (let normalRound = 1; normalRound <= 3; normalRound++) {
    assert.equal(x.engine.matchState.currentRoundNumber, normalRound);
    const shouldAsk = normalRound % 2 === 0;
    assert.equal(x.engine.roundState.phase, shouldAsk ? "risk-selection" : "playing");
    if (shouldAsk) {
      x.engine.selectPlayerConfidence(1, "cautious");
      x.engine.selectPlayerConfidence(2, "cautious");
    }
    const q = x.engine.roundState.question;
    x.engine.handlePlayerInput(1, q.correctIndex, 100);
    x.engine.handlePlayerInput(2, (q.correctIndex + 1) % 4, 140);
    runTask(550);
    x.engine.proceedAfterSummary();
  }
  assert.equal(x.engine.roundState.roundType, "special");
  assert.equal(x.engine.roundState.phase, "intro");
  runTask(GeoGame.SPECIAL_INTRO_DURATION_MS);
  assert.equal(x.engine.roundState.roundType, "special");
  assert.equal(x.engine.roundState.phase, "playing");
  assert.equal(x.engine.roundState.confidenceSelection.enabled, false);
  const specialQuestion = x.engine.roundState.question;
  x.engine.handlePlayerInput(1, specialQuestion.correctIndex, 100);
  x.engine.handlePlayerInput(2, (specialQuestion.correctIndex + 1) % 4, 140);
  runTask(550);
  x.engine.proceedAfterSummary();
  // Следующий — четвёртый обычный раунд: он кратен 2, несмотря на вставленный контрольный.
  assert.equal(x.engine.matchState.currentRoundNumber, 4);
  assert.equal(x.engine.roundState.roundType, "normal");
  assert.equal(x.engine.roundState.phase, "risk-selection");
  assert.equal(x.events.selection, 2);
  x.engine.abortMatch();
});

check("контрольный раунд при включённом праве на риск проходит без фазы выбора", () => {
  const x = createEngine({ rounds: 4, specialQuestionsEnabled: true, specialFixedInterval: 3 });
  x.engine.startMatch();
  for (let i = 0; i < 3; i++) {
    const q = x.engine.roundState.question;
    assert.equal(x.engine.roundState.phase, "risk-selection");
    x.engine.selectPlayerConfidence(1, "cautious");
    x.engine.selectPlayerConfidence(2, "confident");
    x.engine.handlePlayerInput(1, q.correctIndex, 100);
    x.engine.handlePlayerInput(2, (q.correctIndex + 1) % 4, 150);
    runTask(550);
    if (i < 2) x.engine.proceedAfterSummary();
  }
  x.engine.proceedAfterSummary();
  assert.equal(x.engine.roundState.roundType, "special");
  assert.equal(x.engine.roundState.phase, "intro");
  assert.equal(x.engine.roundState.confidenceSelection.enabled, false);
  const selectionsBefore = x.events.selection;
  runTask(GeoGame.SPECIAL_INTRO_DURATION_MS);
  assert.equal(x.engine.roundState.phase, "playing");
  assert.equal(x.engine.roundState.roundType, "special");
  assert.equal(x.events.selection, selectionsBefore);
  assert.equal(x.events.roundStarts.at(-1).roundType, "special");
  x.engine.abortMatch();
});
check("при выключенной механике старый обычный раунд запускается сразу без фазы выбора", () => {
  const x = createEngine({ riskEnabled: false });
  x.engine.startMatch();
  assert.equal(x.engine.roundState.phase, "playing");
  assert.equal(x.timer.durationMs, 15000);
  assert.equal(x.events.selection, 0);
  assert.equal(x.engine.roundState.confidenceSelection.enabled, false);
  x.engine.abortMatch();
});

// Селекторы новых элементов должны реально присутствовать в HTML, иначе UI
// не сможет связать фазу выбора с обработчиками движка.
const fs = require("node:fs");
const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
const app = fs.readFileSync(path.join(root, "js/app.js"), "utf8");
check("новые HTML ID и data-атрибуты компактных настроек риска существуют", () => {
  ["chk-risk-enabled", "risk-frequency-fixed-row", "risk-frequency-random-row", "input-risk-frequency", "input-risk-chance-min", "input-risk-chance-max", "risk-choice-time-fixed-row", "risk-choice-time-random-row", "input-risk-choice-fixed-time", "input-risk-choice-time-min", "input-risk-choice-time-max", "confidence-selection-panel", "confidence-p1-status", "confidence-p2-status", "confidence-selection-footnote", "hud-p1-confidence", "hud-p2-confidence", "res-p1-confidence-detail", "res-p2-confidence-detail", "analytics-risk-section", "analytics-risk-content", "analytics-risk-breakdown"].forEach(id => {
    assert.match(html, new RegExp("id=[\"']" + id + "[\"']"), "нет HTML ID " + id);
  });
  assert.equal((html.match(/data-confidence-player=/g) || []).length, 4);
  assert.match(html, /data-setting-mode-group="riskFrequencyMode"/);
  assert.match(html, /data-setting-mode-group="riskChoiceTimeMode"/);
  assert.match(html, /data-setting-number="riskChoiceDurationSec"/);
  assert.match(html, /data-setting-number="riskChoiceTimeMinSec"/);
  assert.match(html, /data-setting-number="riskChoiceTimeMaxSec"/);
  assert.match(app, /selectPlayerConfidence\(playerNum, choice, actionTime\)/);
  const controls = fs.readFileSync(path.join(root, "js/controls.js"), "utf8");
  const css = fs.readFileSync(path.join(root, "css/style.css"), "utf8");
  assert.match(controls, /mechanicKeys\(playerNum\)/);
  assert.match(controls, /riskCautious/);
  assert.match(controls, /riskConfident/);
  ["Z", "X", "M", ","].forEach(key => assert.match(html, new RegExp('class="confidence-hotkey">' + (key === "," ? "," : key))));
  assert.match(css, /\.confidence-choice-buttons\s*\{[^}]*grid-template-columns:\s*repeat\(2,\s*minmax\(0,\s*1fr\)\)/s, "кнопки выбора риска должны быть в двух равных колонках");
  assert.match(css, /\.special-difficulty-checkboxes\s*\{[^}]*flex-wrap:\s*nowrap/s, "строка сложностей контрольных вопросов не должна переноситься");
  assert.match(css, /\.topic-selection-frequency-group\s+\.setting-mode-buttons\s*\{[^}]*display:\s*inline-flex/s, "режимы частоты выбора области должны оставаться в одной строке");
  assert.match(html, /data-confidence-choice="cautious"/);
  assert.match(html, /data-confidence-choice="confident"/);
  assert.match(app, /getMechanicKeyLabel\(playerNum, choice === "cautious" \? "riskCautious" : "riskConfident"\)/);
  assert.match(controls, /topicUp/);
  assert.match(app, /riskFrequencyInput: document\.getElementById\("input-risk-frequency"\)/);
  assert.match(app, /riskChanceMin: document\.getElementById\("input-risk-chance-min"\)/);
  assert.match(app, /riskRandomChanceMinPercent/);
  assert.match(app, /riskRandomChanceMaxPercent/);
  assert.match(app, /data-setting-number/);
});

global.setTimeout = nativeSetTimeout;
global.clearTimeout = nativeClearTimeout;
console.log("Вопросимус — проверки механики «Право на риск»");
console.log(JSON.stringify({ passed: true, totalChecks: checks.length, checks }, null, 2));
