"use strict";
const assert = require("node:assert/strict");
global.window = global;
global.localStorage = { getItem() { return null; }, setItem() {} };
global.document = {
  documentElement: { setAttribute() {} },
  body: { classList: { add() {}, remove() {} } }
};
require("../js/settings.js");
require("../js/secret-assignments.js");
const G = global.GeoSecretAssignments;
const SettingsManager = global.GeoSettings.SettingsManager;
let checks = 0;
function check(name, fn) { fn(); checks++; }

const flags = [
  "secretAssignmentsIncludeCategories",
  "secretAssignmentsIncludeDifficulties",
  "secretAssignmentsIncludeMechanics",
  "secretAssignmentsIncludeUniversal"
];
const allowed = {
  categories: type => type.indexOf("category_") === 0,
  difficulties: type => type.indexOf("difficulty_") === 0,
  mechanics: type => ["confident_risk", "maximum_streak_bonus", "refusals", "special_answers"].includes(type),
  universal: type => ["faster_answers", "correct_answers", "correct_streak", "answer_questions", "win_rounds"].includes(type)
};
function makeConfig(mask, overrides) {
  const cfg = Object.assign({
    durationMode: "rounds", rounds: 10, winStreakEnabled: true,
    riskEnabled: true, riskFrequencyMode: "fixed", riskFrequency: 1,
    answerOrRefusalEnabled: true, answerOrRefusalFrequencyMode: "fixed", answerOrRefusalFixedInterval: 1,
    specialQuestionsEnabled: true, specialFrequencyMode: "fixed", specialFixedInterval: 1,
    specialAssignmentsEnabled: true
  }, overrides || {});
  flags.forEach((key, index) => { cfg[key] = Boolean(mask & (1 << index)); });
  return cfg;
}
function makeOptions(mask, overrides) {
  const cfg = makeConfig(mask, overrides && overrides.config);
  const context = Object.assign({
    estimatedRounds: 10, estimatedNormalRounds: 8, expectedSpecialRounds: 5, specialPoolAvailable: 100,
    categories: [{ id: "mathematics", name: "Математика" }],
    difficulties: [{ id: "easy" }]
  }, overrides && overrides.context || {});
  return G.generateOptions(cfg, context, () => 0.31);
}

check("новые настройки категорий включены по умолчанию для старых профилей", () => {
  const settings = new SettingsManager();
  flags.forEach(key => assert.equal(settings.state[key], true));
});
check("нельзя сохранить пустой набор категорий: универсальные задания автоматически остаются включёнными", () => {
  const settings = new SettingsManager();
  settings.update({
    secretAssignmentsIncludeCategories: false,
    secretAssignmentsIncludeDifficulties: false,
    secretAssignmentsIncludeMechanics: false,
    secretAssignmentsIncludeUniversal: false
  });
  assert.equal(settings.state.secretAssignmentsIncludeUniversal, true);
});
check("только область знаний формирует пять заданий исключительно по выбранной области даже в игре на один раунд", () => {
  const options = G.generateOptions(makeConfig(1, { rounds: 1 }), {
    estimatedRounds: 1, categories: [{ id: "physics", name: "Физика" }], difficulties: [{ id: "easy" }]
  }, () => 0.22);
  assert.equal(options.length, 5);
  assert.equal(new Set(options.map(x => x.id)).size, 5);
  assert.ok(options.every(x => x.type.indexOf("category_") === 0 && x.categoryId === "physics"));
});
check("только сложность формирует пять заданий исключительно по выбранной сложности даже в игре на один раунд", () => {
  const options = G.generateOptions(makeConfig(2, { rounds: 1 }), {
    estimatedRounds: 1, categories: [{ id: "physics", name: "Физика" }], difficulties: [{ id: "sequence" }]
  }, () => 0.42);
  assert.equal(options.length, 5);
  assert.equal(new Set(options.map(x => x.id)).size, 5);
  assert.ok(options.every(x => x.type.indexOf("difficulty_") === 0 && x.difficulty === "sequence"));
});
check("только универсальные задания не содержат задания по областям, сложностям или механикам", () => {
  const options = makeOptions(8);
  assert.equal(options.length, 5);
  assert.ok(options.every(x => allowed.universal(x.type)));
});
check("только игровые механики не подмешивают задания из других категорий", () => {
  const options = makeOptions(4);
  assert.equal(options.length, 5);
  assert.ok(options.every(x => allowed.mechanics(x.type)));
});
check("все четыре категории вместе дают ровно пять уникальных вариантов и сохраняют представительство категорий", () => {
  const options = makeOptions(15);
  assert.equal(options.length, 5);
  assert.equal(new Set(options.map(x => x.id)).size, 5);
  assert.ok(options.some(x => allowed.categories(x.type)));
  assert.ok(options.some(x => allowed.difficulties(x.type)));
  assert.ok(options.some(x => allowed.mechanics(x.type)));
  assert.ok(options.some(x => allowed.universal(x.type)));
});
check("все 15 возможных непустых сочетаний фильтров не смешивают выключенные группы", () => {
  const names = ["categories", "difficulties", "mechanics", "universal"];
  for (let mask = 1; mask < 16; mask++) {
    const options = makeOptions(mask);
    assert.equal(options.length, 5, "mask=" + mask);
    assert.equal(new Set(options.map(x => x.id)).size, 5, "duplicate mask=" + mask);
    const enabled = names.filter((_, index) => Boolean(mask & (1 << index)));
    options.forEach(task => {
      assert.ok(enabled.some(group => allowed[group](task.type)), "disabled task " + task.type + " for mask=" + mask);
    });
  }
});
check("сетевой фильтр не раскрывает сопернику внутренний счётчик серии по категории или сложности", () => {
  const source = {
    enabled: true, phase: "active", activePlayer: 1, cursorIndex: 0,
    showTasksToOpponent: false, showSelectionToOpponent: false,
    options: [{ id: "goal-p1" }, { id: "goal-p2" }],
    selectedIds: { p1: "goal-p1", p2: "goal-p2" }, progress: { p1: 2, p2: 1 },
    completed: { p1: false, p2: false }, correctStreak: { p1: 2, p2: 1 },
    scopedStreaks: { p1: { "goal-p1": 2 }, p2: { "goal-p2": 1 } }
  };
  const guestView = G.filterForViewer(source, 1);
  assert.deepEqual(guestView.scopedStreaks, { p1: { "goal-p1": 2 } });
  assert.equal(Object.prototype.hasOwnProperty.call(guestView.progress, "p2"), false);
});
check("цели по категории и сложности корректно увеличивают и сбрасывают собственную серию ответов", () => {
  const catTask = { id: "category_correct_streak:physics:2", type: "category_correct_streak", target: 2, categoryId: "physics" };
  const diffTask = { id: "difficulty_correct_streak:hard:2", type: "difficulty_correct_streak", target: 2, difficulty: "hard" };
  const state = {
    enabled: true, phase: "active", options: [catTask, diffTask], selectedIds: { p1: catTask.id, p2: diffTask.id },
    progress: { p1: 0, p2: 0 }, completed: { p1: false, p2: false }, scopedStreaks: { p1: {}, p2: {} }
  };
  const makeRound = (categoryId, difficulty, correct = true) => ({
    question: { categoryId, difficulty }, roundType: "normal",
    p1: { status: "answered", isCorrect: correct }, p2: { status: "answered", isCorrect: correct }
  });
  G.recordRound(state, makeRound("physics", "easy"), {}, 10);
  assert.equal(state.progress.p1, 1);
  G.recordRound(state, makeRound("physics", "easy"), {}, 10);
  assert.equal(state.completed.p1, true);
  G.recordRound(state, makeRound("chemistry", "hard"), {}, 10);
  assert.equal(state.progress.p2, 1);
  G.recordRound(state, makeRound("chemistry", "hard", false), {}, 10);
  assert.equal(state.progress.p2, 0);
});

console.log("Секретные задания — фильтры категорий");
console.log(JSON.stringify({ passed: true, totalChecks: checks }, null, 2));
