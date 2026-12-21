/*
 * Проверки расписания и частоты появления механики «Ответ или отказ».
 * Запуск: node tests/validate-answer-or-refusal-frequency.js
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
  documentElement: { setAttribute() {} },
  body: { classList: { add() {}, remove() {} } },
  addEventListener() {}
};
global.addEventListener = function () {};

["js/scoring.js", "js/settings.js", "js/controls.js", "js/statistics.js", "js/match-analytics.js", "js/game.js"]
  .forEach(file => require(path.join(root, file)));

const checks = [];
function check(name, fn) { fn(); checks.push(name); }
function makeScheduler(config, randomValues) {
  const engine = Object.create(GeoGame.GameEngine.prototype);
  const values = (randomValues || []).slice();
  engine.riskRandom = () => values.length ? values.shift() : 0;
  engine.matchState = Object.assign({
    active: true,
    answerOrRefusalEnabled: true,
    answerOrRefusalFrequencyMode: "fixed",
    answerOrRefusalFixedInterval: 1,
    answerOrRefusalIntervalMin: 3,
    answerOrRefusalIntervalMax: 7,
    answerOrRefusalRandomChanceMinPercent: 14,
    answerOrRefusalRandomChanceMaxPercent: 34,
    answerOrRefusalRoundDecisions: Object.create(null),
    answerOrRefusalRoundsSinceAppearance: 0,
    answerOrRefusalNextInterval: 1,
    totalPlayedRounds: 0
  }, config || {});
  engine.roundState = { answerOrRefusalAvailable: false, roundType: "normal" };
  return engine;
}
function playOneRound(engine, roundType) {
  const available = engine.isAnswerOrRefusalAvailableForNextRound();
  engine.roundState = { answerOrRefusalAvailable: available, roundType: roundType || "normal" };
  engine.matchState.totalPlayedRounds += 1;
  engine._commitAnswerOrRefusalRoundSchedule();
  return available;
}

check("фиксированный интервал 3 даёт возможность только на каждом третьем сыгранном раунде", () => {
  const e = makeScheduler({ answerOrRefusalFixedInterval: 3, answerOrRefusalNextInterval: 3 });
  assert.deepEqual(Array.from({ length: 9 }, () => playOneRound(e)), [false, false, true, false, false, true, false, false, true]);
});
check("фиксированный интервал 1 открывает отказ в каждом раунде", () => {
  const e = makeScheduler({ answerOrRefusalFixedInterval: 1, answerOrRefusalNextInterval: 1 });
  assert.deepEqual(Array.from({ length: 5 }, () => playOneRound(e)), [true, true, true, true, true]);
});
check("каждый раунд получает новый случайный шанс из процентного диапазона", () => {
  const e = makeScheduler({
    answerOrRefusalFrequencyMode: "random",
    answerOrRefusalRandomChanceMinPercent: 25,
    answerOrRefusalRandomChanceMaxPercent: 75
  }, [0, 0.9, 0.52, 0.49, 0.999999, 0.8]);
  const outcomes = [];
  const chances = [];
  for (let round = 1; round <= 3; round += 1) {
    outcomes.push(playOneRound(e));
    chances.push(e.matchState.answerOrRefusalLastChanceDecision.randomChancePercent);
  }
  assert.deepEqual(chances, [25, 51, 75]);
  assert.deepEqual(outcomes, [false, true, false]);
});
check("повторная проверка в том же раунде не выполняет новый процентный бросок", () => {
  let calls = 0;
  const e = makeScheduler({
    answerOrRefusalFrequencyMode: "random",
    answerOrRefusalRandomChanceMinPercent: 40,
    answerOrRefusalRandomChanceMaxPercent: 60
  }, [0.55, 0.2]);
  const first = e.isAnswerOrRefusalAvailableForNextRound();
  const second = e.isAnswerOrRefusalAvailableForNextRound();
  assert.equal(first, true);
  assert.equal(second, true);
  assert.equal(Object.keys(e.matchState.answerOrRefusalRoundDecisions).length, 1);
  assert.deepEqual(e.matchState.answerOrRefusalLastChanceDecision, {
    mode: "random", selected: true, randomChancePercent: 51, randomChance: 0.51,
    randomChanceMinPercent: 40, randomChanceMaxPercent: 60, randomRoll: 0.2
  });
});
check("обычные и контрольные вопросы оба учитываются в общем интервале", () => {
  const e = makeScheduler({ answerOrRefusalFixedInterval: 3, answerOrRefusalNextInterval: 3 });
  assert.equal(playOneRound(e, "normal"), false);
  assert.equal(playOneRound(e, "special"), false);
  assert.equal(playOneRound(e, "normal"), true);
  assert.equal(e.matchState.totalPlayedRounds, 3);
});
check("пока интервал не наступил, действие отказа заблокировано", () => {
  const e = Object.create(GeoGame.GameEngine.prototype);
  e.matchState = { active: true, answerOrRefusalEnabled: true };
  e.roundState = { phase: "playing", answerOrRefusalAvailable: false, p1: { status: "pending" } };
  e.controls = { active: true };
  e.timer = { isPaused: false, isRunning: true, canAcceptAnswer: () => true };
  assert.equal(e.handlePlayerSkip(1, 100), false);
  assert.equal(e.roundState.p1.status, "pending");
});
check("выключенная механика никогда не открывает возможность отказа", () => {
  const e = makeScheduler({ answerOrRefusalEnabled: false, answerOrRefusalNextInterval: 1 });
  assert.equal(e.isAnswerOrRefusalAvailableForNextRound(), false);
});
check("нормализатор сохраняет фиксированный интервал и нормализует шанс 0–100%", () => {
  const state = {
    answerOrRefusalEnabled: true,
    answerOrRefusalFrequencyMode: "random",
    answerOrRefusalFixedInterval: 1000,
    answerOrRefusalIntervalMin: 900,
    answerOrRefusalIntervalMax: 12
  };
  GeoSettings.normalizeAnswerOrRefusalSettings(state);
  assert.equal(state.answerOrRefusalFixedInterval, 999);
  assert.equal(state.answerOrRefusalIntervalMin, 900);
  assert.equal(state.answerOrRefusalIntervalMax, 900);
  assert.equal(state.answerOrRefusalRandomChanceMinPercent, 14);
  assert.equal(state.answerOrRefusalRandomChanceMaxPercent, 34);
  const zeroChance = GeoSettings.normalizeAnswerOrRefusalSettings({ answerOrRefusalRandomChanceMinPercent: 0, answerOrRefusalRandomChanceMaxPercent: 0 });
  assert.deepEqual([zeroChance.answerOrRefusalRandomChanceMinPercent, zeroChance.answerOrRefusalRandomChanceMaxPercent], [0, 0]);
});
console.log(`Проверки частоты «Ответ или отказ»: ${checks.length}/${checks.length} пройдено.`);
