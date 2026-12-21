/* Регрессионные проверки личных таймеров, режима матча по времени и сетевого шлюза. */
"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const root = path.resolve(__dirname, "..");

const original = {
  setTimeout: global.setTimeout,
  clearTimeout: global.clearTimeout,
  setInterval: global.setInterval,
  clearInterval: global.clearInterval,
  perfNow: global.performance.now
};
let now = 1000;
let nextTimerId = 0;
const intervals = new Map();
global.performance.now = () => now;
global.setTimeout = () => ++nextTimerId;
global.clearTimeout = () => {};
global.setInterval = (callback) => { const id = ++nextTimerId; intervals.set(id, callback); return id; };
global.clearInterval = (id) => intervals.delete(id);
global.window = global;
global.addEventListener = function () {};
global.document = { hidden: false, addEventListener() {} };
const storage = new Map();
global.localStorage = {
  getItem(key) { return storage.has(key) ? storage.get(key) : null; },
  setItem(key, value) { storage.set(key, String(value)); },
  removeItem(key) { storage.delete(key); }
};
[
  "js/data.js", "js/flags.js", "js/scoring.js", "js/timer.js", "js/category-registry.js",
  "js/categories/mathematics.js", "js/categories/biology.js", "js/categories/physics.js", "js/categories/chemistry.js",
  "js/categories/astronomy.js", "js/categories/history.js", "js/categories/literature.js", "js/categories/informatics.js",
  "js/categories/geography.js", "js/categories/logic.js", "js/multiple-questions.js", "js/sequence-questions.js",
  "js/questions.js", "js/statistics.js", "js/match-analytics.js", "js/game.js"
].forEach(file => require(path.join(root, file)));

const checks = [];
function check(name, fn) { fn(); checks.push(name); }
class MockTimer {
  constructor() { this.isRunning = false; this.isPaused = false; this.durationMs = 0; this.startTimePerf = 0; this.callbacks = null; }
  start(seconds, callbacks) { this.stop(); this.durationMs = seconds * 1000; this.callbacks = callbacks || {}; this.startTimePerf = now; this.isRunning = true; }
  stop() { this.isRunning = false; this.isPaused = false; }
  canAcceptAnswer(value) { return this.isRunning && !this.isPaused && (value == null || value <= this.startTimePerf + this.durationMs); }
  getElapsedMs(value) { return Math.max(0, (Number(value) || now) - this.startTimePerf); }
  pause() { this.isPaused = true; }
  resume() { this.isPaused = false; }
}
const audio = new Proxy({}, { get(target, key) { if (typeof key === "string" && key.startsWith("play")) return function () {}; return function () {}; } });
function buildEngine(overrides, randomValues) {
  const state = Object.assign({
    rounds: 10, durationMode: "time", timeLimitMode: "fixed", timeLimitFixedSec: 90,
    timeLimitMinSec: 60, timeLimitMaxSec: 120, timeBankSecondsPerPoint: 5,
    targetScore: 20, roundDurationSec: 15, enabledCategories: ["mathematics"], difficulty: ["easy"],
    sequenceVariants: ["2", "3", "4"], specialQuestionsEnabled: false, specialDifficulty: ["hard"],
    specialCategoryMode: "match", specialCategories: [], specialFrequencyMode: "fixed", specialFixedInterval: 3,
    specialIntervalMin: 2, specialIntervalMax: 3, specialTimeMode: "fixed", specialFixedDurationSec: 10,
    specialTimeMinSec: 10, specialTimeMaxSec: 10, riskEnabled: false, riskFrequencyMode: "fixed",
    riskFrequency: 1, riskChoiceTimeMode: "fixed", riskChoiceDurationSec: 5,
    answerOrRefusalEnabled: false, answerOrRefusalFrequencyMode: "fixed", answerOrRefusalFixedInterval: 1,
    topicSelectionEnabled: false, topicSelectionCategoryMode: "selected", topicSelectionDifficultyMode: "selected",
    topicSelectionSingleChooser: false, topicSelectionFrequencyMode: "fixed", topicSelectionFixedInterval: 1,
    topicSelectionIntervalMin: 2, topicSelectionIntervalMax: 7, autoNextRound: false,
    winStreakEnabled: true, lossStreakEnabled: true
  }, overrides || {});
  const stats = new GeoStats.StatisticsManager();
  const questions = new GeoQuestions.QuestionGenerator(QuestionCategoryRegistry);
  const timer = new MockTimer();
  const controls = {
    setRoundInputActive() {}, setTopicSelectionActive() {}
  };
  let randomIndex = 0;
  const randomFn = randomValues ? () => randomValues[Math.min(randomIndex++, randomValues.length - 1)] : () => 0;
  let finishedSummary = null;
  const engine = new GeoGame.GameEngine({ settings: { state }, stats, questions, timer, controls, audio, riskRandom: randomFn,
    ui: { onPlayerTimeBankTick() {}, onRoundStart() {}, onRoundSummary() {}, onRoundRevealCards() {},
      onMatchFinish(summary) { finishedSummary = summary; } }
  });
  return { engine, state, stats, questions, timer, get finishedSummary() { return finishedSummary; } };
}

check("режим по времени создаёт одинаковый личный запас обоим и не запускает обычный таймер вопроса", () => {
  now = 1000;
  const x = buildEngine();
  x.engine.startMatch();
  assert.equal(x.engine.matchState.durationMode, "time");
  assert.equal(x.engine.matchState.playerTimeBank.initialSeconds, 90);
  assert.deepEqual(x.engine.matchState.playerTimeBank.remainingMs, { p1: 90000, p2: 90000 });
  assert.equal(x.timer.isRunning, false);
  assert.equal(x.engine.roundState.phase, "playing");
  assert.equal(x.engine.getPlayerClockStartPerf(1), 1000);
  assert.equal(x.engine.getPlayerClockStartPerf(2), 1000);
});

check("ответ одного игрока останавливает только его часы, а второй продолжает расходовать время", () => {
  now = 1000;
  const x = buildEngine();
  x.engine.startMatch();
  const question = x.engine.roundState.question;
  now = 11000;
  assert.equal(x.engine.handlePlayerInput(1, question.correctIndex, now), true);
  assert.equal(x.engine.getPlayerClockStartPerf(1), null);
  assert.equal(x.engine.getPlayerClockStartPerf(2), 1000);
  assert.equal(x.engine.getPlayerTimeBankSnapshot(now).remainingMs.p1, 80000);
  now = 16000;
  const q2 = x.engine.roundState.question;
  assert.equal(x.engine.handlePlayerInput(2, q2.correctIndex, now), true);
  assert.equal(x.engine.getPlayerTimeBankSnapshot(now).remainingMs.p1, 80000);
  assert.equal(x.engine.getPlayerTimeBankSnapshot(now).remainingMs.p2, 75000);
});

check("пропуск хода фиксирует отказ и останавливает личный таймер игрока", () => {
  now = 1000;
  const x = buildEngine({ answerOrRefusalEnabled: true });
  x.engine.startMatch();
  now = 4000;
  assert.equal(x.engine.handlePlayerSkip(1, now), true);
  assert.equal(x.engine.roundState.p1.status, "skipped");
  assert.equal(x.engine.getPlayerClockStartPerf(1), null);
  assert.equal(x.engine.getPlayerClockStartPerf(2), 1000);
  assert.equal(x.engine.getPlayerTimeBankSnapshot(now).remainingMs.p1, 87000);
});

check("пауза останавливает оба личных таймера и не расходует запас до продолжения", () => {
  now = 1000;
  const x = buildEngine();
  x.engine.startMatch();
  now = 11000;
  assert.equal(x.engine.pauseRoundManually(), true);
  assert.equal(x.engine._playerTimePaused, true);
  assert.deepEqual(x.engine.getPlayerTimeBankSnapshot(now).remainingMs, { p1: 80000, p2: 80000 });
  now = 51000;
  assert.deepEqual(x.engine.getPlayerTimeBankSnapshot(now).remainingMs, { p1: 80000, p2: 80000 });
  assert.equal(x.engine.resumeRoundFromPause(), true);
  assert.equal(x.engine.getPlayerClockStartPerf(1), 51000);
  now = 56000;
  assert.equal(x.engine.getPlayerTimeBankSnapshot(now).remainingMs.p1, 75000);
});

check("пауза не может отменить истечение личного времени", () => {
  now = 1000;
  const x = buildEngine();
  x.engine.startMatch();
  now = 91000;
  assert.equal(x.engine.pauseRoundManually(), false);
  assert.equal(x.engine.matchState.pendingMatchEnd.reason, "time-limit");
  assert.equal(x.engine._playerTimePaused, false);
});

check("множественный и последовательный ответы проходят индивидуальную проверку времени", () => {
  now = 1000;
  const multi = buildEngine({ difficulty: ["multiple"] });
  multi.engine.startMatch();
  const multiQ = multi.engine.roundState.question;
  assert.equal(multiQ.difficulty, "multiple");
  assert.equal(multi.engine.handlePlayerInput(1, multiQ.correctIndices[0] || 0, 2000), true);
  assert.equal(multi.engine.handlePlayerMultipleSubmit(1, 3000), true);
  assert.equal(multi.engine.roundState.p1.status, "answered");
  assert.equal(multi.engine.getPlayerClockStartPerf(1), null);

  now = 1000;
  const sequence = buildEngine({ difficulty: ["sequence"] });
  sequence.engine.startMatch();
  const seqQ = sequence.engine.roundState.question;
  assert.equal(seqQ.difficulty, "sequence");
  seqQ.correctSequenceIndices.forEach((index, i) => sequence.engine.handlePlayerInput(1, index, 2000 + i));
  assert.equal(sequence.engine.handlePlayerMultipleSubmit(1, 3000), true);
  assert.equal(sequence.engine.roundState.p1.status, "answered");
  assert.equal(sequence.engine.getPlayerClockStartPerf(1), null);
});

check("сброс черновика последовательности не останавливает и не подменяет личный таймер", () => {
  now = 1000;
  const x = buildEngine({ difficulty: ["sequence"] });
  x.engine.startMatch();
  const q = x.engine.roundState.question;
  x.engine.handlePlayerInput(1, q.correctSequenceIndices[0], 2000);
  assert.equal(x.engine.handlePlayerMultipleNone(1, 3000), true);
  assert.equal(x.engine.roundState.p1.status, "pending");
  assert.deepEqual(x.engine.roundState.p1.selectedIndices, []);
  assert.equal(x.engine.getPlayerClockStartPerf(1), 1000);
  assert.equal(x.engine.handlePlayerMultipleNone(1, 91000), false, "после личного дедлайна нельзя менять черновик");
});

check("выбор риска не расходует личное время до старта вопроса", () => {
  now = 1000;
  const x = buildEngine({ riskEnabled: true, riskFrequencyMode: "fixed", riskFrequency: 1 });
  x.engine.startMatch();
  assert.equal(x.engine.roundState.phase, "risk-selection");
  assert.equal(x.timer.isRunning, true, "работает только отдельный таймер выбора уверенности");
  assert.equal(x.engine.getPlayerClockStartPerf(1), null);
  now = 4000;
  assert.equal(x.engine.selectPlayerConfidence(1, "cautious", now), true);
  assert.equal(x.engine.selectPlayerConfidence(2, "confident", now), true);
  assert.equal(x.engine.roundState.phase, "playing");
  assert.equal(x.engine.getPlayerClockStartPerf(1), now);
  assert.equal(x.engine.getPlayerClockStartPerf(2), now);
});

check("случайный запас времени выбирается один раз на игру и одинаков для обоих", () => {
  now = 1000;
  const x = buildEngine({ timeLimitMode: "random", timeLimitMinSec: 60, timeLimitMaxSec: 120 }, [0.999]);
  x.engine.startMatch();
  assert.equal(x.engine.matchState.playerTimeBank.initialSeconds, 120);
  assert.equal(x.engine.matchState.playerTimeBank.remainingMs.p1, 120000);
  assert.equal(x.engine.matchState.playerTimeBank.remainingMs.p2, 120000);
});

check("контрольные вопросы всех пяти сложностей запускают личные часы только после заставки и сохраняют отказ", () => {
  ["easy", "medium", "hard", "multiple", "sequence"].forEach((difficulty) => {
    now = 1000;
    const x = buildEngine({ answerOrRefusalEnabled: true, answerOrRefusalFixedInterval: 1 });
    x.engine.startMatch();
    const specialQuestion = x.questions.generateQuestion(["mathematics"], difficulty, ["2", "3", "4"]);
    assert.ok(specialQuestion, "есть контрольный вопрос сложности " + difficulty);
    x.engine._stopAllPlayerTimeClocks();
    x.engine._prepareRound(specialQuestion, "special", 20, true);
    assert.equal(x.engine.roundState.phase, "intro");
    assert.equal(x.engine.getPlayerClockStartPerf(1), null, "заставка не расходует личное время");
    x.engine._activatePreparedRound();
    assert.equal(x.engine.roundState.phase, "playing");
    assert.equal(x.engine.getPlayerClockStartPerf(1), 1000);
    assert.equal(x.timer.isRunning, false, "таймер контрольного вопроса не заменяет личный запас");
    now = 4000;
    assert.equal(x.engine.handlePlayerSkip(1, now), true);
    assert.equal(x.engine.roundState.p1.skipPenalty, -3, "штраф за отказ на контрольном вопросе сохранён");
    assert.equal(x.engine.getPlayerClockStartPerf(1), null, "отказ фиксирует остаток времени игрока");
  });
});

check("повторное использование настроек запускает отдельный запас времени для следующей игры серии", () => {
  now = 1000;
  const x = buildEngine({ timeLimitMode: "random", timeLimitMinSec: 60, timeLimitMaxSec: 120 }, [0, 0.999]);
  x.engine.startMatch();
  assert.equal(x.engine.matchState.playerTimeBank.initialSeconds, 60);
  x.engine.abortMatch();
  now = 2000;
  x.engine.startMatch();
  assert.equal(x.engine.matchState.playerTimeBank.initialSeconds, 120);
  assert.deepEqual(x.engine.matchState.playerTimeBank.remainingMs, { p1: 120000, p2: 120000 });
});

check("окончание личного времени фиксирует остаток соперника и не штрафует незавершённый ответ", () => {
  now = 1000;
  const x = buildEngine();
  x.engine.startMatch();
  const q = x.engine.roundState.question;
  now = 84000;
  assert.equal(x.engine.handlePlayerInput(2, q.correctIndex, now), true);
  assert.equal(x.engine.roundState.p2.status, "answered");
  now = 91000;
  x.engine._handlePlayerTimeBankExpiry("p1", 91000);
  assert.equal(x.engine.matchState.pendingMatchEnd.reason, "time-limit");
  assert.equal(x.engine.roundState.p1.status, "interrupted");
  assert.equal(x.engine.roundState.p2.status, "answered");
  assert.equal(x.engine.roundState.p1.timeBankExpired, true);
  assert.equal(x.engine.getPlayerTimeBankSnapshot(now).remainingMs.p1, 0);
  assert.equal(x.engine.getPlayerTimeBankSnapshot(now).remainingMs.p2, 7000);
  assert.equal(x.engine.roundState.p1.skipPenalty || 0, 0);
});

check("во время сетевого grace-окна принимаются только ответы с меткой до первого дедлайна", () => {
  now = 1000;
  const x = buildEngine();
  x.engine.startMatch();
  const q = x.engine.roundState.question;
  x.engine.matchState.playerTimeBank.remainingMs = { p1: 90000, p2: 97000 };
  x.engine._playerTimeExpiryAtPerf = { p1: 91000, p2: 98000 };
  x.engine.networkTiming = { getTimeoutGraceMs() { return 1500; } };
  now = 91000;
  x.engine._tickPlayerTimeBank();
  assert.equal(x.engine._playerTimeMatchDeadlinePerf, 91000);
  assert.equal(x.engine.getPlayerTimeBankSnapshot(92000).remainingMs.p2, 7000, "остаток соперника фиксируется на первом дедлайне");
  assert.equal(Boolean(x.engine.handlePlayerInput(2, q.correctIndex, 92000)), false, "ответ после дедлайна не принимается");
  assert.equal(x.engine.handlePlayerInput(2, q.correctIndex, 90000), true, "задержавшийся пакет до дедлайна принимается");
  x.engine._handlePlayerTimeBankExpiry("p1", 91000);
  assert.equal(x.engine.matchState.pendingMatchEnd.reason, "time-limit");
  assert.equal(x.engine.roundState.p2.status, "answered");
  assert.equal(x.engine.getPlayerTimeBankSnapshot(93000).remainingMs.p2, 8000, "фиксируется остаток на временной метке принятого ответа");
});

check("если ответ истёкшего игрока был отправлен до дедлайна, сетевое истечение отменяется", () => {
  now = 1000;
  const x = buildEngine();
  x.engine.startMatch();
  const q = x.engine.roundState.question;
  x.engine.matchState.playerTimeBank.remainingMs = { p1: 90000, p2: 97000 };
  x.engine._playerTimeExpiryAtPerf = { p1: 91000, p2: 98000 };
  x.engine.networkTiming = { getTimeoutGraceMs() { return 1500; } };
  now = 91000;
  x.engine._tickPlayerTimeBank();
  assert.equal(x.engine.handlePlayerInput(1, q.correctIndex, 90000), true);
  x.engine._handlePlayerTimeBankExpiry("p1", 91000);
  assert.equal(x.engine.matchState.pendingMatchEnd, null);
  assert.equal(x.engine._playerTimeMatchDeadlinePerf, null);
  assert.equal(x.engine.roundState.p1.status, "answered");
  assert.equal(x.engine.matchState.active, true);
});

check("бонус остатка времени влияет на победителя по заданному соотношению", () => {
  now = 1000;
  const x = buildEngine();
  x.engine.startMatch();
  x.engine._stopAllPlayerTimeClocks();
  x.engine.matchState.playerTimeBank.remainingMs = { p1: 0, p2: 7000 };
  x.stats.currentMatch.p1.score = 10;
  x.stats.currentMatch.p2.score = 8;
  x.engine.finishMatch("test-time-result");
  const summary = x.finishedSummary;
  assert.equal(summary.winner, "p1", "10 против 8: 7 секунд дают сопернику только 1,4 очка");
  assert.equal(summary.timeBankResult.secondsPerPoint, 5);
  assert.ok(Math.abs(summary.timeBankResult.p2TimeBonus - 1.4) < 1e-9);
  assert.ok(Math.abs(summary.timeBankResult.p1EffectiveScore - 10) < 1e-9);
  assert.ok(Math.abs(summary.timeBankResult.p2EffectiveScore - 9.4) < 1e-9);

  now = 1000;
  const y = buildEngine();
  y.engine.startMatch();
  y.engine._stopAllPlayerTimeClocks();
  y.engine.matchState.playerTimeBank.remainingMs = { p1: 0, p2: 7000 };
  y.stats.currentMatch.p1.score = 9;
  y.stats.currentMatch.p2.score = 8;
  y.engine.finishMatch("test-time-result");
  const second = y.finishedSummary;
  assert.equal(second.winner, "p2", "при разнице в 1 очко бонус 1,4 очка переворачивает результат");
});

check("интерфейс и сетевой шлюз учитывают личное время, а управление режимом выбора области/сложности разделено", () => {
  const app = fs.readFileSync(path.join(root, "js/app.js"), "utf8");
  const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
  const css = fs.readFileSync(path.join(root, "css/style.css"), "utf8");
  assert.match(html, /data-duration-mode="time"/);
  assert.match(html, /id="input-time-limit-fixed"[^>]*maxlength="4"/);
  assert.match(html, /id="input-time-limit-min"[^>]*maxlength="4"/);
  assert.match(html, /id="input-time-limit-max"[^>]*maxlength="4"/);
  assert.match(app, /Number\(input\.maxLength\) > 0 \? Number\(input\.maxLength\) : 3/);
  assert.match(html, /id="input-time-bank-seconds-per-point"/);
  assert.match(html, /id="chk-topic-selection-only-category"/);
  assert.match(html, /id="chk-topic-selection-only-difficulty"/);
  assert.match(app, /game\.canAcceptPlayerInput\(data\.playerNum, eventPerfTime\)/);
  assert.match(app, /PLAYER_TIME_TICK/);
  assert.match(css, /#screen-round\.is-time-bank-mode \.timer-numeric/);
});

// Restore host globals so this file remains safe if loaded by another harness.
global.setTimeout = original.setTimeout;
global.clearTimeout = original.clearTimeout;
global.setInterval = original.setInterval;
global.clearInterval = original.clearInterval;
global.performance.now = original.perfNow;
console.log(`Проверки режима личного времени: ${checks.length}/${checks.length} пройдено.`);
