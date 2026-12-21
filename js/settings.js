/* ==========================================================================
   ВОПРОСИМУС — МЕНЕДЖЕР НАСТРОЕК И КОНФИГУРАЦИИ (js/settings.js)
   ========================================================================== */

(function (global) {
  "use strict";

  const STORAGE_KEY = "voprosimus_settings_v1";
  const LEGACY_STORAGE_KEY = "geoduel_user_settings_v1";

  const DEFAULT_KEYBINDS = {
    p1: ["KeyA", "KeyS", "KeyD", "KeyF"],
    p2: ["KeyJ", "KeyK", "KeyL", "KeyI"],
    // Соло-профиль намеренно использует привычный набор левого игрока.
    // Профили дуо и соло независимы: одинаковые клавиши разрешены между ними.
    solo: ["KeyA", "KeyS", "KeyD", "KeyF"],
    // Отдельные клавиши отказа. Выбраны вне основных наборов ответов.
    skip: { p1: "KeyG", p2: "KeyO", solo: "KeyG" },
    abilities: {
      p1: { fiftyFifty: "NumpadAdd", answerCheck: "NumpadSubtract", shield: "NumpadMultiply" },
      p2: { fiftyFifty: "NumpadDivide", answerCheck: "Delete", shield: "IntlBackslash" },
      solo: { fiftyFifty: "NumpadAdd", answerCheck: "NumpadSubtract", shield: "NumpadMultiply" }
    },
    // Все ранее зашитые в controls.js действия теперь являются обычными
    // переназначаемыми привязками. Коды различаются между игроками и действиями.
    mechanics: {
      p1: {
        topicUp: "KeyW", topicDown: "KeyE", topicConfirm: "Space",
        secretUp: "KeyQ", secretDown: "KeyR", secretConfirm: "Enter",
        hiddenUp: "KeyT", hiddenDown: "KeyY", hiddenConfirm: "NumpadEnter",
        riskCautious: "KeyZ", riskConfident: "KeyX",
        multipleSubmit: "KeyC", multipleNone: "KeyV",
        mathDigits: ["Digit0", "Digit1", "Digit2", "Digit3", "Digit4", "Digit5", "Digit6", "Digit7", "Digit8", "Digit9"],
        mathConfirm: "KeyB", mathClear: "KeyN", mathBackspace: "Backquote"
      },
      p2: {
        topicUp: "ArrowUp", topicDown: "ArrowDown", topicConfirm: "BracketLeft",
        secretUp: "ArrowLeft", secretDown: "ArrowRight", secretConfirm: "BracketRight",
        hiddenUp: "Home", hiddenDown: "End", hiddenConfirm: "Backslash",
        riskCautious: "KeyM", riskConfident: "Comma",
        multipleSubmit: "KeyH", multipleNone: "KeyU",
        mathDigits: ["Numpad0", "Numpad1", "Numpad2", "Numpad3", "Numpad4", "Numpad5", "Numpad6", "Numpad7", "Numpad8", "Numpad9"],
        mathConfirm: "KeyP", mathClear: "NumpadDecimal", mathBackspace: "Backspace"
      },
      solo: {
        topicUp: "KeyW", topicDown: "KeyE", topicConfirm: "Space",
        secretUp: "KeyQ", secretDown: "KeyR", secretConfirm: "Enter",
        hiddenUp: "KeyT", hiddenDown: "KeyY", hiddenConfirm: "NumpadEnter",
        riskCautious: "KeyZ", riskConfident: "KeyX",
        multipleSubmit: "KeyC", multipleNone: "KeyV",
        mathDigits: ["Digit0", "Digit1", "Digit2", "Digit3", "Digit4", "Digit5", "Digit6", "Digit7", "Digit8", "Digit9"],
        mathConfirm: "KeyB", mathClear: "KeyN", mathBackspace: "Backspace"
      }
    },
    // В сетевом режиме обе стороны используют общий Backspace на локальном устройстве.
    // Отдельный контекст не конфликтует с офлайн-профилями Левого/Правого игрока.
    network: { mathBackspace: "Backspace" },
    global: { pause: "F9", resume: "F10" }
  };

  function normalizeBotSettings(value) {
    const source = value && typeof value === "object" ? value : {};
    return {
      strength: ["easy", "medium", "high"].indexOf(source.strength) !== -1 ? source.strength : "medium",
      speed: ["slow", "medium", "fast"].indexOf(source.speed) !== -1 ? source.speed : "medium",
      confidence: ["low", "balanced", "high"].indexOf(source.confidence) !== -1 ? source.confidence : "balanced",
      hideAbilityUsage: Boolean(source.hideAbilityUsage),
      hidePrediction: Boolean(source.hidePrediction),
      hideTopicSelection: Boolean(source.hideTopicSelection),
      hideSecretAssignment: Boolean(source.hideSecretAssignment)
    };
  }

  const DEFAULT_SETTINGS = {
    rounds: 10,
    durationMode: null, // null | "rounds" | "score" | "time"
    setupUiVersion: 4,
    settingsPreset: "custom", // "random" | "normal" | "custom"
    hideOpponentSelection: false,
    timeLimitMode: "fixed", // "fixed" | "random"
    timeLimitFixedSec: 90,
    timeLimitMinSec: 60,
    timeLimitMaxSec: 120,
    timeBankSecondsPerPoint: 5,
    targetScore: 20,
    roundDurationSec: 15, // legacy fallback for older saved profiles
    easyDurationSec: 15,
    mediumDurationSec: 15,
    hardDurationSec: 15,
    multipleDurationSec: 15,
    sequenceDurationSec: 15,
    randomizeCategoriesOnMatch: false,
    randomizeDifficultiesOnMatch: false,
    enabledCategories: ["mathematics", "biology", "physics", "chemistry", "astronomy", "history", "literature", "informatics", "geography", "logic"],
    difficulty: ["easy", "medium", "hard"], // Последовательные вопросы доступны, но не включены автоматически
    sequenceVariants: ["2", "3", "4"],
    autoNextRound: false,
    autoNextDelaySec: 4,
    competitionMode: "single", // "single" | "series"
    seriesGames: 3,
    seriesAutoContinue: false,
    winStreakEnabled: true,
    lossStreakEnabled: true,
    winStreakRandomChanceMinPercent: 100,
    winStreakRandomChanceMaxPercent: 100,
    lossStreakRandomChanceMinPercent: 100,
    lossStreakRandomChanceMaxPercent: 100,
    theme: "dark-knowledge", // Одна из 10 встроенных цветовых тем
    reducedMotion: false,
    musicEnabled: true,
    musicVolume: 0.35,
    sfxEnabled: true,
    sfxVolume: 0.7,
    soundStyle: "calm", // "calm" | "arcade" | "minimal"
    specialQuestionsEnabled: false,
    specialDifficulty: ["hard"],
    specialCategoryMode: "match", // "match" — категории обычной игры; "custom" — отдельный список
    specialCategories: [],
    specialUseAllCategories: false, // совместимость со старыми сохранениями
    specialFrequencyMode: null, // null | "fixed" | "random"
    specialFixedInterval: 5,
    specialIntervalMin: 3,
    specialIntervalMax: 7,
    specialRandomChanceMinPercent: 14,
    specialRandomChanceMaxPercent: 34,
    specialTimeMode: null, // null | "fixed" | "random"
    specialFixedDurationSec: 20,
    specialTimeMinSec: 15,
    specialTimeMaxSec: 30,
    riskEnabled: false,
    riskFrequencyMode: null, // null | "fixed" | "random"
    riskFrequency: 1,
    riskRandomChanceMinPercent: 50,
    riskRandomChanceMaxPercent: 50,
    riskChoiceTimeMode: null, // null | "fixed" | "random"
    riskChoiceDurationSec: 5,
    riskChoiceTimeMinSec: 3,
    riskChoiceTimeMaxSec: 7,
    riskConfidentCorrectBonus: 0.5,
    riskCautiousWrongPenalty: 1,
    riskConfidentWrongPenalty: 1.5,
    hiddenPredictionEnabled: false,
    hiddenPredictionFrequencyMode: "fixed", // "fixed" | "random"
    hiddenPredictionFixedInterval: 3,
    hiddenPredictionIntervalMin: 2,
    hiddenPredictionIntervalMax: 5,
    hiddenPredictionRandomChanceMinPercent: 20,
    hiddenPredictionRandomChanceMaxPercent: 50,
    hiddenPredictionTimeMode: "fixed",
    hiddenPredictionDurationSec: 5,
    hiddenPredictionTimeMinSec: 3,
    hiddenPredictionTimeMaxSec: 7,
    hiddenPredictionHideFromOpponent: true,
    mathQuestionsEnabled: false,
    mathFrequencyMode: "fixed",
    mathFixedInterval: 4,
    mathIntervalMin: 3,
    mathIntervalMax: 7,
    mathRandomChanceMinPercent: 14,
    mathRandomChanceMaxPercent: 34,
    mathTypes: ["examples", "equations"],
    mathExampleDifficulty: "medium",
    mathEquationDifficulty: "medium",
    mathExampleDurationSec: 20,
    mathEquationDurationSec: 30,
    answerOrRefusalEnabled: false,
    answerOrRefusalFrequencyMode: null, // null | "fixed" | "random"
    answerOrRefusalFixedInterval: 1,
    answerOrRefusalIntervalMin: 3,
    answerOrRefusalIntervalMax: 7,
    answerOrRefusalRandomChanceMinPercent: 14,
    answerOrRefusalRandomChanceMaxPercent: 34,
    topicSelectionEnabled: false,
    topicSelectionCategoryMode: "selected", // "selected" | "all"
    topicSelectionDifficultyMode: "selected", // "selected" | "all"
    topicSelectionSingleChooser: false,
    topicSelectionOnlyCategory: false,
    topicSelectionOnlyDifficulty: false,
    topicSelectionFrequencyMode: "fixed", // "fixed" | "random"
    topicSelectionFixedInterval: 1,
    topicSelectionIntervalMin: 2,
    topicSelectionIntervalMax: 7,
    topicSelectionRandomChanceMinPercent: 14,
    topicSelectionRandomChanceMaxPercent: 50,
    secretAssignmentsEnabled: false,
    secretAssignmentsShowTasksToOpponent: false,
    secretAssignmentsShowSelectionToOpponent: false,
    // Все четыре категории включены по умолчанию для совместимости со старой генерацией.
    secretAssignmentsIncludeCategories: true,
    secretAssignmentsIncludeDifficulties: true,
    secretAssignmentsIncludeMechanics: true,
    secretAssignmentsIncludeUniversal: true,
    secretAssignmentsRandomizeCategories: false,
    secretAssignmentsOptionsMode: "fixed",
    secretAssignmentsOptionsCount: 5,
    secretAssignmentsOptionsMin: 3,
    secretAssignmentsOptionsMax: 5,
    secretAssignmentsRandomChanceEnabled: false,
    secretAssignmentsRandomChanceMinPercent: 20,
    secretAssignmentsRandomChanceMaxPercent: 50,
    secretAssignmentsTimerEnabled: false,
    secretAssignmentsTimeMode: "fixed",
    secretAssignmentsDurationSec: 15,
    secretAssignmentsTimeMinSec: 10,
    secretAssignmentsTimeMaxSec: 20,
    saveSettingsToStorage: true,
    keybinds: JSON.parse(JSON.stringify(DEFAULT_KEYBINDS)),
    abilities: {
      fiftyFifty: { enabled: false, initialMode: "fixed", initialFixed: 1, initialMin: 1, initialMax: 2, rechargeMode: "fixed", rechargeFixed: 3, rechargeMin: 2, rechargeMax: 5, capMode: "fixed", capFixed: 2, capMin: 1, capMax: 3 },
      answerCheck: { enabled: false, initialMode: "fixed", initialFixed: 1, initialMin: 1, initialMax: 2, rechargeMode: "fixed", rechargeFixed: 3, rechargeMin: 2, rechargeMax: 5, capMode: "fixed", capFixed: 2, capMin: 1, capMax: 3 },
      shield: { enabled: false, initialMode: "fixed", initialFixed: 1, initialMin: 1, initialMax: 2, rechargeMode: "fixed", rechargeFixed: 3, rechargeMin: 2, rechargeMax: 5, capMode: "fixed", capFixed: 2, capMin: 1, capMax: 3 }
    },
    abilitySelectionMode: "fixed", // "fixed" — включённые вручную; "random" — случайное непустое подмножество
    networkPrivacy: { hideAbilityUsage: false, hideAbilityCount: false, hideRiskChoices: false, hideTopicSelections: false },
    // Профиль компьютера сохраняется независимо от настроек обычной дуэли.
    botSettings: {
      strength: "medium", speed: "medium", confidence: "balanced",
      hideAbilityUsage: false, hidePrediction: false, hideTopicSelection: false, hideSecretAssignment: false
    }
  };

  function normalizeInteger(value, fallback, min, max) {
    const parsed = Number(value);
    if (!Number.isFinite(parsed)) return fallback;
    return Math.max(min, Math.min(max, Math.floor(parsed)));
  }

  function normalizeChanceRange(state, minKey, maxKey, defaultMin, defaultMax) {
    state[minKey] = normalizeInteger(state[minKey], defaultMin, 0, 100);
    state[maxKey] = normalizeInteger(state[maxKey], defaultMax, 0, 100);
    if (state[minKey] > state[maxKey]) state[maxKey] = state[minKey];
    return state;
  }

  function migrateLegacyIntervalRange(parsed, state, prefix, oldMinKey, oldMaxKey, defaultMin, defaultMax) {
    const minKey = prefix + "RandomChanceMinPercent";
    const maxKey = prefix + "RandomChanceMaxPercent";
    if (Object.prototype.hasOwnProperty.call(parsed, minKey) || Object.prototype.hasOwnProperty.call(parsed, maxKey)) {
      if (Object.prototype.hasOwnProperty.call(parsed, minKey)) state[minKey] = parsed[minKey];
      if (Object.prototype.hasOwnProperty.call(parsed, maxKey)) state[maxKey] = parsed[maxKey];
      return;
    }
    const oldMin = Number(parsed[oldMinKey]);
    const oldMax = Number(parsed[oldMaxKey]);
    if (Number.isFinite(oldMin) && Number.isFinite(oldMax) && oldMin >= 1 && oldMax >= oldMin) {
      // Старый случайный интервал N преобразуется в диапазон обратной вероятности 1/N.
      // Так обновление сохраняет сопоставимую среднюю частоту, но теперь шанс
      // независимо пересэмплируется на каждом доступном раунде.
      state[minKey] = Math.max(0, Math.min(100, Math.floor(100 / oldMax)));
      state[maxKey] = Math.max(state[minKey], Math.min(100, Math.ceil(100 / oldMin)));
    } else {
      state[minKey] = defaultMin;
      state[maxKey] = defaultMax;
    }
  }

  function normalizeSpecialSettings(state) {
    state.specialQuestionsEnabled = Boolean(state.specialQuestionsEnabled);
    const supportedSpecialDifficulties = ["easy", "medium", "hard", "multiple", "sequence"];
    state.specialDifficulty = Array.isArray(state.specialDifficulty)
      ? Array.from(new Set(state.specialDifficulty.filter(function (level) { return supportedSpecialDifficulties.indexOf(level) !== -1; })))
      : ["hard"];
    if (!state.specialDifficulty.length) state.specialDifficulty = ["hard"];
    const knownCategories = global.QuestionCategoryRegistry && typeof global.QuestionCategoryRegistry.getAll === "function"
      ? global.QuestionCategoryRegistry.getAll().map(function (category) { return category.id; })
      : null;
    state.specialCategoryMode = state.specialCategoryMode === "custom" ? "custom" : "match";
    const rawSpecialCategories = Array.isArray(state.specialCategories) ? state.specialCategories : [];
    state.specialCategories = Array.from(new Set(rawSpecialCategories.filter(function (id) {
      return typeof id === "string" && (!knownCategories || knownCategories.indexOf(id) !== -1);
    })));
    if (state.specialCategoryMode === "match" && !state.specialCategories.length && Array.isArray(state.enabledCategories)) {
      state.specialCategories = state.enabledCategories.slice();
    }
    state.specialUseAllCategories = Boolean(knownCategories && state.specialCategoryMode === "custom" &&
      knownCategories.length > 0 && state.specialCategories.length === knownCategories.length);
    state.specialFrequencyMode = state.specialFrequencyMode === "fixed" || state.specialFrequencyMode === "random"
      ? state.specialFrequencyMode : null;
    state.specialFixedInterval = normalizeInteger(state.specialFixedInterval, 5, 1, 999);
    state.specialIntervalMin = normalizeInteger(state.specialIntervalMin, 3, 1, 999);
    state.specialIntervalMax = normalizeInteger(state.specialIntervalMax, 7, 1, 999);
    if (state.specialIntervalMin > state.specialIntervalMax) state.specialIntervalMax = state.specialIntervalMin;
    normalizeChanceRange(state, "specialRandomChanceMinPercent", "specialRandomChanceMaxPercent", 14, 34);
    state.specialTimeMode = state.specialTimeMode === "fixed" || state.specialTimeMode === "random"
      ? state.specialTimeMode : null;
    state.specialFixedDurationSec = normalizeInteger(state.specialFixedDurationSec, 20, 1, 180);
    state.specialTimeMinSec = normalizeInteger(state.specialTimeMinSec, 15, 1, 180);
    state.specialTimeMaxSec = normalizeInteger(state.specialTimeMaxSec, 30, 1, 180);
    if (state.specialTimeMinSec > state.specialTimeMaxSec) state.specialTimeMaxSec = state.specialTimeMinSec;
    return state;
  }


  function normalizeTopicSelectionSettings(state) {
    state.topicSelectionEnabled = Boolean(state.topicSelectionEnabled);
    state.topicSelectionCategoryMode = state.topicSelectionCategoryMode === "all" ? "all" : "selected";
    state.topicSelectionDifficultyMode = state.topicSelectionDifficultyMode === "all" ? "all" : "selected";
    state.topicSelectionSingleChooser = Boolean(state.topicSelectionSingleChooser);
    state.topicSelectionOnlyCategory = Boolean(state.topicSelectionOnlyCategory);
    state.topicSelectionOnlyDifficulty = Boolean(state.topicSelectionOnlyDifficulty);
    if (state.topicSelectionOnlyCategory && state.topicSelectionOnlyDifficulty) state.topicSelectionOnlyDifficulty = false;
    state.topicSelectionFrequencyMode = state.topicSelectionFrequencyMode === "random" ? "random" : "fixed";
    state.topicSelectionFixedInterval = normalizeInteger(state.topicSelectionFixedInterval, 1, 1, 999);
    state.topicSelectionIntervalMin = normalizeInteger(state.topicSelectionIntervalMin, 2, 1, 999);
    state.topicSelectionIntervalMax = normalizeInteger(state.topicSelectionIntervalMax, 7, 1, 999);
    if (state.topicSelectionIntervalMin > state.topicSelectionIntervalMax) {
      state.topicSelectionIntervalMax = state.topicSelectionIntervalMin;
    }
    normalizeChanceRange(state, "topicSelectionRandomChanceMinPercent", "topicSelectionRandomChanceMaxPercent", 20, 50);
    return state;
  }

  function normalizeSecretAssignmentSettings(state) {
    state.secretAssignmentsEnabled = Boolean(state.secretAssignmentsEnabled);
    state.secretAssignmentsShowTasksToOpponent = Boolean(state.secretAssignmentsShowTasksToOpponent);
    state.secretAssignmentsShowSelectionToOpponent = Boolean(state.secretAssignmentsShowSelectionToOpponent) &&
      state.secretAssignmentsShowTasksToOpponent;
    // Отсутствующие поля в старом сохранении трактуются как включённые,
    // чтобы прежнее поведение генератора не изменилось после обновления.
    [
      "secretAssignmentsIncludeCategories",
      "secretAssignmentsIncludeDifficulties",
      "secretAssignmentsIncludeMechanics",
      "secretAssignmentsIncludeUniversal"
    ].forEach(function (key) {
      if (typeof state[key] !== "boolean") state[key] = true;
    });
    if (!state.secretAssignmentsIncludeCategories && !state.secretAssignmentsIncludeDifficulties &&
        !state.secretAssignmentsIncludeMechanics && !state.secretAssignmentsIncludeUniversal) {
      state.secretAssignmentsIncludeUniversal = true;
    }
    state.secretAssignmentsRandomizeCategories = Boolean(state.secretAssignmentsRandomizeCategories);
    state.secretAssignmentsOptionsMode = state.secretAssignmentsOptionsMode === "random" ? "random" : "fixed";
    state.secretAssignmentsOptionsCount = normalizeInteger(state.secretAssignmentsOptionsCount, 5, 1, 5);
    state.secretAssignmentsOptionsMin = normalizeInteger(state.secretAssignmentsOptionsMin, 3, 1, 5);
    state.secretAssignmentsOptionsMax = normalizeInteger(state.secretAssignmentsOptionsMax, 5, 1, 5);
    if (state.secretAssignmentsOptionsMin > state.secretAssignmentsOptionsMax) {
      state.secretAssignmentsOptionsMax = state.secretAssignmentsOptionsMin;
    }
    state.secretAssignmentsRandomChanceEnabled = Boolean(state.secretAssignmentsRandomChanceEnabled);
    normalizeChanceRange(state, "secretAssignmentsRandomChanceMinPercent", "secretAssignmentsRandomChanceMaxPercent", 20, 50);
    state.secretAssignmentsTimerEnabled = Boolean(state.secretAssignmentsTimerEnabled);
    state.secretAssignmentsTimeMode = state.secretAssignmentsTimeMode === "random" ? "random" : "fixed";
    state.secretAssignmentsDurationSec = normalizeInteger(state.secretAssignmentsDurationSec, 15, 1, 180);
    state.secretAssignmentsTimeMinSec = normalizeInteger(state.secretAssignmentsTimeMinSec, 10, 1, 180);
    state.secretAssignmentsTimeMaxSec = normalizeInteger(state.secretAssignmentsTimeMaxSec, 20, 1, 180);
    if (state.secretAssignmentsTimeMinSec > state.secretAssignmentsTimeMaxSec) state.secretAssignmentsTimeMaxSec = state.secretAssignmentsTimeMinSec;
    return state;
  }

  function normalizeMathSettings(state) {
    state.mathQuestionsEnabled = Boolean(state.mathQuestionsEnabled);
    state.mathFrequencyMode = state.mathFrequencyMode === "random" ? "random" : "fixed";
    state.mathFixedInterval = normalizeInteger(state.mathFixedInterval, 4, 1, 999);
    state.mathIntervalMin = normalizeInteger(state.mathIntervalMin, 3, 1, 999);
    state.mathIntervalMax = normalizeInteger(state.mathIntervalMax, 7, 1, 999);
    if (state.mathIntervalMin > state.mathIntervalMax) state.mathIntervalMax = state.mathIntervalMin;
    normalizeChanceRange(state, "mathRandomChanceMinPercent", "mathRandomChanceMaxPercent", 14, 34);
    const supportedTypes = ["examples", "equations"];
    state.mathTypes = Array.isArray(state.mathTypes)
      ? Array.from(new Set(state.mathTypes.filter(function (type) { return supportedTypes.indexOf(type) !== -1; })))
      : ["examples", "equations"];
    if (!state.mathTypes.length) state.mathTypes = ["examples", "equations"];
    ["mathExampleDifficulty", "mathEquationDifficulty"].forEach(function (key) {
      if (["easy", "medium", "hard"].indexOf(state[key]) === -1) state[key] = "medium";
    });
    state.mathExampleDurationSec = normalizeInteger(state.mathExampleDurationSec, 20, 1, 180);
    state.mathEquationDurationSec = normalizeInteger(state.mathEquationDurationSec, 30, 1, 180);
    return state;
  }

  function normalizeAnswerOrRefusalSettings(state) {
    state.answerOrRefusalEnabled = Boolean(state.answerOrRefusalEnabled);
    state.answerOrRefusalFrequencyMode = state.answerOrRefusalFrequencyMode === "fixed" || state.answerOrRefusalFrequencyMode === "random"
      ? state.answerOrRefusalFrequencyMode : null;
    state.answerOrRefusalFixedInterval = normalizeInteger(state.answerOrRefusalFixedInterval, 1, 1, 999);
    state.answerOrRefusalIntervalMin = normalizeInteger(state.answerOrRefusalIntervalMin, 3, 1, 999);
    state.answerOrRefusalIntervalMax = normalizeInteger(state.answerOrRefusalIntervalMax, 7, 1, 999);
    if (state.answerOrRefusalIntervalMin > state.answerOrRefusalIntervalMax) {
      state.answerOrRefusalIntervalMax = state.answerOrRefusalIntervalMin;
    }
    normalizeChanceRange(state, "answerOrRefusalRandomChanceMinPercent", "answerOrRefusalRandomChanceMaxPercent", 14, 34);
    return state;
  }

  function normalizeHiddenPredictionSettings(state) {
    state.hiddenPredictionEnabled = Boolean(state.hiddenPredictionEnabled);
    state.hiddenPredictionFrequencyMode = state.hiddenPredictionFrequencyMode === "random" ? "random" : "fixed";
    state.hiddenPredictionFixedInterval = normalizeInteger(state.hiddenPredictionFixedInterval, 3, 1, 999);
    state.hiddenPredictionIntervalMin = normalizeInteger(state.hiddenPredictionIntervalMin, 2, 1, 999);
    state.hiddenPredictionIntervalMax = normalizeInteger(state.hiddenPredictionIntervalMax, 5, 1, 999);
    if (state.hiddenPredictionIntervalMin > state.hiddenPredictionIntervalMax) {
      state.hiddenPredictionIntervalMax = state.hiddenPredictionIntervalMin;
    }
    normalizeChanceRange(state, "hiddenPredictionRandomChanceMinPercent", "hiddenPredictionRandomChanceMaxPercent", 20, 50);
    state.hiddenPredictionTimeMode = state.hiddenPredictionTimeMode === "random" ? "random" : "fixed";
    state.hiddenPredictionDurationSec = normalizeInteger(state.hiddenPredictionDurationSec, 5, 1, 180);
    state.hiddenPredictionTimeMinSec = normalizeInteger(state.hiddenPredictionTimeMinSec, 3, 1, 180);
    state.hiddenPredictionTimeMaxSec = normalizeInteger(state.hiddenPredictionTimeMaxSec, 7, 1, 180);
    if (state.hiddenPredictionTimeMinSec > state.hiddenPredictionTimeMaxSec) state.hiddenPredictionTimeMaxSec = state.hiddenPredictionTimeMinSec;
    state.hiddenPredictionHideFromOpponent = state.hiddenPredictionHideFromOpponent !== false;
    return state;
  }

  function normalizeRiskSettings(state) {
    state.riskEnabled = Boolean(state.riskEnabled);
    state.riskFrequencyMode = state.riskFrequencyMode === "fixed" || state.riskFrequencyMode === "random"
      ? state.riskFrequencyMode : null;
    const frequency = Number(state.riskFrequency);
    state.riskFrequency = Number.isFinite(frequency)
      ? Math.max(1, Math.min(999, Math.floor(frequency)))
      : 1;
    state.riskRandomChanceMinPercent = normalizeInteger(state.riskRandomChanceMinPercent, 50, 0, 100);
    state.riskRandomChanceMaxPercent = normalizeInteger(state.riskRandomChanceMaxPercent, 50, 0, 100);
    if (state.riskRandomChanceMinPercent > state.riskRandomChanceMaxPercent) {
      state.riskRandomChanceMaxPercent = state.riskRandomChanceMinPercent;
    }
    state.riskChoiceTimeMode = state.riskChoiceTimeMode === "fixed" || state.riskChoiceTimeMode === "random"
      ? state.riskChoiceTimeMode : null;
    state.riskChoiceDurationSec = normalizeInteger(state.riskChoiceDurationSec, 5, 1, 180);
    state.riskChoiceTimeMinSec = normalizeInteger(state.riskChoiceTimeMinSec, 3, 1, 180);
    state.riskChoiceTimeMaxSec = normalizeInteger(state.riskChoiceTimeMaxSec, 7, 1, 180);
    if (state.riskChoiceTimeMinSec > state.riskChoiceTimeMaxSec) state.riskChoiceTimeMaxSec = state.riskChoiceTimeMinSec;
    // Базовые значения фиксированы правилами механики. Не позволяем старому,
    // повреждённому или вручную изменённому профилю создать рассинхронизацию
    // между базовым штрафом скоринга и дельтой уверенного ответа.
    state.riskConfidentCorrectBonus = 0.5;
    state.riskCautiousWrongPenalty = 1;
    state.riskConfidentWrongPenalty = 1.5;
    return state;
  }

  const RESERVED_STORED_KEY_CODES = new Set([
    "Escape", "Tab", "CapsLock", "ShiftLeft", "ShiftRight", "ControlLeft", "ControlRight",
    "AltLeft", "AltRight", "MetaLeft", "MetaRight", "ContextMenu", "PrintScreen", "ScrollLock", "Pause",
    "F1", "F2", "F3", "F4", "F5", "F6", "F7", "F8", "F11", "F12"
  ]);

  function isSafeStoredKeyCode(value) {
    // Space/Enter/Backspace и навигационные клавиши разрешены: теперь их
    // можно назначать игровым действиям, а активный обработчик отменяет
    // стандартное действие браузера через preventDefault().
    return typeof value === "string" && value.length > 0 && value.length <= 32 &&
      /^[A-Za-z][A-Za-z0-9]*$/.test(value) && !RESERVED_STORED_KEY_CODES.has(value) &&
      !/^(Shift|Control|Alt|Meta)/.test(value);
  }

  function isSafeGlobalKeyCode(value) {
    return isSafeStoredKeyCode(value) || value === "F9" || value === "F10";
  }

  function normalizeStoredKeyArray(value, defaults) {
    if (!Array.isArray(value) || value.length !== 4) return defaults.slice();
    return value.map(function (code, index) {
      return isSafeStoredKeyCode(code) ? code : defaults[index];
    });
  }

  function normalizeKeybinds(keybinds) {
    const source = keybinds && typeof keybinds === "object" ? keybinds : {};
    const defaults = DEFAULT_KEYBINDS;
    const normalized = {
      p1: normalizeStoredKeyArray(source.p1, defaults.p1),
      p2: normalizeStoredKeyArray(source.p2, defaults.p2),
      solo: normalizeStoredKeyArray(source.solo, defaults.solo),
      skip: {
        p1: isSafeStoredKeyCode(source.skip && source.skip.p1) ? source.skip.p1 : defaults.skip.p1,
        p2: isSafeStoredKeyCode(source.skip && source.skip.p2) ? source.skip.p2 : defaults.skip.p2,
        solo: isSafeStoredKeyCode(source.skip && source.skip.solo) ? source.skip.solo : defaults.skip.solo
      },
      abilities: { p1: {}, p2: {}, solo: {} },
      mechanics: { p1: {}, p2: {}, solo: {} },
      network: {
        mathBackspace: isSafeStoredKeyCode(source.network && source.network.mathBackspace)
          ? source.network.mathBackspace : defaults.network.mathBackspace
      },
      global: {
        pause: isSafeGlobalKeyCode(source.global && source.global.pause) ? source.global.pause : defaults.global.pause,
        resume: isSafeGlobalKeyCode(source.global && source.global.resume) ? source.global.resume : defaults.global.resume
      }
    };

    const duoUsed = new Set();
    const soloUsed = new Set();
    function reserve(code, preferred, used) {
      let next = code;
      if (!isSafeStoredKeyCode(next) || used.has(next)) {
        next = preferred;
        if (!isSafeStoredKeyCode(next) || used.has(next)) {
          const candidates = ["NumpadAdd", "NumpadSubtract", "NumpadMultiply", "NumpadDivide", "Backquote",
            "IntlBackslash", "BracketLeft", "BracketRight", "Semicolon", "Quote", "Comma", "Period",
            "Slash", "Backslash", "Home", "End", "PageUp", "PageDown", "Insert", "Delete"];
          next = candidates.find(function (candidate) { return isSafeStoredKeyCode(candidate) && !used.has(candidate); });
        }
      }
      if (next) used.add(next);
      return next || preferred;
    }

    function normalizeProfile(player, used) {
      normalized[player] = normalized[player].map(function (code, index) {
        return reserve(code, defaults[player][index], used);
      });
      normalized.skip[player] = reserve(normalized.skip[player], defaults.skip[player], used);
      const abilityNames = ["fiftyFifty", "answerCheck", "shield"];
      abilityNames.forEach(function (name) {
        const candidate = source.abilities && source.abilities[player] && source.abilities[player][name];
        normalized.abilities[player][name] = reserve(
          isSafeStoredKeyCode(candidate) ? candidate : defaults.abilities[player][name],
          defaults.abilities[player][name], used
        );
      });
      const mechanicFields = [
        "topicUp", "topicDown", "topicConfirm",
        "secretUp", "secretDown", "secretConfirm",
        "hiddenUp", "hiddenDown", "hiddenConfirm",
        "riskCautious", "riskConfident", "multipleSubmit", "multipleNone",
        "mathConfirm", "mathClear", "mathBackspace"
      ];
      const playerSource = source.mechanics && source.mechanics[player] || {};
      const playerDefaults = defaults.mechanics[player];
      mechanicFields.forEach(function (name) {
        const candidate = playerSource[name];
        normalized.mechanics[player][name] = reserve(
          isSafeStoredKeyCode(candidate) ? candidate : playerDefaults[name],
          playerDefaults[name], used
        );
      });
      const digitsSource = Array.isArray(playerSource.mathDigits) && playerSource.mathDigits.length === 10
        ? playerSource.mathDigits : playerDefaults.mathDigits;
      normalized.mechanics[player].mathDigits = digitsSource.map(function (candidate, index) {
        const preferred = playerDefaults.mathDigits[index];
        return reserve(isSafeStoredKeyCode(candidate) ? candidate : preferred, preferred, used);
      });
    }

    // В дуо клавиши двух участников и системные действия должны быть уникальны.
    normalizeProfile("p1", duoUsed);
    normalizeProfile("p2", duoUsed);
    ["pause", "resume"].forEach(function (name) {
      let candidate = normalized.global[name];
      if (!isSafeGlobalKeyCode(candidate) || duoUsed.has(candidate)) candidate = defaults.global[name];
      if (duoUsed.has(candidate)) {
        candidate = ["F9", "F10", "F13", "F14", "F15"].find(function (code) { return !duoUsed.has(code); }) || defaults.global[name];
      }
      normalized.global[name] = candidate;
      duoUsed.add(candidate);
    });

    // Соло-профиль имеет собственную область уникальности. Его клавиши могут
    // совпадать с дуо-профилями, но не друг с другом и не с F9/F10.
    soloUsed.add(normalized.global.pause);
    soloUsed.add(normalized.global.resume);
    normalizeProfile("solo", soloUsed);
    return normalized;
  }

  function normalizeAbilitiesSettings(value) {
    const source = value && typeof value === "object" ? value : {};
    const result = {};
    ["fiftyFifty", "answerCheck", "shield"].forEach(function (name) {
      const raw = source[name] && typeof source[name] === "object" ? source[name] : {};
      const defaults = DEFAULT_SETTINGS.abilities[name];
      const item = Object.assign({}, defaults, raw);
      item.enabled = Boolean(item.enabled);
      ["initialMode", "rechargeMode", "capMode"].forEach(function (key) { item[key] = item[key] === "random" ? "random" : "fixed"; });
      item.initialFixed = normalizeInteger(item.initialFixed, defaults.initialFixed, 0, 99);
      item.initialMin = normalizeInteger(item.initialMin, defaults.initialMin, 0, 99);
      item.initialMax = normalizeInteger(item.initialMax, defaults.initialMax, 0, 99);
      if (item.initialMin > item.initialMax) item.initialMax = item.initialMin;
      item.rechargeFixed = normalizeInteger(item.rechargeFixed, defaults.rechargeFixed, 1, 999);
      item.rechargeMin = normalizeInteger(item.rechargeMin, defaults.rechargeMin, 1, 999);
      item.rechargeMax = normalizeInteger(item.rechargeMax, defaults.rechargeMax, 1, 999);
      if (item.rechargeMin > item.rechargeMax) item.rechargeMax = item.rechargeMin;
      item.capFixed = normalizeInteger(item.capFixed, defaults.capFixed, 1, 99);
      item.capMin = normalizeInteger(item.capMin, defaults.capMin, 1, 99);
      item.capMax = normalizeInteger(item.capMax, defaults.capMax, 1, 99);
      if (item.capMin > item.capMax) item.capMax = item.capMin;
      result[name] = item;
    });
    return result;
  }

  function normalizeNetworkPrivacy(value) {
    const source = value && typeof value === "object" ? value : {};
    return {
      hideAbilityUsage: Boolean(source.hideAbilityUsage),
      hideAbilityCount: Boolean(source.hideAbilityCount),
      hideRiskChoices: Boolean(source.hideRiskChoices),
      hideTopicSelections: Boolean(source.hideTopicSelections)
    };
  }

  class SettingsManager {
    constructor() {
      this.storageKey = STORAGE_KEY;
      this.forceStorageSave = false;
      this.storageExcludedKeys = [];
      this.state = JSON.parse(JSON.stringify(DEFAULT_SETTINGS));
      this.loadFromStorage();
      this.applyVisualSettings();
    }

    setStorageContext(key, options) {
      this.storageKey = typeof key === "string" && key ? key : STORAGE_KEY;
      const config = options && typeof options === "object" ? options : {};
      this.forceStorageSave = Boolean(config.forceSave);
      this.storageExcludedKeys = Array.isArray(config.excludedKeys) ? config.excludedKeys.slice() : [];
    }

    loadFromStorage(storageKey) {
      try {
        const activeKey = typeof storageKey === "string" && storageKey ? storageKey : this.storageKey;
        const raw = window.localStorage.getItem(activeKey) || (activeKey === STORAGE_KEY ? window.localStorage.getItem(LEGACY_STORAGE_KEY) : null);
        if (!raw) return;
        const parsed = JSON.parse(raw);
        if (!parsed || typeof parsed !== "object") return;
        this.state.settingsPreset = ["random", "normal", "custom"].indexOf(parsed.settingsPreset) !== -1
          ? parsed.settingsPreset : "custom";
        this.state.hideOpponentSelection = Boolean(parsed.hideOpponentSelection);

        if (typeof parsed.rounds === "number") {
          this.state.rounds = Math.max(1, Math.min(999, Math.floor(parsed.rounds)));
        }
        // Профили прежней версии принудительно открывают настройку без выбранного
        // режима: в новой компоновке пользователь должен осознанно выбрать способ завершения матча.
        this.state.durationMode = Number(parsed.setupUiVersion) >= 2 &&
          (parsed.durationMode === "score" || parsed.durationMode === "rounds" || (Number(parsed.setupUiVersion) >= 3 && parsed.durationMode === "time"))
          ? parsed.durationMode
          : null;
        if (Object.prototype.hasOwnProperty.call(parsed, "targetScore")) {
          const savedTarget = Number(parsed.targetScore);
          if (Number.isFinite(savedTarget) && savedTarget >= 1 && savedTarget <= 999) this.state.targetScore = Math.floor(savedTarget);
        }
        // Перенос старого единого таймера в отдельные таймеры обычных сложностей.
        // Значение остаётся в профиле для обратной совместимости, но игровой движок
        // больше не использует единый roundDurationSec.
        const hasLegacyRoundDuration = typeof parsed.roundDurationSec === "number" && Number.isFinite(parsed.roundDurationSec);
        if (hasLegacyRoundDuration) {
          this.state.roundDurationSec = Math.max(1, Math.min(180, Math.floor(parsed.roundDurationSec)));
        }
        ["easyDurationSec", "mediumDurationSec", "hardDurationSec", "multipleDurationSec", "sequenceDurationSec"].forEach((key) => {
          if (Object.prototype.hasOwnProperty.call(parsed, key)) {
            this.state[key] = normalizeInteger(parsed[key], DEFAULT_SETTINGS[key], 1, 180);
          } else if (hasLegacyRoundDuration && ["easyDurationSec", "mediumDurationSec", "hardDurationSec"].indexOf(key) !== -1) {
            this.state[key] = normalizeInteger(parsed.roundDurationSec, DEFAULT_SETTINGS[key], 1, 180);
          }
        });
        ["timeLimitMode", "timeLimitFixedSec", "timeLimitMinSec", "timeLimitMaxSec", "timeBankSecondsPerPoint"].forEach((key) => {
          if (Object.prototype.hasOwnProperty.call(parsed, key)) this.state[key] = parsed[key];
        });
        if (Array.isArray(parsed.enabledCategories)) {
          this.state.enabledCategories = parsed.enabledCategories.slice();
        } else if (Array.isArray(parsed.enabledModes)) {
          // Перенос старого профиля: сохранённые географические режимы превращаются в выбор категории «География».
          this.state.enabledCategories = parsed.enabledModes.length ? ["geography"] : [];
        }
        if (Array.isArray(parsed.difficulty)) {
          this.state.difficulty = Array.from(new Set(parsed.difficulty.filter(function (level) {
            return ["easy", "medium", "hard", "multiple", "sequence"].indexOf(level) !== -1;
          })));
        } else if (["all", "easy", "medium", "hard", "multiple", "sequence"].indexOf(parsed.difficulty) !== -1) {
          this.state.difficulty = parsed.difficulty === "all" ? ["easy", "medium", "hard"] : [parsed.difficulty];
        }
        if (Array.isArray(parsed.sequenceVariants)) {
          this.state.sequenceVariants = Array.from(new Set(parsed.sequenceVariants.map(String).filter(function (value) {
            return ["2", "3", "4"].indexOf(value) !== -1;
          })));
        }
        if (typeof parsed.autoNextRound === "boolean") {
          this.state.autoNextRound = parsed.autoNextRound;
        }
        if (parsed.competitionMode === "single" || parsed.competitionMode === "series") this.state.competitionMode = parsed.competitionMode;
        if (Object.prototype.hasOwnProperty.call(parsed, "seriesGames")) this.state.seriesGames = normalizeInteger(parsed.seriesGames, 3, 2, 20);
        if (typeof parsed.seriesAutoContinue === "boolean") this.state.seriesAutoContinue = parsed.seriesAutoContinue;
        if (typeof parsed.winStreakEnabled === "boolean") this.state.winStreakEnabled = parsed.winStreakEnabled;
        if (typeof parsed.lossStreakEnabled === "boolean") this.state.lossStreakEnabled = parsed.lossStreakEnabled;
        ["winStreakRandomChanceMinPercent", "winStreakRandomChanceMaxPercent",
          "lossStreakRandomChanceMinPercent", "lossStreakRandomChanceMaxPercent"].forEach((key) => {
          if (Object.prototype.hasOwnProperty.call(parsed, key)) this.state[key] = parsed[key];
        });
        normalizeChanceRange(this.state, "winStreakRandomChanceMinPercent", "winStreakRandomChanceMaxPercent", 100, 100);
        normalizeChanceRange(this.state, "lossStreakRandomChanceMinPercent", "lossStreakRandomChanceMaxPercent", 100, 100);
        const supportedThemes = [
          "dark-knowledge", "light-minimal", "deep-space", "emerald-library", "crimson-arena",
          "amber-vintage", "arctic-cyan", "royal-violet", "graphite", "sunset-neon"
        ];
        if (supportedThemes.indexOf(parsed.theme) !== -1 || parsed.theme === "dark-atlas") {
          // Сохраняем совместимость со старым идентификатором темы.
          this.state.theme = parsed.theme === "dark-atlas" ? "dark-knowledge" : parsed.theme;
        }
        if (typeof parsed.reducedMotion === "boolean") {
          this.state.reducedMotion = parsed.reducedMotion;
        }
        if (typeof parsed.musicEnabled === "boolean") {
          this.state.musicEnabled = parsed.musicEnabled;
        }
        if (typeof parsed.musicVolume === "number") {
          this.state.musicVolume = Math.max(0, Math.min(1, parsed.musicVolume));
        }
        if (typeof parsed.sfxEnabled === "boolean") {
          this.state.sfxEnabled = parsed.sfxEnabled;
        }
        if (typeof parsed.sfxVolume === "number") {
          this.state.sfxVolume = Math.max(0, Math.min(1, parsed.sfxVolume));
        }
        if (["calm", "arcade", "minimal"].indexOf(parsed.soundStyle) !== -1) {
          this.state.soundStyle = parsed.soundStyle;
        }
        if (parsed.keybinds && typeof parsed.keybinds === "object") {
          this.state.keybinds = normalizeKeybinds(parsed.keybinds);
        }
        if (parsed.abilities && typeof parsed.abilities === "object") this.state.abilities = normalizeAbilitiesSettings(parsed.abilities);
        if (parsed.networkPrivacy && typeof parsed.networkPrivacy === "object") {
          this.state.networkPrivacy = normalizeNetworkPrivacy(parsed.networkPrivacy);
        } else if (parsed.abilityPrivacy && typeof parsed.abilityPrivacy === "object" &&
            (parsed.abilityPrivacy.p1Hide || parsed.abilityPrivacy.p2Hide)) {
          // Старое индивидуальное сокрытие мигрирует в симметричные настройки онлайн-матча.
          this.state.networkPrivacy = normalizeNetworkPrivacy({ hideAbilityUsage: true, hideAbilityCount: true });
        }
        this.state.abilitySelectionMode = parsed.abilitySelectionMode === "random" ? "random" : "fixed";
        ["specialQuestionsEnabled", "specialDifficulty", "specialUseAllCategories", "specialCategoryMode", "specialCategories", "specialFrequencyMode", "specialFixedInterval", "specialIntervalMin", "specialIntervalMax", "specialTimeMode", "specialFixedDurationSec", "specialTimeMinSec", "specialTimeMaxSec"].forEach((key) => {
          if (Object.prototype.hasOwnProperty.call(parsed, key)) this.state[key] = parsed[key];
        });
        // Поддержка сохранений прошлой версии: старый флажок «любые категории»
        // преобразуется в пользовательский набор из всех десяти категорий.
        if (!Object.prototype.hasOwnProperty.call(parsed, "specialCategoryMode")) {
          const allIds = global.QuestionCategoryRegistry && global.QuestionCategoryRegistry.getAll
            ? global.QuestionCategoryRegistry.getAll().map(function (category) { return category.id; }) : [];
          this.state.specialCategoryMode = parsed.specialUseAllCategories ? "custom" : "match";
          this.state.specialCategories = parsed.specialUseAllCategories ? allIds : (Array.isArray(parsed.enabledCategories) ? parsed.enabledCategories.slice() : []);
        }
        ["riskEnabled", "riskFrequencyMode", "riskFrequency", "riskRandomChanceMinPercent", "riskRandomChanceMaxPercent", "riskChoiceTimeMode", "riskChoiceDurationSec", "riskChoiceTimeMinSec", "riskChoiceTimeMaxSec", "riskConfidentCorrectBonus", "riskCautiousWrongPenalty", "riskConfidentWrongPenalty"].forEach((key) => {
          if (Object.prototype.hasOwnProperty.call(parsed, key)) this.state[key] = parsed[key];
        });
        // Старые сохранения с уже включённым «Правом на риск» получают фиксированное время по умолчанию.
        if (parsed.riskEnabled && !Object.prototype.hasOwnProperty.call(parsed, "riskChoiceTimeMode")) {
          this.state.riskChoiceTimeMode = "fixed";
        }
        this.state.answerOrRefusalEnabled = Boolean(parsed.answerOrRefusalEnabled);
        ["answerOrRefusalFrequencyMode", "answerOrRefusalFixedInterval", "answerOrRefusalIntervalMin", "answerOrRefusalIntervalMax"].forEach((key) => {
          if (Object.prototype.hasOwnProperty.call(parsed, key)) this.state[key] = parsed[key];
        });
        // Старый профиль с включённым отказом продолжает работать по прежнему принципу: каждый раунд.
        if (parsed.answerOrRefusalEnabled && !Object.prototype.hasOwnProperty.call(parsed, "answerOrRefusalFrequencyMode")) {
          this.state.answerOrRefusalFrequencyMode = "fixed";
          this.state.answerOrRefusalFixedInterval = 1;
        }
        ["topicSelectionEnabled", "topicSelectionCategoryMode", "topicSelectionDifficultyMode", "topicSelectionSingleChooser", "topicSelectionOnlyCategory", "topicSelectionOnlyDifficulty", "topicSelectionFrequencyMode", "topicSelectionFixedInterval", "topicSelectionIntervalMin", "topicSelectionIntervalMax"].forEach((key) => {
          if (Object.prototype.hasOwnProperty.call(parsed, key)) this.state[key] = parsed[key];
        });
        ["secretAssignmentsEnabled", "secretAssignmentsShowTasksToOpponent", "secretAssignmentsShowSelectionToOpponent",
          "secretAssignmentsIncludeCategories", "secretAssignmentsIncludeDifficulties",
          "secretAssignmentsIncludeMechanics", "secretAssignmentsIncludeUniversal", "secretAssignmentsRandomizeCategories",
          "secretAssignmentsOptionsMode", "secretAssignmentsOptionsCount", "secretAssignmentsOptionsMin", "secretAssignmentsOptionsMax",
          "secretAssignmentsRandomChanceEnabled", "secretAssignmentsRandomChanceMinPercent", "secretAssignmentsRandomChanceMaxPercent",
          "secretAssignmentsTimerEnabled", "secretAssignmentsTimeMode", "secretAssignmentsDurationSec", "secretAssignmentsTimeMinSec", "secretAssignmentsTimeMaxSec"].forEach((key) => {
          if (Object.prototype.hasOwnProperty.call(parsed, key)) this.state[key] = parsed[key];
        });
        ["randomizeCategoriesOnMatch", "randomizeDifficultiesOnMatch"].forEach((key) => {
          if (Object.prototype.hasOwnProperty.call(parsed, key)) this.state[key] = Boolean(parsed[key]);
        });
        this.state.keybinds = normalizeKeybinds(this.state.keybinds);
        ["hiddenPredictionEnabled", "hiddenPredictionFrequencyMode", "hiddenPredictionFixedInterval", "hiddenPredictionIntervalMin",
          "hiddenPredictionIntervalMax", "hiddenPredictionRandomChanceMinPercent", "hiddenPredictionRandomChanceMaxPercent",
          "hiddenPredictionTimeMode", "hiddenPredictionDurationSec", "hiddenPredictionTimeMinSec", "hiddenPredictionTimeMaxSec",
          "hiddenPredictionHideFromOpponent"].forEach((key) => {
          if (Object.prototype.hasOwnProperty.call(parsed, key)) this.state[key] = parsed[key];
        });
        migrateLegacyIntervalRange(parsed, this.state, "special", "specialIntervalMin", "specialIntervalMax", 14, 34);
        migrateLegacyIntervalRange(parsed, this.state, "math", "mathIntervalMin", "mathIntervalMax", 14, 34);
        migrateLegacyIntervalRange(parsed, this.state, "answerOrRefusal", "answerOrRefusalIntervalMin", "answerOrRefusalIntervalMax", 14, 34);
        migrateLegacyIntervalRange(parsed, this.state, "topicSelection", "topicSelectionIntervalMin", "topicSelectionIntervalMax", 20, 50);
        migrateLegacyIntervalRange(parsed, this.state, "hiddenPrediction", "hiddenPredictionIntervalMin", "hiddenPredictionIntervalMax", 20, 50);
        normalizeSpecialSettings(this.state);
        normalizeRiskSettings(this.state);
        normalizeHiddenPredictionSettings(this.state);
        ["mathQuestionsEnabled", "mathFrequencyMode", "mathFixedInterval", "mathIntervalMin", "mathIntervalMax",
          "mathTypes", "mathExampleDifficulty", "mathEquationDifficulty", "mathExampleDurationSec", "mathEquationDurationSec"].forEach((key) => {
          if (Object.prototype.hasOwnProperty.call(parsed, key)) this.state[key] = parsed[key];
        });
        normalizeMathSettings(this.state);
        normalizeAnswerOrRefusalSettings(this.state);
        normalizeTopicSelectionSettings(this.state);
        normalizeSecretAssignmentSettings(this.state);
        this.state.abilities = normalizeAbilitiesSettings(this.state.abilities);
        this.state.networkPrivacy = normalizeNetworkPrivacy(this.state.networkPrivacy);
        this.state.botSettings = normalizeBotSettings(parsed.botSettings);
      } catch (e) {
        // При открытии через file:// в некоторых браузерах localStorage может быть ограничен — продолжаем работу с настройками в памяти
      }
    }

    saveToStorage() {
      if (!this.forceStorageSave && !this.state.saveSettingsToStorage) return;
      try {
        const stored = JSON.parse(JSON.stringify(this.state));
        this.storageExcludedKeys.forEach(function (key) { delete stored[key]; });
        window.localStorage.setItem(this.storageKey || STORAGE_KEY, JSON.stringify(stored));
      } catch (e) {
        // Игнорируем ограничения доступа к localStorage
      }
    }

    applyVisualSettings() {
      if (document.documentElement) {
        document.documentElement.setAttribute("data-theme", this.state.theme);
      }
      if (document.body) {
        if (this.state.reducedMotion) {
          document.body.classList.add("reduced-motion");
        } else {
          document.body.classList.remove("reduced-motion");
        }
      }
    }

    update(partial) {
      if (!partial || typeof partial !== "object") return;
      Object.keys(partial).forEach(function (k) {
        this.state[k] = partial[k];
      }, this);

      // Валидация диапазонов
      this.state.settingsPreset = ["random", "normal", "custom"].indexOf(this.state.settingsPreset) !== -1
        ? this.state.settingsPreset : "custom";
      this.state.hideOpponentSelection = Boolean(this.state.hideOpponentSelection);
      this.state.rounds = Math.max(1, Math.min(999, Math.floor(Number(this.state.rounds) || 10)));
      this.state.durationMode = ["score", "rounds", "time"].indexOf(this.state.durationMode) !== -1 ? this.state.durationMode : null;
      this.state.competitionMode = this.state.competitionMode === "series" ? "series" : "single";
      this.state.seriesGames = normalizeInteger(this.state.seriesGames, 3, 2, 20);
      this.state.seriesAutoContinue = Boolean(this.state.seriesAutoContinue);
      this.state.winStreakEnabled = this.state.winStreakEnabled !== false;
      this.state.lossStreakEnabled = this.state.lossStreakEnabled !== false;
      normalizeChanceRange(this.state, "winStreakRandomChanceMinPercent", "winStreakRandomChanceMaxPercent", 100, 100);
      normalizeChanceRange(this.state, "lossStreakRandomChanceMinPercent", "lossStreakRandomChanceMaxPercent", 100, 100);
      const targetScore = Number(this.state.targetScore);
      this.state.targetScore = Number.isFinite(targetScore) && targetScore >= 1 && targetScore <= 999
        ? Math.floor(targetScore)
        : Number(DEFAULT_SETTINGS.targetScore);
      this.state.roundDurationSec = normalizeInteger(this.state.roundDurationSec, 15, 1, 180);
      this.state.easyDurationSec = normalizeInteger(this.state.easyDurationSec, 15, 1, 180);
      this.state.mediumDurationSec = normalizeInteger(this.state.mediumDurationSec, 15, 1, 180);
      this.state.hardDurationSec = normalizeInteger(this.state.hardDurationSec, 15, 1, 180);
      this.state.randomizeCategoriesOnMatch = Boolean(this.state.randomizeCategoriesOnMatch);
      this.state.randomizeDifficultiesOnMatch = Boolean(this.state.randomizeDifficultiesOnMatch);
      this.state.multipleDurationSec = normalizeInteger(this.state.multipleDurationSec, 15, 1, 180);
      this.state.sequenceDurationSec = normalizeInteger(this.state.sequenceDurationSec, 15, 1, 180);
      this.state.abilitySelectionMode = this.state.abilitySelectionMode === "random" ? "random" : "fixed";
      this.state.timeLimitMode = this.state.timeLimitMode === "random" ? "random" : "fixed";
      this.state.timeLimitFixedSec = normalizeInteger(this.state.timeLimitFixedSec, 90, 1, 3600);
      this.state.timeLimitMinSec = normalizeInteger(this.state.timeLimitMinSec, 60, 1, 3600);
      this.state.timeLimitMaxSec = normalizeInteger(this.state.timeLimitMaxSec, 120, 1, 3600);
      if (this.state.timeLimitMinSec > this.state.timeLimitMaxSec) this.state.timeLimitMaxSec = this.state.timeLimitMinSec;
      this.state.timeBankSecondsPerPoint = normalizeInteger(this.state.timeBankSecondsPerPoint, 5, 1, 600);
      const validDifficulties = Array.isArray(this.state.difficulty) ? this.state.difficulty :
        (this.state.difficulty === "all" ? ["easy", "medium", "hard"] : [this.state.difficulty]);
      this.state.difficulty = Array.from(new Set(validDifficulties.filter(function (level) {
        return ["easy", "medium", "hard", "multiple", "sequence"].indexOf(level) !== -1;
      })));
      const rawSequenceVariants = Array.isArray(this.state.sequenceVariants) ? this.state.sequenceVariants.map(String) : ["2", "3", "4"];
      this.state.sequenceVariants = Array.from(new Set(rawSequenceVariants.filter(function (value) {
        return ["2", "3", "4"].indexOf(value) !== -1;
      })));
      normalizeSpecialSettings(this.state);
      normalizeRiskSettings(this.state);
      normalizeHiddenPredictionSettings(this.state);
      normalizeMathSettings(this.state);
      normalizeAnswerOrRefusalSettings(this.state);
      normalizeTopicSelectionSettings(this.state);
      normalizeSecretAssignmentSettings(this.state);
      this.state.abilities = normalizeAbilitiesSettings(this.state.abilities);
      this.state.networkPrivacy = normalizeNetworkPrivacy(this.state.networkPrivacy);
      this.state.botSettings = normalizeBotSettings(this.state.botSettings);
      this.state.keybinds = normalizeKeybinds(this.state.keybinds);

      this.applyVisualSettings();
      this.saveToStorage();
    }

    resetKeybindsToDefault() {
      this.state.keybinds = JSON.parse(JSON.stringify(DEFAULT_KEYBINDS));
      this.saveToStorage();
    }
  }

  global.GeoSettings = {
    DEFAULT_KEYBINDS: DEFAULT_KEYBINDS,
    DEFAULT_SETTINGS: DEFAULT_SETTINGS,
    normalizeSpecialSettings: normalizeSpecialSettings,
    normalizeRiskSettings: normalizeRiskSettings,
    normalizeHiddenPredictionSettings: normalizeHiddenPredictionSettings,
    normalizeMathSettings: normalizeMathSettings,
    normalizeAnswerOrRefusalSettings: normalizeAnswerOrRefusalSettings,
    normalizeAbilitiesSettings: normalizeAbilitiesSettings,
    normalizeTopicSelectionSettings: normalizeTopicSelectionSettings,
    normalizeKeybinds: normalizeKeybinds,
    normalizeBotSettings: normalizeBotSettings,
    SettingsManager: SettingsManager
  };
})(window);
