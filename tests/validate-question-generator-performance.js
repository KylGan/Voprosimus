/* Стресс-проверка индексированного генератора на реальной базе вопросов.
 * Запуск: node tests/validate-question-generator-performance.js
 */
"use strict";
const assert = require("node:assert/strict");
const path = require("node:path");
const { performance } = require("node:perf_hooks");
const root = path.resolve(__dirname, "..");
global.window = global;
[
  "js/data.js", "js/flags.js", "js/category-registry.js",
  "js/categories/mathematics.js", "js/categories/biology.js", "js/categories/physics.js",
  "js/categories/chemistry.js", "js/categories/astronomy.js", "js/categories/history.js",
  "js/categories/literature.js", "js/categories/informatics.js", "js/categories/geography.js",
  "js/categories/logic.js", "js/multiple-questions.js", "js/sequence-questions.js", "js/questions.js"
].forEach(file => require(path.join(root, file)));

const categories = QuestionCategoryRegistry.getAll().map(category => category.id);
const expectedCount = QuestionCategoryRegistry.getAll().reduce((sum, category) => sum + category.questions.length, 0);
assert.equal(expectedCount, 2780, "Банк должен содержать 2 780 вопросов и заданий без удалённой механики");
const generator = new GeoQuestions.QuestionGenerator(QuestionCategoryRegistry);
const seenIds = new Set();
const timings = [];

for (let i = 0; i < expectedCount; i++) {
  const start = performance.now();
  const question = generator.generateQuestion(categories, "all");
  assert.ok(question, `Генератор преждевременно исчерпал пул на шаге ${i + 1}`);
  assert.ok(!seenIds.has(question.id), `Повторный вопрос до исчерпания пула: ${question.id}`);
  seenIds.add(question.id);
  generator.registerUsed(question);
  timings.push(performance.now() - start);
}

assert.equal(seenIds.size, expectedCount, "Не все вопросы были выданы ровно один раз");
assert.equal(generator.generateQuestion(categories, "all"), null, "После исчерпания генератор должен вернуть null");

// Новый матч очищает реестр использованных вопросов и снова допускает выбор.
generator.resetAllBags();
const firstAfterReset = generator.generateQuestion(categories, "all");
assert.ok(firstAfterReset, "После resetAllBags генератор должен снова выдавать вопросы");

// Отдельная 100-операционная серия удобна для сравнения версий: в каждой
// операции измеряется тот же цикл, что и в аудите — generateQuestion + registerUsed.
const benchmarkGenerator = new GeoQuestions.QuestionGenerator(QuestionCategoryRegistry);
const benchmarkTimings = [];
for (let i = 0; i < 100; i++) {
  const start = performance.now();
  const question = benchmarkGenerator.generateQuestion(categories, "all");
  assert.ok(question, `Benchmark-пул неожиданно исчерпан на шаге ${i + 1}`);
  benchmarkGenerator.registerUsed(question);
  benchmarkTimings.push(performance.now() - start);
}

function percentile(values, p) {
  const sorted = values.slice().sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.floor((sorted.length - 1) * p))];
}
const totalMs = timings.reduce((sum, value) => sum + value, 0);
console.log("Вопросимус — стресс-проверка генератора вопросов");
console.log(JSON.stringify({
  passed: true,
  questionsExpected: expectedCount,
  questionsReturnedWithoutRepeats: seenIds.size,
  exhaustedPoolReturnsNull: true,
  resetStartsNewPool: true,
  fullPoolTimingMs: {
    mean: Number((totalMs / timings.length).toFixed(3)),
    median: Number(percentile(timings, 0.5).toFixed(3)),
    p95: Number(percentile(timings, 0.95).toFixed(3)),
    max: Number(Math.max(...timings).toFixed(3))
  },
  first100OperationsTimingMs: {
    mean: Number((benchmarkTimings.reduce((sum, value) => sum + value, 0) / benchmarkTimings.length).toFixed(3)),
    median: Number(percentile(benchmarkTimings, 0.5).toFixed(3)),
    p95: Number(percentile(benchmarkTimings, 0.95).toFixed(3)),
    max: Number(Math.max(...benchmarkTimings).toFixed(3))
  }
}, null, 2));
