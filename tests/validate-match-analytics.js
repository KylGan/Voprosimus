/* Автотесты послематчевой аналитики. Запуск: node tests/validate-match-analytics.js */
"use strict";
const assert = require("node:assert/strict");
global.window = global;
const memoryStorage = new Map();
global.localStorage = {
  getItem(key) { return memoryStorage.has(key) ? memoryStorage.get(key) : null; },
  setItem(key, value) { memoryStorage.set(key, String(value)); },
  removeItem(key) { memoryStorage.delete(key); }
};
require("../js/statistics.js");
require("../js/match-analytics.js");

const checks = [];
function check(name, fn) { fn(); checks.push(name); }
function ans(correct, ms) {
  return { status: ms == null ? "timeout" : "answered", selectedAnswer: correct ? "Верный вариант" : "Неверный вариант", isCorrect: Boolean(correct), responseTimeMs: ms };
}
function round(id, type, category, difficulty, p1, p2, p1Delta, p2Delta, extra) {
  return Object.assign({
    roundId: id, roundNumber: Number(id.slice(1)), questionId: "q_" + id,
    roundType: type, categoryId: category, categoryName: category,
    difficulty, questionText: "Вопрос " + id, correctAnswer: "Верный вариант",
    p1, p2, p1Delta, p2Delta,
    p1ScoreAfter: 0, p2ScoreAfter: 0,
    simultaneous: false, fasterPlayer: null,
    p1Streak: null, p2Streak: null
  }, extra || {});
}
const history = [
  round("r1", "normal", "math", "easy", ans(true, 100), ans(true, 120), 2, 0, {
    p1ScoreAfter: 2, p2ScoreAfter: 0, fasterPlayer: "p1", responseTimeDifferenceMs: 20,
    p1Streak: { before: 2, after: 3, bonus: 1, reached: true, compensated: false },
    p2Streak: { before: 1, after: 1, bonus: 0, reached: false, compensated: false }
  }),
  round("r2", "normal", "math", "medium", ans(false, 300), ans(true, 500), -0.5, 2, {
    p1ScoreAfter: 1.5, p2ScoreAfter: 2, fasterPlayer: null,
    p1Streak: { before: 3, after: 0, bonus: 0, reached: false, compensated: true, compensationPoints: 0.5 },
    p2Streak: { before: 2, after: 3, bonus: 1, reached: true, compensated: false }
  }),
  round("r3", "normal", "physics", "hard", ans(true, 200), ans(true, 210), 0.5, 0.5, {
    p1ScoreAfter: 2, p2ScoreAfter: 2.5, simultaneous: true, responseTimeDifferenceMs: 10,
    p1Streak: { before: 0, after: 0, bonus: 0, reached: false, compensated: false },
    p2Streak: { before: 3, after: 3, bonus: 0, reached: false, compensated: false }
  }),
  round("r4", "special", "biology", "hard", ans(true, 1000), ans(false, null), 10, -5, {
    p1ScoreAfter: 12, p2ScoreAfter: -2.5, specialOutcome: "p1_solo"
  }),
  round("r5", "special", "chemistry", "hard", ans(true, 1500), ans(true, 1510), 5, 5, {
    p1ScoreAfter: 17, p2ScoreAfter: 2.5, simultaneous: true, responseTimeDifferenceMs: 10, specialOutcome: "simultaneous"
  }),
  round("r6", "special", "history", "hard", ans(true, 2010), ans(true, 2000), 3, 7, {
    p1ScoreAfter: 20, p2ScoreAfter: 9.5, fasterPlayer: "p2", responseTimeDifferenceMs: 10.1, specialOutcome: "both_correct"
  }),
  round("r7", "normal", "logic", "easy", ans(false, 400), ans(false, 500), -1, -1, {
    p1ScoreAfter: 19, p2ScoreAfter: 8.5,
    p1Streak: { before: 0, after: 0, bonus: 0, reached: false, compensated: false },
    p2Streak: { before: 3, after: 0, bonus: 0, reached: false, compensated: false }
  })
];
const analytics = GeoMatchAnalytics.build(history, { durationMs: 123456 });

check("Общая точность включает обычные и контрольные вопросы", () => {
  assert.equal(analytics.players.p1.overall.questions, 7);
  assert.equal(analytics.players.p1.overall.correct, 5);
  assert.equal(analytics.players.p1.overall.wrong, 2);
  assert.equal(analytics.players.p1.overall.skipped, 0);
  assert.equal(analytics.players.p1.overall.accuracyPercent, (5 / 7) * 100);
});
check("Пропуски учитываются в знаменателе, но не в среднем времени", () => {
  assert.equal(analytics.players.p2.overall.questions, 7);
  assert.equal(analytics.players.p2.overall.skipped, 1);
  assert.equal(analytics.players.p2.overall.answered, 6);
  assert.equal(analytics.players.p2.overall.averageTimeMs, 4840 / 6);
});
check("Среднее время включает правильные и неправильные ответы", () => {
  assert.equal(analytics.players.p1.overall.averageTimeMs, 5510 / 7);
  assert.equal(analytics.players.p1.overall.averageCorrectTimeMs, (100 + 200 + 1000 + 1500 + 2010) / 5);
  assert.equal(analytics.players.p1.overall.averageWrongTimeMs, (300 + 400) / 2);
});
check("Контрольные вопросы входят в статистику категории и высокой сложности", () => {
  const biology = analytics.players.p1.categories.find(item => item.id === "biology");
  assert.equal(biology.questions, 1);
  assert.equal(biology.correct, 1);
  assert.equal(analytics.players.p1.difficulties.hard.questions, 4);
  assert.equal(analytics.difficultyBreakdown.hard.special.p1.questions, 3);
  assert.equal(analytics.difficultyBreakdown.hard.normal.p1.questions, 1);
});
check("Быстрые победы учитываются только между двумя правильными ответами", () => {
  assert.deepEqual(analytics.players.p1.fastWins, { normal: 1, special: 0, math: 0, total: 1 });
  assert.deepEqual(analytics.players.p2.fastWins, { normal: 0, special: 1, math: 0, total: 1 });
});
check("Разница 10 мс включительно учитывается как одновременный правильный ответ", () => {
  assert.equal(analytics.speed.simultaneous.normal, 1);
  assert.equal(analytics.speed.simultaneous.special, 1);
  assert.equal(analytics.speed.simultaneous.total, 2);
});
check("Серии рассчитываются по зафиксированным переходам, контрольные не влияют", () => {
  assert.equal(analytics.players.p1.streaks.max, 3);
  assert.equal(analytics.players.p2.streaks.max, 3);
  assert.equal(analytics.players.p1.streaks.reached, 1);
  assert.equal(analytics.players.p2.streaks.reached, 1);
  assert.equal(analytics.players.p1.streaks.bonusAwards, 1);
  assert.equal(analytics.players.p2.streaks.bonusPoints, 1);
});
check("Компенсация штрафа учитывается как сэкономленные 0,5 очка", () => {
  assert.equal(analytics.players.p1.streaks.compensatedPenalties, 1);
  assert.equal(analytics.players.p1.streaks.compensatedPointsSaved, 0.5);
});
check("Отдельная статистика контрольных вопросов правильно считает награды и штрафы", () => {
  const p1 = analytics.players.p1.special;
  const p2 = analytics.players.p2.special;
  assert.equal(p1.played, 3);
  assert.equal(p1.correct, 3);
  assert.equal(p1.reward10, 1);
  assert.equal(p1.reward5, 1);
  assert.equal(p1.reward3, 1);
  assert.equal(p2.skipped, 1);
  assert.equal(p2.penalty5, 1);
  assert.equal(p2.reward7, 1);
  assert.equal(p2.netPoints, 7);
  assert.equal(analytics.special.soloWins.p1, 1);
  assert.equal(analytics.special.bothCorrect, 2);
  assert.equal(analytics.special.simultaneous, 1);
});
check("График содержит нулевую точку и точку после каждого события с дробными очками", () => {
  assert.equal(analytics.scoreTimeline.length, history.length + 1);
  assert.deepEqual([analytics.scoreTimeline[0].p1Score, analytics.scoreTimeline[0].p2Score], [0, 0]);
  assert.deepEqual(analytics.finalJournalScore, { p1: 19, p2: 8.5 });
  assert.equal(analytics.scoreTimeline[3].p1Score, 2);
  assert.equal(analytics.scoreTimeline[3].p2Score, 2.5);
});
check("Нулевой журнал не создаёт NaN, Infinity и проценты вместо отсутствующих значений", () => {
  const empty = GeoMatchAnalytics.build([]);
  assert.equal(empty.players.p1.overall.accuracyPercent, null);
  assert.equal(empty.players.p1.overall.averageTimeMs, null);
  assert.equal(empty.scoreTimeline.length, 1);
});
check("Журнал раундов блокирует повторную запись одного ID", () => {
  const manager = new GeoStats.StatisticsManager();
  const entry = { roundId: "same", questionId: "q", roundType: "normal" };
  assert.equal(manager.recordRoundHistoryEntry(entry), true);
  assert.equal(manager.recordRoundHistoryEntry(entry), false);
  assert.equal(manager.currentMatch.roundHistory.length, 1);
});
check("менеджер статистики хранит журнал только текущего матча и не предоставляет архив матчей", () => {
  const manager = new GeoStats.StatisticsManager();
  assert.equal(Array.isArray(manager.currentMatch.roundHistory), true);
  assert.equal("saveCompletedMatch" in manager, false);
  assert.equal("getArchivedMatch" in manager, false);
  assert.equal("getArchivedMatches" in manager, false);
});

console.log("Вопросимус — автоматические тесты послематчевой аналитики");
console.log(JSON.stringify({ passed: true, totalChecks: checks.length, checks }, null, 2));
