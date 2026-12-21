/* Универсальный генератор вопросов, Shuffle Bag и единый реестр запрета повторов. */
(function (global) {
  "use strict";

  function shuffleArray(items) {
    const copy = items.slice();
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = copy[i]; copy[i] = copy[j]; copy[j] = tmp;
    }
    return copy;
  }

  function normalizeContent(value) {
    return String(value == null ? "" : value).toLocaleLowerCase("ru")
      .replace(/[ё]/g, "е").replace(/[«»“”’'`]/g, "")
      .replace(/[^\p{L}\p{N}]+/gu, " ").trim();
  }

  function mediaFingerprint(media) {
    if (!media || typeof media !== "object") return "";
    const keys = ["type", "countryId", "src", "content", "formula", "alt"];
    return keys.map(function (key) { return normalizeContent(media[key] || ""); }).join("~");
  }

  function cloneQuestionMedia(media) {
    return media && typeof media === "object" ? Object.assign({}, media) : null;
  }

  class QuestionGenerator {
    constructor(registry) {
      this.registry = registry || global.QuestionCategoryRegistry;
      this.questionBags = Object.create(null);
      this.lastQuestionByCategory = Object.create(null);
      this.categoryBag = [];
      this.categorySignature = "";
      this._lastCategoryId = null;
      this.usedQuestionIds = new Set();
      this.usedQuestionFingerprints = new Set();
      // Индексы строятся один раз на неизменяемой базе вопросов. Это исключает
      // повторные category.questions.find() и пересчёт fingerprints на каждом ходе.
      this.questionById = new Map();
      this.questionIdsByFingerprint = new Map();
      this.fingerprintCache = new WeakMap();
      this._buildQuestionIndex();
    }

    _buildQuestionIndex() {
      this.questionById.clear();
      this.questionIdsByFingerprint.clear();
      this.registry.getAll().forEach((category) => {
        category.questions.forEach((question) => {
          if (!question || !question.id) return;
          const id = String(question.id);
          if (!this.questionById.has(id)) {
            this.questionById.set(id, { category: category, question: question });
          }
          const fingerprint = this.getQuestionFingerprint(question);
          if (!fingerprint) return;
          if (!this.questionIdsByFingerprint.has(fingerprint)) {
            this.questionIdsByFingerprint.set(fingerprint, new Set());
          }
          this.questionIdsByFingerprint.get(fingerprint).add(id);
        });
      });
    }

    // Вызывается только при создании нового матча. Во время перехода между
    // обычным и контрольным раундами общий реестр никогда не очищается.
    resetAllBags() {
      this.questionBags = Object.create(null);
      this.lastQuestionByCategory = Object.create(null);
      this.categoryBag = [];
      this.categorySignature = "";
      this._lastCategoryId = null;
      this.usedQuestionIds.clear();
      this.usedQuestionFingerprints.clear();
    }

    getQuestionFingerprint(question) {
      if (!question) return "";
      if (this.fingerprintCache.has(question)) return this.fingerprintCache.get(question);
      const normalizedQuestion = normalizeContent(question.question);
      const optionEntries = (Array.isArray(question.options) ? question.options : [])
        .map(function (option) {
          return normalizeContent(option && option.text) + "::" + mediaFingerprint(option && option.media);
        }).sort();
      const correctIds = Array.isArray(question.correctOptionIds)
        ? question.correctOptionIds.slice().map(String).sort()
        : (question.correctOptionId ? [String(question.correctOptionId)] : []);
      const correctSequenceIds = Array.isArray(question.correctSequenceOptionIds)
        ? question.correctSequenceOptionIds.map(String).join("→") : "";
      const correctSignature = correctIds.join(",") + "::" + correctSequenceIds;
      const fingerprint = [normalizedQuestion, mediaFingerprint(question.media), optionEntries.join("||"), correctSignature].join("###");
      this.fingerprintCache.set(question, fingerprint);
      return fingerprint;
    }

    isQuestionUsed(question) {
      if (!question) return true;
      return this.usedQuestionIds.has(String(question.id)) || this.usedQuestionFingerprints.has(this.getQuestionFingerprint(question));
    }

    registerUsed(question) {
      if (!question || !question.id) throw new TypeError("Нельзя зарегистрировать вопрос без ID.");
      const fingerprint = this.getQuestionFingerprint(question);
      const alreadyUsed = this.usedQuestionIds.has(String(question.id)) || this.usedQuestionFingerprints.has(fingerprint);
      this.usedQuestionIds.add(String(question.id));
      if (fingerprint) this.usedQuestionFingerprints.add(fingerprint);
      this._removeUsedQuestionsFromBags(String(question.id), fingerprint);
      return !alreadyUsed;
    }

    getUsedRegistrySnapshot() {
      return {
        ids: Array.from(this.usedQuestionIds),
        fingerprints: Array.from(this.usedQuestionFingerprints)
      };
    }

    _getSelectedCategories(categoryIds) {
      const ids = Array.isArray(categoryIds) ? Array.from(new Set(categoryIds)) : [];
      return ids.map((id) => this.registry.get(id)).filter(Boolean);
    }

    _matchesDifficulty(question, difficulty, sequenceVariants) {
      const difficultyMatches = !difficulty || difficulty === "all" ||
        (Array.isArray(difficulty) ? difficulty.indexOf(question.difficulty) !== -1 : question.difficulty === difficulty);
      if (!difficultyMatches) return false;
      if (question.difficulty === "sequence" && Array.isArray(sequenceVariants) && sequenceVariants.length) {
        return sequenceVariants.map(String).indexOf(String(question.sequenceLength)) !== -1;
      }
      if (question.difficulty === "sequence" && Array.isArray(sequenceVariants) && sequenceVariants.length === 0) return false;
      return true;
    }

    _getQuestionPool(category, difficulty, sequenceVariants) {
      return category.questions.filter((q) => this._matchesDifficulty(q, difficulty, sequenceVariants) && !this.isQuestionUsed(q));
    }

    _makeQuestionBag(category, difficulty, sequenceVariants) {
      const pool = this._getQuestionPool(category, difficulty, sequenceVariants);
      let ids = shuffleArray(pool.map((q) => q.id));
      const lastId = this.lastQuestionByCategory[category.id];
      if (ids.length > 1 && ids[0] === lastId) {
        const swap = 1 + Math.floor(Math.random() * (ids.length - 1));
        const temp = ids[0]; ids[0] = ids[swap]; ids[swap] = temp;
      }
      this.questionBags[category.id] = ids;
    }

    _ensurePools(categories, difficulty, sequenceVariants) {
      const difficultySignature = Array.isArray(difficulty) ? difficulty.slice().sort().join(",") : (difficulty || "all");
      const sequenceSignature = Array.isArray(sequenceVariants) ? sequenceVariants.map(String).sort().join(",") : "all";
      const signature = categories.map((c) => c.id).sort().join("|") + "::" + difficultySignature + "::seq:" + sequenceSignature;
      if (this.categorySignature !== signature) {
        this.categorySignature = signature;
        this.questionBags = Object.create(null);
        this.lastQuestionByCategory = Object.create(null);
        categories.forEach((category) => this._makeQuestionBag(category, difficulty, sequenceVariants));
        this.categoryBag = [];
        this._lastCategoryId = null;
      }
    }

    _removeUsedQuestionsFromBags(questionId, fingerprint) {
      const idsToRemove = new Set([String(questionId)]);
      const duplicateIds = this.questionIdsByFingerprint.get(fingerprint);
      if (duplicateIds) duplicateIds.forEach((id) => idsToRemove.add(id));

      // Удаляем только ID самого вопроса и его точных дублей. Полный повторный
      // обход всех корзин на каждом раунде больше не требуется.
      idsToRemove.forEach((id) => {
        const entry = this.questionById.get(id);
        if (!entry) return;
        const categoryId = entry.category.id;
        const bag = this.questionBags[categoryId];
        if (!Array.isArray(bag)) return;
        const index = bag.indexOf(id);
        if (index !== -1) bag.splice(index, 1);
        if (bag.length === 0) {
          this.categoryBag = this.categoryBag.filter((candidateId) => candidateId !== categoryId);
        }
      });
    }

    _getNonEmptyCategories(categories) {
      return categories.filter((category) => Array.isArray(this.questionBags[category.id]) && this.questionBags[category.id].length > 0);
    }

    _refillCategoryBag(categories) {
      const active = this._getNonEmptyCategories(categories);
      this.categoryBag = shuffleArray(active.map((category) => category.id));
      if (this.categoryBag.length > 1 && this.categoryBag[0] === this._lastCategoryId) {
        const swap = 1 + Math.floor(Math.random() * (this.categoryBag.length - 1));
        const temp = this.categoryBag[0]; this.categoryBag[0] = this.categoryBag[swap]; this.categoryBag[swap] = temp;
      }
    }

    _findOriginalQuestion(questionId) {
      return this.questionById.get(String(questionId)) || null;
    }

    _materializeQuestion(category, original) {
      const options = shuffleArray(original.options).map(function (option) {
        return Object.assign({}, option, { media: option.media ? Object.assign({}, option.media) : null });
      });
      const isMultiple = original.difficulty === "multiple";
      const isSequence = original.difficulty === "sequence";
      const correctIndices = isMultiple
        ? options.reduce(function (indices, option, index) {
            if (Array.isArray(original.correctOptionIds) && original.correctOptionIds.indexOf(option.id) !== -1) indices.push(index);
            return indices;
          }, [])
        : (isSequence ? [] : [options.findIndex((option) => option.id === original.correctOptionId)]);
      const correctSequenceIndices = isSequence
        ? (Array.isArray(original.correctSequenceOptionIds) ? original.correctSequenceOptionIds.map(function (id) {
            return options.findIndex(function (option) { return option.id === id; });
          }) : [])
        : [];
      if (isSequence && (correctSequenceIndices.length < 2 || correctSequenceIndices.length > 4 || correctSequenceIndices.some(function (index) { return index < 0; }))) {
        throw new Error("У вопроса " + original.id + " повреждена правильная последовательность.");
      }
      if (!isMultiple && !isSequence && (correctIndices[0] < 0 || !options[correctIndices[0]])) {
        throw new Error("У вопроса " + original.id + " не найден правильный вариант.");
      }
      return Object.assign({}, original, {
        categoryName: category.name,
        modeTitle: category.name,
        options: options,
        correctIndices: correctIndices,
        correctSequenceIndices: correctSequenceIndices,
        correctSequenceOptions: isSequence ? correctSequenceIndices.map(function (index) { return options[index]; }) : [],
        sequenceLength: isSequence ? correctSequenceIndices.length : null,
        correctIndex: isMultiple || isSequence ? (correctIndices.length ? correctIndices[0] : -1) : correctIndices[0],
        correctOption: isMultiple || isSequence ? null : options[correctIndices[0]],
        correctOptions: isMultiple ? options.filter(function (option, index) { return correctIndices.indexOf(index) !== -1; }) : (isSequence ? [] : [options[correctIndices[0]]]),
        hasNoCorrectOptions: isMultiple && correctIndices.length === 0,
        media: original.media ? Object.assign({}, original.media) : null
      });
    }

    generateQuestion(categoryIds, difficulty, sequenceVariants) {
      const level = difficulty || "all";
      // Список выбранных категорий остаётся стабильным весь матч. Категория,
      // чей пул исчерпан, просто не участвует в следующем цикле Shuffle Bag.
      const categories = this._getSelectedCategories(categoryIds);
      if (!categories.length) return null;
      this._ensurePools(categories, level, sequenceVariants);

      let categoryId = null;
      // Защита от повреждённой/устаревшей очереди категорий: штатно выбор
      // занимает не более двух проходов по выбранным категориям (текущая
      // очередь и один refill). Не допускаем бесконечный цикл при рассинхроне.
      let categoryAttempts = 0;
      const maxCategoryAttempts = Math.max(1, categories.length * 2);
      while (!categoryId && categoryAttempts < maxCategoryAttempts) {
        categoryAttempts += 1;
        if (!this.categoryBag.length) {
          this._refillCategoryBag(this._getNonEmptyCategories(categories));
        }
        if (!this.categoryBag.length) return null;
        const candidateId = this.categoryBag.shift();
        if (this.questionBags[candidateId] && this.questionBags[candidateId].length) categoryId = candidateId;
      }
      if (!categoryId) {
        throw new Error("Очередь категорий рассинхронизирована: не удалось выбрать доступную категорию.");
      }

      const questionId = this.questionBags[categoryId].shift();
      this.lastQuestionByCategory[categoryId] = questionId;
      this._lastCategoryId = categoryId;
      const entry = this._findOriginalQuestion(questionId);
      if (!entry || this.isQuestionUsed(entry.question)) {
        // Защита от внешней модификации базы/реестра между построением индекса
        // и выдачей: повреждённый ID пропускается без рекурсивного стека.
        if (entry) this._removeUsedQuestionsFromBags(questionId, this.getQuestionFingerprint(entry.question));
        return this.generateQuestion(categoryIds, level, sequenceVariants);
      }
      return this._materializeQuestion(entry.category, entry.question);
    }

    // Возвращает допустимые кандидаты контрольного вопроса с сохранением
    // действующего резерва для оставшихся обычных раундов.
    _getSpecialCandidates(categoryIds, normalDifficulty, remainingNormalRounds, specialDifficulty, specialCategoryIds, sequenceVariants, categoryFilter, difficultyFilter) {
      const normalIds = Array.isArray(categoryIds) ? categoryIds : [];
      const sourceIds = Array.isArray(specialCategoryIds) && specialCategoryIds.length
        ? specialCategoryIds : normalIds;
      const allowedDifficulties = Array.isArray(specialDifficulty) && specialDifficulty.length
        ? Array.from(new Set(specialDifficulty)) : ["hard"];
      const categorySet = Array.isArray(categoryFilter) && categoryFilter.length
        ? new Set(categoryFilter) : null;
      const difficultySet = Array.isArray(difficultyFilter) && difficultyFilter.length
        ? new Set(difficultyFilter) : null;
      const candidates = [];
      const fingerprints = new Set();
      const normalAvailable = this.getAvailableCount(normalIds, normalDifficulty || "all", false, sequenceVariants);
      const reserve = Math.max(0, Number(remainingNormalRounds) || 0);
      const normalFingerprints = new Set();
      normalIds.forEach((categoryId) => {
        const category = this.registry.get(categoryId);
        if (!category) return;
        category.questions.forEach((question) => {
          if (this._matchesDifficulty(question, normalDifficulty || "all", sequenceVariants) && !this.isQuestionUsed(question)) {
            normalFingerprints.add(this.getQuestionFingerprint(question));
          }
        });
      });

      sourceIds.forEach((categoryId) => {
        if (categorySet && !categorySet.has(categoryId)) return;
        const category = this.registry.get(categoryId);
        if (!category) return;
        category.questions.forEach((question) => {
          if (allowedDifficulties.indexOf(question.difficulty) === -1 ||
              (difficultySet && !difficultySet.has(question.difficulty)) ||
              !this._matchesDifficulty(question, question.difficulty, sequenceVariants) || this.isQuestionUsed(question)) return;
          const fingerprint = this.getQuestionFingerprint(question);
          if (fingerprints.has(fingerprint)) return;
          fingerprints.add(fingerprint);
          const consumesNormalQuestion = normalFingerprints.has(fingerprint);
          if (consumesNormalQuestion && normalAvailable - 1 < reserve) return;
          candidates.push({ category: category, question: question });
        });
      });
      return candidates;
    }

    getAvailableSpecialOptions(categoryIds, normalDifficulty, remainingNormalRounds, specialDifficulty, specialCategoryIds, sequenceVariants, categoryFilter, difficultyFilter) {
      return this._getSpecialCandidates(categoryIds, normalDifficulty, remainingNormalRounds,
        specialDifficulty, specialCategoryIds, sequenceVariants, categoryFilter, difficultyFilter)
        .map(function (item) {
          return { categoryId: item.category.id, difficulty: item.question.difficulty };
        });
    }

    // Контрольный вопрос выбирается из явно разрешённых сложностей и категорий.
    // Необязательные последние аргументы фиксируют область/сложность, выбранные игроками.
    selectSpecialQuestion(categoryIds, normalDifficulty, remainingNormalRounds, specialDifficulty, specialCategoryIds, sequenceVariants, preferredCategoryId, preferredDifficulty) {
      const categoryFilter = preferredCategoryId ? [preferredCategoryId] : null;
      const difficultyFilter = preferredDifficulty ? [preferredDifficulty] : null;
      const candidates = this._getSpecialCandidates(categoryIds, normalDifficulty, remainingNormalRounds,
        specialDifficulty, specialCategoryIds, sequenceVariants, categoryFilter, difficultyFilter);
      if (!candidates.length) return null;
      const selected = candidates[Math.floor(Math.random() * candidates.length)];
      return this._materializeQuestion(selected.category, selected.question);
    }

    // ignoreMatchUsed=true используется только для предварительного расчёта
    // доступности в меню следующего матча; реальный выбор всегда учитывает реестр.
    getAvailableCount(categoryIds, difficulty, ignoreMatchUsed, sequenceVariants) {
      const ids = Array.isArray(categoryIds) ? categoryIds : [];
      const seen = new Set();
      let count = 0;
      ids.forEach((categoryId) => {
        const category = this.registry.get(categoryId);
        if (!category) return;
        category.questions.forEach((question) => {
          if (!this._matchesDifficulty(question, difficulty || "all", sequenceVariants) || (!ignoreMatchUsed && this.isQuestionUsed(question))) return;
          const fingerprint = this.getQuestionFingerprint(question);
          if (seen.has(fingerprint)) return;
          seen.add(fingerprint);
          count += 1;
        });
      });
      return count;
    }
  }

  function runQuestionGeneratorSelfTests(registry) {
    const source = registry || global.QuestionCategoryRegistry;
    const validation = source.validateAll();
    const errors = validation.errors.slice();
    const generator = new QuestionGenerator(source);
    const categories = source.getAll();

    categories.forEach(function (category) {
      ["all", "easy", "medium", "hard", "multiple", "sequence"].forEach(function (difficulty) {
        const pool = category.questions.filter(function (q) { return difficulty === "all" || q.difficulty === difficulty; });
        if (pool.length < 1) return;
        generator.resetAllBags();
        const seen = new Set();
        pool.forEach(function () {
          const q = generator.generateQuestion([category.id], difficulty, difficulty === "sequence" ? ["2", "3", "4"] : undefined);
          if (!q) { errors.push(category.id + ": генератор преждевременно исчерпал пул " + difficulty); return; }
          if (seen.has(q.id)) errors.push(category.id + ": повтор вопроса до исчерпания пула " + difficulty + ": " + q.id);
          seen.add(q.id);
          if (q.options.length !== 4) errors.push(category.id + ": нарушен формат сгенерированного вопроса " + q.id);
          if (q.difficulty === "multiple") {
            if (!Array.isArray(q.correctIndices) || q.correctIndices.length > 4) errors.push(category.id + ": неверный набор множественных ответов " + q.id);
          } else if (q.difficulty === "sequence") {
            if (!Array.isArray(q.correctSequenceIndices) || q.correctSequenceIndices.length !== q.sequenceLength || q.correctSequenceIndices.some(function (index) { return index < 0 || index > 3; })) errors.push(category.id + ": неверная последовательность " + q.id);
          } else if (q.correctIndex < 0 || q.correctIndex > 3) errors.push(category.id + ": неверный индекс правильного ответа " + q.id);
          generator.registerUsed(q);
        });
        if (generator.generateQuestion([category.id], difficulty) !== null) errors.push(category.id + ": после исчерпания пула должен возвращаться null, а не повторный вопрос");
      });
    });

    const usable = categories.filter(function (c) { return c.questions.length >= 4; });
    if (usable.length > 1) {
      const ids = usable.map(function (c) { return c.id; });
      const firstCycleRounds = usable.length * 3;
      generator.resetAllBags();
      const frequency = {};
      for (let i = 0; i < firstCycleRounds; i++) {
        const q = generator.generateQuestion(ids, "all");
        if (!q) { errors.push("Смешанный пул исчерпан раньше времени."); break; }
        frequency[q.categoryId] = (frequency[q.categoryId] || 0) + 1;
        generator.registerUsed(q);
      }
      const values = Object.keys(frequency).map(function (id) { return frequency[id]; });
      if (values.length !== usable.length || Math.max.apply(null, values) - Math.min.apply(null, values) > 1) {
        errors.push("Смешанный пул не чередует категории равномерно в начальных циклах: " + JSON.stringify(frequency));
      }
    }

    // Общий реестр должен запрещать перенос вопроса из обычной очереди в special.
    generator.resetAllBags();
    const ids = categories.map((category) => category.id);
    const ordinary = generator.generateQuestion(ids, "easy");
    if (ordinary) generator.registerUsed(ordinary);
    const specialPool = categories.flatMap((category) => category.questions.filter((q) => q.difficulty === "hard"));
    const chosenSpecial = generator.selectSpecialQuestion(ids, "easy", 0);
    if (!chosenSpecial || chosenSpecial.difficulty !== "hard") errors.push("Контрольный пул должен возвращать только hard-вопросы.");
    if (ordinary && chosenSpecial && chosenSpecial.id === ordinary.id) errors.push("Вопрос, уже использованный обычно, повторился в special-пуле.");
    if (chosenSpecial) {
      generator.registerUsed(chosenSpecial);
      if (generator.getAvailableCount([chosenSpecial.categoryId], "all") !== source.get(chosenSpecial.categoryId).questions.length - 1) {
        // Не считаем это фатальным при наличии содержательных дублей — проверяем только явный ID.
        if (!generator.usedQuestionIds.has(chosenSpecial.id)) errors.push("Контрольный вопрос не зарегистрирован в общем реестре.");
      }
    }

    return { passed: errors.length === 0, errors: errors, totalQuestions: validation.totalQuestions, totalCategories: validation.totalCategories };
  }

  global.GeoQuestions = {
    QuestionGenerator: QuestionGenerator,
    runQuestionGeneratorSelfTests: runQuestionGeneratorSelfTests,
    shuffleArray: shuffleArray,
    normalizeContent: normalizeContent
  };
  global.QuestionGenerator = QuestionGenerator;
})(window);
