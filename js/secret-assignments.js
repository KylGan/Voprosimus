/* =====================================================================
   ВОПРОСИМУС — ГЕНЕРАТОР И ПРОГРЕСС СЕКРЕТНЫХ ЗАДАНИЙ
   От одного до пяти сбалансированных вариантов на каждую отдельную игру/матч.
   ===================================================================== */
(function (global) {
  "use strict";

  const DIFFICULTY_LABELS = Object.freeze({
    easy: "лёгкой сложности",
    medium: "средней сложности",
    hard: "высокой сложности",
    multiple: "множественной сложности",
    sequence: "последовательной сложности"
  });

  function clamp(value, min, max) {
    return Math.max(min, Math.min(max, Number(value) || 0));
  }

  function randomUnit(randomFn) {
    const raw = typeof randomFn === "function" ? Number(randomFn()) : Math.random();
    return Number.isFinite(raw) ? Math.max(0, Math.min(0.999999999999, raw)) : Math.random();
  }

  function randomInt(min, max, randomFn) {
    return Math.floor(randomUnit(randomFn) * (max - min + 1)) + min;
  }

  function shuffle(items, randomFn) {
    const result = items.slice();
    for (let i = result.length - 1; i > 0; i--) {
      const j = randomInt(0, i, randomFn);
      const temp = result[i];
      result[i] = result[j];
      result[j] = temp;
    }
    return result;
  }

  function estimateRoundCount(config, actualInitialTimeSec) {
    const cfg = config || {};
    if (cfg.durationMode === "rounds") return clamp(Math.floor(Number(cfg.rounds) || 10), 1, 999);
    if (cfg.durationMode === "score") {
      return clamp(Math.ceil((Number(cfg.targetScore) || 20) / 1.5), 6, 30);
    }
    if (cfg.durationMode === "time") {
      const seconds = Number(actualInitialTimeSec) || Number(cfg.timeLimitFixedSec) || 90;
      // Около 10 секунд активного ответа на одну завершённую задачу —
      // консервативная оценка для личных таймеров, а не лимит раундов.
      return clamp(Math.ceil(seconds / 10), 5, 24);
    }
    return clamp(Math.floor(Number(cfg.rounds) || 10), 1, 999);
  }

  function averageChancePercent(config, minKey, maxKey, defaultMin, defaultMax) {
    const cfg = config || {};
    const rawMin = Number(cfg[minKey]);
    const rawMax = Number(cfg[maxKey]);
    const min = Number.isFinite(rawMin) ? clamp(rawMin, 0, 100) : defaultMin;
    const max = Number.isFinite(rawMax) ? clamp(rawMax, min, 100) : defaultMax;
    return (min + Math.max(min, max)) / 2;
  }

  function expectedSpecialRounds(config, estimatedRounds) {
    const cfg = config || {};
    if (!cfg.specialQuestionsEnabled) return 0;
    const rounds = Math.max(0, Math.floor(Number(estimatedRounds) || 0));
    if (cfg.specialFrequencyMode === "random") {
      const chance = averageChancePercent(cfg, "specialRandomChanceMinPercent", "specialRandomChanceMaxPercent", 14, 34) / 100;
      // Контрольный вопрос занимает отдельный слот: S = N × p, T = N + S.
      return Math.max(0, Math.floor(rounds * chance / (1 + chance)));
    }
    const interval = clamp(cfg.specialFixedInterval, 1, 999) || 5;
    return Math.max(0, Math.floor(rounds / (interval + 1)));
  }

  function expectedMathRounds(config, estimatedRounds, specialPoolAvailable) {
    const cfg = config || {};
    if (!cfg.mathQuestionsEnabled) return 0;
    const rounds = Math.max(0, Math.floor(Number(estimatedRounds) || 0));
    const hasSpecialPool = cfg.specialQuestionsEnabled && (specialPoolAvailable == null || Number(specialPoolAvailable) > 0);
    const specialLimit = hasSpecialPool
      ? Math.min(Math.max(0, Math.floor(Number(specialPoolAvailable) || rounds)), expectedSpecialRounds(cfg, rounds))
      : 0;
    const normalSlots = Math.max(0, rounds - specialLimit);
    if (cfg.mathFrequencyMode === "random") {
      const chance = averageChancePercent(cfg, "mathRandomChanceMinPercent", "mathRandomChanceMaxPercent", 14, 34) / 100;
      return Math.max(0, Math.floor(normalSlots * chance));
    }
    const interval = clamp(cfg.mathFixedInterval, 1, 999) || 4;
    return Math.max(0, Math.floor(normalSlots / (interval + 1)));
  }

  function expectedRiskOpportunities(config, estimatedNormalRounds) {
    const cfg = config || {};
    if (!cfg.riskEnabled) return 0;
    if (cfg.riskFrequencyMode === "random") {
      const min = Number.isFinite(Number(cfg.riskRandomChanceMinPercent))
        ? clamp(cfg.riskRandomChanceMinPercent, 0, 100) : 50;
      const max = Number.isFinite(Number(cfg.riskRandomChanceMaxPercent))
        ? clamp(cfg.riskRandomChanceMaxPercent, min, 100) : min;
      return Math.max(0, Number(estimatedNormalRounds) || 0) * ((min + max) / 200);
    }
    const interval = clamp(cfg.riskFrequency, 1, 999) || 1;
    return Math.floor(Math.max(0, Number(estimatedNormalRounds) || 0) / interval);
  }

  function expectedRefusalOpportunities(config, estimatedRounds) {
    const cfg = config || {};
    if (!cfg.answerOrRefusalEnabled) return 0;
    const rounds = Math.max(0, Math.floor(Number(estimatedRounds) || 0));
    if (cfg.answerOrRefusalFrequencyMode === "random") {
      const chance = averageChancePercent(cfg, "answerOrRefusalRandomChanceMinPercent", "answerOrRefusalRandomChanceMaxPercent", 14, 34) / 100;
      return Math.max(0, Math.floor(rounds * chance));
    }
    const interval = clamp(cfg.answerOrRefusalFixedInterval, 1, 999) || 1;
    return Math.floor(rounds / interval);
  }

  function makeTask(type, target, extra) {
    const data = Object.assign({ type: type, target: Math.max(1, Math.floor(Number(target) || 1)) }, extra || {});
    const n = data.target;
    if (type === "category_answers") {
      data.id = type + ":" + data.categoryId + ":" + n;
      data.title = "Ответить на " + n + " вопросов по области «" + data.categoryName + "»";
      data.description = "Засчитывается любой зафиксированный ответ в этой области — правильный или неправильный. Отказ и тайм-аут не учитываются.";
    } else if (type === "category_correct_answers") {
      data.id = type + ":" + data.categoryId + ":" + n;
      data.title = "Правильно ответить на " + n + " вопросов по области «" + data.categoryName + "»";
      data.description = "Учитываются только полностью правильные ответы в этой области. Для множественных и последовательных вопросов требуется полностью верное решение.";
    } else if (type === "category_faster_answers") {
      data.id = type + ":" + data.categoryId + ":" + n;
      data.title = "Ответить быстрее соперника на " + n + " вопросов по области «" + data.categoryName + "»";
      data.description = "Засчитываются только раунды этой области, в которых оба игрока ответили, а ваш ответ был быстрее.";
    } else if (type === "category_positive_rounds") {
      data.id = type + ":" + data.categoryId + ":" + n;
      data.title = "Получить положительный результат в " + n + " раундах по области «" + data.categoryName + "»";
      data.description = "Засчитываются раунды этой области, за которые вам начислены положительные очки.";
    } else if (type === "category_fast_answers") {
      data.id = type + ":" + data.categoryId + ":" + n;
      data.title = "Ответить быстрее 10 секунд на " + n + " вопросов по области «" + data.categoryName + "»";
      data.description = "Засчитываются подтверждённые ответы в этой области, отправленные не позднее чем через 10 секунд после появления вопроса.";
    } else if (type === "category_win_rounds") {
      data.id = type + ":" + data.categoryId + ":" + n;
      data.title = "Выиграть " + n + " раундов по области «" + data.categoryName + "»";
      data.description = "Учитываются только выигранные раунды этой области знаний.";
    } else if (type === "category_correct_streak") {
      data.id = type + ":" + data.categoryId + ":" + n;
      data.title = "Дать " + n + " правильных ответов подряд по области «" + data.categoryName + "»";
      data.description = "Каждый ответ серии должен быть полностью правильным и относиться к этой области. Любой другой результат прерывает серию.";
    } else if (type === "difficulty_answers") {
      data.id = type + ":" + data.difficulty + ":" + n;
      data.title = "Ответить на " + n + " вопросов " + (DIFFICULTY_LABELS[data.difficulty] || "выбранной сложности");
      data.description = "Нужно зафиксировать ответ на вопрос этой сложности. Контрольные вопросы также учитываются, если используют эту сложность.";
    } else if (type === "difficulty_correct_answers") {
      data.id = type + ":" + data.difficulty + ":" + n;
      data.title = "Правильно ответить на " + n + " вопросов " + (DIFFICULTY_LABELS[data.difficulty] || "выбранной сложности");
      data.description = "Учитываются только полностью правильные ответы указанной сложности, включая множественные и последовательные вопросы.";
    } else if (type === "difficulty_faster_answers") {
      data.id = type + ":" + data.difficulty + ":" + n;
      data.title = "Ответить быстрее соперника на " + n + " вопросов " + (DIFFICULTY_LABELS[data.difficulty] || "выбранной сложности");
      data.description = "Засчитываются только вопросы указанной сложности, на которые оба игрока ответили, причём ваш ответ был быстрее.";
    } else if (type === "difficulty_positive_rounds") {
      data.id = type + ":" + data.difficulty + ":" + n;
      data.title = "Получить положительный результат в " + n + " раундах " + (DIFFICULTY_LABELS[data.difficulty] || "выбранной сложности");
      data.description = "Засчитываются раунды указанной сложности, за которые вам начислены положительные очки.";
    } else if (type === "difficulty_fast_answers") {
      data.id = type + ":" + data.difficulty + ":" + n;
      data.title = "Ответить быстрее 10 секунд на " + n + " вопросов " + (DIFFICULTY_LABELS[data.difficulty] || "выбранной сложности");
      data.description = "Засчитываются подтверждённые ответы на вопросы указанной сложности, отправленные не позднее чем через 10 секунд после появления вопроса.";
    } else if (type === "difficulty_win_rounds") {
      data.id = type + ":" + data.difficulty + ":" + n;
      data.title = "Выиграть " + n + " раундов " + (DIFFICULTY_LABELS[data.difficulty] || "выбранной сложности");
      data.description = "Учитываются только выигранные раунды указанной сложности.";
    } else if (type === "difficulty_correct_streak") {
      data.id = type + ":" + data.difficulty + ":" + n;
      data.title = "Дать " + n + " правильных ответов подряд " + (DIFFICULTY_LABELS[data.difficulty] || "выбранной сложности");
      data.description = "Каждый ответ серии должен быть полностью правильным и относиться к указанной сложности. Любой другой результат прерывает серию.";
    } else if (type === "math_answer_questions") {
      data.id = type + ":" + n;
      data.title = "Ответить на " + n + " математических заданий";
      data.description = "Учитываются подтверждённые числовые ответы в математических примерах и уравнениях. Отказ и тайм-аут не считаются.";
    } else if (type === "math_correct_answers") {
      data.id = type + ":" + n;
      data.title = "Решить правильно " + n + " математических заданий";
      data.description = "Учитываются только точные числовые ответы, а не победы за близость к правильному значению.";
    } else if (type === "math_win_rounds") {
      data.id = type + ":" + n;
      data.title = "Выиграть " + n + " математических раундов";
      data.description = "Учитываются победы в математических примерах и уравнениях, включая победу за более близкий неверный ответ.";
    } else if (type === "math_positive_rounds") {
      data.id = type + ":" + n;
      data.title = "Получить положительные очки в " + n + " математических раундах";
      data.description = "Засчитываются математические задания, за которые вам начислены положительные очки.";
    } else if (type === "math_fast_answers") {
      data.id = type + ":" + n;
      data.title = "Решить быстрее 10 секунд " + n + " математических заданий";
      data.description = "Засчитываются подтверждённые числовые ответы, введённые не позднее чем через 10 секунд после появления задания.";
    } else if (type === "confident_risk") {
      data.id = type + ":" + n;
      data.title = "Выбрать «Уверенно» в «Праве на риск» " + n + " раз";
      data.description = "Учитываются только собственные подтверждённые выборы «Уверенно», сделанные вручную перед обычным вопросом.";
    } else if (type === "faster_answers") {
      data.id = type + ":" + n;
      data.title = "Ответить быстрее соперника " + n + " раз";
      data.description = "Засчитывается раунд, в котором оба игрока дали ответ, а ваше время ответа оказалось меньше времени соперника. Отказы и тайм-ауты не считаются.";
    } else if (type === "positive_rounds") {
      data.id = type + ":" + n;
      data.title = "Получить положительные очки в " + n + " раундах";
      data.description = "Засчитывается каждый раунд, за который вам начислены положительные очки, включая математические и контрольные раунды.";
    } else if (type === "fast_answers") {
      data.id = type + ":" + n;
      data.title = "Ответить быстрее 10 секунд " + n + " раз";
      data.description = "Засчитываются подтверждённые ответы, отправленные не позднее чем через 10 секунд после появления вопроса.";
    } else if (type === "maximum_streak_bonus") {
      data.id = type + ":" + n;
      data.title = "Получить максимальный бонус за серию побед " + n + " раз";
      data.description = "Нужно получить максимальный бонус серии — +2 очка — указанное количество раз.";
    } else if (type === "refusals") {
      data.id = type + ":" + n;
      data.title = "Использовать отказ от ответа " + n + " раз";
      data.description = "Учитываются только ручные отказы. Тайм-аут не считается отказом.";
    } else if (type === "special_answers") {
      data.id = type + ":" + n;
      data.title = "Ответить на " + n + " контрольных вопросов";
      data.description = "Засчитывается любой зафиксированный ответ на контрольный вопрос, независимо от правильности. Отказ и тайм-аут не учитываются.";
    } else if (type === "correct_answers") {
      data.id = type + ":" + n;
      data.title = "Правильно ответить на " + n + " вопросов";
      data.description = "В множественных и последовательных вопросах засчитывается только полностью правильный ответ.";
    } else if (type === "answer_questions") {
      data.id = type + ":" + n;
      data.title = "Дать ответы на " + n + " вопросов";
      data.description = "Засчитывается любой подтверждённый ответ — правильный или неправильный. Отказ и тайм-аут не учитываются.";
    } else if (type === "win_rounds") {
      data.id = type + ":" + n;
      data.title = "Выиграть " + n + " раундов";
      data.description = "Засчитывается раунд, в котором итоговый результат игрока выше результата соперника, в том числе в контрольных и специальных форматах.";
    } else if (type === "correct_streak") {
      data.id = type + ":" + n;
      data.title = "Дать " + n + " правильных ответов подряд";
      data.description = "Каждый следующий ответ должен быть полностью правильным. Ошибка, отказ или тайм-аут прерывают последовательность.";
    }
    return data;
  }

  function buildTargetVariants(maxPossible) {
    const max = Math.max(1, Math.floor(Number(maxPossible) || 1));
    if (max <= 5) return Array.from({ length: max }, function (_, index) { return index + 1; });
    const values = [1, Math.ceil(max * 0.2), Math.ceil(max * 0.3), Math.ceil(max * 0.4), Math.ceil(max * 0.5)];
    const result = [];
    values.forEach(function (value) {
      const safe = Math.max(1, Math.min(max, value));
      if (result.indexOf(safe) === -1) result.push(safe);
    });
    for (let value = 1; result.length < 5 && value <= max; value++) {
      if (result.indexOf(value) === -1) result.push(value);
    }
    return result.sort(function (a, b) { return a - b; }).slice(0, 5);
  }

  function generateOptions(config, context, randomFn) {
    const cfg = config || {};
    const ctx = context || {};
    const estimatedRounds = Math.max(1, Number(ctx.estimatedRounds) || estimateRoundCount(cfg));
    const requestedOptionCount = Math.max(1, Math.min(5, Math.floor(Number(cfg.secretAssignmentsOptionCount) || 5)));
    const normalRounds = Number.isFinite(Number(ctx.estimatedNormalRounds))
      ? Math.max(0, Number(ctx.estimatedNormalRounds))
      : Math.max(0, estimatedRounds - (Number(ctx.expectedSpecialRounds) || 0));
    const include = {
      categories: cfg.secretAssignmentsIncludeCategories !== false,
      difficulties: cfg.secretAssignmentsIncludeDifficulties !== false,
      mechanics: cfg.secretAssignmentsIncludeMechanics !== false,
      universal: cfg.secretAssignmentsIncludeUniversal !== false
    };
    if (!include.categories && !include.difficulties && !include.mechanics && !include.universal) include.universal = true;

    const candidateGroups = { categories: [], difficulties: [], mechanics: [], universal: [] };
    const seen = new Set();
    function add(group, task) {
      if (!task || !task.id || seen.has(task.id)) return;
      seen.add(task.id);
      candidateGroups[group].push(task);
    }
    function addTargetVariants(group, type, maxPossible, extra) {
      buildTargetVariants(maxPossible).forEach(function (target) {
        add(group, makeTask(type, target, extra));
      });
    }
    function pickOne(group) {
      if (!candidateGroups[group].length) return null;
      const preferredType = group === "categories" ? "category_answers" :
        group === "difficulties" ? "difficulty_answers" : null;
      const preferred = preferredType && candidateGroups[group].find(function (item) { return item.type === preferredType; });
      const selected = preferred || shuffle(candidateGroups[group], randomFn)[0];
      candidateGroups[group] = candidateGroups[group].filter(function (item) { return item.id !== selected.id; });
      return selected;
    }

    const categories = Array.isArray(ctx.categories) ? ctx.categories : [];
    if (include.categories) {
      categories.forEach(function (category) {
        if (!category || !category.id || !category.name) return;
        const maxPossible = Math.max(1, Math.min(estimatedRounds,
          Math.ceil(estimatedRounds / Math.max(1, categories.length))));
        (ctx.soloMode
          ? ["category_answers", "category_correct_answers", "category_fast_answers", "category_positive_rounds", "category_correct_streak"]
          : ["category_answers", "category_correct_answers", "category_faster_answers", "category_win_rounds", "category_correct_streak"])
          .forEach(function (type) {
            addTargetVariants("categories", type, Math.max(1, maxPossible), { categoryId: category.id, categoryName: category.name });
          });
      });
    }

    const difficulties = Array.isArray(ctx.difficulties) ? ctx.difficulties : [];
    if (include.difficulties) {
      difficulties.forEach(function (difficulty) {
        if (!difficulty || !difficulty.id || !DIFFICULTY_LABELS[difficulty.id]) return;
        const maxPossible = Math.max(1, Math.min(estimatedRounds,
          Math.ceil(estimatedRounds / Math.max(1, difficulties.length))));
        (ctx.soloMode
          ? ["difficulty_answers", "difficulty_correct_answers", "difficulty_fast_answers", "difficulty_positive_rounds", "difficulty_correct_streak"]
          : ["difficulty_answers", "difficulty_correct_answers", "difficulty_faster_answers", "difficulty_win_rounds", "difficulty_correct_streak"])
          .forEach(function (type) {
            addTargetVariants("difficulties", type, maxPossible, { difficulty: difficulty.id });
          });
      });
    }

    if (include.universal) {
      // Универсальная категория содержит несколько самостоятельных целей; целевые
      // значения ограничены ожидаемым числом раундов, чтобы не создавать невыполнимые планы.
      if (ctx.soloMode) addTargetVariants("universal", "fast_answers", estimatedRounds);
      else addTargetVariants("universal", "faster_answers", estimatedRounds);
      addTargetVariants("universal", "correct_answers", estimatedRounds);
      const correctStreakTarget = Math.min(estimatedRounds, Math.max(2, Math.min(4, Math.floor(estimatedRounds / 4))));
      add("universal", makeTask("correct_streak", Math.max(1, correctStreakTarget)));
      addTargetVariants("universal", "answer_questions", estimatedRounds);
      if (ctx.soloMode) addTargetVariants("universal", "positive_rounds", estimatedRounds);
      else addTargetVariants("universal", "win_rounds", estimatedRounds);
    }

    if (include.mechanics) {
      const mathCount = Number.isFinite(Number(ctx.expectedMathRounds))
        ? Math.max(0, Number(ctx.expectedMathRounds))
        : expectedMathRounds(cfg, estimatedRounds, ctx.specialPoolAvailable);
      if (cfg.mathQuestionsEnabled && mathCount >= 1) {
        addTargetVariants("mechanics", "math_answer_questions", mathCount);
        addTargetVariants("mechanics", "math_correct_answers", mathCount);
        addTargetVariants("mechanics", ctx.soloMode ? "math_positive_rounds" : "math_win_rounds", mathCount);
        if (ctx.soloMode) addTargetVariants("mechanics", "math_fast_answers", mathCount);
      }
      // Специальные цели появляются только при включённой и реально доступной механике.
      if (cfg.winStreakEnabled !== false && normalRounds >= 5) {
        const streakOpportunities = Math.max(1, normalRounds - 4);
        addTargetVariants("mechanics", "maximum_streak_bonus", streakOpportunities);
      }
      const riskOpportunities = expectedRiskOpportunities(cfg, normalRounds);
      if (cfg.riskEnabled && normalRounds >= 1 && riskOpportunities >= 1) {
        addTargetVariants("mechanics", "confident_risk", riskOpportunities);
      }
      const refusalOpportunities = expectedRefusalOpportunities(cfg, estimatedRounds);
      if (cfg.answerOrRefusalEnabled && refusalOpportunities >= 1) {
        addTargetVariants("mechanics", "refusals", refusalOpportunities);
      }
      const specialCount = Number.isFinite(Number(ctx.expectedSpecialRounds))
        ? Math.max(0, Number(ctx.expectedSpecialRounds))
        : expectedSpecialRounds(cfg, estimatedRounds);
      const hasSpecialPool = ctx.specialPoolAvailable == null ? true : Number(ctx.specialPoolAvailable) > 0;
      if (cfg.specialQuestionsEnabled && hasSpecialPool && specialCount >= 1) {
        addTargetVariants("mechanics", "special_answers", specialCount);
      }
    }

    // Сначала берём по одному варианту из каждой выбранной и доступной категории,
    // затем добираем случайные варианты только из разрешённых пользователем категорий.
    const groupOrder = ["categories", "difficulties", "mechanics", "universal"]
      .filter(function (group) { return include[group] && candidateGroups[group].length > 0; });
    const selected = [];
    const selectedIds = new Set();
    function take(task) {
      if (!task || selectedIds.has(task.id) || selected.length >= requestedOptionCount) return;
      selectedIds.add(task.id);
      selected.push(task);
    }
    groupOrder.forEach(function (group) { take(pickOne(group)); });

    // Сначала расширяем список разными типами задач внутри разрешённых групп,
    // а уже затем — другими порогами одной задачи. Это предотвращает ситуацию,
    // когда варианты отличаются только числом N.
    groupOrder.forEach(function (group) {
      if (selected.length >= requestedOptionCount) return;
      const pool = shuffle(candidateGroups[group], randomFn);
      const types = selected.filter(function (chosen) {
        return candidateGroups[group].some(function (candidate) { return candidate.type === chosen.type; });
      }).map(function (chosen) { return chosen.type; });
      pool.forEach(function (task) {
        if (selected.length >= requestedOptionCount || types.indexOf(task.type) !== -1) return;
        types.push(task.type);
        take(task);
      });
      candidateGroups[group] = candidateGroups[group].filter(function (task) { return selectedIds.has(task.id) === false; });
    });

    // После разнообразия типов добираем варианты с другими порогами, обходя
    // только те группы, которые пользователь оставил включёнными.
    let hasMore = true;
    while (selected.length < requestedOptionCount && hasMore) {
      hasMore = false;
      shuffle(groupOrder, randomFn).forEach(function (group) {
        if (selected.length >= requestedOptionCount || !candidateGroups[group].length) return;
        take(pickOne(group));
        hasMore = true;
      });
    }

    // Если активные категории не дают нужного количества выполнимых уникальных вариантов,
    // не подмешиваем задания из выключенных групп. Возвращаем доступный набор;
    // вызывающая сторона не запускает экран выбора для неполного списка.
    return shuffle(selected, randomFn).slice(0, requestedOptionCount);
  }

  function recordRound(state, roundState, evalResult, simultaneousThresholdMs) {
    if (!state || !state.enabled || state.phase !== "active" || !roundState || !roundState.question) return;
    const question = roundState.question;
    const isSpecial = roundState.roundType === "special";
    const isMath = roundState.roundType === "math";
    const threshold = Math.max(10, Number(simultaneousThresholdMs) || 10);
    ["p1", "p2"].forEach(function (key) {
      const taskId = state.selectedIds && state.selectedIds[key];
      const task = Array.isArray(state.options) ? state.options.find(function (item) { return item.id === taskId; }) : null;
      if (!task || state.completed[key]) return;
      const own = roundState[key] || {};
      const opponent = roundState[key === "p1" ? "p2" : "p1"] || {};
      let achieved = false;

      // Для последовательной цели прогресс — это текущая длина серии,
      // а не количество раз, когда достигнут весь порог.
      if (task.type === "correct_streak") {
        if (own.status === "answered" && own.isCorrect === true) {
          state.correctStreak[key] = (Number(state.correctStreak[key]) || 0) + 1;
          state.progress[key] = Math.min(task.target, state.correctStreak[key]);
          if (state.progress[key] >= task.target) state.completed[key] = true;
        } else if (own.status === "answered" || own.status === "skipped" || own.status === "timeout") {
          state.correctStreak[key] = 0;
          state.progress[key] = 0;
        }
        return;
      }

      const categoryMatches = question.categoryId === task.categoryId;
      const difficultyMatches = question.difficulty === task.difficulty;
      const scopedTask = task.type.indexOf("category_") === 0 || task.type.indexOf("difficulty_") === 0;
      const scopeMatches = task.type.indexOf("category_") === 0 ? categoryMatches : difficultyMatches;
      const isCorrectAnswer = own.status === "answered" && own.isCorrect === true;
      const isFasterAnswer = own.status === "answered" && opponent.status === "answered" &&
        Number.isFinite(Number(own.responseTimeMs)) && Number.isFinite(Number(opponent.responseTimeMs)) &&
        Number(own.responseTimeMs) >= 0 && Number(opponent.responseTimeMs) >= 0 &&
        Number(opponent.responseTimeMs) - Number(own.responseTimeMs) > threshold;
      if (scopedTask && (task.type === "category_correct_streak" || task.type === "difficulty_correct_streak")) {
        if (!state.scopedStreaks) state.scopedStreaks = { p1: {}, p2: {} };
        if (!state.scopedStreaks[key]) state.scopedStreaks[key] = {};
        if (scopeMatches && isCorrectAnswer) {
          state.scopedStreaks[key][task.id] = (Number(state.scopedStreaks[key][task.id]) || 0) + 1;
          state.progress[key] = Math.min(task.target, state.scopedStreaks[key][task.id]);
          if (state.progress[key] >= task.target) state.completed[key] = true;
        } else {
          state.scopedStreaks[key][task.id] = 0;
          state.progress[key] = 0;
        }
        return;
      }

      switch (task.type) {
        case "category_answers":
          achieved = own.status === "answered" && categoryMatches;
          break;
        case "category_correct_answers":
          achieved = categoryMatches && isCorrectAnswer;
          break;
        case "category_faster_answers":
          achieved = !state.soloMode && categoryMatches && isFasterAnswer;
          break;
        case "category_positive_rounds":
          achieved = categoryMatches && Number(evalResult && evalResult.p1Delta) > 0;
          break;
        case "category_fast_answers":
          achieved = categoryMatches && own.status === "answered" && Number.isFinite(Number(own.responseTimeMs)) && Number(own.responseTimeMs) <= 10000;
          break;
        case "category_win_rounds":
          achieved = categoryMatches && Boolean(evalResult && evalResult.roundOutcome === key + "_win");
          break;
        case "difficulty_answers":
          achieved = own.status === "answered" && difficultyMatches;
          break;
        case "difficulty_correct_answers":
          achieved = difficultyMatches && isCorrectAnswer;
          break;
        case "difficulty_faster_answers":
          achieved = !state.soloMode && difficultyMatches && isFasterAnswer;
          break;
        case "difficulty_positive_rounds":
          achieved = difficultyMatches && Number(evalResult && evalResult.p1Delta) > 0;
          break;
        case "difficulty_fast_answers":
          achieved = difficultyMatches && own.status === "answered" && Number.isFinite(Number(own.responseTimeMs)) && Number(own.responseTimeMs) <= 10000;
          break;
        case "difficulty_win_rounds":
          achieved = difficultyMatches && Boolean(evalResult && evalResult.roundOutcome === key + "_win");
          break;
        case "confident_risk": {
          const confidence = roundState.confidenceSelection;
          achieved = !isSpecial && Boolean(confidence && confidence.enabled && confidence.choices &&
            confidence.choices[key] === "confident" && !(confidence.autoSelected && confidence.autoSelected[key]));
          break;
        }
        case "faster_answers":
          achieved = !state.soloMode && isFasterAnswer;
          break;
        case "positive_rounds":
          achieved = Number(evalResult && evalResult.p1Delta) > 0;
          break;
        case "fast_answers":
          achieved = own.status === "answered" && Number.isFinite(Number(own.responseTimeMs)) && Number(own.responseTimeMs) <= 10000;
          break;
        case "maximum_streak_bonus":
          achieved = !isSpecial && Number(evalResult && evalResult[key + "StreakBonus"]) >= 2;
          break;
        case "refusals":
          achieved = own.status === "skipped";
          break;
        case "special_answers":
          achieved = isSpecial && own.status === "answered";
          break;
        case "math_answer_questions":
          achieved = isMath && own.status === "answered";
          break;
        case "math_correct_answers":
          achieved = isMath && isCorrectAnswer;
          break;
        case "math_win_rounds":
          achieved = !state.soloMode && isMath && Boolean(evalResult && evalResult.mathWinner === key);
          break;
        case "math_positive_rounds":
          achieved = isMath && Number(evalResult && evalResult.p1Delta) > 0;
          break;
        case "math_fast_answers":
          achieved = isMath && own.status === "answered" && Number.isFinite(Number(own.responseTimeMs)) && Number(own.responseTimeMs) <= 10000;
          break;
        case "correct_answers":
          achieved = own.status === "answered" && own.isCorrect === true;
          break;
        case "answer_questions":
          achieved = own.status === "answered";
          break;
        case "win_rounds":
          achieved = !state.soloMode && Boolean(evalResult && evalResult.roundOutcome === key + "_win");
          break;
        default:
          break;
      }
      if (achieved) {
        state.progress[key] = Math.min(task.target, (Number(state.progress[key]) || 0) + 1);
        if (state.progress[key] >= task.target) state.completed[key] = true;
      }
    });
  }

  function filterForViewer(source, viewerSide) {
    const state = source ? JSON.parse(JSON.stringify(source)) : null;
    if (!state || (viewerSide !== 1 && viewerSide !== 2)) return state;
    const ownKey = viewerSide === 1 ? "p1" : "p2";
    const opponentKey = viewerSide === 1 ? "p2" : "p1";
    const showTasks = Boolean(state.showTasksToOpponent);
    const showSelection = Boolean(state.showSelectionToOpponent && showTasks);
    if (state.selectedIds && !showSelection) delete state.selectedIds[opponentKey];
    if (state.progress) delete state.progress[opponentKey];
    if (state.completed) delete state.completed[opponentKey];
    if (state.correctStreak) delete state.correctStreak[opponentKey];
    if (state.scopedStreaks) delete state.scopedStreaks[opponentKey];
    state.viewerSide = viewerSide;
    state.showTasksToOpponent = showTasks;
    state.showSelectionToOpponent = showSelection;
    state.opponentSelectionHidden = !showSelection;
    const isViewerTurn = Number(state.activePlayer) === viewerSide;
    if (!isViewerTurn) state.cursorIndex = 0;
    if (!showTasks && !isViewerTurn) {
      if (state.phase === "active") {
        const ownTaskId = state.selectedIds && state.selectedIds[ownKey];
        state.options = (Array.isArray(state.options) ? state.options : []).filter(function (task) {
          return task && task.id === ownTaskId;
        });
        state.optionsHidden = false;
      } else {
        state.options = [];
        state.optionsHidden = true;
      }
    } else {
      state.optionsHidden = false;
    }
    if (state.selectedIds && !Object.prototype.hasOwnProperty.call(state.selectedIds, ownKey)) {
      state.selectedIds[ownKey] = null;
    }
    return state;
  }

  function buildFinalSummary(state) {
    if (!state || !state.enabled) return null;
    function player(key, label) {
      const id = state.selectedIds && state.selectedIds[key];
      const task = (state.options || []).find(function (item) { return item.id === id; }) || null;
      return {
        player: label,
        taskId: id || null,
        title: task ? task.title : "Задание не выбрано",
        description: task ? task.description : "",
        progress: Number(state.progress && state.progress[key]) || 0,
        target: task ? task.target : 0,
        completed: Boolean(state.completed && state.completed[key])
      };
    }
    if (state.soloMode) return { enabled: true, soloMode: true, p1: player("p1", "Игрок"), p2: null };
    return { enabled: true, soloMode: false, p1: player("p1", "Левый игрок"), p2: player("p2", "Правый игрок") };
  }

  global.GeoSecretAssignments = {
    estimateRoundCount: estimateRoundCount,
    expectedSpecialRounds: expectedSpecialRounds,
    expectedMathRounds: expectedMathRounds,
    expectedRiskOpportunities: expectedRiskOpportunities,
    expectedRefusalOpportunities: expectedRefusalOpportunities,
    generateOptions: generateOptions,
    recordRound: recordRound,
    filterForViewer: filterForViewer,
    buildFinalSummary: buildFinalSummary
  };
})(window);
