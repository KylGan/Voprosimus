/* Автоматическая проверка данных и игровых баз Вопросимуса. Запуск: node tests/validate-data.js */
"use strict";
const assert = require("node:assert/strict");
const path = require("node:path");
const root = path.resolve(__dirname, "..");
global.window = global;
[
  "js/data.js", "js/flags.js", "js/scoring.js", "js/timer.js", "js/category-registry.js",
  "js/categories/mathematics.js", "js/categories/biology.js", "js/categories/physics.js",
  "js/categories/chemistry.js", "js/categories/astronomy.js", "js/categories/history.js",
  "js/categories/literature.js", "js/categories/informatics.js", "js/categories/geography.js",
  "js/categories/logic.js", "js/multiple-questions.js", "js/sequence-questions.js", "js/questions.js", "js/statistics.js"
].forEach((file) => require(path.join(root, file)));

const report = { checks: [], counts: {}, totalQuestions: 0, totalCategories: 0 };
function check(name, fn) {
  fn();
  report.checks.push(name);
}

const validation = QuestionCategoryRegistry.validateAll();
check("Структура всех вопросов и уникальность ID", () => assert.equal(validation.valid, true, validation.errors.join("\n")));
check("Текстовые поля стран не содержат ведущих или завершающих пробелов", () => {
  for (const country of GeoData.COUNTRIES) {
    for (const [field, value] of Object.entries(country)) {
      if (typeof value === "string") assert.equal(value, value.trim(), `${country.id}.${field}: лишние пробелы по краям`);
      if (Array.isArray(value)) value.forEach((item, index) => {
        if (typeof item === "string") assert.equal(item, item.trim(), `${country.id}.${field}[${index}]: лишние пробелы по краям`);
      });
    }
  }
});
check("Реестр содержит десять заявленных категорий", () => {
  const expected = ["mathematics", "biology", "physics", "chemistry", "astronomy", "history", "literature", "informatics", "geography", "logic"];
  assert.deepEqual(QuestionCategoryRegistry.getAll().map((c) => c.id).sort(), expected.sort());
});
check("Источники содержат названия и корректные HTTPS-ссылки", () => {
  for (const category of QuestionCategoryRegistry.getAll()) {
    for (const q of category.questions) {
      assert.ok(Array.isArray(q.sources) && q.sources.length, q.id + ": нет источника или метода проверки");
      for (const source of q.sources) {
        assert.ok(source.title && String(source.title).trim(), q.id + ": источник без названия");
        if (source.url) {
          assert.match(source.url, /^https:\/\//, q.id + ": небезопасная/неверная схема URL");
          const parsed = new URL(source.url);
          assert.ok(parsed.hostname && parsed.hostname.includes("."), q.id + ": некорректный URL источника");
          assert.ok(!/example\.(com|org|net)|localhost/i.test(parsed.hostname), q.id + ": демонстрационный адрес не является источником");
        } else {
          assert.ok(source.method && String(source.method).trim(), q.id + ": без URL требуется описание метода проверки");
        }
      }
    }
  }
});
check("Несколько источников одного вопроса сохраняются без потерь", () => {
  const physics = QuestionCategoryRegistry.getAll().find(c => c.id === "physics");
  const magnetQuestion = physics.questions.find(q => q.id === "phys_087");
  assert.equal(magnetQuestion.sources.length, 2, "phys_087 должен сохранять оба профильных источника");
  assert.ok(magnetQuestion.sources.some(s => s.url && s.url.includes("22-9-magnetic-fields-produced-by-currents")));
  assert.ok(magnetQuestion.sources.some(s => s.url && s.url.includes("22-2-ferromagnets-and-electromagnets")));
  const history = QuestionCategoryRegistry.getAll().find(c => c.id === "history");
  assert.equal(history.questions.find(q => q.id === "hist_022").sources.length, 3, "исторические вопросы должны сохранять три источника, если они заданы");
});
check("Каждый вопрос содержит непустой текст, совпадающий categoryId и объяснение", () => {
  for (const c of QuestionCategoryRegistry.getAll()) {
    for (const q of c.questions) {
      assert.equal(q.categoryId, c.id, q.id + ": categoryId не совпадает с реестром");
      assert.ok(typeof q.question === "string" && q.question.trim(), q.id + ": пустая формулировка");
      assert.ok(typeof q.explanation === "string" && q.explanation.trim(), q.id + ": пустое пояснение");
    }
  }
});
check("Точные целевые количества вопросов по категориям", () => {
  const expected = {
    mathematics: 210, biology: 210, physics: 210, chemistry: 210, astronomy: 210,
    history: 210, literature: 210, informatics: 210, geography: 890, logic: 210
  };
  for (const c of QuestionCategoryRegistry.getAll()) {
    assert.equal(c.questions.length, expected[c.id], c.id + ": неверное количество вопросов");
  }
});
check("Во всех категориях достаточно вопросов для раунда", () => {
  for (const c of QuestionCategoryRegistry.getAll()) assert.ok(c.questions.length >= 4, c.id);
});
check("ID вопросов предметных категорий образуют непрерывные диапазоны 001–100", () => {
  const prefixes = {
    mathematics: "math", biology: "bio", physics: "phys", chemistry: "chem",
    astronomy: "astro", history: "hist", literature: "lit", informatics: "info", logic: "logic"
  };
  for (const c of QuestionCategoryRegistry.getAll().filter(x => x.id !== "geography")) {
    const actual = new Set(c.questions.map(q => q.id));
    for (let n = 1; n <= 100; n++) {
      const expectedId = prefixes[c.id] + "_" + String(n).padStart(3, "0");
      assert.ok(actual.has(expectedId), c.id + ": отсутствует последовательный ID " + expectedId);
    }
  }
});
check("Все вопросы имеют четыре разных варианта и корректную схему ответов", () => {
  for (const c of QuestionCategoryRegistry.getAll()) {
    for (const q of c.questions) {
      assert.equal(q.options.length, 4, q.id + ": вариантов должно быть ровно четыре");
      const texts = q.options.map(o => String(o.text).trim().toLocaleLowerCase("ru"));
      assert.equal(new Set(texts).size, 4, q.id + ": варианты не уникальны");
      if (q.difficulty === "multiple") {
        assert.ok(Array.isArray(q.correctOptionIds) && q.correctOptionIds.length <= 4, q.id + ": нужен массив из 0–4 правильных ID");
        assert.equal(new Set(q.correctOptionIds).size, q.correctOptionIds.length, q.id + ": ID правильных ответов повторяются");
        for (const id of q.correctOptionIds) assert.equal(q.options.filter(o => o.id === id).length, 1, q.id + ": правильный ID должен встречаться ровно один раз");
      } else if (q.difficulty === "sequence") {
        assert.ok(Array.isArray(q.correctSequenceOptionIds) && q.correctSequenceOptionIds.length >= 2 && q.correctSequenceOptionIds.length <= 4, q.id + ": нужен упорядоченный ключ из 2–4 ответов");
        assert.equal(q.sequenceLength, q.correctSequenceOptionIds.length, q.id + ": sequenceLength не совпадает с ключом");
        assert.equal(new Set(q.correctSequenceOptionIds).size, q.correctSequenceOptionIds.length, q.id + ": в ключе последовательности повторяются варианты");
        for (const id of q.correctSequenceOptionIds) assert.equal(q.options.filter(o => o.id === id).length, 1, q.id + ": элемент последовательности должен встречаться ровно один раз");
      } else {
        assert.equal(q.options.filter(o => o.id === q.correctOptionId).length, 1, q.id + ": правильный вариант должен встречаться ровно один раз");
      }
    }
  }
});
check("Каждая категория содержит ровно 60 последовательных вопросов: по 20 с длиной 2, 3 и 4", () => {
  for (const c of QuestionCategoryRegistry.getAll()) {
    const sequence = c.questions.filter(q => q.difficulty === "sequence");
    assert.equal(sequence.length, 60, c.id + ": должно быть 60 последовательных вопросов");
    assert.deepEqual([2, 3, 4].map(length => sequence.filter(q => q.sequenceLength === length).length), [20, 20, 20], c.id + ": распределение длины должно быть 20/20/20");
    for (const q of sequence) {
      assert.equal(q.options.length, 4, q.id + ": последовательность должна иметь четыре варианта");
      assert.equal(q.correctSequenceOptionIds.length, q.sequenceLength, q.id + ": неверная длина ключа");
      if (q.sequenceLength < 4) assert.equal(q.options.filter(o => !q.correctSequenceOptionIds.includes(o.id)).length, 4 - q.sequenceLength, q.id + ": неверное число отвлекающих вариантов");
    }
  }
});
check("Каждая категория содержит ровно 50 множественных вопросов: по 10 с 0–4 верными вариантами", () => {
  for (const c of QuestionCategoryRegistry.getAll()) {
    const multiple = c.questions.filter(q => q.difficulty === "multiple");
    assert.equal(multiple.length, 50, c.id + ": должно быть 50 множественных вопросов");
    const distribution = [0, 1, 2, 3, 4].map(count => multiple.filter(q => q.correctOptionIds.length === count).length);
    assert.deepEqual(distribution, [10, 10, 10, 10, 10], c.id + ": распределение 0–4 должно быть равномерным");
  }
});
check("Нет повторяющихся формулировок после нормализации во всём предметном банке", () => {
  const seen = new Map();
  for (const c of QuestionCategoryRegistry.getAll().filter(x => x.id !== "geography")) {
    for (const q of c.questions.filter(q => true)) {
      const normalized = q.question.toLocaleLowerCase("ru").replace(/[ё]/g, "е")
        .replace(/[«»“”’']/g, "").replace(/[^\p{L}\p{N}]+/gu, " ").trim();
      if (seen.has(normalized)) {
        assert.fail("Повтор формулировки: " + seen.get(normalized) + " и " + q.id);
      }
      seen.set(normalized, q.id);
    }
  }
});
check("Нет дублей, совпадающих одновременно по вопросу и набору вариантов", () => {
  const seen = new Map();
  const normalize = value => String(value).toLocaleLowerCase("ru").replace(/[ё]/g, "е")
    .replace(/[«»“”’']/g, "").replace(/[^\p{L}\p{N}]+/gu, " ").trim();
  for (const c of QuestionCategoryRegistry.getAll().filter(x => x.id !== "geography")) {
    for (const q of c.questions.filter(q => true)) {
      const signature = normalize(q.question) + "||" + q.options.map(o => normalize(o.text)).sort().join("|");
      assert.ok(!seen.has(signature), "Дубль вопроса/набора ответов: " + seen.get(signature) + " и " + q.id);
      seen.set(signature, q.id);
    }
  }
});
check("Баланс позиций правильного ответа не создаёт предсказуемого шаблона", () => {
  for (const c of QuestionCategoryRegistry.getAll().filter(x => x.id !== "geography")) {
    const positions = [0, 0, 0, 0];
    for (const q of c.questions.filter(q => !["multiple", "sequence"].includes(q.difficulty))) positions[q.options.findIndex(o => o.id === q.correctOptionId)]++;
    assert.ok(Math.min(...positions) >= 15 && Math.max(...positions) <= 38,
      c.id + ": подозрительное распределение позиций " + positions.join(", "));
  }
});
check("Сложности содержат валидные значения", () => {
  for (const c of QuestionCategoryRegistry.getAll()) {
    for (const q of c.questions) assert.ok(["easy", "medium", "hard", "multiple", "sequence"].includes(q.difficulty), q.id);
  }
});
check("Во всех десяти категориях представлены все три уровня сложности", () => {
  for (const c of QuestionCategoryRegistry.getAll()) {
    for (const level of ["easy", "medium", "hard"]) assert.ok(c.questions.some(q => q.difficulty === level), c.id + ": нет уровня " + level);
  }
});
check("Распределение сложности предметных категорий составляет 40/35/25", () => {
  for (const c of QuestionCategoryRegistry.getAll().filter(x => x.id !== "geography")) {
    const counts = ["easy", "medium", "hard"].map(level => c.questions.filter(q => q.difficulty === level).length);
    assert.deepEqual(counts, [40, 35, 25], c.id + ": распределение " + counts.join("/"));
  }
});
check("Географические уровни распределены по 195 странам и не смешиваются внутри страны", () => {
  const geography = QuestionCategoryRegistry.get("geography").questions.filter(q => !["multiple", "sequence"].includes(q.difficulty));
  const expected = { easy: 312, medium: 272, hard: 196 };
  for (const level of Object.keys(expected)) {
    assert.equal(geography.filter(q => q.difficulty === level).length, expected[level], "Неверное количество geography/" + level);
  }
  const byCountry = new Map();
  for (const q of geography) {
    const countryId = q.id.slice(q.id.lastIndexOf("_") + 1);
    if (!byCountry.has(countryId)) byCountry.set(countryId, new Set());
    byCountry.get(countryId).add(q.difficulty);
  }
  assert.equal(byCountry.size, 195);
  for (const [id, levels] of byCountry) assert.equal(levels.size, 1, id + ": четыре задания страны имеют разные сложности");
});
check("Географическая база содержит 195 целостных записей", () => {
  const r = GeoData.verifyGeographicDatabase();
  assert.equal(r.valid, true, JSON.stringify(r.errors));
  assert.equal(r.totalCountries, 195);
});
check("Все 195 стран имеют спецификацию флага", () => {
  const r = GeoFlags.verifyAllFlags(GeoData.COUNTRIES);
  assert.equal(r.valid, true, JSON.stringify(r.missing));
  assert.equal(r.totalFlags, 195);
});
const generatorTests = GeoQuestions.runQuestionGeneratorSelfTests(QuestionCategoryRegistry);
check("Shuffle Bag: отсутствие повторов и баланс смешанных категорий", () => assert.equal(generatorTests.passed, true, generatorTests.errors.join("\n")));
const scoringTests = GeoScoring.runScoringSelfTests();
check("Система начисления очков: все уровни, штрафы и границы одновременности", () => assert.equal(scoringTests.passed, true, JSON.stringify(scoringTests.failures)));
check("Статистика серий: бонусы, максимальная серия и компенсации", () => {
  const manager = new GeoStats.StatisticsManager();
  const correct = { status: "answered", isCorrect: true, responseTimeMs: 100 };
  const wrong = { status: "answered", isCorrect: false, responseTimeMs: 180 };
  let result = GeoScoring.evaluateRound(correct, wrong, "easy", { p1: 2, p2: 0 });
  manager.recordRoundResult(correct, wrong, result);
  let metrics = manager.getComputedMetrics("match");
  assert.equal(metrics.p1.maxStreak, 3);
  assert.equal(metrics.p1.streaksReached, 1);
  assert.equal(metrics.p1.streakBonusPoints, 1);
  assert.equal(metrics.p2.compensatedPenalties, 0);
  result = GeoScoring.evaluateRound(correct, wrong, "easy", result.streaks);
  manager.recordRoundResult(correct, wrong, result);
  metrics = manager.getComputedMetrics("match");
  assert.equal(metrics.p1.maxStreak, 4);
  assert.equal(metrics.p1.streakBonusPoints, 2.5);
  assert.equal(metrics.p1.streaksReached, 1);
  assert.equal(metrics.p2.compensatedPenalties, 1);
  assert.equal(metrics.p2.score, -1.5);
});

for (const c of QuestionCategoryRegistry.getAll()) {
  report.counts[c.id] = {
    name: c.name,
    total: c.questions.length,
    easy: c.questions.filter((q) => q.difficulty === "easy").length,
    medium: c.questions.filter((q) => q.difficulty === "medium").length,
    hard: c.questions.filter((q) => q.difficulty === "hard").length,
    multiple: c.questions.filter((q) => q.difficulty === "multiple").length,
    sequence: c.questions.filter((q) => q.difficulty === "sequence").length
  };
  report.totalQuestions += c.questions.length;
}
report.totalCategories = validation.totalCategories;
report.generator = generatorTests;
report.scoring = scoringTests;
console.log("Вопросимус — автоматическая проверка данных");
console.log(JSON.stringify(report, null, 2));
console.log("\nИТОГ: успешно пройдено проверок — " + report.checks.length + ".");
