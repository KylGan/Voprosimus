/* Комплексные проверки механики «Секретные задания». */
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
  "js/match-analytics.js", "js/settings.js", "js/secret-assignments.js", "js/game.js"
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
function buildEngine(overrides) {
  const state = Object.assign({
    rounds: 10, durationMode: "rounds", targetScore: 20, roundDurationSec: 15,
    enabledCategories: ["mathematics", "physics"], difficulty: ["easy", "medium"], sequenceVariants: ["2", "3", "4"],
    specialQuestionsEnabled: false, specialDifficulty: ["hard"], specialCategoryMode: "match", specialCategories: [],
    specialFrequencyMode: "fixed", specialFixedInterval: 3, specialIntervalMin: 2, specialIntervalMax: 3,
    specialTimeMode: "fixed", specialFixedDurationSec: 10, specialTimeMinSec: 10, specialTimeMaxSec: 10,
    riskEnabled: false, riskFrequencyMode: "fixed", riskFrequency: 1,
    riskChoiceTimeMode: "fixed", riskChoiceDurationSec: 5,
    answerOrRefusalEnabled: false, answerOrRefusalFrequencyMode: "fixed", answerOrRefusalFixedInterval: 1,
    topicSelectionEnabled: false, topicSelectionCategoryMode: "selected", topicSelectionDifficultyMode: "selected",
    topicSelectionSingleChooser: false, topicSelectionFrequencyMode: "fixed", topicSelectionFixedInterval: 1,
    topicSelectionIntervalMin: 2, topicSelectionIntervalMax: 7,
    secretAssignmentsEnabled: true, secretAssignmentsShowTasksToOpponent: false, secretAssignmentsShowSelectionToOpponent: false,
    winStreakEnabled: true, autoNextRound: false
  }, overrides || {});
  const stats = new GeoStats.StatisticsManager();
  const questions = new GeoQuestions.QuestionGenerator(QuestionCategoryRegistry);
  const timer = new MockTimer();
  const controls = {
    active: false, topicActive: false, missionActive: false, missionPlayer: null,
    setRoundInputActive(value) { this.active = Boolean(value); },
    setTopicSelectionActive(value) { this.topicActive = Boolean(value); },
    setSecretAssignmentActive(value, player) { this.missionActive = Boolean(value); this.missionPlayer = player || null; }
  };
  const seen = { missionStates: [], roundStarts: [] };
  const engine = new GeoGame.GameEngine({
    settings: { state }, stats, questions, timer, controls, audio, riskRandom: () => 0,
    ui: {
      onSecretAssignmentState(match, round) {
        seen.missionStates.push({ activePlayer: match.secretAssignments.activePlayer, phase: round.phase });
      },
      onRoundStart(match, round) { seen.roundStarts.push({ phase: round.phase, type: round.roundType }); }
    }
  });
  return { engine, state, stats, questions, timer, controls, seen };
}
function assignmentState(task, extras) {
  return Object.assign({
    enabled: true, phase: "active", options: [task], selectedIds: { p1: task.id, p2: null },
    progress: { p1: 0, p2: 0 }, completed: { p1: false, p2: false }, correctStreak: { p1: 0, p2: 0 }
  }, extras || {});
}
function round(overrides) {
  return Object.assign({
    roundType: "normal",
    question: { categoryId: "mathematics", difficulty: "easy" },
    p1: { status: "answered", isCorrect: true, responseTimeMs: 100 },
    p2: { status: "answered", isCorrect: false, responseTimeMs: 250 },
    confidenceSelection: { enabled: true, choices: { p1: "confident", p2: "cautious" }, autoSelected: { p1: false, p2: false } }
  }, overrides || {});
}

check("генератор всегда возвращает ровно пять уникальных вариантов даже в короткой/минимальной конфигурации", () => {
  const opts = GeoSecretAssignments.generateOptions({ durationMode: "rounds", rounds: 1 }, { estimatedRounds: 1, categories: [], difficulties: [] }, () => 0);
  assert.equal(opts.length, 5);
  assert.equal(new Set(opts.map(item => item.id)).size, 5);
  assert.ok(opts.some(item => item.type === "answer_questions"));
  assert.ok(opts.some(item => item.type === "win_rounds"));
});

check("генератор поддерживает фиксированное количество вариантов от одного до пяти", () => {
  for (let count = 1; count <= 5; count++) {
    const opts = GeoSecretAssignments.generateOptions({ durationMode: "rounds", rounds: 10, secretAssignmentsOptionCount: count }, {
      estimatedRounds: 10, categories: [{ id: "mathematics", name: "Математика" }], difficulties: [{ id: "easy" }]
    }, () => 0.37);
    assert.equal(opts.length, count);
    assert.equal(new Set(opts.map(item => item.id)).size, count);
  }
});

check("случайный режим количества вариантов выбирает целое значение из заданного диапазона один раз на матч", () => {
  const x = buildEngine({ secretAssignmentsOptionsMode: "random", secretAssignmentsOptionsMin: 2, secretAssignmentsOptionsMax: 4 });
  x.engine.startMatch();
  assert.equal(x.engine.roundState.phase, "secret-assignment-selection");
  assert.equal(x.engine.matchState.secretAssignments.options.length, 2);
  assert.equal(x.engine.matchState.secretAssignments.optionCount, 2);
});

check("фиксированный режим количества вариантов соблюдает заданное значение", () => {
  const x = buildEngine({ secretAssignmentsOptionsMode: "fixed", secretAssignmentsOptionsCount: 3 });
  x.engine.startMatch();
  assert.equal(x.engine.matchState.secretAssignments.options.length, 3);
  assert.equal(x.engine.matchState.secretAssignments.optionCount, 3);
});

check("список учитывает только переданные категории и выбранные сложности", () => {
  const opts = GeoSecretAssignments.generateOptions({ durationMode: "rounds", rounds: 12 }, {
    estimatedRounds: 12,
    categories: [{ id: "mathematics", name: "Математика" }],
    difficulties: [{ id: "easy" }, { id: "sequence" }]
  }, () => 0);
  assert.equal(opts.length, 5);
  const categoryTasks = opts.filter(item => item.type === "category_answers");
  const difficultyTasks = opts.filter(item => item.type === "difficulty_answers");
  assert.ok(categoryTasks.every(item => item.categoryId === "mathematics"));
  assert.ok(difficultyTasks.every(item => ["easy", "sequence"].includes(item.difficulty)));
  assert.ok(opts.every(item => item.target >= 1 && item.target <= 12));
});

check("специальные задания появляются только при включённых соответствующих механиках", () => {
  const context = { estimatedRounds: 20, estimatedNormalRounds: 16, expectedSpecialRounds: 4,
    categories: [{ id: "mathematics", name: "Математика" }], difficulties: [{ id: "easy" }] };
  const off = GeoSecretAssignments.generateOptions({ durationMode: "rounds", rounds: 20, winStreakEnabled: false }, context, () => 0);
  assert.ok(!off.some(item => ["confident_risk", "refusals", "special_answers", "maximum_streak_bonus"].includes(item.type)));
  const on = GeoSecretAssignments.generateOptions({
    durationMode: "rounds", rounds: 20, winStreakEnabled: true,
    riskEnabled: true, riskFrequencyMode: "fixed", riskFrequency: 1,
    answerOrRefusalEnabled: true, answerOrRefusalFrequencyMode: "fixed", answerOrRefusalFixedInterval: 1,
    specialQuestionsEnabled: true, specialFrequencyMode: "fixed", specialFixedInterval: 3
  }, { estimatedRounds: 20, estimatedNormalRounds: 16, expectedSpecialRounds: 4, categories: [], difficulties: [] }, () => 0);
  assert.ok(on.some(item => item.type === "confident_risk"));
  assert.ok(on.some(item => item.type === "refusals"));
  assert.ok(on.some(item => item.type === "special_answers"));
  assert.ok(on.some(item => item.type === "maximum_streak_bonus"));
});

check("редкие случайные механики и пустой пул контрольных вопросов не создают практически недостижимые цели", () => {
  const ctx = { estimatedRounds: 10, estimatedNormalRounds: 8, expectedSpecialRounds: 0,
    specialPoolAvailable: 0, categories: [], difficulties: [] };
  const opts = GeoSecretAssignments.generateOptions({
    durationMode: "rounds", rounds: 10, winStreakEnabled: true,
    riskEnabled: true, riskFrequencyMode: "random", riskRandomChanceMinPercent: 1, riskRandomChanceMaxPercent: 1,
    answerOrRefusalEnabled: true, answerOrRefusalFrequencyMode: "random", answerOrRefusalRandomChanceMinPercent: 0, answerOrRefusalRandomChanceMaxPercent: 0,
    specialQuestionsEnabled: true, specialFrequencyMode: "random", specialRandomChanceMinPercent: 0, specialRandomChanceMaxPercent: 0
  }, ctx, () => 0);
  assert.ok(!opts.some(item => ["confident_risk", "refusals", "special_answers"].includes(item.type)));
  const viable = GeoSecretAssignments.generateOptions({
    durationMode: "rounds", rounds: 20, winStreakEnabled: true,
    riskEnabled: true, riskFrequencyMode: "random", riskRandomChanceMinPercent: 50, riskRandomChanceMaxPercent: 80,
    answerOrRefusalEnabled: true, answerOrRefusalFrequencyMode: "fixed", answerOrRefusalFixedInterval: 3,
    specialQuestionsEnabled: true, specialFrequencyMode: "fixed", specialFixedInterval: 3
  }, { estimatedRounds: 20, estimatedNormalRounds: 16, expectedSpecialRounds: 4, specialPoolAvailable: 10,
    categories: [], difficulties: [] }, () => 0);
  assert.ok(viable.some(item => item.type === "confident_risk"));
  assert.ok(viable.some(item => item.type === "refusals"));
  assert.ok(viable.some(item => item.type === "special_answers"));
});

check("задача максимального бонуса серии исключается при выключенной серии или недостаточном числе раундов", () => {
  const base = { durationMode: "rounds", rounds: 4, winStreakEnabled: true };
  const context = { estimatedRounds: 4, estimatedNormalRounds: 4,
    categories: [{ id: "mathematics", name: "Математика" }], difficulties: [{ id: "easy" }] };
  assert.ok(!GeoSecretAssignments.generateOptions(base, context, () => 0).some(item => item.type === "maximum_streak_bonus"));
  assert.ok(!GeoSecretAssignments.generateOptions({ ...base, rounds: 10, durationMode: "rounds", winStreakEnabled: false },
    { ...context, estimatedRounds: 10, estimatedNormalRounds: 10 }, () => 0).some(item => item.type === "maximum_streak_bonus"));
});

check("личный временной режим корректно переводится в оценку количества целей", () => {
  assert.equal(GeoSecretAssignments.estimateRoundCount({ durationMode: "time", timeLimitFixedSec: 90 }, 90), 9);
  assert.equal(GeoSecretAssignments.estimateRoundCount({ durationMode: "time" }, 3600), 24);
  assert.equal(GeoSecretAssignments.estimateRoundCount({ durationMode: "score", targetScore: 30 }), 20);
});

check("категория и сложность учитывают любой подтверждённый ответ, в том числе неправильный", () => {
  const categoryTask = { id: "c", type: "category_answers", target: 1, categoryId: "mathematics" };
  const a = assignmentState(categoryTask);
  GeoSecretAssignments.recordRound(a, round({ p1: { status: "answered", isCorrect: false, responseTimeMs: 200 } }), {}, 10);
  assert.equal(a.completed.p1, true);
  const difficultyTask = { id: "d", type: "difficulty_answers", target: 1, difficulty: "easy" };
  const b = assignmentState(difficultyTask);
  GeoSecretAssignments.recordRound(b, round({ p1: { status: "answered", isCorrect: false, responseTimeMs: 200 } }), {}, 10);
  assert.equal(b.completed.p1, true);
});

check("право на риск засчитывает только ручной выбор «Уверенно»", () => {
  const task = { id: "risk", type: "confident_risk", target: 1 };
  const manual = assignmentState(task);
  GeoSecretAssignments.recordRound(manual, round(), {}, 10);
  assert.equal(manual.completed.p1, true);
  const automatic = assignmentState(task);
  GeoSecretAssignments.recordRound(automatic, round({ confidenceSelection: {
    enabled: true, choices: { p1: "confident", p2: "cautious" }, autoSelected: { p1: true, p2: false }
  } }), {}, 10);
  assert.equal(automatic.completed.p1, false);
});

check("быстрый ответ сравнивается только при двух подтверждённых ответах и с учётом порога 10 мс", () => {
  const task = { id: "fast", type: "faster_answers", target: 1 };
  const fast = assignmentState(task);
  GeoSecretAssignments.recordRound(fast, round({ p1: { status: "answered", responseTimeMs: 100 }, p2: { status: "answered", responseTimeMs: 150 } }), {}, 10);
  assert.equal(fast.completed.p1, true);
  const simultaneous = assignmentState(task);
  GeoSecretAssignments.recordRound(simultaneous, round({ p1: { status: "answered", responseTimeMs: 100 }, p2: { status: "answered", responseTimeMs: 110 } }), {}, 10);
  assert.equal(simultaneous.completed.p1, false);
  const timeout = assignmentState(task);
  GeoSecretAssignments.recordRound(timeout, round({ p2: { status: "timeout" } }), {}, 10);
  assert.equal(timeout.completed.p1, false);
});

check("максимальный бонус серии, ручной отказ и ответ на контрольный вопрос учитываются независимо", () => {
  const streak = assignmentState({ id: "st", type: "maximum_streak_bonus", target: 1 });
  GeoSecretAssignments.recordRound(streak, round(), { p1StreakBonus: 2 }, 10);
  assert.equal(streak.completed.p1, true);
  const refusal = assignmentState({ id: "skip", type: "refusals", target: 1 });
  GeoSecretAssignments.recordRound(refusal, round({ p1: { status: "skipped" } }), {}, 10);
  assert.equal(refusal.completed.p1, true);
  const special = assignmentState({ id: "special", type: "special_answers", target: 1 });
  GeoSecretAssignments.recordRound(special, round({ roundType: "special" }), {}, 10);
  assert.equal(special.completed.p1, true);
});

check("универсальные цели фиксируют подтверждённый ответ, победу раунда и серию правильных ответов", () => {
  const answered = assignmentState({ id: "ans", type: "answer_questions", target: 1 });
  GeoSecretAssignments.recordRound(answered, round({ p1: { status: "answered", isCorrect: false } }), {}, 10);
  assert.equal(answered.completed.p1, true);
  const won = assignmentState({ id: "win", type: "win_rounds", target: 1 });
  GeoSecretAssignments.recordRound(won, round(), { roundOutcome: "p1_win" }, 10);
  assert.equal(won.completed.p1, true);
  const streak = assignmentState({ id: "streak", type: "correct_streak", target: 2 });
  GeoSecretAssignments.recordRound(streak, round(), {}, 10);
  assert.equal(streak.progress.p1, 1);
  GeoSecretAssignments.recordRound(streak, round({ p1: { status: "answered", isCorrect: false } }), {}, 10);
  assert.equal(streak.correctStreak.p1, 0);
  assert.equal(streak.progress.p1, 0);
  GeoSecretAssignments.recordRound(streak, round(), {}, 10);
  GeoSecretAssignments.recordRound(streak, round(), {}, 10);
  assert.equal(streak.completed.p1, true);
});

check("вероятность появления секретных заданий 0% не запускает экран выбора", () => {
  const x = buildEngine({ secretAssignmentsRandomChanceEnabled: true,
    secretAssignmentsRandomChanceMinPercent: 0, secretAssignmentsRandomChanceMaxPercent: 0 });
  x.engine.startMatch();
  assert.equal(x.engine.matchState.secretAssignmentsAppearanceDecision.randomChancePercent, 0);
  assert.equal(x.engine.matchState.secretAssignmentsAppearanceDecision.selected, false);
  assert.notEqual(x.engine.roundState.phase, "secret-assignment-selection");
  assert.equal(x.engine.roundState.phase, "playing");
});

check("секретные задания учитывают результат случайного включения серии побед", () => {
  const x = buildEngine({ secretAssignmentsEnabled: true,
    winStreakEnabled: true, winStreakRandomChanceMinPercent: 0, winStreakRandomChanceMaxPercent: 0,
    secretAssignmentsIncludeCategories: false, secretAssignmentsIncludeDifficulties: false,
    secretAssignmentsIncludeMechanics: true, secretAssignmentsIncludeUniversal: true });
  x.engine.startMatch();
  assert.equal(x.engine.matchState.winStreakEnabled, false);
  assert.ok(!x.engine.matchState.secretAssignments.options.some(item => item.type === "maximum_streak_bonus"));
});

check("случайный выбор групп секретных заданий допускает одну группу и исключает остальные", () => {
  const x = buildEngine({ secretAssignmentsRandomizeCategories: true,
    secretAssignmentsIncludeCategories: true, secretAssignmentsIncludeDifficulties: true,
    secretAssignmentsIncludeMechanics: true, secretAssignmentsIncludeUniversal: true });
  x.engine._chooseRandomNonEmptySubset = function () { return ["universal"]; };
  x.engine.startMatch();
  assert.deepEqual(x.engine.matchState.secretAssignmentsSelectedCategories, ["universal"]);
  const allowedTypes = ["faster_answers", "correct_answers", "correct_streak", "answer_questions", "win_rounds"];
  assert.ok(x.engine.matchState.secretAssignments.options.every(item => allowedTypes.includes(item.type)));
});

check("случайный таймер секретных заданий запускается для каждого игрока и автоматически фиксирует выбор", () => {
  const x = buildEngine({ secretAssignmentsTimerEnabled: true, secretAssignmentsTimeMode: "random",
    secretAssignmentsTimeMinSec: 7, secretAssignmentsTimeMaxSec: 12 });
  x.engine.startMatch();
  assert.equal(x.engine.roundState.phase, "secret-assignment-selection");
  assert.equal(x.engine.matchState.secretAssignments.activeTurnDurationSec, 7);
  assert.equal(x.timer.durationMs, 7000);
  assert.equal(x.engine.confirmSecretAssignment(1, 0), true);
  assert.equal(x.engine.matchState.secretAssignments.activePlayer, 2);
  assert.equal(x.engine.matchState.secretAssignments.activeTurnDurationSec, 7);
  assert.equal(x.timer.durationMs, 7000);
  x.engine._handleSecretAssignmentSelectionTimeout();
  assert.equal(x.engine.matchState.secretAssignments.autoSelected.p2, true);
  assert.equal(x.engine.matchState.secretAssignments.phase, "active");
  assert.equal(x.engine.roundState.phase, "playing");
});

check("вероятности серий побед и поражений выбираются раздельно один раз на матч", () => {
  const x = buildEngine({ secretAssignmentsEnabled: false,
    winStreakEnabled: true, winStreakRandomChanceMinPercent: 0, winStreakRandomChanceMaxPercent: 0,
    lossStreakEnabled: true, lossStreakRandomChanceMinPercent: 100, lossStreakRandomChanceMaxPercent: 100 });
  x.engine.startMatch();
  assert.equal(x.engine.matchState.winStreakAppearanceDecision.randomChancePercent, 0);
  assert.equal(x.engine.matchState.winStreakAppearanceDecision.selected, false);
  assert.equal(x.engine.matchState.lossStreakAppearanceDecision.randomChancePercent, 100);
  assert.equal(x.engine.matchState.lossStreakAppearanceDecision.selected, true);
  assert.equal(x.engine.matchState.winStreakEnabled, false);
  assert.equal(x.engine.matchState.lossStreakEnabled, true);
});

check("состояние выбора на первом игроке переключается на второго и только затем запускает вопрос", () => {
  const x = buildEngine();
  x.engine.startMatch();
  assert.equal(x.engine.roundState.phase, "secret-assignment-selection");
  assert.equal(x.timer.isRunning, false);
  assert.equal(x.engine.matchState.secretAssignments.options.length, 5);
  assert.equal(x.engine.matchState.secretAssignments.activePlayer, 1);
  assert.equal(x.controls.missionActive, true);
  assert.equal(x.controls.missionPlayer, 1);
  const firstId = x.engine.matchState.secretAssignments.options[0].id;
  assert.equal(x.engine.confirmSecretAssignment(1, 0), true);
  assert.equal(x.engine.matchState.secretAssignments.selectedIds.p1, firstId);
  assert.equal(x.engine.matchState.secretAssignments.activePlayer, 2);
  assert.equal(x.timer.isRunning, false);
  assert.equal(x.engine.confirmSecretAssignment(1, 1), false, "первый игрок не может подтвердить второй раз");
  assert.equal(x.engine.confirmSecretAssignment(2, 1), true);
  assert.equal(x.engine.matchState.secretAssignments.phase, "active");
  assert.equal(x.engine.roundState.phase, "playing");
  assert.equal(x.timer.isRunning, true);
  assert.equal(x.engine.matchState.secretAssignments.selectedIds.p2, x.engine.matchState.secretAssignments.options[1].id);
});

check("новая игра получает новый набор/токен секретных заданий", () => {
  const x = buildEngine();
  x.engine.startMatch();
  const oldToken = x.engine.matchState.secretAssignments.token;
  x.engine.abortMatch();
  x.engine.startMatch();
  assert.equal(x.engine.roundState.phase, "secret-assignment-selection");
  assert.notEqual(x.engine.matchState.secretAssignments.token, oldToken);
  assert.equal(x.engine.matchState.secretAssignments.selectedIds.p1, null);
  assert.equal(x.engine.matchState.secretAssignments.selectedIds.p2, null);
});

check("фильтрация для онлайн-игроков скрывает чужое задание, прогресс и курсор", () => {
  const source = {
    enabled: true, phase: "choosing", activePlayer: 2, cursorIndex: 3,
    showTasksToOpponent: false, showSelectionToOpponent: false,
    options: [{ id: "one" }, { id: "two" }, { id: "three" }, { id: "four" }, { id: "five" }],
    selectedIds: { p1: "one", p2: null }, progress: { p1: 2, p2: 1 },
    completed: { p1: false, p2: false }, correctStreak: { p1: 1, p2: 0 }
  };
  const p1View = GeoSecretAssignments.filterForViewer(source, 1);
  assert.equal(p1View.options.length, 0);
  assert.equal(p1View.optionsHidden, true);
  assert.equal(p1View.cursorIndex, 0);
  assert.equal(p1View.selectedIds.p1, "one");
  assert.equal(Object.prototype.hasOwnProperty.call(p1View.selectedIds, "p2"), false);
  assert.equal(Object.prototype.hasOwnProperty.call(p1View.progress, "p2"), false);
  const p2View = GeoSecretAssignments.filterForViewer(source, 2);
  assert.equal(p2View.options.length, 5);
  assert.equal(p2View.optionsHidden, false);
  assert.equal(p2View.selectedIds.p2, null);
  assert.equal(Object.prototype.hasOwnProperty.call(p2View.selectedIds, "p1"), false);
});

check("показ списка не раскрывает выбор, а показ выбора раскрывает только ID цели без прогресса", () => {
  const source = {
    enabled: true, phase: "choosing", activePlayer: 2, cursorIndex: 2,
    showTasksToOpponent: true, showSelectionToOpponent: false,
    options: [{ id: "one" }, { id: "two" }, { id: "three" }, { id: "four" }, { id: "five" }],
    selectedIds: { p1: "one", p2: null }, progress: { p1: 3, p2: 0 },
    completed: { p1: true, p2: false }, correctStreak: { p1: 3, p2: 0 }
  };
  const hidden = GeoSecretAssignments.filterForViewer(source, 2);
  assert.equal(hidden.options.length, 5);
  assert.equal(Object.prototype.hasOwnProperty.call(hidden.selectedIds, "p1"), false);
  const visible = GeoSecretAssignments.filterForViewer(Object.assign({}, source, { showSelectionToOpponent: true }), 2);
  assert.equal(visible.selectedIds.p1, "one");
  assert.equal(Object.prototype.hasOwnProperty.call(visible.progress, "p1"), false);
  assert.equal(Object.prototype.hasOwnProperty.call(visible.completed, "p1"), false);
});

check("настройки видимости хранятся и зависимая галочка не включается без показа списка", () => {
  const defaults = new GeoSettings.SettingsManager().state;
  assert.equal(defaults.secretAssignmentsEnabled, false);
  assert.equal(defaults.secretAssignmentsShowTasksToOpponent, false);
  assert.equal(defaults.secretAssignmentsShowSelectionToOpponent, false);
  const normalized = new GeoSettings.SettingsManager();
  normalized.update({ secretAssignmentsEnabled: true, secretAssignmentsShowTasksToOpponent: false, secretAssignmentsShowSelectionToOpponent: true });
  assert.equal(normalized.state.secretAssignmentsEnabled, true);
  assert.equal(normalized.state.secretAssignmentsShowSelectionToOpponent, false);
});

check("итоговый экран получает обе цели и фактический прогресс", () => {
  const task1 = { id: "a", type: "correct_answers", target: 2, title: "Правильно ответить на 2 вопроса", description: "d" };
  const task2 = { id: "b", type: "faster_answers", target: 1, title: "Ответить быстрее соперника 1 раз", description: "e" };
  const summary = GeoSecretAssignments.buildFinalSummary({ enabled: true, options: [task1, task2],
    selectedIds: { p1: "a", p2: "b" }, progress: { p1: 1, p2: 1 }, completed: { p1: false, p2: true } });
  assert.equal(summary.p1.title, task1.title);
  assert.equal(summary.p1.progress, 1);
  assert.equal(summary.p1.completed, false);
  assert.equal(summary.p2.title, task2.title);
  assert.equal(summary.p2.completed, true);
});

check("интерфейс и сетевой протокол подключены, правила содержат краткое и детальное описание обеих механик", () => {
  const app = fs.readFileSync(path.join(root, "js/app.js"), "utf8");
  const controls = fs.readFileSync(path.join(root, "js/controls.js"), "utf8");
  const game = fs.readFileSync(path.join(root, "js/game.js"), "utf8");
  const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
  assert.match(app, /sendCommand\("MISSION_MOVE"/);
  assert.match(app, /sendCommand\("MISSION_CONFIRM"/);
  assert.match(app, /command === "MISSION_MOVE"/);
  assert.match(app, /command === "MISSION_CONFIRM"/);
  assert.match(app, /filterForViewer/);
  assert.match(game, /onSecretAssignmentState/);
  assert.match(game, /recordRound\(this\.matchState\.secretAssignments/);
  assert.match(controls, /secretAssignmentMode && this\.secretAssignmentPlayer/);
  ["chk-secret-assignments-enabled", "chk-secret-assignments-show-tasks", "chk-secret-assignments-show-selection",
    "screen-secret-assignment-selection", "final-secret-assignments", "Секретные задания", "заданного в настройках количества предложенных вариантов", "Количество доступных заданий", "Фиксированное", "Случайное", "1–180 секунд"]
    .forEach(text => assert.ok(html.includes(text), "Отсутствует в интерфейсе/правилах: " + text));
  assert.ok(html.indexOf("<span class=\"rules-number\">17</span> Секретные задания и итог") < html.indexOf("<span class=\"rules-number\">18</span> Важные общие принципы"));
  const css = fs.readFileSync(path.join(root, "css/style.css"), "utf8");
  assert.match(css, /body:has\(#screen-secret-assignment-selection\.active\) \.app-shell\s*\{[^}]*position:\s*fixed/s);
  assert.match(css, /#screen-secret-assignment-selection \.secret-assignment-list\s*\{[^}]*overflow:\s*hidden/s);
  assert.match(css, /grid-template-rows:\s*repeat\(var\(--secret-assignment-option-count,\s*5\),\s*minmax\(0,\s*1fr\)\)/);
  assert.match(app, /style\.setProperty\("--secret-assignment-option-count", String\(Math\.max\(1, options\.length\)\)\)/);
});

global.setTimeout = nativeSetTimeout;
global.clearTimeout = nativeClearTimeout;
check("настройки количества заданий нормализуются и сохраняются", () => {
  const manager = new GeoSettings.SettingsManager();
  manager.update({ secretAssignmentsOptionsMode: "random", secretAssignmentsOptionsMin: 2, secretAssignmentsOptionsMax: 4 });
  assert.equal(manager.state.secretAssignmentsOptionsMode, "random");
  assert.equal(manager.state.secretAssignmentsOptionsMin, 2);
  assert.equal(manager.state.secretAssignmentsOptionsMax, 4);
  manager.update({ secretAssignmentsOptionsMin: 5, secretAssignmentsOptionsMax: 2 });
  assert.equal(manager.state.secretAssignmentsOptionsMax, 5);
  manager.update({ secretAssignmentsOptionsMode: "fixed", secretAssignmentsOptionsCount: 1 });
  assert.equal(manager.state.secretAssignmentsOptionsCount, 1);
});

console.log("Вопросимус — проверки секретных заданий");
console.log(JSON.stringify({ passed: true, totalChecks: checks.length, checks }, null, 2));
