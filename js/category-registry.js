/* Универсальный реестр категорий. Подключается до файлов js/categories/*.js. */
(function (global) {
  "use strict";

  const categories = [];
  const byId = Object.create(null);

  function register(category) {
    if (!category || typeof category !== "object") throw new TypeError("Категория должна быть объектом.");
    if (!/^[a-z][a-z0-9_-]*$/.test(category.id || "")) throw new Error("Некорректный ID категории: " + (category && category.id));
    if (byId[category.id]) throw new Error("Категория уже зарегистрирована: " + category.id);
    if (!category.name || !Array.isArray(category.questions)) throw new Error("Категория " + category.id + " должна содержать name и questions[].");

    const normalized = {
      id: category.id,
      name: String(category.name),
      description: String(category.description || ""),
      icon: String(category.icon || "?"),
      color: String(category.color || "#64748b"),
      questions: category.questions,
      questionCount: category.questions.length
    };
    byId[normalized.id] = normalized;
    categories.push(normalized);
    return normalized;
  }

  function get(id) { return byId[id] || null; }
  function getAll() { return categories.slice(); }
  function getQuestionCount(id, difficulty) {
    const category = get(id);
    if (!category) return 0;
    if (!difficulty || difficulty === "all") return category.questions.length;
    return category.questions.filter(function (q) { return q.difficulty === difficulty; }).length;
  }

  function getDifficultyCounts(id) {
    const category = get(id);
    if (!category) return { easy: 0, medium: 0, hard: 0, multiple: 0, sequence: 0, all: 0 };
    return {
      easy: category.questions.filter(function (q) { return q.difficulty === "easy"; }).length,
      medium: category.questions.filter(function (q) { return q.difficulty === "medium"; }).length,
      hard: category.questions.filter(function (q) { return q.difficulty === "hard"; }).length,
      multiple: category.questions.filter(function (q) { return q.difficulty === "multiple"; }).length,
      sequence: category.questions.filter(function (q) { return q.difficulty === "sequence"; }).length,
      all: category.questions.length
    };
  }

  function validateMedia(media, prefix, errors) {
    if (media == null) return;
    if (!media || typeof media !== "object" || typeof media.type !== "string") {
      errors.push(prefix + ": media должно быть объектом с полем type");
      return;
    }
    if (media.type === "flag") {
      if (!media.countryId || !global.GeoData || !global.GeoData.COUNTRIES.some(function (c) { return c.id === media.countryId; })) {
        errors.push(prefix + ": media флага ссылается на неизвестную страну");
      }
    } else if (["image", "diagram", "illustration", "svg"].indexOf(media.type) !== -1) {
      if (typeof media.src !== "string" || !media.src.trim() || /^[a-z][a-z0-9+.-]*:/i.test(media.src) || media.src.indexOf("//") === 0 || media.src.split("/").indexOf("..") !== -1) {
        errors.push(prefix + ": изображение должно ссылаться на локальный ресурс проекта");
      }
    } else if (media.type === "formula") {
      if (!(media.content || media.formula)) errors.push(prefix + ": формула не содержит content или formula");
    } else if (media.type === "table") {
      if (!Array.isArray(media.headers) || !Array.isArray(media.rows)) errors.push(prefix + ": таблица должна содержать headers[] и rows[]");
    } else {
      errors.push(prefix + ": неподдерживаемый тип media " + media.type);
    }
  }

  function validateAll() {
    const errors = [];
    const seenIds = new Set();
    const seenQuestionKeys = new Set();
    const counts = {};

    categories.forEach(function (category) {
      counts[category.id] = category.questions.length;
      category.questions.forEach(function (q, index) {
        const prefix = category.id + " / вопрос " + (index + 1);
        if (!q || typeof q !== "object") { errors.push(prefix + ": объект отсутствует или имеет неверный тип"); return; }
        if (!q.id || typeof q.id !== "string") errors.push(prefix + ": отсутствует строковый ID");
        else if (seenIds.has(q.id)) errors.push(prefix + ": дублирующийся ID " + q.id);
        else seenIds.add(q.id);
        if (q.categoryId !== category.id) errors.push(prefix + ": categoryId не совпадает с реестром");
        if (!q.question || typeof q.question !== "string" || !q.question.trim()) errors.push(prefix + ": пустой текст вопроса");
        if (["easy", "medium", "hard", "multiple", "sequence"].indexOf(q.difficulty) === -1) errors.push(prefix + ": неизвестная сложность");
        if (!Array.isArray(q.options) || q.options.length !== 4) {
          errors.push(prefix + ": должно быть ровно четыре варианта ответа");
        } else {
          const optionIds = new Set();
          const optionTexts = new Set();
          q.options.forEach(function (option, optionIndex) {
            if (!option || typeof option !== "object") { errors.push(prefix + ": вариант " + (optionIndex + 1) + " не является объектом"); return; }
            if (!option.id || optionIds.has(option.id)) errors.push(prefix + ": отсутствует или повторяется ID варианта");
            optionIds.add(option.id);
            const text = String(option.text || "").trim();
            if (!text && !option.media) errors.push(prefix + ": пустой вариант " + (optionIndex + 1));
            const normalizedText = text.toLocaleLowerCase("ru").replace(/\s+/g, " ");
            if (normalizedText && optionTexts.has(normalizedText)) errors.push(prefix + ": дублирующийся текст вариантов ответа");
            if (normalizedText) optionTexts.add(normalizedText);
          });
          if (q.difficulty === "multiple") {
            if (!Array.isArray(q.correctOptionIds) || q.correctOptionIds.length > 4) {
              errors.push(prefix + ": множественный вопрос должен содержать correctOptionIds[] с 0–4 элементами");
            } else {
              const correctIds = new Set(q.correctOptionIds);
              if (correctIds.size !== q.correctOptionIds.length) errors.push(prefix + ": correctOptionIds содержит повторы");
              correctIds.forEach(function (id) { if (!optionIds.has(id)) errors.push(prefix + ": correctOptionIds ссылается на неизвестный вариант " + id); });
            }
          } else if (q.difficulty === "sequence") {
            if (!Array.isArray(q.correctSequenceOptionIds) || q.correctSequenceOptionIds.length < 2 || q.correctSequenceOptionIds.length > 4) {
              errors.push(prefix + ": последовательный вопрос должен содержать от 2 до 4 correctSequenceOptionIds");
            } else {
              const sequenceIds = new Set(q.correctSequenceOptionIds);
              if (sequenceIds.size !== q.correctSequenceOptionIds.length) errors.push(prefix + ": последовательность содержит повторяющиеся варианты");
              sequenceIds.forEach(function (id) { if (!optionIds.has(id)) errors.push(prefix + ": последовательность ссылается на неизвестный вариант " + id); });
              if (Number(q.sequenceLength) !== q.correctSequenceOptionIds.length) errors.push(prefix + ": sequenceLength не совпадает с длиной правильной последовательности");
            }
            if (q.correctOptionId || q.correctOptionIds) errors.push(prefix + ": последовательный вопрос не должен использовать поля одиночного/множественного ответа");
          } else {
            if (!q.correctOptionId || !optionIds.has(q.correctOptionId)) errors.push(prefix + ": correctOptionId не ссылается на существующий вариант");
            if (q.correctOptionId && q.options.filter(function (o) { return o.id === q.correctOptionId; }).length !== 1) {
              errors.push(prefix + ": правильный вариант должен быть ровно один");
            }
          }
        }
        if (!q.explanation || typeof q.explanation !== "string" || !q.explanation.trim()) errors.push(prefix + ": отсутствует пояснение");
        validateMedia(q.media, prefix + " (материал вопроса)", errors);
        if (Array.isArray(q.options)) q.options.forEach(function (option, optionIndex) {
          if (option && option.media) validateMedia(option.media, prefix + " (материал варианта " + (optionIndex + 1) + ")", errors);
        });
        if (!Array.isArray(q.sources) || q.sources.length === 0 || q.sources.some(function (s) { return !s || !s.title; })) {
          errors.push(prefix + ": отсутствуют сведения об источнике или способе проверки");
        } else {
          q.sources.forEach(function (source) {
            if (source.url && !/^https:\/\//i.test(source.url)) errors.push(prefix + ": URL источника должен использовать HTTPS");
          });
        }
        const normalizeQuestionKey = function (value) {
          return String(value || "").toLocaleLowerCase("ru").replace(/[ё]/g, "е").replace(/[^\p{L}\p{N}]+/gu, " ").trim();
        };
        const promptKey = normalizeQuestionKey(q.question);
        // Одинаковая инструкция допустима для разных картинок/материалов, если сам объект задания уникален.
        const mediaKey = q.media ? (q.media.type || "media") + ":" + (q.media.countryId || q.media.src || "") : "";
        const key = promptKey + (mediaKey ? "::" + mediaKey : "");
        if (key && seenQuestionKeys.has(category.id + "::" + key)) errors.push(prefix + ": дублирующееся задание (формулировка и материал)");
        if (key) seenQuestionKeys.add(category.id + "::" + key);
      });
      if (category.questions.length < 4) errors.push(category.id + ": менее четырёх вопросов, категория непригодна для игры");
    });

    return { valid: errors.length === 0, totalCategories: categories.length, totalQuestions: seenIds.size, counts: counts, errors: errors };
  }

  global.QuestionCategoryRegistry = {
    register: register,
    get: get,
    getAll: getAll,
    getQuestionCount: getQuestionCount,
    getDifficultyCounts: getDifficultyCounts,
    validateAll: validateAll
  };
})(window);
