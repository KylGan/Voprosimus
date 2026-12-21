/* Полные проверки сложности «Последовательные вопросы». Запуск: node tests/validate-sequence.js */
"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const root = path.resolve(__dirname, "..");

global.window = global;
global.addEventListener = function () {};
const scripts = [
  "js/data.js", "js/flags.js", "js/scoring.js", "js/timer.js", "js/category-registry.js",
  "js/categories/mathematics.js", "js/categories/biology.js", "js/categories/physics.js", "js/categories/chemistry.js",
  "js/categories/astronomy.js", "js/categories/history.js", "js/categories/literature.js", "js/categories/informatics.js",
  "js/categories/geography.js", "js/categories/logic.js", "js/multiple-questions.js", "js/sequence-questions.js",
  "js/questions.js", "js/controls.js", "js/statistics.js", "js/match-analytics.js", "js/game.js"
];
scripts.forEach(file => require(path.join(root, file)));

const checks = [];
function check(name, fn) { fn(); checks.push(name); }
const categories = QuestionCategoryRegistry.getAll();
const generator = new GeoQuestions.QuestionGenerator(QuestionCategoryRegistry);

check("каждая из 10 областей знаний содержит ровно 60 последовательных вопросов с распределением 20/20/20", () => {
  assert.equal(categories.length, 10);
  categories.forEach(category => {
    const seq = category.questions.filter(q => q.difficulty === "sequence");
    assert.equal(seq.length, 60, category.id);
    assert.deepEqual([2, 3, 4].map(length => seq.filter(q => q.sequenceLength === length).length), [20, 20, 20], category.id);
  });
});
check("каждый последовательный вопрос имеет четыре варианта, корректный упорядоченный ключ и нужное число отвлекающих вариантов", () => {
  categories.forEach(category => category.questions.filter(q => q.difficulty === "sequence").forEach(q => {
    assert.equal(q.options.length, 4, q.id);
    assert.equal(new Set(q.options.map(option => option.id)).size, 4, q.id);
    assert.equal(q.correctSequenceOptionIds.length, q.sequenceLength, q.id);
    assert.equal(new Set(q.correctSequenceOptionIds).size, q.sequenceLength, q.id);
    q.correctSequenceOptionIds.forEach(id => assert.ok(q.options.some(option => option.id === id), q.id + ": " + id));
    assert.equal(q.options.length - q.correctSequenceOptionIds.length, 4 - q.sequenceLength, q.id);
    assert.ok(q.explanation && q.sources && q.sources.length, q.id);
  }));
});
check("генератор учитывает выбранную длину и материализует правильный порядок после случайной перестановки карточек", () => {
  ["2", "3", "4"].forEach(value => {
    generator.resetAllBags();
    const q = generator.generateQuestion(["mathematics"], "sequence", [value]);
    assert.ok(q);
    assert.equal(q.sequenceLength, Number(value));
    assert.equal(q.correctSequenceIndices.length, Number(value));
    assert.deepEqual(q.correctSequenceIndices.map(index => q.options[index].id), q.correctSequenceOptionIds);
  });
});
check("контрольный генератор также принимает фильтр длины последовательности", () => {
  ["2", "3", "4"].forEach(value => {
    generator.resetAllBags();
    const q = generator.selectSpecialQuestion(["biology"], "all", 0, ["sequence"], ["biology"], [value]);
    assert.ok(q);
    assert.equal(q.difficulty, "sequence");
    assert.equal(q.sequenceLength, Number(value));
  });
});
check("повреждённая очередь категорий завершается диагностической ошибкой, а не зависает", () => {
  const guarded = new GeoQuestions.QuestionGenerator(QuestionCategoryRegistry);
  const selected = ["mathematics"];
  guarded._ensurePools(QuestionCategoryRegistry.getAll().filter(category => selected.includes(category.id)), "sequence", ["2"]);
  guarded._refillCategoryBag = function () { this.categoryBag = ["missing-category"]; };
  assert.throws(
    () => guarded.generateQuestion(selected, "sequence", ["2"]),
    /Очередь категорий рассинхронизирована/
  );
});
check("подтверждение сохраняет порядок кликов, повторный клик удаляет элемент, сброс очищает черновик", () => {
  const events = [];
  const engine = Object.create(GeoGame.GameEngine.prototype);
  engine.matchState = { active: true, answerOrRefusalEnabled: true };
  engine.roundState = {
    phase: "playing", evaluated: false, roundType: "normal", answerOrRefusalAvailable: true,
    question: { difficulty: "sequence", sequenceLength: 3, correctSequenceIndices: [2, 0, 1], options: ["A", "B", "C", "D"].map(text => ({ text })) },
    p1: { status: "pending", selectedIndices: [] }, p2: { status: "pending", selectedIndices: [] }
  };
  engine.timer = { isPaused: false, isRunning: true, canAcceptAnswer: () => true, getElapsedMs: () => 321 };
  engine.audio = { playSelect(player) { events.push(["select", player]); } };
  engine.ui = {
    onSequenceSelectionChanged(player, indices) { events.push(["draft", player, indices.slice()]); },
    onSequenceAnswerLocked(player, record) { events.push(["locked", player, record.selectedIndices.slice()]); },
    onPlayerSkipped(player) { events.push(["skip", player]); }
  };
  engine.skipStreaks = { p1: 0, p2: 0 };
  assert.equal(engine.handlePlayerInput(1, 2, 100), true);
  assert.equal(engine.handlePlayerInput(1, 0, 110), true);
  assert.equal(engine.handlePlayerInput(1, 1, 120), true);
  assert.deepEqual(engine.roundState.p1.selectedIndices, [2, 0, 1]);
  engine.handlePlayerInput(1, 0, 130);
  assert.deepEqual(engine.roundState.p1.selectedIndices, [2, 1]);
  assert.equal(engine.handlePlayerSequenceReset(1), true);
  assert.deepEqual(engine.roundState.p1.selectedIndices, []);
  [2, 0, 1].forEach(index => engine.handlePlayerInput(1, index, 200 + index));
  assert.equal(engine.handlePlayerMultipleSubmit(1, 250), true);
  assert.equal(engine.roundState.p1.status, "answered");
  assert.deepEqual(engine.roundState.p1.selectedIndices, [2, 0, 1]);
  assert.equal(engine.roundState.p1.isCorrect, true);
  assert.equal(engine.roundState.p1.sequenceCorrectPositions, 3);
  assert.equal(engine.roundState.p1.sequenceAccuracy, 1);
  assert.equal(engine.roundState.p1.responseTimeMs, 321);
  assert.deepEqual(events.filter(x => x[0] === "locked")[0], ["locked", 1, [2, 0, 1]]);
  assert.equal(engine.roundState.p2.status, "pending", "игроки фиксируют ответ независимо");
});
check("черновик последовательности можно отменить отказом до подтверждения", () => {
  const engine = Object.create(GeoGame.GameEngine.prototype);
  engine.matchState = { active: true, answerOrRefusalEnabled: true };
  engine.roundState = {
    phase: "playing", evaluated: false, roundType: "normal", answerOrRefusalAvailable: true,
    confidenceSelection: { enabled: false },
    question: { difficulty: "sequence", sequenceLength: 2, correctSequenceIndices: [0, 1], options: ["A", "B", "C", "D"].map(text => ({ text })) },
    p1: { status: "pending", selectedIndices: [2, 0] }, p2: { status: "pending", selectedIndices: [] }
  };
  engine.timer = { isPaused: false, isRunning: true, canAcceptAnswer: () => true, getElapsedMs: () => 500 };
  engine.skipStreaks = { p1: 0, p2: 0 };
  engine.audio = { playSkip() {} };
  engine.ui = { onPlayerSkipped() {} };
  assert.equal(engine.handlePlayerSkip(1, 500), true);
  assert.equal(engine.roundState.p1.status, "skipped");
  assert.deepEqual(engine.roundState.p1.selectedIndices, []);
  assert.equal(engine.roundState.p1.skipPenalty, 0);
});
check("позиции считаются строго по порядку, а время распределяет личные очки по точности", () => {
  const q = { correctSequenceIndices: [0, 1, 2], sequenceLength: 3 };
  const p1 = { status: "answered", selectedIndices: [0, 3, 2], responseTimeMs: 1 };
  const p2 = { status: "answered", selectedIndices: [1, 0, 2], responseTimeMs: 999999 };
  const result = GeoScoring.evaluateSequenceRound(p1, p2, q, { p1: 0, p2: 0 });
  assert.deepEqual([result.p1CorrectPositions, result.p2CorrectPositions], [2, 1]);
  assert.deepEqual([result.p1BaseDelta, result.p2BaseDelta], [2, -1]);
  assert.equal(result.timeDiffMs, 999998);
  assert.equal(result.fasterPlayer, "p1");
  assert.equal(result.roundOutcome, "p1_win");
});
check("две, три и четыре точные позиции дают +2, +2,5 и +3 соответственно", () => {
  [[2, [0, 1], 2], [3, [0, 1, 2], 2.5], [4, [0, 1, 2, 3], 3]].forEach(([length, selected, score]) => {
    const result = GeoScoring.evaluateSequenceRound({ status: "answered", selectedIndices: selected }, { status: "timeout" }, { correctSequenceIndices: Array.from({ length }, (_, i) => i) }, { p1: 0, p2: 0 });
    assert.equal(result.p1BaseDelta, score);
    assert.equal(result.streaks.p1, 1);
  });
});
check("дополнительный выбранный вариант не делает ответ точным и переводит статистическую точность в частичную", () => {
  const result = GeoScoring.evaluateSequenceRound({ status: "answered", selectedIndices: [0, 1, 2, 3] }, { status: "timeout" }, { correctSequenceIndices: [0, 1, 2] }, { p1: 2, p2: 0 });
  assert.equal(result.p1BaseDelta, 2.5);
  assert.equal(result.p1Exact, false);
  assert.equal(result.p1Accuracy, 0.75);
  assert.equal(result.streaks.p1, 2, "неполный ответ не увеличивает серию побед");
});
check("ноль совпавших позиций даёт −1 и не меняет серию побед, частичный ответ не ломает серию", () => {
  const result = GeoScoring.evaluateSequenceRound(
    { status: "answered", selectedIndices: [3, 2, 1] },
    { status: "answered", selectedIndices: [0, 1, 2] },
    { correctSequenceIndices: [0, 1, 2] }, { p1: 4, p2: 2 }
  );
  assert.equal(result.p1BaseDelta, -1);
  assert.equal(result.streaks.p1, 4);
  assert.equal(result.p2Exact, true);
  assert.equal(result.streaks.p2, 3);
});
check("право на риск считает успешной полную последовательность или последовательность с одной ошибкой", () => {
  const q = { correctSequenceIndices: [0, 1, 2] };
  const exact = GeoScoring.evaluateSequenceRound({ status: "answered", selectedIndices: [0, 1, 2] }, { status: "timeout" }, q, { p1: 0, p2: 0 }, { enabled: true, choices: { p1: "confident" } }, { confidentWrongPenalty: 1.5, cautiousWrongPenalty: 1 });
  const partial = GeoScoring.evaluateSequenceRound({ status: "answered", selectedIndices: [0, 3, 2] }, { status: "timeout" }, q, { p1: 0, p2: 0 }, { enabled: true, choices: { p1: "confident" } }, { confidentWrongPenalty: 1.5, cautiousWrongPenalty: 1 });
  assert.equal(exact.p1ConfidenceDelta, 0.5);
  assert.equal(partial.p1ConfidenceDelta, 0.5);
  assert.equal(partial.confidence.p1.outcome, "correct");
});
check("контрольный вопрос сохраняет базовую шкалу и штрафы, а при двух ответах распределяет награду по времени и точности", () => {
  const q = { correctSequenceIndices: [0, 1, 2] };
  const result = GeoScoring.evaluateSpecialSequenceRound(
    { status: "answered", selectedIndices: [0, 3, 2], responseTimeMs: 1 },
    { status: "answered", selectedIndices: [0, 1, 2], responseTimeMs: 90000 }, q
  );
  assert.deepEqual([result.p1Delta, result.p2Delta], [1, 1.25]);
  assert.equal(result.timeDiffMs, 89999);
  assert.equal(result.fasterPlayer, "p1");
  assert.equal(GeoScoring.evaluateSpecialSequenceRound({ status: "answered", selectedIndices: [3, 3, 3] }, { status: "timeout" }, q).p1Delta, -5);
  assert.equal(GeoScoring.evaluateSpecialSequenceRound({ status: "skipped", skipPenalty: -3 }, { status: "timeout" }, q).p1Delta, -3);
});
check("StatisticsManager корректно разделяет точные, частичные и нулевые последовательности, включая контрольные", () => {
  const stats = new GeoStats.StatisticsManager();
  stats.recordRoundResult(
    { status: "answered", isCorrect: false, selectedIndices: [0, 3, 2], sequenceAccuracy: 2 / 3, sequenceCorrectPositions: 2, responseTimeMs: 300 },
    { status: "answered", isCorrect: true, selectedIndices: [0, 1, 2], sequenceAccuracy: 1, sequenceCorrectPositions: 3, responseTimeMs: 400 },
    { p1Delta: 2, p2Delta: 2.5, roundOutcome: "independent", previousStreaks: { p1: 0, p2: 0 }, streaks: { p1: 0, p2: 1 }, p1StreakBonus: 0, p2StreakBonus: 0 }
  );
  stats.recordSpecialRoundResult(
    { status: "answered", isCorrect: false, sequenceAccuracy: 0.75, sequenceCorrectPositions: 3, responseTimeMs: 200 },
    { status: "timeout", responseTimeMs: null },
    { p1Delta: 2.5, p2Delta: -5 }
  );
  const p1 = stats.currentMatch.p1;
  const p2 = stats.currentMatch.p2;
  assert.equal(p1.sequenceQuestions, 1);
  assert.equal(p1.sequencePartialCount, 1);
  assert.equal(p1.correctCount, 0);
  assert.equal(p1.specialSequencePartialCount, 1);
  assert.equal(p2.sequenceExactCount, 1);
  assert.equal(p2.correctCount, 1);
  assert.ok(Math.abs(p1.sequenceQualitySum - (2 / 3)) < 1e-9);
});
check("послематчевая аналитика учитывает последовательную точность и сравнение времени", () => {
  const history = [
    { roundId: "seq-normal", roundType: "normal", categoryId: "mathematics", categoryName: "Математика", difficulty: "sequence", fasterPlayer: "p1", p1: { status: "answered", isCorrect: true, sequenceAccuracy: 1, sequenceCorrectPositions: 3, responseTimeMs: 1 }, p2: { status: "answered", isCorrect: false, sequenceAccuracy: 2 / 3, sequenceCorrectPositions: 2, responseTimeMs: 90000 }, p1Delta: 2.5, p2Delta: -1 },
    { roundId: "seq-special", roundType: "special", categoryId: "biology", categoryName: "Биология", difficulty: "sequence", p1: { status: "answered", isCorrect: false, sequenceAccuracy: 0.5, sequenceCorrectPositions: 1, responseTimeMs: 100 }, p2: { status: "timeout", responseTimeMs: null }, p1Delta: 1.5, p2Delta: -5 }
  ];
  const result = GeoMatchAnalytics.build(history);
  assert.equal(result.players.p1.overall.sequenceQuestions, 2);
  assert.equal(result.players.p1.overall.sequenceAccuracyPercent, 75);
  assert.equal(result.players.p1.overall.partial, 1);
  assert.equal(result.players.p1.overall.correct, 1);
  assert.equal(result.players.p2.overall.sequenceAccuracyPercent, 2 / 3 * 100);
  assert.equal(result.players.p1.fastWins.total, 1);
  assert.equal(result.players.p2.fastWins.total, 0);
  assert.equal(result.speed.simultaneous.total, 0);
  assert.equal(result.players.p1.special.sequenceAccuracyPercent, 50);
  assert.equal(result.difficultyBreakdown.sequence.normal.p1.questions, 1);
  assert.equal(result.difficultyBreakdown.sequence.special.p1.questions, 1);
});
check("обычная и контрольная последовательности используют ограниченный таймер, а интерфейс показывает его", () => {
  const game = fs.readFileSync(path.join(root, "js/game.js"), "utf8");
  const app = fs.readFileSync(path.join(root, "js/app.js"), "utf8");
  assert.match(game, /this\.timer\.start\(this\.roundState\.durationSec, timerCallbacks\)/);
  assert.doesNotMatch(game, /this\.timer\.startUntimed/);
  assert.doesNotMatch(app, /Без ограничения времени/);
  assert.match(app, /function updateTimerDisplay[\s\S]*?const sec = Math\.max/);
});
check("сетевой снимок скрывает ключ и длину последовательности, а также очищает черновик соперника до раскрытия", () => {
  const app = fs.readFileSync(path.join(root, "js/app.js"), "utf8");
  ["correctSequenceOptionIds", "correctSequenceIndices", "correctSequenceOptions", "sequenceLength"].forEach(field => {
    assert.match(app, new RegExp("delete transmittedQuestion\\." + field));
  });
  assert.match(app, /privateOpponent\.selectedIndices = \[\]/);
  assert.match(app, /privateOpponent\.sequenceAccuracy = null/);
  assert.match(app, /mayRevealAnswer = eventName === "ROUND_REVEAL" \|\| eventName === "ROUND_SUMMARY"/);
});
check("все пять карточек сложности находятся в общей сетке, фильтры последовательности вынесены ниже", () => {
  const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
  const css = fs.readFileSync(path.join(root, "css/style.css"), "utf8");
  const selector = html.match(/<div id="difficulty-selector"[\s\S]*?<\/div>/);
  assert.ok(selector, "не найдена общая сетка сложностей");
  ["easy", "medium", "hard", "multiple", "sequence"].forEach(level => {
    assert.match(selector[0], new RegExp('data-difficulty="' + level + '"'));
  });
  assert.equal((selector[0].match(/class="difficulty-card /g) || []).length, 5, "в сетке должно быть ровно пять равноправных карточек");
  ["2", "3", "4"].forEach(n => assert.match(html, new RegExp('data-sequence-variant="' + n + '"')));
  assert.match(html, /<\/div>\s*<div class="sequence-variant-options"/);
  assert.match(css, /\.sequence-variant-options\s*\{[^}]*display:\s*flex/s);
  const difficultyGridRules = Array.from(css.matchAll(/\.difficulty-selector\s*\{([^}]*)\}/g));
  assert.ok(difficultyGridRules.length > 0);
  assert.ok(difficultyGridRules.some(rule => /grid-template-columns:\s*repeat\(5,/.test(rule[1])), "на широком экране все пять карточек должны помещаться в одну строку");
  assert.ok(difficultyGridRules.some(rule => /grid-template-columns:\s*repeat\(3,/.test(rule[1])), "на планшетной ширине сетка должна адаптироваться до трёх колонок");
  assert.ok(difficultyGridRules.some(rule => /grid-template-columns:\s*repeat\(2,/.test(rule[1])), "на узком экране сетка должна адаптироваться до двух колонок");
});
check("сложность описана в правилах, включая баллы, серии, риск, отказ и контрольные вопросы", () => {
  const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
  ["Последовательный вопрос", "1 совпавшую позицию", "Повторное нажатие", "Сбросить последовательность", "Право на риск", "контрольном последовательном вопросе", "В сетевой игре"].forEach(term => assert.ok(html.includes(term), term));
});

const scoring = GeoScoring.runScoringSelfTests();
assert.equal(scoring.passed, true, JSON.stringify(scoring.failures));
const generatorSelfTests = GeoQuestions.runQuestionGeneratorSelfTests();
assert.equal(generatorSelfTests.passed, true, JSON.stringify(generatorSelfTests.errors));

console.log("Вопросимус — автоматические тесты последовательной сложности");
console.log(JSON.stringify({ passed: true, totalChecks: checks.length, checks }, null, 2));
