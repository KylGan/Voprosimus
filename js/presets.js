/* ======================================================================
   ВОПРОСИМУС — ПРЕСЕТЫ ИГРОВЫХ НАСТРОЕК
   Пресеты меняют только параметры матча. Личные настройки интерфейса,
   звука и клавиш игрока остаются нетронутыми.
   ====================================================================== */
(function (global) {
  "use strict";

  const PERSONAL_KEYS = [
    "theme", "reducedMotion", "musicEnabled", "musicVolume", "sfxEnabled",
    "sfxVolume", "soundStyle", "keybinds", "saveSettingsToStorage", "networkPrivacy", "botSettings", "hideOpponentSelection"
  ];
  const DIFFICULTIES = ["easy", "medium", "hard", "multiple", "sequence"];
  const BASIC_DIFFICULTIES = ["easy", "medium", "hard"];
  const MECHANICS = ["special", "risk", "math", "hiddenPrediction", "topicSelection", "secretAssignments", "answerOrRefusal"];

  function clone(value) {
    return JSON.parse(JSON.stringify(value));
  }

  function randomValue(rng) {
    const value = Number(rng());
    return Number.isFinite(value) ? Math.min(0.999999999, Math.max(0, value)) : Math.random();
  }

  function randomInt(min, max, rng) {
    return min + Math.floor(randomValue(rng) * (max - min + 1));
  }

  function choose(items, rng) {
    return items[randomInt(0, items.length - 1, rng)];
  }

  function shuffled(items, rng) {
    const result = items.slice();
    for (let i = result.length - 1; i > 0; i--) {
      const j = randomInt(0, i, rng);
      const temp = result[i];
      result[i] = result[j];
      result[j] = temp;
    }
    return result;
  }

  function randomSubset(items, minCount, maxCount, rng) {
    if (!items.length) return [];
    const max = Math.min(items.length, Math.max(minCount, maxCount));
    const min = Math.max(1, Math.min(minCount, max));
    const count = randomInt(min, max, rng);
    return shuffled(items, rng).slice(0, count);
  }

  function chanceRange(expectedRounds, rng) {
    // Чем короче матч, тем выше шанс. Это не фиксированный интервал в
    // количестве раундов: процент заново выбирается движком при проверке.
    const expected = Math.max(6, Math.min(20, Number(expectedRounds) || 10));
    const min = Math.max(12, Math.min(42, Math.round(240 / expected) - 4));
    const max = Math.min(70, min + randomInt(8, 16, rng));
    return { min: min, max: Math.max(min, max) };
  }

  function applyPersonalSettings(target, current) {
    PERSONAL_KEYS.forEach(function (key) {
      if (current && Object.prototype.hasOwnProperty.call(current, key)) {
        target[key] = clone(current[key]);
      }
    });
    return target;
  }

  function buildNormalPreset(defaults, current) {
    const state = applyPersonalSettings(clone(defaults), current);
    state.settingsPreset = "normal";
    state.durationMode = "rounds";
    state.rounds = 10;
    state.competitionMode = "single";
    state.seriesGames = 3;
    state.seriesAutoContinue = false;
    state.randomizeCategoriesOnMatch = false;
    state.randomizeDifficultiesOnMatch = false;
    state.enabledCategories = Array.isArray(defaults.enabledCategories) ? defaults.enabledCategories.slice() : [];
    state.difficulty = BASIC_DIFFICULTIES.slice();
    state.sequenceVariants = ["2", "3", "4"];
    state.easyDurationSec = 15;
    state.mediumDurationSec = 15;
    state.hardDurationSec = 15;
    state.multipleDurationSec = 15;
    state.sequenceDurationSec = 15;
    state.autoNextRound = false;
    state.winStreakEnabled = true;
    state.lossStreakEnabled = true;
    state.winStreakRandomChanceMinPercent = 100;
    state.winStreakRandomChanceMaxPercent = 100;
    state.lossStreakRandomChanceMinPercent = 100;
    state.lossStreakRandomChanceMaxPercent = 100;
    state.specialQuestionsEnabled = false;
    state.mathQuestionsEnabled = false;
    state.riskEnabled = false;
    state.hiddenPredictionEnabled = false;
    state.topicSelectionEnabled = false;
    state.secretAssignmentsEnabled = false;
    state.secretAssignmentsOptionsMode = "fixed";
    state.secretAssignmentsOptionsCount = 5;
    state.secretAssignmentsOptionsMin = 3;
    state.secretAssignmentsOptionsMax = 5;
    state.answerOrRefusalEnabled = false;
    state.abilitySelectionMode = "fixed";
    state.abilities = clone(defaults.abilities);
    return state;
  }

  function buildRandomPreset(defaults, categories, current, rng) {
    rng = typeof rng === "function" ? rng : Math.random;
    const state = applyPersonalSettings(clone(defaults), current);
    const categoryIds = Array.isArray(categories) && categories.length
      ? categories.map(function (item) { return typeof item === "string" ? item : item.id; }).filter(Boolean)
      : (Array.isArray(defaults.enabledCategories) ? defaults.enabledCategories.slice() : []);
    const roundBudget = randomInt(8, 14, rng);

    state.settingsPreset = "random";
    state.durationMode = choose(["rounds", "score", "time"], rng);
    state.rounds = roundBudget;
    state.targetScore = randomInt(15, 32, rng);
    state.timeLimitMode = "random";
    state.timeLimitFixedSec = randomInt(90, 180, rng);
    state.timeLimitMinSec = randomInt(75, 120, rng);
    state.timeLimitMaxSec = randomInt(150, 240, rng);
    if (state.timeLimitMinSec > state.timeLimitMaxSec) state.timeLimitMaxSec = state.timeLimitMinSec;
    state.timeBankSecondsPerPoint = randomInt(4, 8, rng);
    state.competitionMode = randomValue(rng) < 0.22 ? "series" : "single";
    state.seriesGames = randomInt(2, 4, rng);
    state.seriesAutoContinue = state.competitionMode === "series" && randomValue(rng) < 0.35;
    state.autoNextRound = randomValue(rng) < 0.25;
    state.autoNextDelaySec = randomInt(3, 6, rng);

    // Пул изначально полный, а движок в начале матча выбирает из него
    // случайное непустое подмножество — от одной позиции до всего пула.
    state.enabledCategories = categoryIds.slice();
    state.difficulty = DIFFICULTIES.slice();
    state.sequenceVariants = randomSubset(["2", "3", "4"], 1, 3, rng);
    state.randomizeCategoriesOnMatch = true;
    state.randomizeDifficultiesOnMatch = true;

    state.easyDurationSec = randomInt(12, 24, rng);
    state.mediumDurationSec = randomInt(15, 28, rng);
    state.hardDurationSec = randomInt(18, 35, rng);
    state.multipleDurationSec = randomInt(18, 32, rng);
    state.sequenceDurationSec = randomInt(20, 36, rng);

    const expectedRounds = state.durationMode === "rounds" ? roundBudget
      : state.durationMode === "score" ? Math.max(6, Math.min(20, Math.round(state.targetScore * 0.65)))
      : Math.max(6, Math.min(20, Math.round((state.timeLimitMinSec + state.timeLimitMaxSec) / 24)));
    const chance = chanceRange(expectedRounds, rng);
    const setChance = function (prefix) {
      state[prefix + "RandomChanceMinPercent"] = chance.min;
      state[prefix + "RandomChanceMaxPercent"] = chance.max;
    };

    // Включаем случайную, но ограниченную часть дополнительных механик:
    // минимум три и максимум пять, чтобы матч оставался управляемым.
    const enabledMechanics = randomSubset(MECHANICS, 3, 5, rng);
    state.specialQuestionsEnabled = enabledMechanics.indexOf("special") !== -1;
    state.riskEnabled = enabledMechanics.indexOf("risk") !== -1;
    state.mathQuestionsEnabled = enabledMechanics.indexOf("math") !== -1;
    state.hiddenPredictionEnabled = enabledMechanics.indexOf("hiddenPrediction") !== -1;
    state.topicSelectionEnabled = enabledMechanics.indexOf("topicSelection") !== -1;
    state.secretAssignmentsEnabled = enabledMechanics.indexOf("secretAssignments") !== -1;
    state.answerOrRefusalEnabled = enabledMechanics.indexOf("answerOrRefusal") !== -1;

    state.specialDifficulty = randomSubset(DIFFICULTIES, 1, 4, rng);
    state.specialCategoryMode = randomValue(rng) < 0.5 ? "match" : "custom";
    state.specialCategories = randomSubset(categoryIds, 1, Math.max(1, categoryIds.length), rng);
    state.specialFrequencyMode = "random";
    setChance("special");
    state.specialFixedInterval = randomInt(2, Math.max(2, Math.min(8, expectedRounds)), rng);
    state.specialTimeMode = "random";
    state.specialFixedDurationSec = randomInt(12, 25, rng);
    state.specialTimeMinSec = randomInt(10, 16, rng);
    state.specialTimeMaxSec = randomInt(20, 30, rng);

    state.riskFrequencyMode = "random";
    setChance("risk");
    state.riskFrequency = randomInt(2, Math.max(2, Math.min(8, expectedRounds)), rng);
    state.riskChoiceTimeMode = "random";
    state.riskChoiceDurationSec = randomInt(4, 7, rng);
    state.riskChoiceTimeMinSec = randomInt(3, 5, rng);
    state.riskChoiceTimeMaxSec = randomInt(6, 9, rng);

    state.mathFrequencyMode = "random";
    setChance("math");
    state.mathFixedInterval = randomInt(2, Math.max(2, Math.min(8, expectedRounds)), rng);
    state.mathTypes = randomSubset(["examples", "equations"], 1, 2, rng);
    state.mathExampleDifficulty = choose(BASIC_DIFFICULTIES, rng);
    state.mathEquationDifficulty = choose(BASIC_DIFFICULTIES, rng);
    state.mathExampleDurationSec = randomInt(15, 30, rng);
    state.mathEquationDurationSec = randomInt(20, 40, rng);

    state.hiddenPredictionFrequencyMode = "random";
    setChance("hiddenPrediction");
    state.hiddenPredictionFixedInterval = randomInt(2, Math.max(2, Math.min(8, expectedRounds)), rng);
    state.hiddenPredictionTimeMode = "random";
    state.hiddenPredictionDurationSec = randomInt(4, 7, rng);
    state.hiddenPredictionTimeMinSec = randomInt(3, 5, rng);
    state.hiddenPredictionTimeMaxSec = randomInt(6, 9, rng);
    state.hiddenPredictionHideFromOpponent = randomValue(rng) < 0.65;

    state.topicSelectionFrequencyMode = "random";
    setChance("topicSelection");
    state.topicSelectionFixedInterval = randomInt(1, Math.max(2, Math.min(6, expectedRounds)), rng);
    state.topicSelectionCategoryMode = randomValue(rng) < 0.5 ? "selected" : "all";
    state.topicSelectionDifficultyMode = randomValue(rng) < 0.5 ? "selected" : "all";
    state.topicSelectionSingleChooser = randomValue(rng) < 0.35;
    const topicChoiceType = choose(["both", "category", "difficulty"], rng);
    state.topicSelectionOnlyCategory = topicChoiceType === "category";
    state.topicSelectionOnlyDifficulty = topicChoiceType === "difficulty";

    state.secretAssignmentsRandomizeCategories = true;
    state.secretAssignmentsOptionsMode = "random";
    state.secretAssignmentsOptionsMin = randomInt(1, 3, rng);
    state.secretAssignmentsOptionsMax = randomInt(state.secretAssignmentsOptionsMin, 5, rng);
    state.secretAssignmentsOptionsCount = 5;
    const assignmentGroups = randomSubset(["categories", "difficulties", "mechanics", "universal"], 1, 4, rng);
    state.secretAssignmentsIncludeCategories = assignmentGroups.indexOf("categories") !== -1;
    state.secretAssignmentsIncludeDifficulties = assignmentGroups.indexOf("difficulties") !== -1;
    state.secretAssignmentsIncludeMechanics = assignmentGroups.indexOf("mechanics") !== -1;
    state.secretAssignmentsIncludeUniversal = assignmentGroups.indexOf("universal") !== -1;
    state.secretAssignmentsRandomChanceEnabled = true;
    state.secretAssignmentsRandomChanceMinPercent = Math.max(10, chance.min);
    state.secretAssignmentsRandomChanceMaxPercent = Math.min(80, chance.max + randomInt(0, 8, rng));
    state.secretAssignmentsTimerEnabled = true;
    state.secretAssignmentsTimeMode = "random";
    state.secretAssignmentsDurationSec = randomInt(10, 18, rng);
    state.secretAssignmentsTimeMinSec = randomInt(8, 12, rng);
    state.secretAssignmentsTimeMaxSec = randomInt(15, 22, rng);

    state.answerOrRefusalFrequencyMode = "random";
    setChance("answerOrRefusal");
    state.answerOrRefusalFixedInterval = randomInt(1, Math.max(2, Math.min(6, expectedRounds)), rng);

    // Шансы серий задаются независимо друг от друга и снова выбираются движком
    // перед матчем. Это не смешивает две разные серии в одну проверку.
    state.winStreakEnabled = randomValue(rng) < 0.85;
    state.lossStreakEnabled = randomValue(rng) < 0.85;
    if (!state.winStreakEnabled && !state.lossStreakEnabled) state.winStreakEnabled = true;
    state.winStreakRandomChanceMinPercent = randomInt(45, 70, rng);
    state.winStreakRandomChanceMaxPercent = randomInt(85, 100, rng);
    state.lossStreakRandomChanceMinPercent = randomInt(40, 65, rng);
    state.lossStreakRandomChanceMaxPercent = randomInt(80, 100, rng);

    // Случайно выбирается доступный набор способностей; значения их зарядов,
    // перезарядки и лимита также получают отдельные диапазоны.
    state.abilitySelectionMode = "random";
    const enabledAbilities = randomSubset(["fiftyFifty", "answerCheck", "shield"], 1, 3, rng);
    Object.keys(state.abilities).forEach(function (name) {
      const item = state.abilities[name];
      item.enabled = enabledAbilities.indexOf(name) !== -1;
      item.initialMode = choose(["fixed", "random"], rng);
      item.initialFixed = randomInt(1, 2, rng);
      item.initialMin = 1;
      item.initialMax = 2;
      item.rechargeMode = "random";
      item.rechargeFixed = randomInt(2, 5, rng);
      item.rechargeMin = 2;
      item.rechargeMax = randomInt(4, 7, rng);
      item.capMode = choose(["fixed", "random"], rng);
      item.capFixed = randomInt(1, 3, rng);
      item.capMin = 1;
      item.capMax = 3;
    });

    return state;
  }

  global.GeoSettingsPresets = {
    buildNormalPreset: buildNormalPreset,
    buildRandomPreset: buildRandomPreset,
    randomSubset: randomSubset,
    chanceRange: chanceRange
  };
})(window);
