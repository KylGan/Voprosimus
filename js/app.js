/* ==========================================================================
   ВОПРОСИМУС — ГЛАВНЫЙ МОДУЛЬ ПРИЛОЖЕНИЯ И ИНТЕРФЕЙСА (js/app.js)
   ========================================================================== */

(function (global) {
  "use strict";

  document.addEventListener("DOMContentLoaded", function () {
    const settings = new global.GeoSettings.SettingsManager();
    const stats = new global.GeoStats.StatisticsManager();
    const questions = new global.GeoQuestions.QuestionGenerator(global.QuestionCategoryRegistry);
    const timer = new global.GeoTimer.PrecisionRoundTimer();
    const controls = new global.GeoControls.ControlsManager(settings);
    const audio = new global.GeoAudio.SoundEngine();
    const network = new global.GeoNetwork.ManualP2PSession();
    let networkMode = false;
    let activeGameMode = "duo";
    let botController = null;
    let activeKeybindTab = "duo";
    let lastNetworkTickSentAt = 0;
    let lastNetworkRoundEvalResult = null;
    let lastNetworkFinishPayload = null;
    let lastHostLocalConfidence = null;
    let seriesState = null;
    let applyingSettingsPreset = false;
    let lastFinalScreenArgs = null;
    let offlineSettingsSnapshot = null;
    const ONLINE_SETTINGS_STORAGE_KEY = "voprosimus_online_settings_v1";
    const ONLINE_PROFILE_PERSONAL_KEYS = ["theme", "reducedMotion", "musicEnabled", "musicVolume", "sfxEnabled", "sfxVolume", "soundStyle", "keybinds", "saveSettingsToStorage", "botSettings"];
    const LOCAL_MODE_SETTINGS_STORAGE_KEYS = {
      duo: "voprosimus_settings_v1",
      solo: "voprosimus_solo_settings_v1",
      bot: "voprosimus_bot_settings_v1"
    };
    const LOCAL_MODE_PROFILE_PERSONAL_KEYS = ["theme", "reducedMotion", "musicEnabled", "musicVolume", "sfxEnabled", "sfxVolume", "soundStyle", "keybinds", "saveSettingsToStorage"];
    let activeLocalSettingsProfile = "duo";

    audio.applySettings(settings.state);
    if (typeof audio.bindUiSounds === "function") audio.bindUiSounds(document);

    // Ссылки на часто обновляемые DOM-узлы раунда (без повторного поиска на каждом кадре)
    const dom = {
      screens: document.querySelectorAll(".screen"),
      topAbortBtn: document.getElementById("btn-top-abort"),

      // Главное меню содержит только описание игры и основные действия.

      // Настройка матча
      settingsPresetButtons: document.querySelectorAll("[data-settings-preset]"),
      settingsPresetDescription: document.getElementById("settings-preset-description"),
      durationModeButtons: document.querySelectorAll("[data-duration-mode]"),
      timeLimitModeButtons: document.querySelectorAll("[data-time-limit-mode]"),
      timeLimitSettingsGroup: document.getElementById("time-limit-settings-group"),
      timeLimitFixedRow: document.getElementById("time-limit-fixed-row"),
      timeLimitRandomRow: document.getElementById("time-limit-random-row"),
      timeLimitFixedInput: document.getElementById("input-time-limit-fixed"),
      timeLimitMinInput: document.getElementById("input-time-limit-min"),
      timeLimitMaxInput: document.getElementById("input-time-limit-max"),
      timeBankSecondsPerPointInput: document.getElementById("input-time-bank-seconds-per-point"),
      competitionModeButtons: document.querySelectorAll("[data-competition-mode]"),
      seriesCountRow: document.getElementById("series-count-row"),
      seriesGamesInput: document.getElementById("input-series-games"),
      seriesAutoContinueRow: document.getElementById("series-auto-continue-row"),
      chkSeriesAutoContinue: document.getElementById("chk-series-auto-continue"),
      specialDifficultyCheckboxes: document.querySelectorAll("[data-special-difficulty]"),
      sequenceVariantCheckboxes: document.querySelectorAll("[data-sequence-variant]"),
      chkSpecialMatchCategories: document.getElementById("chk-special-match-categories"),
      specialCategoryCustomizer: document.getElementById("special-category-customizer"),
      specialCategoryGrid: document.getElementById("special-category-selector-grid"),
      btnSelectAllSpecialCategories: document.getElementById("btn-select-all-special-categories"),
      btnClearAllSpecialCategories: document.getElementById("btn-clear-all-special-categories"),
      chkWinStreakEnabled: document.getElementById("chk-win-streak-enabled"),
      chkLossStreakEnabled: document.getElementById("chk-loss-streak-enabled"),
      winStreakChanceMin: document.getElementById("input-win-streak-chance-min"),
      winStreakChanceMax: document.getElementById("input-win-streak-chance-max"),
      lossStreakChanceMin: document.getElementById("input-loss-streak-chance-min"),
      lossStreakChanceMax: document.getElementById("input-loss-streak-chance-max"),
      chkRandomizeCategoriesOnMatch: document.getElementById("chk-randomize-categories-on-match"),
      chkRandomizeDifficultiesOnMatch: document.getElementById("chk-randomize-difficulties-on-match"),
      roundsSettingsGroup: document.getElementById("rounds-settings-group"),
      targetScoreSettingsGroup: document.getElementById("target-score-settings-group"),
      targetScoreInput: document.getElementById("input-target-score"),
      roundsCustomInput: document.getElementById("input-custom-rounds"),
      multipleDurationInput: document.getElementById("input-multiple-duration"),
      sequenceDurationInput: document.getElementById("input-sequence-duration"),
      easyDurationInput: document.getElementById("input-easy-duration"),
      mediumDurationInput: document.getElementById("input-medium-duration"),
      hardDurationInput: document.getElementById("input-hard-duration"),
      stepperButtons: document.querySelectorAll("[data-step-input][data-step]"),
      categoryGrid: document.getElementById("category-selector-grid"),
      categorySelectionSummary: document.getElementById("category-selection-summary"),
      btnSelectAllCategories: document.getElementById("btn-select-all-categories"),
      btnClearAllCategories: document.getElementById("btn-clear-all-categories"),
      difficultyButtons: document.querySelectorAll("[data-difficulty]"),
      setupWarningMsg: document.getElementById("setup-warning-msg"),
      btnLaunchMatch: document.getElementById("btn-launch-match"),
      chkAutoNextRound: document.getElementById("chk-auto-next-round"),
      chkSpecialEnabled: document.getElementById("chk-special-enabled"),
      specialSettingsOptions: document.getElementById("special-settings-options"),
      specialModeButtons: document.querySelectorAll('[data-setting-mode-group="specialFrequencyMode"], [data-setting-mode-group="specialTimeMode"]'),
      specialFrequencyFixedInterval: document.getElementById("input-special-fixed-interval"),
      specialIntervalMin: document.getElementById("input-special-chance-min"),
      specialIntervalMax: document.getElementById("input-special-chance-max"),
      specialFixedTime: document.getElementById("input-special-fixed-time"),
      specialTimeMin: document.getElementById("input-special-time-min"),
      specialTimeMax: document.getElementById("input-special-time-max"),
      specialFrequencyFixedRow: document.getElementById("special-frequency-fixed-row"),
      specialFrequencyRandomRow: document.getElementById("special-frequency-random-row"),
      specialTimeFixedRow: document.getElementById("special-time-fixed-row"),
      specialTimeRandomRow: document.getElementById("special-time-random-row"),
      chkMathQuestionsEnabled: document.getElementById("chk-math-questions-enabled"),
      mathSettingsOptions: document.getElementById("math-settings-options"),
      mathFrequencyFixedRow: document.getElementById("math-frequency-fixed-row"),
      mathFrequencyRandomRow: document.getElementById("math-frequency-random-row"),
      mathFixedInterval: document.getElementById("input-math-fixed-interval"),
      mathIntervalMin: document.getElementById("input-math-chance-min"),
      mathIntervalMax: document.getElementById("input-math-chance-max"),
      mathTypeCheckboxes: document.querySelectorAll("[data-math-type]"),
      mathDifficultySelects: document.querySelectorAll("[data-math-difficulty]"),
      mathExampleDuration: document.getElementById("input-math-example-duration"),
      mathEquationDuration: document.getElementById("input-math-equation-duration"),
      mathAnswerPanel: document.getElementById("math-answer-panel"),
      mathDraftP1: document.getElementById("math-draft-p1"),
      mathDraftP2: document.getElementById("math-draft-p2"),
      mathClearP1: document.getElementById("btn-math-clear-p1"),
      mathClearP2: document.getElementById("btn-math-clear-p2"),
      chkRiskEnabled: document.getElementById("chk-risk-enabled"),
      riskSettingsOptions: document.getElementById("risk-settings-options"),
      chkHiddenPredictionEnabled: document.getElementById("chk-hidden-prediction-enabled"),
      hiddenPredictionSettingsOptions: document.getElementById("hidden-prediction-settings-options"),
      chkHiddenPredictionHideOpponent: document.getElementById("chk-hidden-prediction-hide-opponent"),
      hiddenPredictionFixedInterval: document.getElementById("input-hidden-prediction-fixed-interval"),
      hiddenPredictionIntervalMin: document.getElementById("input-hidden-prediction-chance-min"),
      hiddenPredictionIntervalMax: document.getElementById("input-hidden-prediction-chance-max"),
      hiddenPredictionFrequencyFixedRow: document.getElementById("hidden-prediction-frequency-fixed-row"),
      hiddenPredictionFrequencyRandomRow: document.getElementById("hidden-prediction-frequency-random-row"),
      hiddenPredictionDuration: document.getElementById("input-hidden-prediction-duration"),
      hiddenPredictionTimeMin: document.getElementById("input-hidden-prediction-time-min"),
      hiddenPredictionTimeMax: document.getElementById("input-hidden-prediction-time-max"),
      hiddenPredictionTimeFixedRow: document.getElementById("hidden-prediction-time-fixed-row"),
      hiddenPredictionTimeRandomRow: document.getElementById("hidden-prediction-time-random-row"),
      hiddenPredictionFootnote: document.getElementById("hidden-prediction-footnote"),
      chkAnswerOrRefusalEnabled: document.getElementById("chk-answer-or-refusal-enabled"),
      answerOrRefusalSettingsOptions: document.getElementById("answer-refusal-settings-options"),
      chkTopicSelectionEnabled: document.getElementById("chk-topic-selection-enabled"),
      topicSelectionSettingsOptions: document.getElementById("topic-selection-settings-options"),
      chkTopicSelectionAllCategories: document.getElementById("chk-topic-selection-all-categories"),
      chkTopicSelectionAllDifficulties: document.getElementById("chk-topic-selection-all-difficulties"),
      chkTopicSelectionSingleChooser: document.getElementById("chk-topic-selection-single-chooser"),
      chkTopicSelectionOnlyCategory: document.getElementById("chk-topic-selection-only-category"),
      chkTopicSelectionOnlyDifficulty: document.getElementById("chk-topic-selection-only-difficulty"),
      topicSelectionFixedInterval: document.getElementById("input-topic-selection-fixed-interval"),
      topicSelectionIntervalMin: document.getElementById("input-topic-selection-chance-min"),
      topicSelectionIntervalMax: document.getElementById("input-topic-selection-chance-max"),
      topicSelectionFrequencyFixedRow: document.getElementById("topic-selection-frequency-fixed-row"),
      topicSelectionFrequencyRandomRow: document.getElementById("topic-selection-frequency-random-row"),
      topicSelectionRoundType: document.getElementById("topic-selection-round-type"),
      topicSelectionTitle: document.getElementById("topic-selection-title"),
      topicSelectionInstruction: document.getElementById("topic-selection-instruction"),
      topicSelectionProgressCategory: document.getElementById("topic-selection-progress-category"),
      topicSelectionProgressDifficulty: document.getElementById("topic-selection-progress-difficulty"),
      topicSelectionList: document.getElementById("topic-selection-list"),
      topicSelectionConfirm: document.getElementById("btn-topic-selection-confirm"),
      topicSelectionKeyHint: document.getElementById("topic-selection-key-hint"),
      topicSelectionWaiting: document.getElementById("topic-selection-waiting"),
      chkSecretAssignmentsEnabled: document.getElementById("chk-secret-assignments-enabled"),
      secretAssignmentsSettingsOptions: document.getElementById("secret-assignment-settings-options"),
      chkSecretAssignmentsShowTasks: document.getElementById("chk-secret-assignments-show-tasks"),
      chkSecretAssignmentsShowSelection: document.getElementById("chk-secret-assignments-show-selection"),
      chkSecretAssignmentsCategoryAreas: document.getElementById("chk-secret-assignments-category-areas"),
      chkSecretAssignmentsCategoryDifficulties: document.getElementById("chk-secret-assignments-category-difficulties"),
      chkSecretAssignmentsCategoryMechanics: document.getElementById("chk-secret-assignments-category-mechanics"),
      chkSecretAssignmentsCategoryUniversal: document.getElementById("chk-secret-assignments-category-universal"),
      chkSecretAssignmentsRandomizeCategories: document.getElementById("chk-secret-assignments-randomize-categories"),
      secretAssignmentsOptionsFixedRow: document.getElementById("secret-assignment-options-fixed-row"),
      secretAssignmentsOptionsRandomRow: document.getElementById("secret-assignment-options-random-row"),
      secretAssignmentsOptionsCount: document.getElementById("input-secret-assignments-options-count"),
      secretAssignmentsOptionsMin: document.getElementById("input-secret-assignments-options-min"),
      secretAssignmentsOptionsMax: document.getElementById("input-secret-assignments-options-max"),
      chkSecretAssignmentsRandomChance: document.getElementById("chk-secret-assignments-random-chance"),
      secretAssignmentsChanceRow: document.getElementById("secret-assignment-chance-row"),
      secretAssignmentsChanceMin: document.getElementById("input-secret-assignments-chance-min"),
      secretAssignmentsChanceMax: document.getElementById("input-secret-assignments-chance-max"),
      chkSecretAssignmentsTimerEnabled: document.getElementById("chk-secret-assignments-timer-enabled"),
      secretAssignmentsTimeOptions: document.getElementById("secret-assignment-time-options"),
      secretAssignmentsTimeFixedRow: document.getElementById("secret-assignment-time-fixed-row"),
      secretAssignmentsTimeRandomRow: document.getElementById("secret-assignment-time-random-row"),
      secretAssignmentsDuration: document.getElementById("input-secret-assignments-duration"),
      secretAssignmentsTimeMin: document.getElementById("input-secret-assignments-time-min"),
      secretAssignmentsTimeMax: document.getElementById("input-secret-assignments-time-max"),
      secretAssignmentTimer: document.getElementById("secret-assignment-timer"),
      secretAssignmentTimerText: document.getElementById("secret-assignment-timer-text"),
      secretAssignmentTimerFill: document.getElementById("secret-assignment-timer-fill"),
      secretAssignmentKicker: document.getElementById("secret-assignment-kicker"),
      secretAssignmentTitle: document.getElementById("secret-assignment-title"),
      secretAssignmentInstruction: document.getElementById("secret-assignment-instruction"),
      secretAssignmentList: document.getElementById("secret-assignment-list"),
      secretAssignmentWaiting: document.getElementById("secret-assignment-waiting"),
      secretAssignmentWaitingTitle: document.getElementById("secret-assignment-waiting-title"),
      secretAssignmentWaitingDetail: document.getElementById("secret-assignment-waiting-detail"),
      secretAssignmentKeyHint: document.getElementById("secret-assignment-key-hint"),
      secretAssignmentConfirm: document.getElementById("btn-secret-assignment-confirm"),
      hudP1SecretAssignment: document.getElementById("hud-p1-secret-assignment"),
      hudP2SecretAssignment: document.getElementById("hud-p2-secret-assignment"),
      finalSecretAssignments: document.getElementById("final-secret-assignments"),
      answerOrRefusalFrequencyFixed: document.getElementById("input-answer-refusal-frequency-fixed"),
      answerOrRefusalFrequencyMin: document.getElementById("input-answer-refusal-chance-min"),
      answerOrRefusalFrequencyMax: document.getElementById("input-answer-refusal-chance-max"),
      answerOrRefusalFrequencyFixedRow: document.getElementById("answer-refusal-frequency-fixed-row"),
      answerOrRefusalFrequencyRandomRow: document.getElementById("answer-refusal-frequency-random-row"),
      riskFrequencyFixedRow: document.getElementById("risk-frequency-fixed-row"),
      riskFrequencyRandomRow: document.getElementById("risk-frequency-random-row"),
      riskFrequencyInput: document.getElementById("input-risk-frequency"),
      riskChanceMin: document.getElementById("input-risk-chance-min"),
      riskChanceMax: document.getElementById("input-risk-chance-max"),
      riskChoiceFixedTime: document.getElementById("input-risk-choice-fixed-time"),
      riskChoiceTimeMin: document.getElementById("input-risk-choice-time-min"),
      riskChoiceTimeMax: document.getElementById("input-risk-choice-time-max"),
      riskChoiceTimeFixedRow: document.getElementById("risk-choice-time-fixed-row"),
      riskChoiceTimeRandomRow: document.getElementById("risk-choice-time-random-row"),
      settingModeButtons: document.querySelectorAll("[data-setting-mode-group][data-setting-mode]"),
      settingNumberInputs: document.querySelectorAll("[data-setting-number]"),

      // Механика «Ответ или отказ»
      skipActions: document.getElementById("skip-actions"),
      skipP1Button: document.getElementById("btn-skip-p1"),
      skipP2Button: document.getElementById("btn-skip-p2"),
      skipP1Key: document.getElementById("skip-p1-key"),
      skipP2Key: document.getElementById("skip-p2-key"),
      skipP1Cost: document.getElementById("skip-p1-cost"),
      skipP2Cost: document.getElementById("skip-p2-cost"),
      multipleAnswerActions: document.getElementById("multiple-answer-actions"),
      multipleSubmitP1: document.getElementById("btn-multiple-submit-p1"),
      multipleNoneP1: document.getElementById("btn-multiple-none-p1"),
      multipleSubmitP2: document.getElementById("btn-multiple-submit-p2"),
      multipleNoneP2: document.getElementById("btn-multiple-none-p2"),
      multipleAnswerHint: document.querySelector(".multiple-answer-hint"),
      roundHotkeysHint: document.getElementById("round-hotkeys-hint"),
      seriesStartNext: document.getElementById("btn-series-start-next"),
      seriesTransitionWaiting: document.getElementById("series-transition-waiting"),

      // Экран игрового раунда
      hudP1Card: document.getElementById("hud-p1-card"),
      hudP2Card: document.getElementById("hud-p2-card"),
      hudP1Score: document.getElementById("hud-p1-score"),
      hudP2Score: document.getElementById("hud-p2-score"),
      hudP1Status: document.getElementById("hud-p1-status"),
      hudP1Streak: document.getElementById("hud-p1-streak"),
      hudP1LossStreak: document.getElementById("hud-p1-loss-streak"),
      hudP1Confidence: document.getElementById("hud-p1-confidence"),
      hudP1TimeBank: document.getElementById("hud-p1-time-bank"),
      hudP2Status: document.getElementById("hud-p2-status"),
      hudP2Streak: document.getElementById("hud-p2-streak"),
      hudP2LossStreak: document.getElementById("hud-p2-loss-streak"),
      hudP2Confidence: document.getElementById("hud-p2-confidence"),
      hudP2TimeBank: document.getElementById("hud-p2-time-bank"),
      roundCounterText: document.getElementById("round-counter-text"),
      scoreTargetPanel: document.getElementById("score-target-panel"),
      scoreTargetTitle: document.getElementById("score-target-title"),
      scoreTargetP1Fill: document.getElementById("score-target-p1-fill"),
      scoreTargetP2Fill: document.getElementById("score-target-p2-fill"),
      scoreTargetP1Text: document.getElementById("score-target-p1-text"),
      scoreTargetP2Text: document.getElementById("score-target-p2-text"),
      scoreOvertimeStatus: document.getElementById("score-overtime-status"),
      timerNumeric: document.getElementById("timer-numeric"),
      timerBarTrack: document.getElementById("timer-bar-track"),
      timerBarFill: document.getElementById("timer-bar-fill"),
      specialRoundToast: document.getElementById("special-round-toast"),
      confidenceSelectionPanel: document.getElementById("confidence-selection-panel"),
      confidenceP1Status: document.getElementById("confidence-p1-status"),
      confidenceP2Status: document.getElementById("confidence-p2-status"),
      confidenceSelectionFootnote: document.getElementById("confidence-selection-footnote"),
      confidenceChoiceButtons: document.querySelectorAll("[data-confidence-player][data-confidence-choice]"),
      hiddenPredictionPanel: document.getElementById("hidden-prediction-panel"),
      hiddenPredictionInstruction: document.getElementById("hidden-prediction-instruction"),
      hiddenPredictionTurn: document.getElementById("hidden-prediction-turn"),
      hiddenPredictionList: document.getElementById("hidden-prediction-list"),
      hiddenPredictionWaiting: document.getElementById("hidden-prediction-waiting"),
      hiddenPredictionOpponentStatus: document.getElementById("hidden-prediction-opponent-status"),
      hiddenPredictionKeyHint: document.getElementById("hidden-prediction-key-hint"),
      hiddenPredictionConfirm: document.getElementById("btn-hidden-prediction-confirm"),
      questionCategoryTag: document.getElementById("question-category-tag"),
      questionPromptText: document.getElementById("question-prompt-text"),
      questionTargetHighlight: document.getElementById("question-target-highlight"),
      questionMediaFrame: document.getElementById("question-media-frame"),
      answerCards: [
        document.getElementById("answer-card-0"),
        document.getElementById("answer-card-1"),
        document.getElementById("answer-card-2"),
        document.getElementById("answer-card-3")
      ],

      // Экран результата раунда
      resRoundTitle: document.getElementById("res-round-title"),
      resCorrectAnswerLabel: document.getElementById("res-correct-answer-label"),
      resCorrectAnswerText: document.getElementById("res-correct-answer-text"),
      resCorrectMediaBox: document.getElementById("res-correct-media-box"),
      resAnswerExplanation: document.getElementById("res-answer-explanation"),
      resSituationText: document.getElementById("res-situation-text"),
      resP1Answer: document.getElementById("res-p1-answer"),
      resP1Status: document.getElementById("res-p1-status"),
      resP1Time: document.getElementById("res-p1-time"),
      resP1Delta: document.getElementById("res-p1-delta"),
      resP1Total: document.getElementById("res-p1-total"),
      resP1ConfidenceDetail: document.getElementById("res-p1-confidence-detail"),
      resP2Answer: document.getElementById("res-p2-answer"),
      resP2Status: document.getElementById("res-p2-status"),
      resP2Time: document.getElementById("res-p2-time"),
      resP2Delta: document.getElementById("res-p2-delta"),
      resP2Total: document.getElementById("res-p2-total"),
      resP2ConfidenceDetail: document.getElementById("res-p2-confidence-detail"),
      btnNextRound: document.getElementById("btn-next-round"),

      // Финальный экран
      finalWinnerBanner: document.getElementById("final-winner-banner"),
      finalWinnerSub: document.getElementById("final-winner-sub"),
      finalSecretP1Title: document.getElementById("final-secret-p1-title"),
      finalSecretP1Progress: document.getElementById("final-secret-p1-progress"),
      finalSecretP2Title: document.getElementById("final-secret-p2-title"),
      finalSecretP2Progress: document.getElementById("final-secret-p2-progress"),
      finalScreenKicker: document.getElementById("final-screen-kicker"),
      seriesFinalPanel: document.getElementById("series-final-panel"),
      seriesFinalTitle: document.getElementById("series-final-title"),
      seriesFinalScore: document.getElementById("series-final-score"),
      seriesFinalSubtitle: document.getElementById("series-final-subtitle"),
      seriesGamesBody: document.getElementById("series-games-tbody"),
      seriesOverallSection: document.getElementById("series-overall-section"),
      seriesOverallBody: document.getElementById("series-overall-tbody"),
      btnFinalSettings: document.getElementById("btn-final-settings"),
      analyticsOverview: document.getElementById("analytics-overview"),
      analyticsSpeedContent: document.getElementById("analytics-speed-content"),
      analyticsMathSection: document.getElementById("analytics-math-section"),
      analyticsMathContent: document.getElementById("analytics-math-content"),
      analyticsCategoryBody: document.getElementById("analytics-category-tbody"),
      analyticsDifficultyBody: document.getElementById("analytics-difficulty-tbody"),
      analyticsStreakBody: document.getElementById("analytics-streak-tbody"),
      analyticsRiskSection: document.getElementById("analytics-risk-section"),
      analyticsRiskContent: document.getElementById("analytics-risk-content"),
      analyticsRiskBreakdown: document.getElementById("analytics-risk-breakdown"),
      analyticsSkipSection: document.getElementById("analytics-skip-section"),
      analyticsSkipContent: document.getElementById("analytics-skip-content"),
      analyticsSpecialSection: document.getElementById("analytics-special-section"),
      analyticsSpecialContent: document.getElementById("analytics-special-content"),
      analyticsChartWrap: document.getElementById("analytics-chart-wrap"),
      analyticsScoreChart: document.getElementById("analytics-score-chart"),
      analyticsChartTooltip: document.getElementById("analytics-chart-tooltip"),
      analyticsChartCaption: document.getElementById("analytics-chart-caption"),
      analyticsRoundHistory: document.getElementById("analytics-round-history"),

      // Экран настроек
      keybindRowsP1: document.getElementById("keybind-rows-p1"),
      keybindRowsP2: document.getElementById("keybind-rows-p2"),
      keybindRowsSolo: document.getElementById("keybind-rows-solo"),
      keybindRowsGlobal: document.getElementById("keybind-rows-global"),
      btnResetKeybinds: document.getElementById("btn-reset-keybinds"),
      chkMusicEnabled: document.getElementById("chk-music-enabled"),
      rangeMusicVol: document.getElementById("range-music-vol"),
      valMusicVol: document.getElementById("val-music-vol"),
      chkSfxEnabled: document.getElementById("chk-sfx-enabled"),
      selectSoundStyle: document.getElementById("select-sound-style"),
      rangeSfxVol: document.getElementById("range-sfx-vol"),
      valSfxVol: document.getElementById("val-sfx-vol"),
      btnTestSound: document.getElementById("btn-test-sound"),
      themeButtons: document.querySelectorAll("[data-theme-choice]"),
      chkReducedMotion: document.getElementById("chk-reduced-motion"),

      // Модальные окна
      modalRemap: document.getElementById("modal-remap"),
      modalRemapDesc: document.getElementById("modal-remap-desc"),
      modalRemapError: document.getElementById("modal-remap-error"),
      btnCancelRemap: document.getElementById("btn-cancel-remap"),
      modalPause: document.getElementById("modal-pause"),
      btnResumePause: document.getElementById("btn-resume-pause"),

      // Информационный экран содержит только статическую сводку правил.
    };

    let pendingSpecialSkipMessage = null;
    let activeChartAnalytics = null;
    // Avoid replaying intro cues on every P2P snapshot; only cursor/turn changes sound.
    let guestSecretAudioSignature = null;
    let guestTopicAudioSignature = null;
    let guestPredictionAudioSignature = null;

    function getBindingProfileKey(playerNum) {
      return activeGameMode === "solo" && Number(playerNum) === 1 ? "solo" : (Number(playerNum) === 1 ? "p1" : "p2");
    }

    function getAnswerBindings(playerNum) {
      const binds = settings.state.keybinds || {};
      const profile = getBindingProfileKey(playerNum);
      return Array.isArray(binds[profile]) ? binds[profile] : [];
    }

    function isBotModeActive() {
      return Boolean(activeGameMode === "bot" || (game && game.matchState && game.matchState.active && game.matchState.botMode));
    }

    function getOpponentDisplayName() {
      const englishUI = Boolean(global.GameI18n && global.GameI18n.getLanguage() === "en");
      return isBotModeActive() ? (englishUI ? "CPU" : "Компьютер") : (englishUI ? "Player 2" : "Правый игрок");
    }

    function syncBotSettingsControls() {
      const botSettings = global.GeoBot.normalizeBotSettings(settings.state.botSettings);
      document.querySelectorAll("[data-bot-setting]").forEach(function (control) {
        const key = control.getAttribute("data-bot-setting");
        if (!Object.prototype.hasOwnProperty.call(botSettings, key)) return;
        if (control.type === "checkbox") control.checked = Boolean(botSettings[key]);
        else control.value = String(botSettings[key]);
      });
    }

    function syncOpponentSelectionControl() {
      const control = document.getElementById("chk-hide-opponent-selection");
      if (control) control.checked = Boolean(settings.state.hideOpponentSelection);
    }

    function switchLocalSettingsProfile(mode) {
      const nextMode = mode === "solo" ? "solo" : (mode === "bot" ? "bot" : "duo");
      if (networkMode || offlineSettingsSnapshot || nextMode === activeLocalSettingsProfile) return;

      // Сначала фиксируем профиль, из которого уходим. Для соло и бота запись
      // принудительная: их пользовательские пресеты должны переживать перезапуск
      // браузера независимо от общей настройки сохранения остальных параметров.
      settings.saveToStorage();
      const previousState = JSON.parse(JSON.stringify(settings.state));
      const personal = {};
      LOCAL_MODE_PROFILE_PERSONAL_KEYS.forEach(function (key) {
        personal[key] = JSON.parse(JSON.stringify(previousState[key]));
      });

      const nextStorageKey = LOCAL_MODE_SETTINGS_STORAGE_KEYS[nextMode];
      settings.state = JSON.parse(JSON.stringify(global.GeoSettings.DEFAULT_SETTINGS));
      Object.keys(personal).forEach(function (key) { settings.state[key] = personal[key]; });

      if (nextMode === "duo") {
        settings.setStorageContext(null);
      } else {
        settings.setStorageContext(nextStorageKey, {
          forceSave: true,
          excludedKeys: LOCAL_MODE_PROFILE_PERSONAL_KEYS
        });
      }

      let hasSavedProfile = false;
      try { hasSavedProfile = Boolean(window.localStorage.getItem(nextStorageKey)); } catch (error) { /* Storage may be unavailable. */ }
      if (hasSavedProfile || nextMode === "duo") {
        settings.loadFromStorage(nextStorageKey);
      } else {
        // При первом входе создаём независимый кастомный профиль на основе
        // действующих параметров, чтобы пользователь не начинал с пустой формы.
        settings.state = previousState;
        settings.state.settingsPreset = "custom";
      }

      // Тема, звук и клавиши — общие пользовательские настройки, а не часть
      // конкретного режима игры.
      Object.keys(personal).forEach(function (key) { settings.state[key] = personal[key]; });
      activeLocalSettingsProfile = nextMode;
      settings.applyVisualSettings();
      settings.update({});
    }

    function syncGameModeUI(mode) {
      switchLocalSettingsProfile(mode);
      activeGameMode = mode === "solo" ? "solo" : (mode === "bot" ? "bot" : "duo");
      const appShell = document.querySelector(".app-shell");
      const runtimeSolo = Boolean(activeGameMode === "solo" || (game && game.matchState && game.matchState.active && game.matchState.soloMode));
      const runtimeBot = Boolean(activeGameMode === "bot" || (game && game.matchState && game.matchState.active && game.matchState.botMode));
      const englishUI = Boolean(global.GameI18n && global.GameI18n.getLanguage() === "en");
      const p1BadgeText = englishUI ? "P1" : (runtimeSolo ? "И" : "Л");
      const p2BadgeText = englishUI ? (runtimeBot ? "CPU" : "P2") : (runtimeBot ? "Б" : "П");
      if (appShell) {
        appShell.classList.toggle("is-solo-mode", runtimeSolo);
        appShell.classList.toggle("is-bot-mode", runtimeBot);
      }
      const botPanel = document.getElementById("bot-settings-panel");
      if (botPanel) botPanel.hidden = activeGameMode !== "bot";
      syncBotSettingsControls();
      syncOpponentSelectionControl();

      // Переключаем не только подписи игроков, но и язык настроек под выбранный режим.
      // Сетевые параметры скрываются в локальных режимах (solo и bot); сами значения
      // остаются сохранёнными для следующей обычной/сетевой дуэли.
      document.querySelectorAll("[data-duo-text], [data-solo-text]").forEach(function (node) {
        const value = node.getAttribute(runtimeSolo ? "data-solo-text" : "data-duo-text");
        if (value !== null) node.textContent = value;
      });
      document.querySelectorAll("[data-duo-aria-label], [data-solo-aria-label]").forEach(function (node) {
        const value = node.getAttribute(runtimeSolo ? "data-solo-aria-label" : "data-duo-aria-label");
        if (value !== null) node.setAttribute("aria-label", value);
      });
      const setupScreen = document.getElementById("screen-setup");
      if (setupScreen) setupScreen.setAttribute("aria-label", englishUI
        ? (runtimeSolo ? "Solo Game Setup" : (activeGameMode === "bot" ? "CPU Match Setup" : "Match Setup"))
        : (runtimeSolo ? "Настройка одиночной игры" : (activeGameMode === "bot" ? "Настройка игры против компьютера" : "Настройка матча")));
      const roundScreen = document.getElementById("screen-round");
      if (roundScreen) roundScreen.setAttribute("aria-label", englishUI
        ? (runtimeSolo ? "Solo Game Round" : (runtimeBot ? "Game vs. CPU" : "Duel Round"))
        : (runtimeSolo ? "Одиночный игровой раунд" : (runtimeBot ? "Игровой раунд против компьютера" : "Дуэльный игровой раунд")));
      if (document.title) document.title = englishUI
        ? (runtimeSolo ? "Voprosimus — Solo Quiz" : (runtimeBot ? "Voprosimus — Play vs. CPU" : "Voprosimus — Two-Player Knowledge Duel"))
        : (runtimeSolo ? "Вопросимус — одиночная игра" : (runtimeBot ? "Вопросимус — игра против компьютера" : "Вопросимус — интеллектуальная дуэль для двух игроков"));

      const launch = document.getElementById("btn-launch-match");
      if (launch) launch.textContent = englishUI
        ? (activeGameMode === "solo" ? "Start Solo Game →" : (activeGameMode === "bot" ? "Start Game vs. CPU →" : "Start Duel →"))
        : (activeGameMode === "solo" ? "Начать одиночную игру →" : (activeGameMode === "bot" ? "Начать игру с компьютером →" : "Начать дуэль →"));
      const soloLabel = englishUI ? "Player 1" : (activeGameMode === "solo" ? "Игрок" : "Левый игрок");
      const p1Name = document.querySelector("#hud-p1-card .player-name");
      if (p1Name) p1Name.textContent = soloLabel;
      const p2Name = document.querySelector("#hud-p2-card .player-name");
      if (p2Name) p2Name.textContent = englishUI ? (runtimeBot ? "CPU" : "Player 2") : (runtimeBot ? "Компьютер" : "Правый игрок");
      const p2Label = englishUI ? (runtimeBot ? "CPU" : "Player 2") : (runtimeBot ? "Компьютер" : "Правый игрок");
      [
        "#confidence-selection-panel .confidence-player.p2 h3",
        "#math-answer-panel .math-player-p2 header strong",
        "#multiple-answer-actions .multiple-action-player.p2 > strong",
        "#screen-round-result .player-result-card.p2-card > div:first-child",
        "#screen-final .final-secret-assignment-card.p2-card > strong",
        "#screen-final .analytics-player-panel.p2 .analytics-player-title",
        "#screen-final .legend-p2"
      ].forEach(function (selector) {
        document.querySelectorAll(selector).forEach(function (node) { node.textContent = p2Label; });
      });
      document.querySelectorAll(".p2-badge").forEach(function (badge) {
        if (badge.closest("#screen-round") || badge.closest("#screen-round-result")) {
          badge.textContent = p2BadgeText;
          badge.setAttribute("aria-label", p2Label);
          badge.setAttribute("title", p2Label);
        }
      });
      document.querySelectorAll('#screen-round .zone-p1[data-solo-title], #screen-round .zone-p1[data-duo-title]').forEach(function (zone) {
        const title = zone.getAttribute(runtimeSolo ? "data-solo-title" : "data-duo-title");
        if (title) zone.title = title;
      });
      document.querySelectorAll("#screen-round .zone-p2").forEach(function (zone) {
        const title = englishUI
          ? (runtimeBot ? "CPU area — controlled automatically" : "Click the right half to answer as Player 2")
          : (runtimeBot ? "Зона компьютера — управляется автоматически" : "Клик правой половины — ответ Правого игрока");
        zone.title = title;
        zone.setAttribute("aria-label", title);
      });
      const targetP1Marker = document.querySelector("#score-target-panel .score-target-player-row.p1 > span");
      if (targetP1Marker) {
        targetP1Marker.textContent = p1BadgeText;
        targetP1Marker.setAttribute("aria-label", soloLabel);
        targetP1Marker.title = soloLabel;
      }
      const analyticsChart = document.getElementById("analytics-score-chart");
      if (analyticsChart) analyticsChart.setAttribute("aria-label", englishUI
        ? (runtimeSolo ? "Solo game score progression chart" : "Score progression chart for Player 1 and " + p2Label)
        : (runtimeSolo ? "График изменения результата одиночной игры" : "График изменения счёта Левого игрока и " + p2Label));
      [
        "#confidence-selection-panel .confidence-player.p1 h3",
        "#math-answer-panel .math-player-p1 header strong",
        "#multiple-answer-actions .multiple-action-player.p1 > strong",
        "#screen-round-result .player-result-card.p1-card > div:first-child",
        "#screen-final .final-secret-assignment-card.p1-card > strong",
        "#screen-final .analytics-player-panel.p1 .analytics-player-title",
        "#screen-final .legend-p1"
      ].forEach(function (selector) {
        document.querySelectorAll(selector).forEach(function (node) { node.textContent = soloLabel; });
      });
      const skipLabel = document.querySelector("#skip-actions .skip-action-player.p1 .skip-action-btn");
      if (skipLabel) skipLabel.setAttribute("aria-label", soloLabel + ": отказаться от ответа");
      const skipP2Label = document.querySelector("#skip-actions .skip-action-player.p2 .skip-action-btn");
      if (skipP2Label) skipP2Label.setAttribute("aria-label", p2Label + ": отказаться от ответа");
      const targetP2Marker = document.querySelector("#score-target-panel .score-target-player-row.p2 > span");
      if (targetP2Marker) {
        targetP2Marker.textContent = p2BadgeText;
        targetP2Marker.setAttribute("aria-label", p2Label);
        targetP2Marker.title = p2Label;
      }
      const comparisonHeaders = document.querySelectorAll("#screen-final .stats-comparison-table thead th");
      if (comparisonHeaders.length) {
        const firstPlayerHeader = comparisonHeaders[0];
        if (firstPlayerHeader && (firstPlayerHeader.textContent.indexOf("игрок") !== -1 || firstPlayerHeader.textContent.indexOf("Игрок") !== -1)) firstPlayerHeader.textContent = soloLabel;
        comparisonHeaders.forEach(function (header) {
          if (header.textContent.trim() === "Левый игрок") header.textContent = soloLabel;
        });
      }
      document.querySelectorAll("#screen-final .analytics-table thead th:nth-child(2)").forEach(function (header) {
        header.textContent = soloLabel;
      });
      document.querySelectorAll("#screen-final .analytics-table thead th:nth-child(3), #screen-final .stats-comparison-table thead th:nth-child(3)").forEach(function (header) {
        if (header.textContent.trim() === "Правый игрок" || runtimeBot) header.textContent = p2Label;
      });
      document.querySelectorAll(".p1-badge").forEach(function (badge) {
        if (badge.closest("#screen-round") || badge.closest("#screen-round-result")) {
          badge.textContent = p1BadgeText;
          badge.setAttribute("aria-label", activeGameMode === "solo" ? "Игрок" : "Левый игрок");
          badge.setAttribute("title", activeGameMode === "solo" ? "Игрок" : "Левый игрок");
        }
      });
      const scoreTargetP1 = document.querySelector(".score-target-player-row.p1 > span:first-child");
      if (scoreTargetP1) {
        scoreTargetP1.textContent = p1BadgeText;
        scoreTargetP1.setAttribute("aria-label", activeGameMode === "solo" ? "Игрок" : "Левый игрок");
        scoreTargetP1.setAttribute("title", activeGameMode === "solo" ? "Игрок" : "Левый игрок");
      }
    }

    function startCurrentModeMatch() {
      if (botController) {
        botController.stop();
        botController = null;
      }
      const launchMode = !networkMode && activeGameMode === "bot" ? "bot" : (activeGameMode === "solo" && !networkMode ? "solo" : "duo");
      const botConfig = global.GeoBot.normalizeBotSettings(settings.state.botSettings);
      game.startMatch({ mode: launchMode, solo: launchMode === "solo", botConfig: botConfig, networkMode: Boolean(networkMode), networkPrivacy: settings.state.networkPrivacy });
      syncGameModeUI(activeGameMode);
      if (launchMode === "bot") {
        botController = new global.GeoBot.BotController(game, { settings: botConfig });
        botController.start();
      }
    }

    // Переключение активного экрана
    function showScreen(screenId) {
      dom.screens.forEach(function (sec) {
        if (sec.id === screenId) {
          sec.classList.add("active");
          sec.scrollTop = 0;
        } else {
          sec.classList.remove("active");
        }
      });

      // Правила получают отдельный класс непосредственно на основном контейнере.
      // Это позволяет жёстко разложить шапку и содержимое двумя обычными строками
      // Grid, не полагаясь на flex-высоту скрытых экранов.
      const rulesScreenOpen = screenId === "screen-info";
      document.body.classList.toggle("rules-screen-open", rulesScreenOpen);
      const appShell = document.querySelector(".app-shell");
      if (appShell) {
        appShell.classList.toggle("rules-layout-open", rulesScreenOpen);
        appShell.classList.toggle("is-solo-mode", Boolean(activeGameMode === "solo" || (game && game.matchState && game.matchState.active && game.matchState.soloMode)));
        appShell.classList.toggle("is-bot-mode", Boolean(activeGameMode === "bot" || (game && game.matchState && game.matchState.botMode)));
      }

      // Все вкладки, а особенно длинные правила, открываются с абсолютного верха.
      // Двойной requestAnimationFrame выполняется после применения классов и
      // двух последовательных пересчётов layout браузером.
      const resetPageScroll = function () {
        if (typeof global.scrollTo === "function") global.scrollTo(0, 0);
        document.documentElement.scrollTop = 0;
        document.body.scrollTop = 0;
        if (appShell) appShell.scrollTop = 0;
        const activeScreen = document.getElementById(screenId);
        if (activeScreen) activeScreen.scrollTop = 0;
      };
      resetPageScroll();
      if (rulesScreenOpen && typeof global.requestAnimationFrame === "function") {
        global.requestAnimationFrame(function () {
          global.requestAnimationFrame(resetPageScroll);
        });
      }

      const inActiveMatch = screenId === "screen-round" || screenId === "screen-round-result" || screenId === "screen-special-intro" || screenId === "screen-topic-selection";
      if (dom.topAbortBtn) {
        dom.topAbortBtn.style.display = inActiveMatch ? "inline-flex" : "none";
      }
      if (dom.roundHotkeysHint) {
        // Подсказка нужна только во время активного игрового вопроса,
        // когда горячие клавиши паузы действительно доступны.
        dom.roundHotkeysHint.hidden = screenId !== "screen-round";
      }
      if (screenId === "screen-menu") {
        if (botController) { botController.stop(); botController = null; }
        if (game && game.matchState && game.matchState.active) game.abortMatch();
        if (audio && typeof audio.stopAllTransientSounds === "function") audio.stopAllTransientSounds();
        if (audio && typeof audio.setMusicScene === "function") audio.setMusicScene("menu");
      } else if (screenId === "screen-setup" || screenId === "screen-settings" || screenId === "screen-info" || screenId === "screen-network") {
        if (audio && typeof audio.setTimerPressure === "function") audio.setTimerPressure(0);
        if (audio && typeof audio.setMusicScene === "function") audio.setMusicScene("menu");
      } else if (screenId === "screen-special-intro") {
        if (audio && typeof audio.setMusicScene === "function") audio.setMusicScene("special");
      } else if (screenId === "screen-round-result") {
        if (audio && typeof audio.setTimerPressure === "function") audio.setTimerPressure(0);
        // Музыка меняется, но звуковой итог только что завершившегося раунда
        // должен доиграть до конца и не обрываться при показе сводки.
        if (audio && typeof audio.setMusicScene === "function") audio.setMusicScene("result", { preserveSfx: true });
      } else if (screenId === "screen-final") {
        if (audio && typeof audio.setTimerPressure === "function") audio.setTimerPressure(0);
        if (audio && typeof audio.setMusicScene === "function") audio.setMusicScene("result", { preserveSfx: true });
      }

      if (screenId === "screen-setup") {
        renderCategoryChoices();
        renderSpecialCategoryChoices();
        syncSetupControlsFromSettings();
      } else if (screenId === "screen-settings") {
        renderSettingsScreen();
      } else if (screenId === "screen-final") {
        global.requestAnimationFrame(function () { drawScoreChart(); });
      }
    }

    // Инициализация игрового движка
    const game = new global.GeoGame.GameEngine({
      settings: settings,
      stats: stats,
      questions: questions,
      timer: timer,
      controls: controls,
      audio: audio,
      networkTiming: {
        getThresholdMs: function () {
          return networkMode && network.isConnected ? network.getTimingToleranceMs() : undefined;
        },
        getTimeoutGraceMs: function () {
          return networkMode && network.role === "host" && network.isConnected
            ? network.getTimeoutGraceMs() : 0;
        },
        isRemoteClient: function () {
          return networkMode && network.role === "guest";
        }
      },
      ui: {
        onSpecialRoundIntro: function (matchState, roundState) {
          renderSpecialRoundIntro(roundState);
          showScreen("screen-special-intro");
          broadcastNetworkSnapshot("SPECIAL_INTRO");
        },
        onSpecialRoundSkipped: function (message) {
          // Сообщение показывается только после перехода на экран, где оно видно.
          pendingSpecialSkipMessage = message;
          if (networkMode && network.role === "host") network.send("NOTICE", { message: message });
        },
        onSecretAssignmentState: function (matchState, roundState) {
          const viewerState = networkMode ? getSecretAssignmentViewerState(matchState, network.localSide) : matchState;
          renderSecretAssignmentSelection(viewerState, roundState);
          showScreen("screen-secret-assignment-selection");
          broadcastNetworkSnapshot("SECRET_ASSIGNMENT_SELECTION");
        },
        onTopicSelectionState: function (roundState) {
          renderTopicSelection(getNetworkViewerRoundState(roundState, networkMode ? network.localSide : null));
          showScreen("screen-topic-selection");
          broadcastNetworkSnapshot("TOPIC_SELECTION");
        },
        onHiddenPredictionSelection: function (matchState, roundState) {
          renderHiddenPredictionSelection(matchState, getHiddenPredictionViewerRoundState(roundState, networkMode ? network.localSide : null));
          showScreen("screen-round");
          broadcastNetworkSnapshot("HIDDEN_PREDICTION_SELECTION");
        },
        onHiddenPredictionUpdate: function (matchState, roundState) {
          renderHiddenPredictionSelection(matchState, getHiddenPredictionViewerRoundState(roundState, networkMode ? network.localSide : null));
          broadcastNetworkSnapshot("HIDDEN_PREDICTION_UPDATE");
        },
        onHiddenPredictionComplete: function () {
          controls.setHiddenPredictionActive(false);
          if (dom.hiddenPredictionPanel) dom.hiddenPredictionPanel.hidden = true;
          const screen = document.getElementById("screen-round");
          if (screen) screen.classList.remove("is-hidden-prediction-selection");
        },
        onConfidenceSelection: function (matchState, roundState) {
          lastHostLocalConfidence = null;
          renderConfidenceSelection(getNetworkViewerRoundState(roundState, networkMode ? network.localSide : null), false);
          showScreen("screen-round");
          broadcastNetworkSnapshot("CONFIDENCE_SELECTION");
        },
        onConfidenceSelectionUpdate: function (roundState) {
          renderConfidenceSelection(getNetworkViewerRoundState(roundState, networkMode ? network.localSide : null), game.timer.isPaused);
          broadcastNetworkSnapshot("CONFIDENCE_UPDATE");
          if (networkMode && network.role === "host" && network.isConnected) {
            const hostLocalKey = network.localSide === 1 ? "p1" : "p2";
            const currentChoice = roundState && roundState.confidenceSelection && roundState.confidenceSelection.choices
              ? roundState.confidenceSelection.choices[hostLocalKey] : null;
            if (currentChoice && currentChoice !== lastHostLocalConfidence) {
              network.send("SFX", { name: "confidence", choice: currentChoice });
            }
            lastHostLocalConfidence = currentChoice;
          }
        },
        onConfidenceSelectionState: function (roundState, isPaused) {
          renderConfidenceSelection(getNetworkViewerRoundState(roundState, networkMode ? network.localSide : null), isPaused);
          if (networkMode && network.role === "host") network.send("PAUSE_STATE", { isPaused: Boolean(isPaused), phase: roundState.phase });
        },
        onConfidenceSelectionComplete: function (roundState) {
          controls.setConfidenceSelectionActive(false);
          if (dom.confidenceSelectionPanel) dom.confidenceSelectionPanel.hidden = true;
          const viewerState = getNetworkViewerRoundState(roundState, networkMode ? network.localSide : null);
          renderPlayerConfidenceLabels(viewerState && viewerState.confidenceSelection);
        },
        onAbilitiesChanged: function (matchState, roundState) {
          renderAbilitiesHud(matchState, roundState);
          renderAbilityHighlights(roundState);
          broadcastNetworkSnapshot("ABILITY_UPDATE");
        },
        onRoundStart: function (matchState, roundState, currentMatchStats) {
          if (roundState && matchState && Number(matchState.currentRoundNumber) <= 1) lastNetworkFinishPayload = null;
          renderRoundStart(matchState, roundState, currentMatchStats);
          showScreen("screen-round");
          const currentDifficulty = roundState && roundState.question && roundState.question.difficulty;
          const multipleIntro = currentDifficulty === "multiple"
            ? (roundState.roundType === "special"
              ? "КОНТРОЛЬНЫЙ ВОПРОС · МНОЖЕСТВЕННАЯ СЛОЖНОСТЬ"
              : "МНОЖЕСТВЕННЫЙ ВОПРОС · ВЫБЕРИТЕ ВСЕ ПОДХОДЯЩИЕ ВАРИАНТЫ") : "";
          const sequenceIntro = currentDifficulty === "sequence"
            ? (roundState.roundType === "special"
              ? "КОНТРОЛЬНЫЙ ВОПРОС · СОБЕРИТЕ ПОСЛЕДОВАТЕЛЬНОСТЬ И ПОДТВЕРДИТЕ"
              : "ПОСЛЕДОВАТЕЛЬНЫЙ ВОПРОС · СОБЕРИТЕ ЭЛЕМЕНТЫ В ПРАВИЛЬНОМ ПОРЯДКЕ") : "";
          const introMessages = [pendingSpecialSkipMessage, multipleIntro, sequenceIntro].filter(Boolean);
          if (introMessages.length) showSpecialRoundToast(introMessages.join(" · "));
          pendingSpecialSkipMessage = null;
          lastHostLocalConfidence = null;
          broadcastNetworkSnapshot("ROUND_START");
        },
        onPlayerTimeBankTick: function (snapshot) {
          updatePlayerTimeBankDisplay(snapshot);
          if (networkMode && network.role === "host" && network.isConnected) {
            const now = global.performance.now();
            if (snapshot.paused || now - lastNetworkTickSentAt >= 100) {
              lastNetworkTickSentAt = now;
              network.send("PLAYER_TIME_TICK", { timeBank: snapshot, roundId: getNetworkRoundId() });
            }
          }
        },
        onTimerTick: function (remainingMs, ratio, roundState) {
          updateTimerDisplay(remainingMs, ratio, roundState);
          if (networkMode && network.role === "host" && network.isConnected) {
            const now = global.performance.now();
            if (now - lastNetworkTickSentAt >= 100) {
              lastNetworkTickSentAt = now;
              network.send("TICK", { remainingMs: remainingMs, ratio: ratio, roundId: getNetworkRoundId() });
            }
          }
          if (roundState && roundState.phase === "risk-selection" && dom.confidenceSelectionFootnote) {
            dom.confidenceSelectionFootnote.textContent = "Осталось " + (remainingMs / 1000).toFixed(1).replace(".", ",") + " с. Не сделанный выбор автоматически станет осторожным.";
          }
        },
        onPlayerLocked: function (playerNum, optionIndex, elapsedMs) {
          markPlayerCardSelection(playerNum, optionIndex, elapsedMs);
          updateSkipControls(game.roundState);
          broadcastNetworkSnapshot("PLAYER_LOCKED");
          if (networkMode && network.role === "host" && network.localSide === playerNum) {
            network.send("SFX", { name: "select" });
          }
        },
        onMultipleSelectionChanged: function (playerNum, selectedIndices) {
          markPlayerMultipleSelection(playerNum, selectedIndices, false);
          updateMultipleAnswerControls(game.roundState);
          broadcastNetworkSnapshot("PLAYER_LOCKED");
          if (networkMode && network.role === "host" && network.localSide === playerNum) {
            network.send("SFX", { name: "select" });
          }
        },
        onMultipleAnswerLocked: function (playerNum, playerRecord) {
          markPlayerMultipleSelection(playerNum, playerRecord && playerRecord.selectedIndices || [], true, playerRecord);
          updateMultipleAnswerControls(game.roundState);
          updateSkipControls(game.roundState);
          broadcastNetworkSnapshot("PLAYER_LOCKED");
          if (networkMode && network.role === "host" && network.localSide === playerNum) network.send("SFX", { name: "select" });
        },
        onSequenceSelectionChanged: function (playerNum, selectedIndices, playerRecord) {
          markPlayerSequenceSelection(playerNum, selectedIndices, false, playerRecord);
          updateMultipleAnswerControls(game.roundState);
          updateSkipControls(game.roundState);
          broadcastNetworkSnapshot("PLAYER_LOCKED");
          if (networkMode && network.role === "host" && network.localSide === playerNum) network.send("SFX", { name: "select" });
        },
        onSequenceAnswerLocked: function (playerNum, playerRecord) {
          markPlayerSequenceSelection(playerNum, playerRecord && playerRecord.selectedIndices || [], true, playerRecord);
          updateMultipleAnswerControls(game.roundState);
          updateSkipControls(game.roundState);
          broadcastNetworkSnapshot("PLAYER_LOCKED");
          if (networkMode && network.role === "host" && network.localSide === playerNum) network.send("SFX", { name: "select" });
        },
        onMathDraftChanged: function () {
          renderMathAnswerPanel(game.roundState);
        },
        onMathAnswerLocked: function (playerNum) {
          renderMathAnswerPanel(game.roundState);
          updateSkipControls(game.roundState);
          broadcastNetworkSnapshot("PLAYER_LOCKED");
          if (networkMode && network.role === "host" && network.localSide === playerNum) network.send("SFX", { name: "select" });
        },
        onPlayerSkipped: function (playerNum, elapsedMs, playerRecord, penalty) {
          markPlayerSkip(playerNum, elapsedMs, playerRecord, penalty);
          if (game.roundState && game.roundState.roundType === "math") renderMathAnswerPanel(game.roundState);
          updateSkipControls(game.roundState);
          broadcastNetworkSnapshot("PLAYER_SKIPPED");
          if (networkMode && network.role === "host" && network.localSide === playerNum) {
            network.send("SFX", { name: "skip" });
          }
        },
        onRoundRevealCards: function (correctIndex) {
          revealPlayerSelectionsOnBoard();
          if (correctIndex && correctIndex.type === "math") {
            dom.questionTargetHighlight.textContent = "Правильный ответ: " + String(correctIndex.correctValue);
            dom.questionTargetHighlight.style.display = "block";
          } else {
            revealCorrectCardOnBoard(correctIndex);
          }
          broadcastNetworkSnapshot("ROUND_REVEAL");
        },
        onRoundSummary: function (matchState, roundState, evalResult, currentMatchStats) {
          renderRoundSummaryScreen(matchState, roundState, evalResult, currentMatchStats);
          showScreen("screen-round-result");
          broadcastNetworkSnapshot("ROUND_SUMMARY", { evalResult: evalResult });
        },
        onMatchFinish: function (summary, computedMatchStats, matchRecord) {
          if (seriesState && seriesState.enabled && !seriesState.isComplete) {
            recordSeriesGame(summary, computedMatchStats, matchRecord || null);
          }
          const publicSeriesState = getPublicSeriesState();
          renderFinalScreen(summary, computedMatchStats, pendingSpecialSkipMessage, matchRecord || null, publicSeriesState);
          showScreen("screen-final");
          updateFinalSeriesControls();
          if (networkMode && network.role === "host") {
            lastNetworkFinishPayload = {
              summary: summary,
              computedMatchStats: computedMatchStats,
              specialSkipMessage: pendingSpecialSkipMessage,
              matchRecord: matchRecord || null,
              seriesState: publicSeriesState
            };
            network.send("MATCH_FINISH", lastNetworkFinishPayload);
          }
          pendingSpecialSkipMessage = null;
        },
        onPauseStateChange: function (isPaused) {
          if (dom.modalPause) {
            if (isPaused) openAccessibleModal(dom.modalPause);
            else closeAccessibleModal(dom.modalPause, true);
          }
          updateSkipControls(game.roundState);
          if (networkMode && network.role === "host") network.send("PAUSE_STATE", { isPaused: Boolean(isPaused), phase: game.roundState.phase });
        }
      }
    });

    // ==================== СЕТЕВАЯ P2P-ПОДСИСТЕМА ====================
    let guestPendingAction = null;
    let mathDraftClient = { p1: "", p2: "" };
    let lastMathQuestionId = null;
    let networkAttemptId = 0;

    const networkDom = {
      openButton: document.getElementById("btn-open-network"),
      networkScreen: document.getElementById("screen-network"),
      offerInput: document.getElementById("network-offer-input"),
      joinButton: document.getElementById("btn-network-join"),
      createButton: document.getElementById("btn-network-create"),
      joinStatus: document.getElementById("network-join-status"),
      answerSection: document.getElementById("network-answer-section"),
      answerOutput: document.getElementById("network-answer-output"),
      copyAnswerButton: document.getElementById("btn-copy-network-answer"),
      hostPanel: document.getElementById("network-host-panel"),
      hostStatus: document.getElementById("network-host-status"),
      hostOffer: document.getElementById("network-host-offer"),
      copyOfferButton: document.getElementById("btn-copy-network-offer"),
      hostAnswer: document.getElementById("network-host-answer"),
      acceptAnswerButton: document.getElementById("btn-network-accept-answer"),
      liveStatus: document.getElementById("network-live-status")
    };

    function safeNetworkClone(value) {
      if (value === undefined) return null;
      return JSON.parse(JSON.stringify(value));
    }

    function getNetworkRoundId() {
      const match = game && game.matchState ? game.matchState : {};
      const round = game && game.roundState ? game.roundState : {};
      const questionId = round.question && round.question.id ? round.question.id : "none";
      const selectionToken = round.topicSelection && round.topicSelection.token ? round.topicSelection.token : "";
      const assignmentToken = match.secretAssignments && match.secretAssignments.token ? match.secretAssignments.token : "";
      const predictionToken = round.hiddenPrediction && round.hiddenPrediction.token ? round.hiddenPrediction.token : "";
      return [match.matchId || "no-match", match.currentRoundNumber || 0, match.totalPlayedRounds || 0,
        round.roundType || "none", questionId, selectionToken, assignmentToken, predictionToken].join(":");
    }

    function sanitizeSecretAssignmentsForViewer(matchState, viewerSide) {
      if (!matchState || !matchState.secretAssignments || !global.GeoSecretAssignments ||
          typeof global.GeoSecretAssignments.filterForViewer !== "function") return;
      matchState.secretAssignments = global.GeoSecretAssignments.filterForViewer(matchState.secretAssignments, viewerSide);
    }

    function getSecretAssignmentViewerState(matchState, viewerSide) {
      const clone = safeNetworkClone(matchState || {});
      if (networkMode && (viewerSide === 1 || viewerSide === 2)) {
        sanitizeSecretAssignmentsForViewer(clone, viewerSide);
      }
      return clone;
    }

    function sanitizeHiddenPredictionForViewer(roundState, viewerSide, hideFromOpponent) {
      if (!roundState || !roundState.hiddenPrediction || !roundState.hiddenPrediction.choices || !hideFromOpponent ||
          (viewerSide !== 1 && viewerSide !== 2)) return;
      const opponentPredictorKey = viewerSide === 1 ? "p2" : "p1";
      roundState.hiddenPrediction.choices[opponentPredictorKey] = null;
      // Не раскрываем даже текущую позицию курсора: она тоже может выдать прогноз.
      if (roundState.hiddenPrediction.cursorIndex) roundState.hiddenPrediction.cursorIndex[opponentPredictorKey] = null;
    }

    function sanitizeRiskChoicesForViewer(roundState, viewerSide, hideChoices) {
      if (!hideChoices || !roundState || !roundState.confidenceSelection || (viewerSide !== 1 && viewerSide !== 2)) return;
      const selection = roundState.confidenceSelection;
      const opponentKey = viewerSide === 1 ? "p2" : "p1";
      ["choices", "autoSelected", "choiceTimesMs", "selectedAt"].forEach(function (field) {
        if (selection[field] && Object.prototype.hasOwnProperty.call(selection[field], opponentKey)) {
          selection[field][opponentKey] = field === "autoSelected" ? false : null;
        }
      });
      selection.hiddenChoices = selection.hiddenChoices || {};
      selection.hiddenChoices[opponentKey] = true;
    }

    function sanitizeTopicSelectionForViewer(roundState, viewerSide, hideChoices) {
      if (!hideChoices || !roundState || !roundState.topicSelection || (viewerSide !== 1 && viewerSide !== 2)) return;
      const selection = roundState.topicSelection;
      if (selection.activePlayer !== viewerSide) selection.cursorIndex = -1;
      if (selection.categoryPicker !== viewerSide) selection.selectedCategoryId = null;
      if (selection.difficultyPicker !== viewerSide) selection.selectedDifficulty = null;
    }

    function getNetworkViewerRoundState(roundState, viewerSide, revealPrivateChoices) {
      const clone = safeNetworkClone(roundState || {});
      if (!networkMode || (viewerSide !== 1 && viewerSide !== 2)) return clone;
      const privacy = game && game.matchState && game.matchState.networkPrivacy || {};
      if (!revealPrivateChoices && clone.phase === "risk-selection") {
        sanitizeRiskChoicesForViewer(clone, viewerSide, Boolean(privacy.hideRiskChoices));
      }
      if (clone.phase === "topic-selection") {
        sanitizeTopicSelectionForViewer(clone, viewerSide, Boolean(privacy.hideTopicSelections));
      }
      return clone;
    }

    function sanitizeAbilitiesForViewer(snapshot, viewerSide) {
      if (!snapshot || !snapshot.matchState || (viewerSide !== 1 && viewerSide !== 2)) return;
      const privacy = snapshot.matchState.networkPrivacy || {};
      const opponentKey = viewerSide === 1 ? "p2" : "p1";
      if (privacy.hideAbilityCount && snapshot.matchState.abilityInventory && snapshot.matchState.abilityInventory[opponentKey]) {
        const inventory = snapshot.matchState.abilityInventory[opponentKey];
        Object.keys(inventory).forEach(function (abilityName) {
          inventory[abilityName] = { hiddenCount: true };
        });
      }
      if (privacy.hideAbilityUsage && snapshot.roundState && snapshot.roundState.abilities && snapshot.roundState.abilities.players) {
        snapshot.roundState.abilities.players[opponentKey] = { hidden: true, hiddenUsage: true };
        if (snapshot.roundState.abilities.priorityPlayer === opponentKey) snapshot.roundState.abilities.priorityPlayer = null;
      }
      if (privacy.hideAbilityUsage && snapshot.extra && snapshot.extra.evalResult) {
        delete snapshot.extra.evalResult[opponentKey + "ShieldedPenalty"];
      }
    }

    function getHiddenPredictionViewerRoundState(roundState, viewerSide) {
      const clone = safeNetworkClone(roundState || {});
      if (networkMode && (viewerSide === 1 || viewerSide === 2)) {
        sanitizeHiddenPredictionForViewer(clone, viewerSide, Boolean(game.matchState.hiddenPredictionHideFromOpponent));
      } else if (!networkMode && clone.hiddenPrediction && clone.hiddenPrediction.choices && clone.hiddenPrediction.activePlayer === 2) {
        // В локальной игре второй выбирающий не должен видеть решение первого.
        clone.hiddenPrediction.choices.p1 = null;
        if (clone.hiddenPrediction.cursorIndex) clone.hiddenPrediction.cursorIndex.p1 = null;
      }
      return clone;
    }

    function broadcastNetworkSnapshot(eventName, extra) {
      if (!networkMode || network.role !== "host" || !network.isConnected) return false;
      try {
        if (eventName === "ROUND_START") lastNetworkRoundEvalResult = null;
        if (extra && extra.evalResult) lastNetworkRoundEvalResult = safeNetworkClone(extra.evalResult);
        const currentMatchSnapshot = safeNetworkClone(stats.currentMatch);
        const roundHistory = Array.isArray(currentMatchSnapshot.roundHistory) ? currentMatchSnapshot.roundHistory : [];
        // В обычных обновлениях отправляем только новую запись истории. Полный
        // журнал нужен лишь при восстановлении соединения, иначе каждый клик
        // повторно передавал бы все завершённые раунды.
        currentMatchSnapshot.roundHistory = eventName === "RESYNC" ? roundHistory
          : (eventName === "ROUND_SUMMARY" ? roundHistory.slice(-1) : []);
        const effectiveExtra = extra ? safeNetworkClone(extra)
          : (eventName === "RESYNC" && lastNetworkRoundEvalResult ? { evalResult: safeNetworkClone(lastNetworkRoundEvalResult) } : null);
        const snapshot = {
          matchState: safeNetworkClone(game.matchState),
          roundState: safeNetworkClone(game.roundState),
          streaks: safeNetworkClone(game.streaks),
          skipStreaks: safeNetworkClone(game.skipStreaks),
          wrongAnswerStreaks: safeNetworkClone(game.wrongAnswerStreaks),
          currentMatch: currentMatchSnapshot,
          autoNextRound: Boolean(settings.state.autoNextRound),
          seriesState: getPublicSeriesState(),
          timeBank: game.getPlayerTimeBankSnapshot ? game.getPlayerTimeBankSnapshot() : null,
          timerState: {
            isRunning: Boolean(game.timer && game.timer.isRunning),
            isPaused: Boolean(game.timer && game.timer.isPaused),
            remainingMs: game.timer && game.timer.isRunning && !game.timer.isUntimed
              ? game.timer.getRemainingMs() : null,
            durationMs: game.timer && Number.isFinite(game.timer.durationMs) ? game.timer.durationMs : null
          },
          extra: effectiveExtra
        };
        const mayRevealAnswer = eventName === "ROUND_REVEAL" || eventName === "ROUND_SUMMARY";
        sanitizeSecretAssignmentsForViewer(snapshot.matchState, network.remoteSide);
        sanitizeHiddenPredictionForViewer(snapshot.roundState, network.remoteSide, Boolean(snapshot.matchState.hiddenPredictionHideFromOpponent));
        sanitizeAbilitiesForViewer(snapshot, network.remoteSide);
        sanitizeRiskChoicesForViewer(snapshot.roundState, network.remoteSide,
          !mayRevealAnswer && snapshot.roundState && snapshot.roundState.phase === "risk-selection" &&
          Boolean(snapshot.matchState.networkPrivacy && snapshot.matchState.networkPrivacy.hideRiskChoices));
        sanitizeTopicSelectionForViewer(snapshot.roundState, network.remoteSide,
          snapshot.roundState && snapshot.roundState.phase === "topic-selection" &&
          Boolean(snapshot.matchState.networkPrivacy && snapshot.matchState.networkPrivacy.hideTopicSelections));
        const transmittedQuestion = snapshot.roundState && snapshot.roundState.question;
        if (transmittedQuestion && !mayRevealAnswer) {
          // Не передаём гостю ключ ответа и пояснение до завершения приёма ответов.
          delete transmittedQuestion.correctIndex;
          delete transmittedQuestion.correctOptionId;
          delete transmittedQuestion.correctOption;
          delete transmittedQuestion.correctIndices;
          delete transmittedQuestion.correctOptionIds;
          delete transmittedQuestion.correctOptions;
          delete transmittedQuestion.hasNoCorrectOptions;
          delete transmittedQuestion.correctSequenceOptionIds;
          delete transmittedQuestion.correctSequenceIndices;
          delete transmittedQuestion.correctSequenceOptions;
          delete transmittedQuestion.sequenceLength;
          delete transmittedQuestion.correctValue;
          delete transmittedQuestion.verificationValue;
          delete transmittedQuestion.explanation;
          // Сетевой гость видит собственный черновик выбора, но не варианты,
          // которые уже отметил хост. Сами факты фиксации ответа остаются видны.
          if (snapshot.roundState) {
            const privateOpponent = network.localSide === 1 ? snapshot.roundState.p1 : snapshot.roundState.p2;
            if (privateOpponent) {
              privateOpponent.selectedIndex = null;
              privateOpponent.selectedIndices = [];
              privateOpponent.selectedLabel = "";
              privateOpponent.noCorrectGuess = false;
              privateOpponent.isCorrect = null;
              privateOpponent.multipleAccuracy = null;
              privateOpponent.multipleCorrectCount = null;
              privateOpponent.multipleClassifiedCorrect = null;
              privateOpponent.multipleSelectedCorrect = null;
              privateOpponent.multipleSelectedWrong = null;
              privateOpponent.multipleNetCorrect = null;
              privateOpponent.sequenceAccuracy = null;
              privateOpponent.sequenceCorrectPositions = null;
              privateOpponent.sequenceLength = null;
              privateOpponent.responseTimeMs = null;
              privateOpponent.skipPenalty = null;
            }
            // Даже собственная точность гостя не передаётся до раскрытия: по ней
            // можно частично восстановить истинный набор или число верных вариантов.
            [snapshot.roundState.p1, snapshot.roundState.p2].forEach(function (record) {
              if (!record) return;
              record.isCorrect = null;
              record.multipleAccuracy = null;
              record.multipleCorrectCount = null;
              record.multipleClassifiedCorrect = null;
              record.multipleSelectedCorrect = null;
              record.multipleSelectedWrong = null;
              record.multipleNetCorrect = null;
              record.sequenceAccuracy = null;
              record.sequenceCorrectPositions = null;
              record.sequenceLength = null;
              record.mathDraft = "";
              record.mathAnswer = null;
              record.mathDistance = null;
              if (snapshot.roundState.roundType === "math") record.selectedLabel = "";
              record.responseTimeMs = null;
              record.skipPenalty = null;
            });
          }
        }
        return network.send("SNAPSHOT", {
          event: eventName,
          roundId: getNetworkRoundId(),
          snapshot: snapshot,
          extra: snapshot.extra
        });
      } catch (error) {
        showNetworkStatus("Не удалось синхронизировать состояние матча: " + (error.message || error), true);
        return false;
      }
    }

    function showNetworkStatus(message, isError, live) {
      const targets = [];
      if (network.role === "host" && networkDom.hostStatus) targets.push(networkDom.hostStatus);
      if (network.role === "guest" && networkDom.joinStatus) targets.push(networkDom.joinStatus);
      if (live && networkDom.liveStatus) {
        networkDom.liveStatus.textContent = message;
        networkDom.liveStatus.hidden = false;
      }
      targets.forEach(function (target) {
        target.textContent = message;
        target.classList.toggle("is-error", Boolean(isError));
        target.classList.toggle("is-success", !isError && /подключ|соединени|готов/i.test(message));
      });
    }

    function applyNetworkLocalSideView() {
      const localSide = networkMode ? network.localSide : null;
      if (controls && typeof controls.setNetworkLocalSide === "function") controls.setNetworkLocalSide(localSide);
      document.body.classList.toggle("network-session", Boolean(networkMode && localSide));
      if (localSide === 1 || localSide === 2) {
        document.body.setAttribute("data-local-player", String(localSide));
        document.querySelectorAll(".math-player-panel[data-math-player]").forEach(function (panel) {
          panel.classList.toggle("network-opponent-panel", Number(panel.getAttribute("data-math-player")) !== localSide);
        });
        document.querySelectorAll(".confidence-player[data-confidence-panel-player]").forEach(function (panel) {
          const panelSide = Number(panel.getAttribute("data-confidence-panel-player"));
          panel.classList.toggle("network-opponent-panel", panelSide !== localSide);
          const buttons = panel.querySelector(".confidence-choice-buttons");
          if (buttons) buttons.hidden = panelSide !== localSide;
        });
        if (network.role === "guest" && dom.btnNextRound) {
          dom.btnNextRound.disabled = Boolean(gameNetworkAutoNext);
          dom.btnNextRound.title = gameNetworkAutoNext
            ? "Следующий раунд автоматически запустит создатель комнаты"
            : "Отправить создателю команду перехода к следующему раунду";
        }
      } else {
        document.body.removeAttribute("data-local-player");
        document.querySelectorAll(".math-player-panel").forEach(function (panel) { panel.classList.remove("network-opponent-panel"); });
        document.querySelectorAll(".confidence-player").forEach(function (panel) {
          panel.classList.remove("network-opponent-panel");
          const buttons = panel.querySelector(".confidence-choice-buttons");
          if (buttons) buttons.hidden = false;
        });
      }
    }

    let gameNetworkAutoNext = false;

    function enterOnlineSettingsProfile() {
      if (offlineSettingsSnapshot) return;
      offlineSettingsSnapshot = JSON.parse(JSON.stringify(settings.state));
      const personal = {};
      ONLINE_PROFILE_PERSONAL_KEYS.forEach(function (key) {
        personal[key] = JSON.parse(JSON.stringify(offlineSettingsSnapshot[key]));
      });
      settings.state = JSON.parse(JSON.stringify(global.GeoSettings.DEFAULT_SETTINGS));
      Object.keys(personal).forEach(function (key) { settings.state[key] = personal[key]; });
      settings.setStorageContext(ONLINE_SETTINGS_STORAGE_KEY, {
        forceSave: true,
        excludedKeys: ONLINE_PROFILE_PERSONAL_KEYS
      });
      settings.loadFromStorage(ONLINE_SETTINGS_STORAGE_KEY);
      // Personal preferences are shared with the main profile, never stored twice.
      Object.keys(personal).forEach(function (key) { settings.state[key] = personal[key]; });
      settings.applyVisualSettings();
      settings.update({});
      syncSetupControlsFromSettings();
    }

    function leaveOnlineSettingsProfile() {
      if (!offlineSettingsSnapshot) return;
      settings.saveToStorage();
      settings.setStorageContext(null);
      settings.state = offlineSettingsSnapshot;
      offlineSettingsSnapshot = null;
      settings.applyVisualSettings();
      settings.update({});
      syncSetupControlsFromSettings();
    }

    function setNetworkModeEnabled(enabled) {
      const nextNetworkMode = Boolean(enabled);
      if (nextNetworkMode && !networkMode) {
        lastNetworkFinishPayload = null;
        lastNetworkRoundEvalResult = null;
      }
      networkMode = nextNetworkMode;
      if (nextNetworkMode) enterOnlineSettingsProfile();
      else leaveOnlineSettingsProfile();
      document.body.classList.toggle("network-mode", networkMode);
      if (!networkMode) {
        guestPendingAction = null;
        document.body.classList.remove("network-session");
        document.body.removeAttribute("data-local-player");
        if (networkDom.liveStatus) networkDom.liveStatus.hidden = true;
        if (networkDom.hostPanel) networkDom.hostPanel.hidden = true;
        if (networkDom.hostOffer) networkDom.hostOffer.value = "";
        if (networkDom.hostAnswer) networkDom.hostAnswer.value = "";
      }
      applyNetworkLocalSideView();
    }

    function endNetworkSession(notifyPeer) {
      networkAttemptId += 1; // Инвалидируем незавершённые асинхронные шаги создания/подключения.
      if (networkMode && network.isConnected && notifyPeer) {
        network.send(network.role === "host" ? "MATCH_ABORTED" : "LEAVE", { reason: "user-left" });
      }
      controls.setRoundInputActive(false);
      controls.setTopicSelectionActive(false);
      controls.setSecretAssignmentActive(false);
      controls.setHiddenPredictionActive(false);
      setNetworkModeEnabled(false);
      if (network.isConnected) global.setTimeout(function () { network.close(); }, 250);
      else network.close();
    }

    function updateNetworkSideSelection(side) {
      try {
        network.setLocalSide(Number(side));
        applyNetworkLocalSideView();
        if (networkDom.hostStatus) {
          networkDom.hostStatus.textContent = network.isConnected
            ? (Number(side) === 1 ? "Вы — Левый игрок. Друг — Правый игрок." : "Вы — Правый игрок. Друг — Левый игрок.")
            : "Сторона выбрана. Ожидается подключение друга.";
        }
      } catch (error) {
        showNetworkStatus(error.message || "Не удалось изменить сторону.", true);
      }
    }

    async function copyNetworkText(textarea, statusTarget, successText) {
      if (!textarea || !textarea.value) return;
      try {
        if (navigator.clipboard && global.isSecureContext) {
          await navigator.clipboard.writeText(textarea.value);
        } else {
          textarea.focus();
          textarea.select();
          const copied = document.execCommand("copy");
          if (!copied) throw new Error("Браузер не разрешил копирование. Выделите текст вручную.");
        }
        if (statusTarget) statusTarget.textContent = successText;
      } catch (error) {
        if (statusTarget) {
          statusTarget.textContent = error.message || "Не удалось скопировать. Выделите текст вручную.";
          statusTarget.classList.add("is-error");
        }
      }
    }

    function currentNetworkCommandPayload(playerNum, extra) {
      return Object.assign({
        playerNum: playerNum,
        roundId: getNetworkRoundId()
      }, extra || {});
    }

    function submitNetworkAnswer(playerNum, optionIndex, perfTimestamp) {
      if (!networkMode) return game.handlePlayerInput(playerNum, optionIndex, perfTimestamp);
      if (playerNum !== network.localSide) return;
      if (network.role === "host") {
        return game.handlePlayerInput(playerNum, optionIndex, perfTimestamp);
      }
      if (!network.isConnected) {
        showNetworkStatus("Связь с создателем потеряна. Ответ не отправлен.", true, true);
        return;
      }
      if (guestPendingAction) return false;
      const roundId = getNetworkRoundId();
      guestPendingAction = { type: "ANSWER", playerNum: playerNum, roundId: roundId };
      audio.playSelect(playerNum);
      const sent = network.sendCommand("ANSWER", currentNetworkCommandPayload(playerNum, {
        optionIndex: optionIndex,
        hostPerfTime: network.toHostPerformanceTime(perfTimestamp)
      }));
      if (sent) controls.setRoundInputActive(false);
      else guestPendingAction = null;
      return sent;
    }

    function submitNetworkAbilityUse(playerNum, abilityName, perfTimestamp) {
      if (!networkMode) return game.useAbility(playerNum, abilityName, perfTimestamp);
      if (playerNum !== network.localSide) return false;
      if (network.role === "host") return game.useAbility(playerNum, abilityName, perfTimestamp);
      if (!network.isConnected) {
        showNetworkStatus("Связь с создателем потеряна. Способность не активирована.", true, true);
        return false;
      }
      return network.sendCommand("ABILITY", currentNetworkCommandPayload(playerNum, {
        abilityName: abilityName,
        hostPerfTime: network.toHostPerformanceTime(perfTimestamp)
      }));
    }

    function getMathClientDraftKey(playerNum) { return playerNum === 1 ? "p1" : "p2"; }

    function submitNetworkMathDigit(playerNum, digit, perfTimestamp) {
      if (!networkMode) return game.handlePlayerMathDigit(playerNum, digit, perfTimestamp);
      if (playerNum !== network.localSide) return false;
      if (network.role === "host") return game.handlePlayerMathDigit(playerNum, digit, perfTimestamp);
      if (!network.isConnected || game.roundState.phase !== "playing" || game.roundState.roundType !== "math" ||
          guestPendingAction || !game.canAcceptPlayerInput(playerNum, perfTimestamp)) return false;
      const key = getMathClientDraftKey(playerNum);
      const own = game.roundState[key];
      if (!own || own.status !== "pending" || !/^\d$/.test(String(digit)) || mathDraftClient[key].length >= 4) return false;
      mathDraftClient[key] += String(digit);
      renderMathAnswerPanel(game.roundState);
      return true;
    }

    function submitNetworkMathClear(playerNum) {
      if (!networkMode) return game.handlePlayerMathClear(playerNum);
      if (playerNum !== network.localSide) return false;
      if (network.role === "host") return game.handlePlayerMathClear(playerNum);
      if (!network.isConnected || game.roundState.phase !== "playing" || game.roundState.roundType !== "math" || guestPendingAction) return false;
      const key = getMathClientDraftKey(playerNum);
      const own = game.roundState[key];
      if (!own || own.status !== "pending") return false;
      mathDraftClient[key] = "";
      renderMathAnswerPanel(game.roundState);
      return true;
    }

    function submitNetworkMathBackspace(playerNum) {
      if (!networkMode) return game.handlePlayerMathBackspace(playerNum);
      if (playerNum !== network.localSide) return false;
      if (network.role === "host") return game.handlePlayerMathBackspace(playerNum);
      if (!network.isConnected || game.roundState.phase !== "playing" || game.roundState.roundType !== "math" || guestPendingAction) return false;
      const key = getMathClientDraftKey(playerNum);
      const own = game.roundState[key];
      if (!own || own.status !== "pending") return false;
      const previous = String(mathDraftClient[key] || "");
      if (!previous) return false;
      mathDraftClient[key] = previous.slice(0, -1);
      renderMathAnswerPanel(game.roundState);
      return true;
    }

    function submitNetworkMathConfirm(playerNum, perfTimestamp) {
      if (!networkMode) return game.handlePlayerMathConfirm(playerNum, perfTimestamp);
      if (playerNum !== network.localSide) return false;
      if (network.role === "host") return game.handlePlayerMathConfirm(playerNum, perfTimestamp);
      if (!network.isConnected) {
        showNetworkStatus("Связь с создателем потеряна. Ответ не отправлен.", true, true);
        return false;
      }
      if (guestPendingAction || game.roundState.roundType !== "math" || game.roundState.phase !== "playing" ||
          !game.canAcceptPlayerInput(playerNum, perfTimestamp)) return false;
      const key = getMathClientDraftKey(playerNum);
      const answer = mathDraftClient[key];
      if (!/^\d{1,4}$/.test(answer)) {
        showNetworkStatus("Введите число от 1 до 9999 перед подтверждением.", true, true);
        return false;
      }
      const roundId = getNetworkRoundId();
      guestPendingAction = { type: "MATH_CONFIRM", playerNum: playerNum, roundId: roundId };
      controls.setRoundInputActive(false);
      const sent = network.sendCommand("MATH_CONFIRM", currentNetworkCommandPayload(playerNum, {
        answer: answer,
        hostPerfTime: network.toHostPerformanceTime(perfTimestamp)
      }));
      if (!sent) {
        guestPendingAction = null;
        controls.setRoundInputActive(true);
        renderMathAnswerPanel(game.roundState);
      }
      return sent;
    }

    function submitNetworkSkip(playerNum, perfTimestamp) {
      if (!networkMode) return game.handlePlayerSkip(playerNum, perfTimestamp);
      if (playerNum !== network.localSide) return;
      if (network.role === "host") return game.handlePlayerSkip(playerNum, perfTimestamp);
      if (!network.isConnected) {
        showNetworkStatus("Связь с создателем потеряна. Отказ не отправлен.", true, true);
        return;
      }
      if (guestPendingAction) return false;
      const roundId = getNetworkRoundId();
      guestPendingAction = { type: "SKIP", playerNum: playerNum, roundId: roundId };
      if (audio && typeof audio.playSkip === "function") audio.playSkip(playerNum);
      const sent = network.sendCommand("SKIP", currentNetworkCommandPayload(playerNum, {
        hostPerfTime: network.toHostPerformanceTime(perfTimestamp)
      }));
      if (sent) controls.setRoundInputActive(false);
      else guestPendingAction = null;
      return sent;
    }

    function submitNetworkHiddenPredictionMove(playerNum, delta) {
      if (!networkMode) return game.moveHiddenPrediction(playerNum, delta);
      if (playerNum !== network.localSide) return false;
      if (network.role === "host") return game.moveHiddenPrediction(playerNum, delta);
      if (!network.isConnected || guestPendingAction) return false;
      return network.sendCommand("PREDICTION_MOVE", currentNetworkCommandPayload(playerNum, { delta: Number(delta) }));
    }

    function submitNetworkHiddenPredictionConfirm(playerNum, optionIndex) {
      if (!networkMode) return game.confirmHiddenPrediction(playerNum, optionIndex);
      if (playerNum !== network.localSide) return false;
      if (network.role === "host") return game.confirmHiddenPrediction(playerNum, optionIndex);
      if (!network.isConnected) {
        showNetworkStatus("Связь с создателем потеряна. Прогноз не отправлен.", true, true);
        return false;
      }
      if (guestPendingAction) return false;
      const roundId = getNetworkRoundId();
      guestPendingAction = { type: "PREDICTION_CONFIRM", playerNum: playerNum, roundId: roundId };
      controls.setHiddenPredictionActive(false);
      const sent = network.sendCommand("PREDICTION_CONFIRM", currentNetworkCommandPayload(playerNum, {
        optionIndex: Number.isInteger(Number(optionIndex)) ? Number(optionIndex) : null
      }));
      if (!sent) {
        guestPendingAction = null;
        renderHiddenPredictionSelection(game.matchState, getHiddenPredictionViewerRoundState(game.roundState, network.localSide));
      }
      return sent;
    }

    function submitNetworkConfidence(playerNum, choice, perfTimestamp) {
      const actionTime = Number.isFinite(perfTimestamp) ? perfTimestamp : global.performance.now();
      if (!networkMode) return game.selectPlayerConfidence(playerNum, choice, actionTime);
      if (playerNum !== network.localSide) return false;
      if (network.role === "host") return game.selectPlayerConfidence(playerNum, choice, actionTime);
      if (!network.isConnected) {
        showNetworkStatus("Связь с создателем потеряна. Выбор не отправлен.", true, true);
        return false;
      }
      if (guestPendingAction) return false;
      const roundId = getNetworkRoundId();
      guestPendingAction = { type: "CONFIDENCE", playerNum: playerNum, roundId: roundId, choice: choice };
      if (audio && typeof audio.playConfidenceChoice === "function") audio.playConfidenceChoice(playerNum, choice);
      document.querySelectorAll('.confidence-choice-btn[data-confidence-player="' + playerNum + '"]').forEach(function (button) {
        button.disabled = true;
      });
      const sent = network.sendCommand("CONFIDENCE", currentNetworkCommandPayload(playerNum, {
        choice: choice,
        hostPerfTime: network.toHostPerformanceTime(actionTime)
      }));
      if (!sent) {
        guestPendingAction = null;
        renderConfidenceSelection(getNetworkViewerRoundState(game.roundState, networkMode ? network.localSide : null), false);
      }
      return sent;
    }

    function submitNetworkSecretAssignmentMove(playerNum, delta) {
      if (!networkMode) return game.moveSecretAssignment(playerNum, delta);
      if (playerNum !== network.localSide) return false;
      if (network.role === "host") return game.moveSecretAssignment(playerNum, delta);
      if (!network.isConnected || guestPendingAction) return false;
      return network.sendCommand("MISSION_MOVE", currentNetworkCommandPayload(playerNum, { delta: Number(delta) }));
    }

    function submitNetworkSecretAssignmentConfirm(playerNum, optionIndex) {
      if (!networkMode) return game.confirmSecretAssignment(playerNum, optionIndex);
      if (playerNum !== network.localSide) return false;
      if (network.role === "host") return game.confirmSecretAssignment(playerNum, optionIndex);
      if (!network.isConnected || guestPendingAction) return false;
      const roundId = getNetworkRoundId();
      guestPendingAction = { type: "MISSION_CONFIRM", playerNum: playerNum, roundId: roundId };
      controls.setSecretAssignmentActive(false);
      const sent = network.sendCommand("MISSION_CONFIRM", currentNetworkCommandPayload(playerNum, {
        optionIndex: Number.isInteger(Number(optionIndex)) ? Number(optionIndex) : null
      }));
      if (!sent) {
        guestPendingAction = null;
        renderSecretAssignmentSelection(getSecretAssignmentViewerState(game.matchState, network.localSide), game.roundState);
      }
      return sent;
    }

    function submitNetworkTopicSelectionMove(playerNum, delta) {
      if (!networkMode) return game.moveTopicSelection(playerNum, delta);
      if (playerNum !== network.localSide) return false;
      if (network.role === "host") return game.moveTopicSelection(playerNum, delta);
      if (!network.isConnected) {
        showNetworkStatus("Связь с создателем потеряна. Выбор не отправлен.", true, true);
        return false;
      }
      return network.sendCommand("TOPIC_MOVE", currentNetworkCommandPayload(playerNum, { delta: Number(delta) }));
    }

    function submitNetworkTopicSelectionConfirm(playerNum, optionIndex) {
      if (!networkMode) return game.confirmTopicSelection(playerNum, optionIndex);
      if (playerNum !== network.localSide) return false;
      if (network.role === "host") return game.confirmTopicSelection(playerNum, optionIndex);
      if (!network.isConnected) {
        showNetworkStatus("Связь с создателем потеряна. Выбор не отправлен.", true, true);
        return false;
      }
      if (guestPendingAction) return false;
      const roundId = getNetworkRoundId();
      guestPendingAction = { type: "TOPIC_CONFIRM", playerNum: playerNum, roundId: roundId };
      controls.setTopicSelectionActive(false);
      const sent = network.sendCommand("TOPIC_CONFIRM", currentNetworkCommandPayload(playerNum, {
        optionIndex: Number.isInteger(Number(optionIndex)) ? Number(optionIndex) : null
      }));
      if (!sent) {
        guestPendingAction = null;
        renderTopicSelection(getNetworkViewerRoundState(game.roundState, networkMode ? network.localSide : null));
      }
      return sent;
    }

    function sendHostCommandResult(command, data, accepted) {
      network.send("COMMAND_RESULT", {
        command: command,
        accepted: Boolean(accepted),
        playerNum: data.playerNum,
        roundId: data.roundId
      });
    }

    function handleHostCommand(payload) {
      if (network.role !== "host" || !network.isConnected || !payload || !payload.data) return;
      const command = payload.command;
      const data = payload.data;
      if (data.playerNum !== network.remoteSide) return;
      if (command === "NEXT_ROUND") {
        const accepted = data.roundId === getNetworkRoundId() && game.roundState.phase === "summary";
        if (accepted) game.proceedAfterSummary();
        network.send("COMMAND_RESULT", { command: "NEXT_ROUND", accepted: accepted });
        return;
      }
      if (data.roundId !== getNetworkRoundId()) {
        sendHostCommandResult(command, data, false);
        return;
      }

      // Фаза выбора темы не использует таймер раунда. Команды принимаются
      // только от текущего выбирающего игрока и только в рамках актуального token.
      if (command === "MISSION_MOVE") {
        const accepted = game.roundState.phase === "secret-assignment-selection" &&
          game.moveSecretAssignment(data.playerNum, Number(data.delta));
        if (!accepted) sendHostCommandResult(command, data, false);
        return;
      }
      if (command === "MISSION_CONFIRM") {
        const accepted = game.roundState.phase === "secret-assignment-selection" &&
          game.confirmSecretAssignment(data.playerNum, data.optionIndex);
        sendHostCommandResult(command, data, accepted);
        return;
      }

      if (command === "PREDICTION_MOVE") {
        const accepted = game.roundState.phase === "prediction-selection" &&
          game.moveHiddenPrediction(data.playerNum, Number(data.delta));
        if (!accepted) sendHostCommandResult(command, data, false);
        return;
      }
      if (command === "PREDICTION_CONFIRM") {
        const accepted = game.roundState.phase === "prediction-selection" &&
          game.confirmHiddenPrediction(data.playerNum, data.optionIndex);
        sendHostCommandResult(command, data, accepted);
        return;
      }

      if (command === "TOPIC_MOVE") {
        const accepted = game.roundState.phase === "topic-selection" &&
          game.moveTopicSelection(data.playerNum, Number(data.delta));
        if (!accepted) sendHostCommandResult(command, data, false);
        return;
      }
      if (command === "TOPIC_CONFIRM") {
        const accepted = game.roundState.phase === "topic-selection" &&
          game.confirmTopicSelection(data.playerNum, data.optionIndex);
        sendHostCommandResult(command, data, accepted);
        return;
      }

      const now = global.performance.now();
      let eventPerfTime = Number(data.hostPerfTime);
      const timer = game.timer;
      if (game.matchState.durationMode === "time" && game.roundState.phase === "playing") {
        const started = game.getPlayerClockStartPerf ? game.getPlayerClockStartPerf(data.playerNum) : null;
        if (started === null || started === undefined || !Number.isFinite(Number(started))) {
          sendHostCommandResult(command, data, false);
          return;
        }
        if (!Number.isFinite(eventPerfTime) || eventPerfTime < started - 1000 || eventPerfTime > now + 100) eventPerfTime = now;
        // Точный индивидуальный дедлайн дополнительно и окончательно проверяет движок.
        if (!game.canAcceptPlayerInput(data.playerNum, eventPerfTime)) {
          sendHostCommandResult(command, data, false);
          return;
        }
      } else {
        const started = Number(timer.startTimePerf) || 0;
        const deadline = started + (Number(timer.durationMs) || 0) + 100;
        if (!Number.isFinite(eventPerfTime) || eventPerfTime < started - 1000 || eventPerfTime > now + 100) eventPerfTime = now;
        if (eventPerfTime > deadline) {
          sendHostCommandResult(command, data, false);
          return;
        }
      }

      let accepted = false;
      const playerKey = data.playerNum === 1 ? "p1" : "p2";
      if (command === "ABILITY") {
        accepted = ["fiftyFifty", "answerCheck", "shield"].indexOf(data.abilityName) !== -1 &&
          game.useAbility(data.playerNum, data.abilityName, eventPerfTime);
        sendHostCommandResult(command, data, accepted);
        return;
      }
      if (command === "ANSWER") {
        const optionIndex = Number(data.optionIndex);
        if (Number.isInteger(optionIndex) && optionIndex >= 0 && optionIndex <= 3) {
          const questionDifficulty = game.roundState.question && game.roundState.question.difficulty;
          const selectionMode = questionDifficulty === "multiple" || questionDifficulty === "sequence";
          const armedCheck = Boolean(game.roundState.abilities && game.roundState.abilities.players &&
            game.roundState.abilities.players[playerKey] && game.roundState.abilities.players[playerKey].checkArmed);
          const handled = game.handlePlayerInput(data.playerNum, optionIndex, eventPerfTime);
          const resultingStatus = game.roundState[playerKey] && game.roundState[playerKey].status;
          accepted = Boolean(handled && (armedCheck || (selectionMode
            ? resultingStatus === "pending"
            : resultingStatus === "answered")));
        }
      } else if (command === "MULTIPLE_SUBMIT") {
        accepted = game.handlePlayerMultipleSubmit(data.playerNum, eventPerfTime);
      } else if (command === "MULTIPLE_NONE") {
        accepted = game.handlePlayerMultipleNone(data.playerNum, eventPerfTime);
      } else if (command === "MATH_CONFIRM") {
        const answer = String(data.answer == null ? "" : data.answer);
        if (/^\d{1,4}$/.test(answer) && game.roundState.roundType === "math") {
          accepted = game.handlePlayerMathConfirm(data.playerNum, eventPerfTime, answer);
        }
      } else if (command === "SKIP") {
        game.handlePlayerSkip(data.playerNum, eventPerfTime);
        accepted = game.roundState[playerKey] && game.roundState[playerKey].status === "skipped";
      } else if (command === "CONFIDENCE") {
        if (data.choice === "cautious" || data.choice === "confident") {
          game.selectPlayerConfidence(data.playerNum, data.choice, eventPerfTime);
          const selection = game.roundState.confidenceSelection;
          accepted = Boolean(selection && selection.choices[playerKey] === data.choice && !selection.autoSelected[playerKey]);
        }
      }
      if (command === "ANSWER" || command === "MULTIPLE_SUBMIT" || command === "MULTIPLE_NONE" || command === "MATH_CONFIRM" || command === "SKIP" || command === "CONFIDENCE") {
        sendHostCommandResult(command, data, accepted);
      }
    }

    function syncGuestGameState(snapshot, eventName) {
      if (!snapshot || !snapshot.matchState || !snapshot.roundState || !snapshot.currentMatch) return false;
      const previousMatchId = game.matchState && game.matchState.matchId;
      const incomingMatchId = snapshot.matchState.matchId;
      const isNewMatch = Boolean(previousMatchId && incomingMatchId && previousMatchId !== incomingMatchId);
      game.matchState = safeNetworkClone(snapshot.matchState);
      game.roundState = safeNetworkClone(snapshot.roundState);
      if (snapshot.timeBank && snapshot.timeBank.enabled && game.matchState.playerTimeBank) {
        game.matchState.playerTimeBank.remainingMs = safeNetworkClone(snapshot.timeBank.remainingMs || game.matchState.playerTimeBank.remainingMs);
        game.matchState.playerTimeBank.expired = safeNetworkClone(snapshot.timeBank.expired || game.matchState.playerTimeBank.expired);
      }
      game.streaks = safeNetworkClone(snapshot.streaks || { p1: 0, p2: 0 });
      game.skipStreaks = safeNetworkClone(snapshot.skipStreaks || { p1: 0, p2: 0 });
      game.wrongAnswerStreaks = safeNetworkClone(snapshot.wrongAnswerStreaks || { p1: 0, p2: 0 });
      const incomingMatchStats = safeNetworkClone(snapshot.currentMatch);
      const incomingHistory = Array.isArray(incomingMatchStats.roundHistory) ? incomingMatchStats.roundHistory : [];
      if (eventName !== "RESYNC" && !isNewMatch) {
        const existingHistory = stats.currentMatch && Array.isArray(stats.currentMatch.roundHistory)
          ? stats.currentMatch.roundHistory : [];
        const historyById = new Map();
        existingHistory.concat(incomingHistory).forEach(function (entry, index) {
          if (!entry) return;
          const id = String(entry.roundId || (entry.roundType + ":" + entry.questionId + ":" + index));
          historyById.set(id, entry);
        });
        incomingMatchStats.roundHistory = Array.from(historyById.values());
      }
      incomingMatchStats.roundHistoryIds = new Set((incomingMatchStats.roundHistory || []).map(function (entry) { return String(entry.roundId); }));
      stats.currentMatch = incomingMatchStats;
      gameNetworkAutoNext = Boolean(snapshot.autoNextRound);
      if (Object.prototype.hasOwnProperty.call(snapshot, "seriesState")) {
        seriesState = snapshot.seriesState ? safeNetworkClone(snapshot.seriesState) : null;
      } else if (!game.matchState.active) {
        // Совместимость с более ранними снимками, в которых поля серии ещё нет.
        seriesState = null;
      }
      if (guestPendingAction && guestPendingAction.roundId !== getNetworkRoundId()) guestPendingAction = null;
      renderAbilitiesHud(game.matchState, game.roundState);
      renderAbilityHighlights(game.roundState);
      return true;
    }

    function renderGuestPlayerUpdates() {
      [1, 2].forEach(function (playerNum) {
        const record = playerNum === 1 ? game.roundState.p1 : game.roundState.p2;
        if (!record) return;
        const currentDifficulty = game.roundState.question && game.roundState.question.difficulty;
        if (game.roundState.roundType === "math") {
          const status = playerNum === 1 ? dom.hudP1Status : dom.hudP2Status;
          const hud = playerNum === 1 ? dom.hudP1Card : dom.hudP2Card;
          const lockedClass = playerNum === 1 ? "locked-p1" : "locked-p2";
          if (record.status === "answered") {
            if (hud) hud.classList.add(lockedClass);
            if (status) { status.textContent = "Числовой ответ принят"; status.className = "player-status-pill answered"; }
          } else if (record.status === "skipped") {
            if (hud) hud.classList.add(lockedClass);
            if (status) { status.textContent = "Отказался от ответа"; status.className = "player-status-pill skipped"; }
          } else if (record.status === "timeout" || record.status === "interrupted") {
            if (hud) hud.classList.add(lockedClass);
            if (status) { status.textContent = record.status === "interrupted" ? "Матч завершён" : "Время вышло"; status.className = "player-status-pill " + (record.status === "interrupted" ? "interrupted" : "timeout"); }
          } else if (status) {
            status.textContent = "Введите число и подтвердите ответ";
            status.className = "player-status-pill";
          }

        } else if (record.status === "answered") {
          if (currentDifficulty === "sequence") markPlayerSequenceSelection(playerNum, record.selectedIndices || [], true, record);
          else if (currentDifficulty === "multiple") markPlayerMultipleSelection(playerNum, record.selectedIndices || [], true, record);
          else markPlayerCardSelection(playerNum, record.selectedIndex, record.responseTimeMs);
        } else if ((currentDifficulty === "multiple" || currentDifficulty === "sequence") && Array.isArray(record.selectedIndices)) {
          if (currentDifficulty === "sequence") markPlayerSequenceSelection(playerNum, record.selectedIndices, false, record);
          else markPlayerMultipleSelection(playerNum, record.selectedIndices, false, record);
        } else if (record.status === "skipped") {
          markPlayerSkip(playerNum, record.skipTimeMs, record, record.skipPenalty);
        } else if (record.status === "timeout" || record.status === "interrupted") {
          const status = playerNum === 1 ? dom.hudP1Status : dom.hudP2Status;
          if (status) {
            status.textContent = record.status === "interrupted" ? "Матч завершён" : "Время вышло";
            status.className = "player-status-pill " + (record.status === "interrupted" ? "interrupted" : "timeout");
          }
        }
      });
      updateSkipControls(game.roundState);
      updateMultipleAnswerControls(game.roundState);
      if (game.roundState.roundType === "math") renderMathAnswerPanel(game.roundState);
      if (network.role === "guest" && (network.localSide === 1 || network.localSide === 2)) {
        const ownRecord = network.localSide === 1 ? game.roundState.p1 : game.roundState.p2;
        if (guestPendingAction && guestPendingAction.roundId === getNetworkRoundId() &&
            ownRecord && ownRecord.status !== "pending") guestPendingAction = null;
        const canAct = game.roundState.phase === "playing" && ownRecord && ownRecord.status === "pending" &&
          !guestPendingAction && network.isConnected;
        controls.setRoundInputActive(Boolean(canAct));
      }
      applyNetworkLocalSideView();
    }

    function syncGuestConfidencePending() {
      if (!guestPendingAction || guestPendingAction.type !== "CONFIDENCE" ||
          guestPendingAction.playerNum !== network.localSide) return;
      const selection = game.roundState && game.roundState.confidenceSelection;
      const key = guestPendingAction.playerNum === 1 ? "p1" : "p2";
      if (selection && selection.choices && selection.choices[key] !== null) {
        guestPendingAction = null;
        return;
      }
      document.querySelectorAll('.confidence-choice-btn[data-confidence-player="' + guestPendingAction.playerNum + '"]')
        .forEach(function (button) { button.disabled = true; });
    }

    function playGuestRoundOutcome(roundState, evalResult) {
      if (!roundState || !audio) return;
      const question = roundState.question || {};
      const isMath = roundState.roundType === "math";
      const difficulty = question.difficulty || "medium";
      const isMultiple = ["multiple", "sequence"].indexOf(difficulty) !== -1;
      const mechanic = roundState.roundType === "special" ? "special" : (isMath ? "math" : difficulty);
      const context = { category: question.categoryId, difficulty: difficulty, mechanic: mechanic };
      const p1Answered = roundState.p1.status === "answered";
      const p2Answered = roundState.p2.status === "answered";
      const p1Correct = p1Answered && roundState.p1.isCorrect === true;
      const p2Correct = p2Answered && roundState.p2.isCorrect === true;
      const hasSkip = roundState.p1.status === "skipped" || roundState.p2.status === "skipped";
      const hasTimeout = roundState.p1.status === "timeout" || roundState.p2.status === "timeout";
      let outcome = "wrong";
      if (isMultiple) {
        // В множественных и последовательных вопросах скорость
        // не влияет на результат и никогда не создаёт исход «одновременно».
        if (p1Correct && p2Correct) outcome = "bothCorrect";
        else if (p1Answered && p2Answered) outcome = "mixed";
        else if (p1Correct || p2Correct) outcome = "partial";
        else if (hasSkip) outcome = "skipped";
        else if (hasTimeout) outcome = "timeout";
      } else if (isMath && p1Answered && p2Answered && evalResult && evalResult.roundOutcome === "draw") outcome = "draw";
      else if (p1Correct && p2Correct) {
        if (!isMath) {
          const difference = Math.abs(roundState.p1.responseTimeMs - roundState.p2.responseTimeMs);
          const threshold = evalResult && Number.isFinite(Number(evalResult.simultaneousThresholdMs))
            ? Number(evalResult.simultaneousThresholdMs) : global.GeoScoring.SIMULTANEOUS_THRESHOLD_MS;
          outcome = difference <= threshold ? "simultaneous" : "bothCorrect";
        } else outcome = "bothCorrect";
      } else if (p1Correct || p2Correct) outcome = p1Answered && p2Answered ? "mixed" : "partial";
      else if (hasSkip) outcome = "skipped";
      else if (hasTimeout) outcome = "timeout";
      else if (isMath && evalResult && (evalResult.mathWinner === "p1" || evalResult.mathWinner === "p2")) outcome = "mixed";
      if (typeof audio.playRoundOutcome === "function") audio.playRoundOutcome(outcome, context);
      else if (outcome === "bothCorrect" || outcome === "simultaneous") audio.playBothCorrect && audio.playBothCorrect(context);
      else if (outcome === "skipped") audio.playSkipOutcome && audio.playSkipOutcome(context);
      else if (outcome === "timeout") audio.playTimeout && audio.playTimeout(context);
      else audio.playWrong && audio.playWrong(context);
    }

    function applyGuestNetworkMessage(type, payload) {
      if (type === "ROOM_INFO") {
        applyNetworkLocalSideView();
        if (networkDom.joinStatus) {
          networkDom.joinStatus.textContent = "Соединение установлено. Вы — " +
            (network.localSide === 1 ? "Левый игрок" : "Правый игрок") +
            ". Ожидайте, пока создатель настроит и запустит матч.";
          networkDom.joinStatus.classList.add("is-success");
        }
        return;
      }
      if (type === "SNAPSHOT") {
        if (!syncGuestGameState(payload.snapshot, payload.event)) return;
        const extra = payload.extra || {};
        if (payload.event === "RESYNC") {
          guestPendingAction = null;
          controls.setRoundInputActive(false);
          controls.setTopicSelectionActive(false);
          controls.setSecretAssignmentActive(false);
          controls.setHiddenPredictionActive(false);
          controls.setConfidenceSelectionActive(false);
          const phase = game.roundState.phase;
          if (phase === "secret-assignment-selection") {
            renderSecretAssignmentSelection(getSecretAssignmentViewerState(game.matchState, network.localSide), game.roundState);
            showScreen("screen-secret-assignment-selection");
          } else if (phase === "topic-selection") {
            renderTopicSelection(getNetworkViewerRoundState(game.roundState, network.localSide));
            showScreen("screen-topic-selection");
          } else if (phase === "prediction-selection") {
            renderHiddenPredictionSelection(game.matchState, getHiddenPredictionViewerRoundState(game.roundState, network.localSide));
            showScreen("screen-round");
          } else if (phase === "risk-selection") {
            renderConfidenceSelection(getNetworkViewerRoundState(game.roundState, network.localSide), Boolean(payload.snapshot.timerState && payload.snapshot.timerState.isPaused));
            showScreen("screen-round");
          } else if (phase === "intro") {
            renderSpecialRoundIntro(game.roundState);
            showScreen("screen-special-intro");
          } else if (phase === "summary") {
            renderRoundSummaryScreen(game.matchState, game.roundState, extra.evalResult, stats.currentMatch);
            showScreen("screen-round-result");
            controls.setRoundInputActive(false);
          } else if (phase === "playing" || phase === "resolving") {
            renderRoundStart(game.matchState, game.roundState, stats.currentMatch);
            renderGuestPlayerUpdates();
            if (phase === "resolving" && game.roundState.question) {
              revealCorrectCardOnBoard(game.roundState.question.difficulty === "sequence"
                ? game.roundState.question.correctSequenceIndices
                : game.roundState.question.difficulty === "multiple" ? game.roundState.question.correctIndices : game.roundState.question.correctIndex);
            }
            showScreen("screen-round");
          }
          const timerState = payload.snapshot.timerState || {};
          const isPaused = Boolean(timerState.isPaused || (payload.snapshot.timeBank && payload.snapshot.timeBank.paused));
          if (game.matchState.durationMode === "time" && game.matchState.playerTimeBank && payload.snapshot.timeBank) {
            if (isPaused && !game._playerTimePaused && typeof game._pausePlayerTimeBank === "function") game._pausePlayerTimeBank();
            if (payload.snapshot.timeBank.remainingMs) {
              game.matchState.playerTimeBank.remainingMs = safeNetworkClone(payload.snapshot.timeBank.remainingMs);
            }
            if (payload.snapshot.timeBank.expired) {
              game.matchState.playerTimeBank.expired = safeNetworkClone(payload.snapshot.timeBank.expired);
            }
            if (isPaused) game._playerTimePaused = true;
            else if (game._playerTimePaused && typeof game._resumePlayerTimeBank === "function") game._resumePlayerTimeBank();
          } else if (game.timer && game.timer.isRunning) {
            if (isPaused && !game.timer.isPaused) game.timer.pause();
            else if (!isPaused && game.timer.isPaused) game.timer.resume();
          }
          if (timerState.remainingMs !== null && timerState.remainingMs !== undefined &&
              Number.isFinite(Number(timerState.remainingMs))) {
            updateTimerDisplay(Number(timerState.remainingMs), timerState.durationMs > 0 ? Number(timerState.remainingMs) / Number(timerState.durationMs) : 0, game.roundState);
          }
          if (isPaused) {
            controls.setRoundInputActive(false);
            controls.setTopicSelectionActive(false);
            controls.setSecretAssignmentActive(false);
            controls.setHiddenPredictionActive(false);
            controls.setConfidenceSelectionActive(false);
            if (dom.btnResumePause) dom.btnResumePause.disabled = false;
            if (dom.modalPause) openAccessibleModal(dom.modalPause);
            showNetworkStatus("Связь восстановлена. Состояние матча синхронизировано. Матч приостановлен — хост может продолжить игру.", false, true);
          } else {
            if (dom.modalPause) closeAccessibleModal(dom.modalPause, true);
            const own = network.localSide === 1 ? game.roundState.p1 : game.roundState.p2;
            controls.setRoundInputActive(game.roundState.phase === "playing" && Boolean(own && own.status === "pending"));
            showNetworkStatus("Связь восстановлена. Состояние матча синхронизировано.", false, true);
          }
          applyNetworkLocalSideView();
          return;
        }
        if (payload.event === "SECRET_ASSIGNMENT_SELECTION") {
          guestPendingAction = null;
          controls.setRoundInputActive(false);
          controls.setTopicSelectionActive(false);
          renderSecretAssignmentSelection(getSecretAssignmentViewerState(game.matchState, network.localSide), game.roundState);
          showScreen("screen-secret-assignment-selection");
          audio.setMusicContext({ scene: "secret", mechanic: "secret" });
          const secretState = game.matchState.secretAssignments || {};
          const secretSignature = { activePlayer: Number(secretState.activePlayer) || 0, cursorIndex: Number(secretState.cursorIndex) || 0 };
          if (guestSecretAudioSignature === null) audio.playSecretAssignmentStart();
          else if (secretSignature.activePlayer !== guestSecretAudioSignature.activePlayer) {
            audio.playMechanicConfirm("secret", guestSecretAudioSignature.activePlayer || 1);
          } else if (secretSignature.cursorIndex !== guestSecretAudioSignature.cursorIndex) {
            audio.playMechanicMove("secret", secretSignature.activePlayer || 1,
              secretSignature.cursorIndex > guestSecretAudioSignature.cursorIndex ? 1 : -1);
          }
          guestSecretAudioSignature = secretSignature;
          applyNetworkLocalSideView();
        } else if (payload.event === "TOPIC_SELECTION" || payload.event === "TOPIC_SELECTION_UPDATE") {
          guestPendingAction = null;
          controls.setRoundInputActive(false);
          renderTopicSelection(getNetworkViewerRoundState(game.roundState, networkMode ? network.localSide : null));
          showScreen("screen-topic-selection");
          audio.setMusicContext({ scene: "topic", mechanic: "topic" });
          const topicState = game.roundState.topicSelection || {};
          const topicSignature = { token: String(topicState.token || ""), activePlayer: Number(topicState.activePlayer) || 0,
            cursorIndex: Number(topicState.cursorIndex) || 0 };
          if (guestTopicAudioSignature === null) audio.playTopicSelectionStart();
          else if (topicSignature.token !== guestTopicAudioSignature.token || topicSignature.activePlayer !== guestTopicAudioSignature.activePlayer) {
            audio.playMechanicConfirm("topic", guestTopicAudioSignature.activePlayer || 1);
          } else if (topicSignature.cursorIndex !== guestTopicAudioSignature.cursorIndex) {
            audio.playMechanicMove("topic", topicSignature.activePlayer || 1,
              topicSignature.cursorIndex > guestTopicAudioSignature.cursorIndex ? 1 : -1);
          }
          guestTopicAudioSignature = topicSignature;
          applyNetworkLocalSideView();
        } else if (payload.event === "SPECIAL_INTRO") {
          controls.setTopicSelectionActive(false);
          renderSpecialRoundIntro(game.roundState);
          showScreen("screen-special-intro");
        } else if (payload.event === "HIDDEN_PREDICTION_SELECTION" || payload.event === "HIDDEN_PREDICTION_UPDATE") {
          guestPendingAction = null;
          controls.setRoundInputActive(false);
          controls.setConfidenceSelectionActive(false);
          renderHiddenPredictionSelection(game.matchState, getHiddenPredictionViewerRoundState(game.roundState, network.localSide));
          showScreen("screen-round");
          const predictionQuestion = game.roundState.question || {};
          audio.setMusicContext({ scene: "prediction", mechanic: "prediction", category: predictionQuestion.categoryId, difficulty: predictionQuestion.difficulty });
          const predictionState = game.roundState.hiddenPrediction || {};
          const predictionKey = Number(predictionState.activePlayer) === 2 ? "p2" : "p1";
          const predictionSignature = { turnStartedAt: String(predictionState.turnStartedAt || ""),
            activePlayer: Number(predictionState.activePlayer) || 0,
            cursorIndex: Number(predictionState.cursorIndex && predictionState.cursorIndex[predictionKey]) || 0 };
          if (guestPredictionAudioSignature === null) audio.playHiddenPredictionStart();
          else if (predictionSignature.turnStartedAt !== guestPredictionAudioSignature.turnStartedAt) audio.playHiddenPredictionStart();
          else if (predictionSignature.activePlayer !== guestPredictionAudioSignature.activePlayer) {
            audio.playMechanicConfirm("prediction", guestPredictionAudioSignature.activePlayer || 1);
          } else if (predictionSignature.cursorIndex !== guestPredictionAudioSignature.cursorIndex) {
            audio.playMechanicMove("prediction", predictionSignature.activePlayer || 1,
              predictionSignature.cursorIndex > guestPredictionAudioSignature.cursorIndex ? 1 : -1);
          }
          guestPredictionAudioSignature = predictionSignature;
          applyNetworkLocalSideView();
        } else if (payload.event === "CONFIDENCE_SELECTION" || payload.event === "CONFIDENCE_UPDATE") {
          controls.setTopicSelectionActive(false);
          controls.setRoundInputActive(false);
          renderConfidenceSelection(getNetworkViewerRoundState(game.roundState, networkMode ? network.localSide : null), false);
          syncGuestConfidencePending();
          showScreen("screen-round");
          if (payload.event === "CONFIDENCE_SELECTION") {
            const riskQuestion = game.roundState.question || {};
            audio.setMusicContext({ scene: "risk", mechanic: "risk", category: riskQuestion.categoryId, difficulty: riskQuestion.difficulty });
            if (audio.playRiskPrompt) audio.playRiskPrompt();
          }
          applyNetworkLocalSideView();
        } else if (payload.event === "ROUND_START") {
          controls.setTopicSelectionActive(false);
          guestPendingAction = null;
          renderRoundStart(game.matchState, game.roundState, stats.currentMatch);
          showScreen("screen-round");
          if (dom.modalPause) closeAccessibleModal(dom.modalPause, true);
          controls.setRoundInputActive(true);
          applyNetworkLocalSideView();
          const roundQuestion = game.roundState.question || {};
          const roundDifficulty = roundQuestion.difficulty || "medium";
          const roundIsMath = game.roundState.roundType === "math";
          const roundMechanic = game.roundState.roundType === "special" ? "special" : (roundIsMath ? "math" : roundDifficulty);
          const roundScene = game.roundState.roundType === "special" ? "special" : (roundIsMath ? "math" :
            ( ["multiple", "sequence"].indexOf(roundDifficulty) !== -1 ? roundDifficulty : "normal"));
          const roundAudioContext = { scene: roundScene, mechanic: roundMechanic, category: roundQuestion.categoryId, difficulty: roundDifficulty };
          audio.setMusicContext(roundAudioContext);
          if (audio.playMechanicIntro) audio.playMechanicIntro(roundAudioContext);
        } else if (payload.event === "PLAYER_LOCKED" || payload.event === "PLAYER_SKIPPED") {
          renderGuestPlayerUpdates();
        } else if (payload.event === "ROUND_REVEAL") {
          if (game.roundState.roundType === "math" && game.roundState.question) {
            dom.questionTargetHighlight.textContent = "Правильный ответ: " + String(game.roundState.question.correctValue);
            dom.questionTargetHighlight.style.display = "block";
          } else {
            revealCorrectCardOnBoard(game.roundState.question.difficulty === "sequence"
              ? game.roundState.question.correctSequenceIndices
              : game.roundState.question.difficulty === "multiple" ? game.roundState.question.correctIndices : game.roundState.question.correctIndex);
          }
        } else if (payload.event === "ROUND_SUMMARY") {
          controls.setTopicSelectionActive(false);
          guestPendingAction = null;
          if (dom.modalPause) closeAccessibleModal(dom.modalPause, true);
          controls.setRoundInputActive(false);
          renderRoundSummaryScreen(game.matchState, game.roundState, extra.evalResult, stats.currentMatch);
          showScreen("screen-round-result");
          if (gameNetworkAutoNext) {
            dom.btnNextRound.disabled = true;
            dom.btnNextRound.title = "Следующий раунд автоматически запустит создатель комнаты";
          } else {
            dom.btnNextRound.disabled = false;
          }
          playGuestRoundOutcome(game.roundState, extra.evalResult);
        }
        applyNetworkLocalSideView();
        return;
      }
      if (type === "COMMAND_RESULT") {
        if (payload.command === "NEXT_ROUND" && !payload.accepted && dom.btnNextRound) {
          dom.btnNextRound.disabled = false;
          dom.btnNextRound.textContent = "Следующий раунд →";
        } else if (guestPendingAction && payload.command === guestPendingAction.type && payload.playerNum === network.localSide && payload.roundId === guestPendingAction.roundId) {
          const completedAction = guestPendingAction.type;
          guestPendingAction = null;
          if (game.roundState.phase === "playing") {
            renderGuestPlayerUpdates();
            const own = network.localSide === 1 ? game.roundState.p1 : game.roundState.p2;
            if ((completedAction === "ANSWER" && payload.accepted && own && own.status === "pending") ||
                (completedAction === "ANSWER" && payload.accepted && game.roundState.question &&
                (game.roundState.question.difficulty === "multiple" || game.roundState.question.difficulty === "sequence")) ||
                completedAction === "MATH_CONFIRM") {
              // После отклонённого подтверждения математический черновик остаётся
              // локальным, но клавиатура должна снова принимать ввод.
              controls.setRoundInputActive(Boolean(own && own.status === "pending" && !game.timer.isPaused));
              if (completedAction === "MATH_CONFIRM") renderMathAnswerPanel(game.roundState);
            }
          } else if (game.roundState.phase === "prediction-selection") {
            renderHiddenPredictionSelection(game.matchState, getHiddenPredictionViewerRoundState(game.roundState, network.localSide));
          } else if (game.roundState.phase === "risk-selection") {
            renderConfidenceSelection(getNetworkViewerRoundState(game.roundState, networkMode ? network.localSide : null), false);
          } else if (game.roundState.phase === "topic-selection") {
            renderTopicSelection(getNetworkViewerRoundState(game.roundState, networkMode ? network.localSide : null));
          } else if (game.roundState.phase === "secret-assignment-selection") {
            renderSecretAssignmentSelection(getSecretAssignmentViewerState(game.matchState, network.localSide), game.roundState);
          }
        }
        return;
      }
      if (type === "TICK") {
        if (payload.roundId !== getNetworkRoundId()) return;
        updateTimerDisplay(Number(payload.remainingMs) || 0, Number(payload.ratio) || 0, game.roundState);
        audio.setTimerPressure(Math.max(0, 1 - (Number(payload.ratio) || 0)));
        return;
      }
      if (type === "PLAYER_TIME_TICK") {
        if (payload.roundId !== getNetworkRoundId() || !payload.timeBank) return;
        if (game.matchState && game.matchState.playerTimeBank && payload.timeBank.enabled) {
          game.matchState.playerTimeBank.remainingMs = safeNetworkClone(payload.timeBank.remainingMs || {});
          game.matchState.playerTimeBank.expired = safeNetworkClone(payload.timeBank.expired || {});
        }
        updatePlayerTimeBankDisplay(payload.timeBank);
        return;
      }
      if (type === "PAUSE_STATE") {
        if (network.role === "guest" && game.timer && game.timer.isRunning) {
          if (payload.isPaused && !game.timer.isPaused) game.timer.pause();
          else if (!payload.isPaused && game.timer.isPaused) game.timer.resume();
        }
        if (payload.isPaused) {
          controls.setRoundInputActive(false);
          if (dom.btnResumePause) dom.btnResumePause.disabled = true;
          if (dom.modalPause) openAccessibleModal(dom.modalPause);
        } else {
          if (dom.btnResumePause) dom.btnResumePause.disabled = false;
          if (dom.modalPause) closeAccessibleModal(dom.modalPause, true);
          const localPlayer = network.localSide === 1 ? game.roundState.p1 : game.roundState.p2;
          controls.setRoundInputActive(game.roundState.phase === "playing" && (!networkMode || network.role !== "guest" || Boolean(localPlayer && localPlayer.status === "pending")));
        }
        return;
      }
      if (type === "MATCH_FINISH") {
        guestPendingAction = null;
        seriesState = payload.seriesState ? safeNetworkClone(payload.seriesState) : null;
        game.matchState.active = false;
        game.roundState.phase = "finished";
        if (dom.modalPause) closeAccessibleModal(dom.modalPause, true);
        controls.setRoundInputActive(false);
        controls.setTopicSelectionActive(false);
        audio.setTimerPressure(0);
        audio.setMusicScene("result", { preserveSfx: true });
        renderFinalScreen(payload.summary, payload.computedMatchStats, payload.specialSkipMessage, payload.matchRecord || null, seriesState);
        showScreen("screen-final");
        if (dom.btnNextRound) dom.btnNextRound.disabled = false;
        updateFinalSeriesControls();
        return;
      }
      if (type === "SERIES_TRANSITION") {
        seriesState = payload && payload.seriesState ? safeNetworkClone(payload.seriesState) : seriesState;
        renderSeriesTransition(seriesState);
        showScreen("screen-series-transition");
        return;
      }
      if (type === "NOTICE") {
        showSpecialRoundToast(payload.message || "Особый раунд пропущен.");
        return;
      }
      if (type === "SFX") {
        if (payload.name === "select" && audio.playSelect && network.remoteSide) audio.playSelect(network.remoteSide);
        else if (payload.name === "skip" && audio.playSkip && network.remoteSide) audio.playSkip(network.remoteSide);
        else if (payload.name === "confidence" && audio.playConfidenceChoice && network.remoteSide) audio.playConfidenceChoice(network.remoteSide, payload.choice === "confident" ? "confident" : "cautious");
        return;
      }
      if (type === "MATCH_ABORTED") {
        game.abortMatch();
        controls.setRoundInputActive(false);
        endNetworkSession(false);
        showScreen("screen-menu");
        showNetworkStatus("Создатель комнаты завершил сетевой сеанс.", false, true);
        return;
      }
      if (type === "LEAVE") {
        showNetworkStatus("Второй игрок покинул комнату.", true, true);
        game.abortMatch();
        controls.setRoundInputActive(false);
        showScreen("screen-menu");
      }
    }

    function submitNetworkMultipleAction(playerNum, action, perfTimestamp) {
      if (!networkMode) return action === "none"
        ? game.handlePlayerMultipleNone(playerNum, perfTimestamp)
        : game.handlePlayerMultipleSubmit(playerNum, perfTimestamp);
      if (playerNum !== network.localSide) return false;
      if (network.role === "host") return action === "none"
        ? game.handlePlayerMultipleNone(playerNum, perfTimestamp)
        : game.handlePlayerMultipleSubmit(playerNum, perfTimestamp);
      if (!network.isConnected) {
        showNetworkStatus("Связь с создателем потеряна. Ответ не отправлен.", true, true);
        return false;
      }
      if (guestPendingAction) return false;
      const command = action === "none" ? "MULTIPLE_NONE" : "MULTIPLE_SUBMIT";
      const roundId = getNetworkRoundId();
      guestPendingAction = { type: command, playerNum: playerNum, roundId: roundId };
      controls.setRoundInputActive(false);
      const sent = network.sendCommand(command, currentNetworkCommandPayload(playerNum, {
        hostPerfTime: network.toHostPerformanceTime(perfTimestamp)
      }));
      if (!sent) { guestPendingAction = null; renderGuestPlayerUpdates(); }
      return sent;
    }

    // Действия с клавиатуры и мыши проходят через общий шлюз: локальный режим
    // остаётся неизменным, а в сети каждый клиент управляет только своей стороной.
    controls.onPlayerAnswer = submitNetworkAnswer;
    controls.onPlayerSkip = submitNetworkSkip;
    controls.onAbilityUse = submitNetworkAbilityUse;
    controls.onPlayerMultipleSubmit = function (playerNum, perfTimestamp) { return submitNetworkMultipleAction(playerNum, "submit", perfTimestamp); };
    controls.onPlayerMultipleNone = function (playerNum, perfTimestamp) { return submitNetworkMultipleAction(playerNum, "none", perfTimestamp); };
    controls.onPlayerMathDigit = submitNetworkMathDigit;
    controls.onPlayerMathConfirm = submitNetworkMathConfirm;
    controls.onPlayerMathClear = submitNetworkMathClear;
    controls.onPlayerMathBackspace = submitNetworkMathBackspace;
    controls.onSecretAssignmentMove = function (playerNum, delta) { return submitNetworkSecretAssignmentMove(playerNum, delta); };
    controls.onSecretAssignmentConfirm = function (playerNum, optionIndex) { return submitNetworkSecretAssignmentConfirm(playerNum, optionIndex); };
    controls.onTopicSelectionMove = function (playerNum, delta) { return submitNetworkTopicSelectionMove(playerNum, delta); };
    controls.onTopicSelectionConfirm = function (playerNum, optionIndex) { return submitNetworkTopicSelectionConfirm(playerNum, optionIndex); };
    controls.onHiddenPredictionMove = function (playerNum, delta) { return submitNetworkHiddenPredictionMove(playerNum, delta); };
    controls.onHiddenPredictionConfirm = function (playerNum, optionIndex) { return submitNetworkHiddenPredictionConfirm(playerNum, optionIndex); };
    controls.onPlayerConfidenceChoice = function (playerNum, choice, perfTimestamp) { return submitNetworkConfidence(playerNum, choice, perfTimestamp); };
    controls.onPauseRequest = function () {
      if (!game.matchState.active || (networkMode && network.role === "guest")) return;
      game.pauseRoundManually();
    };
    controls.onResumeRequest = function () {
      if (!game.matchState.active || (networkMode && network.role === "guest")) return;
      game.resumeRoundFromPause();
    };

    network.onMessage = function (type, payload) {
      if (network.role === "host") {
        if (type === "COMMAND") handleHostCommand(payload);
        else if (type === "RESYNC_REQUEST") {
          if (game.matchState.active) {
            broadcastNetworkSnapshot("RESYNC");
            network.send("PAUSE_STATE", {
              isPaused: Boolean((game.timer && game.timer.isPaused) || game._playerTimePaused),
              phase: game.roundState.phase
            });
          }
        }
        else if (type === "LEAVE") {
          game.abortMatch();
          endNetworkSession(false);
          showScreen("screen-menu");
          showNetworkStatus("Второй игрок покинул комнату.", true, true);
        }
      } else if (network.role === "guest") {
        applyGuestNetworkMessage(type, payload);
      }
    };

    network.onStateChange = function (state, detail) {
      if (!networkMode) return;
      if (network.role === "host") {
        if (state === "connected") {
          if (game.matchState.active) {
            broadcastNetworkSnapshot("RESYNC");
            network.send("PAUSE_STATE", {
              isPaused: Boolean((game.timer && game.timer.isPaused) || game._playerTimePaused),
              phase: game.roundState.phase
            });
            showNetworkStatus("Связь восстановлена. Актуальное состояние матча отправлено второму игроку.", false, true);
          } else if (lastNetworkFinishPayload) {
            network.send("MATCH_FINISH", lastNetworkFinishPayload);
            showNetworkStatus("Связь восстановлена. Результат завершённого матча отправлен второму игроку.", false, true);
          } else {
            showNetworkStatus("Друг подключён. Настройте матч и нажмите «Начать дуэль».", false);
          }
          if (networkDom.hostStatus) networkDom.hostStatus.classList.add("is-success");
        } else if (state === "failed" || state === "closed") {
          showNetworkStatus(detail || "Соединение с другом потеряно. Создайте новую комнату.", true, true);
          if (game.matchState.active) game.pauseRoundOnFocusLoss();
          controls.setRoundInputActive(false);
        } else if (state === "disconnected") {
          showNetworkStatus("Соединение временно прервано. Ожидается восстановление канала…", true, true);
          if (game.matchState.active) game.pauseRoundOnFocusLoss();
          controls.setRoundInputActive(false);
        }
      } else if (network.role === "guest") {
        if (state === "connected") {
          showNetworkStatus(game.matchState.active
            ? "Соединение восстановлено. Получаем актуальное состояние матча…"
            : "P2P-соединение установлено. Ожидайте запуска матча создателем.", false, Boolean(game.matchState.active));
        } else if (state === "failed" || state === "closed" || state === "disconnected") {
          showNetworkStatus(detail || "Соединение с создателем потеряно. Если канал не восстановится, потребуется новая комната и повторный обмен приглашением.", true, true);
          controls.setRoundInputActive(false);
          if (game.matchState.active) game.timer.pause();
          if (dom.modalPause) openAccessibleModal(dom.modalPause);
        }
      }
    };

    network.onError = function (error) {
      showNetworkStatus(error && error.message ? error.message : "Ошибка сетевого подключения.", true);
    };

    // ==================== ИКОНКИ КАТЕГОРИЙ ====================
    const CATEGORY_ICON_SHAPES = {
      mathematics: [{ tag: "path", d: "M6 9h20M6 23h20M17 6l-7 20M26 6l-7 20" }],
      biology: [{ tag: "path", d: "M26 5C14 5 6 10 7 19c1 7 10 10 16 3 4-5 4-11 3-17Z" }, { tag: "path", d: "M9 25 22 10" }],
      physics: [{ tag: "path", d: "M18 3 7 18h8l-1 11 12-17h-8l0-9Z" }],
      chemistry: [{ tag: "path", d: "M12 4h8M14 4v9L7 26h18l-7-13V4M10 21h12" }],
      astronomy: [{ tag: "path", d: "m16 3 3.2 8.2L28 14l-8.8 2.8L16 25l-3.2-8.2L4 14l8.8-2.8L16 3Z" }, { tag: "path", d: "M3 25c5-5 21-5 26 0" }],
      history: [{ tag: "path", d: "M8 5h16M8 27h16M10 5c0 6 4 7 6 11 2-4 6-5 6-11M10 27c0-6 4-7 6-11 2 4 6 5 6 11" }],
      literature: [{ tag: "path", d: "M4 7c5-2 9-1 12 2v18c-3-3-7-4-12-2V7ZM28 7c-5-2-9-1-12 2v18c3-3 7-4 12-2V7Z" }, { tag: "path", d: "M8 12c2-.5 4-.3 6 .5M24 12c-2-.5-4-.3-6 .5" }],
      informatics: [{ tag: "rect", x: "4", y: "5", width: "24", height: "17", rx: "2" }, { tag: "path", d: "M12 27h8M16 22v5M10 10h12M10 14h7" }],
      geography: [{ tag: "circle", cx: "16", cy: "16", r: "12" }, { tag: "ellipse", cx: "16", cy: "16", rx: "5.5", ry: "12" }, { tag: "path", d: "M5 12h22M5 20h22" }],
      logic: [{ tag: "path", d: "M11 22c0-2-4-4-4-9a9 9 0 0 1 18 0c0 5-4 7-4 9M11 22h10M12 26h8M13 29h6" }, { tag: "path", d: "M16 1v3M4 7l3 2M28 7l-3 2" }]
    };

    function createCategoryIcon(category) {
      const ns = "http://www.w3.org/2000/svg";
      const svg = document.createElementNS(ns, "svg");
      svg.setAttribute("viewBox", "0 0 32 32");
      svg.setAttribute("fill", "none");
      svg.setAttribute("stroke", "currentColor");
      svg.setAttribute("stroke-width", "1.8");
      svg.setAttribute("stroke-linecap", "round");
      svg.setAttribute("stroke-linejoin", "round");
      svg.setAttribute("aria-hidden", "true");
      const shapes = CATEGORY_ICON_SHAPES[category.id] || [];
      shapes.forEach(function (shape) {
        const element = document.createElementNS(ns, shape.tag);
        Object.keys(shape).forEach(function (key) {
          if (key !== "tag" && key !== "d") element.setAttribute(key, shape[key]);
        });
        if (shape.d) element.setAttribute("d", shape.d);
        svg.appendChild(element);
      });
      if (!shapes.length) {
        const fallback = document.createElementNS(ns, "text");
        fallback.setAttribute("x", "16"); fallback.setAttribute("y", "23");
        fallback.setAttribute("text-anchor", "middle"); fallback.setAttribute("fill", "currentColor");
        fallback.setAttribute("stroke", "none"); fallback.textContent = category.icon || "?";
        svg.appendChild(fallback);
      }
      return svg;
    }

    // ==================== ЭКРАН НАСТРОЙКИ МАТЧА ====================
    function renderCategoryChoices() {
      if (!dom.categoryGrid) return;
      dom.categoryGrid.innerHTML = "";
      global.QuestionCategoryRegistry.getAll().forEach(function (category) {
        const label = document.createElement("label");
        label.className = "category-toggle-card";
        label.setAttribute("data-category-card", category.id);
        const checkbox = document.createElement("input");
        checkbox.type = "checkbox";
        checkbox.className = "category-checkbox";
        checkbox.setAttribute("data-category-checkbox", category.id);
        const icon = document.createElement("span");
        icon.className = "category-icon";
        icon.appendChild(createCategoryIcon(category));
        icon.setAttribute("aria-label", localizeUiText(category.name));
        icon.style.setProperty("--category-color", category.color);
        const body = document.createElement("span");
        body.className = "category-card-body";
        const title = document.createElement("strong");
        title.className = "category-card-title";
        title.textContent = localizeUiText(category.name);
        const description = document.createElement("span");
        description.className = "category-card-desc";
        description.textContent = localizeUiText(category.description);
        const count = document.createElement("span");
        count.className = "category-card-count";
        count.setAttribute("data-category-count", category.id);
        body.appendChild(title);
        body.appendChild(description);
        body.appendChild(count);
        label.appendChild(checkbox);
        label.appendChild(icon);
        label.appendChild(body);
        dom.categoryGrid.appendChild(label);
      });
    }

    function renderSpecialCategoryChoices() {
      if (!dom.specialCategoryGrid) return;
      dom.specialCategoryGrid.innerHTML = "";
      global.QuestionCategoryRegistry.getAll().forEach(function (category) {
        const label = document.createElement("label");
        label.className = "special-category-card";
        label.setAttribute("data-special-category-card", category.id);
        const checkbox = document.createElement("input");
        checkbox.type = "checkbox";
        checkbox.setAttribute("data-special-category", category.id);
        const title = document.createElement("strong");
        title.textContent = localizeUiText(category.name);
        const count = document.createElement("small");
        count.setAttribute("data-special-category-count", category.id);
        count.textContent = localizeUiText(category.questions.length + " вопросов");
        label.appendChild(checkbox);
        label.appendChild(title);
        label.appendChild(count);
        dom.specialCategoryGrid.appendChild(label);
      });
    }

    function syncModeButtons(group, mode) {
      const keepAllOptionsVisible = group === "topicSelectionFrequencyMode" || group === "mathFrequencyMode" ||
        group === "hiddenPredictionFrequencyMode" || group === "hiddenPredictionTimeMode" ||
        group === "secretAssignmentsTimeMode" || group === "secretAssignmentsOptionsMode" || group === "riskChoiceTimeMode";
      document.querySelectorAll('[data-setting-mode-group="' + group + '"]').forEach(function (button) {
        const selected = mode === button.getAttribute("data-setting-mode");
        // В механиках с альтернативными режимами обе кнопки остаются видимыми,
        // чтобы можно было переключаться между фиксированным и случайным режимом одним нажатием.
        button.hidden = Boolean(mode && !selected && !keepAllOptionsVisible);
        button.classList.toggle("active", selected);
        button.setAttribute("aria-pressed", selected ? "true" : "false");
        button.title = (group === "topicSelectionFrequencyMode" || group === "mathFrequencyMode" ||
          group === "hiddenPredictionFrequencyMode" || group === "hiddenPredictionTimeMode" ||
          group === "secretAssignmentsTimeMode" || group === "secretAssignmentsOptionsMode" || group === "riskChoiceTimeMode")
          ? (selected ? "Текущий режим" : "Переключить режим")
          : (selected ? "Нажмите, чтобы изменить режим" : "Выбрать режим");
      });
    }

    function setInputValueUnlessFocused(input, value) {
      if (input && document.activeElement !== input) input.value = String(value);
    }

    function syncSpecialSettingsControls() {
      const st = settings.state;
      if (dom.chkSpecialEnabled) dom.chkSpecialEnabled.checked = Boolean(st.specialQuestionsEnabled);
      setInputValueUnlessFocused(dom.specialFrequencyFixedInterval, st.specialFixedInterval);
      setInputValueUnlessFocused(dom.specialIntervalMin, st.specialRandomChanceMinPercent);
      setInputValueUnlessFocused(dom.specialIntervalMax, st.specialRandomChanceMaxPercent);
      setInputValueUnlessFocused(dom.specialFixedTime, st.specialFixedDurationSec);
      setInputValueUnlessFocused(dom.specialTimeMin, st.specialTimeMinSec);
      setInputValueUnlessFocused(dom.specialTimeMax, st.specialTimeMaxSec);
      syncModeButtons("specialFrequencyMode", st.specialFrequencyMode);
      syncModeButtons("specialTimeMode", st.specialTimeMode);
      const allowedSpecial = Array.isArray(st.specialDifficulty) ? st.specialDifficulty : ["hard"];
      dom.specialDifficultyCheckboxes.forEach(function (checkbox) {
        checkbox.checked = allowedSpecial.indexOf(checkbox.getAttribute("data-special-difficulty")) !== -1;
      });
      const useMatchCategories = st.specialCategoryMode !== "custom";
      if (dom.chkSpecialMatchCategories) dom.chkSpecialMatchCategories.checked = useMatchCategories;
      if (dom.specialCategoryCustomizer) dom.specialCategoryCustomizer.hidden = useMatchCategories;
      const customCategories = Array.isArray(st.specialCategories) ? st.specialCategories : [];
      if (dom.specialCategoryGrid) {
        dom.specialCategoryGrid.querySelectorAll("[data-special-category]").forEach(function (checkbox) {
          const id = checkbox.getAttribute("data-special-category");
          const active = customCategories.indexOf(id) !== -1;
          checkbox.checked = active;
          checkbox.disabled = useMatchCategories || !st.specialQuestionsEnabled;
          const card = checkbox.closest("[data-special-category-card]");
          if (card) card.classList.toggle("selected", active);
          const count = card && card.querySelector("[data-special-category-count]");
          if (count) {
            const selectedLevels = Array.isArray(st.specialDifficulty) ? st.specialDifficulty : ["hard"];
            const selectedSequenceVariants = Array.isArray(settings.state.sequenceVariants) ? settings.state.sequenceVariants.map(String) : ["2", "3", "4"];
            const categoryData = global.QuestionCategoryRegistry.get(id);
            const total = selectedLevels.reduce(function (sum, level) {
              if (level !== "sequence") return sum + global.QuestionCategoryRegistry.getQuestionCount(id, level);
              return sum + (categoryData ? categoryData.questions.filter(function (question) {
                return question.difficulty === "sequence" && selectedSequenceVariants.indexOf(String(question.sequenceLength)) !== -1;
              }).length : 0);
            }, 0);
            count.textContent = localizeUiText(total + " доступно");
          }
        });
      }
      if (dom.btnSelectAllSpecialCategories) dom.btnSelectAllSpecialCategories.disabled = useMatchCategories || !st.specialQuestionsEnabled;
      if (dom.btnClearAllSpecialCategories) dom.btnClearAllSpecialCategories.disabled = useMatchCategories || !st.specialQuestionsEnabled;
      if (dom.specialFrequencyFixedRow) dom.specialFrequencyFixedRow.hidden = st.specialFrequencyMode !== "fixed";
      if (dom.specialFrequencyRandomRow) dom.specialFrequencyRandomRow.hidden = st.specialFrequencyMode !== "random";
      if (dom.specialTimeFixedRow) dom.specialTimeFixedRow.hidden = st.specialTimeMode !== "fixed";
      if (dom.specialTimeRandomRow) dom.specialTimeRandomRow.hidden = st.specialTimeMode !== "random";
      if (dom.specialSettingsOptions) {
        const enabled = Boolean(st.specialQuestionsEnabled);
        dom.specialSettingsOptions.classList.toggle("is-disabled", !enabled);
        dom.specialSettingsOptions.setAttribute("aria-disabled", enabled ? "false" : "true");
        dom.specialSettingsOptions.querySelectorAll("button,input").forEach(function (control) { control.disabled = !enabled; });
      }
      // Даже при включённых контрольных вопросах индивидуальный набор категорий
      // не редактируется, пока активен режим «как в обычной игре».
      if (dom.chkSpecialMatchCategories) dom.chkSpecialMatchCategories.disabled = !st.specialQuestionsEnabled;
      if (dom.specialCategoryGrid) dom.specialCategoryGrid.querySelectorAll("[data-special-category]").forEach(function (checkbox) {
        checkbox.disabled = !st.specialQuestionsEnabled || useMatchCategories;
      });
      if (dom.btnSelectAllSpecialCategories) dom.btnSelectAllSpecialCategories.disabled = !st.specialQuestionsEnabled || useMatchCategories;
      if (dom.btnClearAllSpecialCategories) dom.btnClearAllSpecialCategories.disabled = !st.specialQuestionsEnabled || useMatchCategories;
    }

    function syncMathSettingsControls() {
      const st = settings.state;
      const enabled = Boolean(st.mathQuestionsEnabled);
      if (dom.chkMathQuestionsEnabled) dom.chkMathQuestionsEnabled.checked = enabled;
      setInputValueUnlessFocused(dom.mathFixedInterval, st.mathFixedInterval);
      setInputValueUnlessFocused(dom.mathIntervalMin, st.mathRandomChanceMinPercent);
      setInputValueUnlessFocused(dom.mathIntervalMax, st.mathRandomChanceMaxPercent);
      setInputValueUnlessFocused(dom.mathExampleDuration, st.mathExampleDurationSec);
      setInputValueUnlessFocused(dom.mathEquationDuration, st.mathEquationDurationSec);
      syncModeButtons("mathFrequencyMode", st.mathFrequencyMode);
      if (dom.mathFrequencyFixedRow) dom.mathFrequencyFixedRow.hidden = st.mathFrequencyMode !== "fixed";
      if (dom.mathFrequencyRandomRow) dom.mathFrequencyRandomRow.hidden = st.mathFrequencyMode !== "random";
      if (dom.mathTypeCheckboxes) dom.mathTypeCheckboxes.forEach(function (checkbox) {
        checkbox.checked = (st.mathTypes || []).indexOf(checkbox.getAttribute("data-math-type")) !== -1;
      });
      if (dom.mathDifficultySelects) dom.mathDifficultySelects.forEach(function (select) {
        const type = select.getAttribute("data-math-difficulty");
        select.value = type === "equations" ? st.mathEquationDifficulty : st.mathExampleDifficulty;
      });
      if (dom.mathSettingsOptions) {
        dom.mathSettingsOptions.classList.toggle("is-disabled", !enabled);
        dom.mathSettingsOptions.setAttribute("aria-disabled", enabled ? "false" : "true");
        dom.mathSettingsOptions.querySelectorAll("button,input,select").forEach(function (control) { control.disabled = !enabled; });
      }
    }

    function syncRiskSettingsControls() {
      const st = settings.state;
      if (dom.chkRiskEnabled) dom.chkRiskEnabled.checked = Boolean(st.riskEnabled);
      setInputValueUnlessFocused(dom.riskFrequencyInput, st.riskFrequency);
      setInputValueUnlessFocused(dom.riskChanceMin, st.riskRandomChanceMinPercent);
      setInputValueUnlessFocused(dom.riskChanceMax, st.riskRandomChanceMaxPercent);
      setInputValueUnlessFocused(dom.riskChoiceFixedTime, st.riskChoiceDurationSec);
      setInputValueUnlessFocused(dom.riskChoiceTimeMin, st.riskChoiceTimeMinSec);
      setInputValueUnlessFocused(dom.riskChoiceTimeMax, st.riskChoiceTimeMaxSec);
      syncModeButtons("riskFrequencyMode", st.riskFrequencyMode);
      syncModeButtons("riskChoiceTimeMode", st.riskChoiceTimeMode);
      if (dom.riskFrequencyFixedRow) dom.riskFrequencyFixedRow.hidden = st.riskFrequencyMode !== "fixed";
      if (dom.riskFrequencyRandomRow) dom.riskFrequencyRandomRow.hidden = st.riskFrequencyMode !== "random";
      if (dom.riskChoiceTimeFixedRow) dom.riskChoiceTimeFixedRow.hidden = st.riskChoiceTimeMode !== "fixed";
      if (dom.riskChoiceTimeRandomRow) dom.riskChoiceTimeRandomRow.hidden = st.riskChoiceTimeMode !== "random";
      if (dom.riskSettingsOptions) {
        const enabled = Boolean(st.riskEnabled);
        dom.riskSettingsOptions.classList.toggle("is-disabled", !enabled);
        dom.riskSettingsOptions.setAttribute("aria-disabled", enabled ? "false" : "true");
        dom.riskSettingsOptions.querySelectorAll("button,input").forEach(function (control) { control.disabled = !enabled; });
      }
    }

    function syncHiddenPredictionControls() {
      const st = settings.state;
      const enabled = Boolean(st.hiddenPredictionEnabled);
      if (dom.chkHiddenPredictionEnabled) dom.chkHiddenPredictionEnabled.checked = enabled;
      if (dom.chkHiddenPredictionHideOpponent) dom.chkHiddenPredictionHideOpponent.checked = st.hiddenPredictionHideFromOpponent !== false;
      setInputValueUnlessFocused(dom.hiddenPredictionFixedInterval, st.hiddenPredictionFixedInterval);
      setInputValueUnlessFocused(dom.hiddenPredictionIntervalMin, st.hiddenPredictionRandomChanceMinPercent);
      setInputValueUnlessFocused(dom.hiddenPredictionIntervalMax, st.hiddenPredictionRandomChanceMaxPercent);
      setInputValueUnlessFocused(dom.hiddenPredictionDuration, st.hiddenPredictionDurationSec);
      setInputValueUnlessFocused(dom.hiddenPredictionTimeMin, st.hiddenPredictionTimeMinSec);
      setInputValueUnlessFocused(dom.hiddenPredictionTimeMax, st.hiddenPredictionTimeMaxSec);
      syncModeButtons("hiddenPredictionFrequencyMode", st.hiddenPredictionFrequencyMode);
      syncModeButtons("hiddenPredictionTimeMode", st.hiddenPredictionTimeMode);
      if (dom.hiddenPredictionFrequencyFixedRow) dom.hiddenPredictionFrequencyFixedRow.hidden = st.hiddenPredictionFrequencyMode !== "fixed";
      if (dom.hiddenPredictionFrequencyRandomRow) dom.hiddenPredictionFrequencyRandomRow.hidden = st.hiddenPredictionFrequencyMode !== "random";
      if (dom.hiddenPredictionTimeFixedRow) dom.hiddenPredictionTimeFixedRow.hidden = st.hiddenPredictionTimeMode !== "fixed";
      if (dom.hiddenPredictionTimeRandomRow) dom.hiddenPredictionTimeRandomRow.hidden = st.hiddenPredictionTimeMode !== "random";
      if (dom.hiddenPredictionSettingsOptions) {
        dom.hiddenPredictionSettingsOptions.classList.toggle("is-disabled", !enabled);
        dom.hiddenPredictionSettingsOptions.setAttribute("aria-disabled", enabled ? "false" : "true");
        dom.hiddenPredictionSettingsOptions.querySelectorAll("button,input").forEach(function (control) { control.disabled = !enabled; });
      }
    }

    function syncAnswerRefusalControls() {
      const st = settings.state;
      const enabled = Boolean(st.answerOrRefusalEnabled);
      if (dom.chkAnswerOrRefusalEnabled) dom.chkAnswerOrRefusalEnabled.checked = enabled;
      setInputValueUnlessFocused(dom.answerOrRefusalFrequencyFixed, st.answerOrRefusalFixedInterval);
      setInputValueUnlessFocused(dom.answerOrRefusalFrequencyMin, st.answerOrRefusalRandomChanceMinPercent);
      setInputValueUnlessFocused(dom.answerOrRefusalFrequencyMax, st.answerOrRefusalRandomChanceMaxPercent);
      syncModeButtons("answerOrRefusalFrequencyMode", st.answerOrRefusalFrequencyMode);
      if (dom.answerOrRefusalFrequencyFixedRow) dom.answerOrRefusalFrequencyFixedRow.hidden = st.answerOrRefusalFrequencyMode !== "fixed";
      if (dom.answerOrRefusalFrequencyRandomRow) dom.answerOrRefusalFrequencyRandomRow.hidden = st.answerOrRefusalFrequencyMode !== "random";
      if (dom.answerOrRefusalSettingsOptions) {
        dom.answerOrRefusalSettingsOptions.classList.toggle("is-disabled", !enabled);
        dom.answerOrRefusalSettingsOptions.setAttribute("aria-disabled", enabled ? "false" : "true");
        dom.answerOrRefusalSettingsOptions.querySelectorAll("button,input").forEach(function (control) { control.disabled = !enabled; });
      }
    }

    function syncTopicSelectionControls() {
      const st = settings.state;
      const enabled = Boolean(st.topicSelectionEnabled);
      if (dom.chkTopicSelectionEnabled) dom.chkTopicSelectionEnabled.checked = enabled;
      if (dom.chkTopicSelectionAllCategories) dom.chkTopicSelectionAllCategories.checked = st.topicSelectionCategoryMode === "all";
      if (dom.chkTopicSelectionAllDifficulties) dom.chkTopicSelectionAllDifficulties.checked = st.topicSelectionDifficultyMode === "all";
      if (dom.chkTopicSelectionSingleChooser) dom.chkTopicSelectionSingleChooser.checked = Boolean(st.topicSelectionSingleChooser);
      if (dom.chkTopicSelectionOnlyCategory) dom.chkTopicSelectionOnlyCategory.checked = Boolean(st.topicSelectionOnlyCategory);
      if (dom.chkTopicSelectionOnlyDifficulty) dom.chkTopicSelectionOnlyDifficulty.checked = Boolean(st.topicSelectionOnlyDifficulty);
      setInputValueUnlessFocused(dom.topicSelectionFixedInterval, st.topicSelectionFixedInterval);
      setInputValueUnlessFocused(dom.topicSelectionIntervalMin, st.topicSelectionRandomChanceMinPercent);
      setInputValueUnlessFocused(dom.topicSelectionIntervalMax, st.topicSelectionRandomChanceMaxPercent);
      syncModeButtons("topicSelectionFrequencyMode", st.topicSelectionFrequencyMode);
      if (dom.topicSelectionFrequencyFixedRow) dom.topicSelectionFrequencyFixedRow.hidden = st.topicSelectionFrequencyMode !== "fixed";
      if (dom.topicSelectionFrequencyRandomRow) dom.topicSelectionFrequencyRandomRow.hidden = st.topicSelectionFrequencyMode !== "random";
      if (dom.topicSelectionSettingsOptions) {
        dom.topicSelectionSettingsOptions.classList.toggle("is-disabled", !enabled);
        dom.topicSelectionSettingsOptions.setAttribute("aria-disabled", enabled ? "false" : "true");
        dom.topicSelectionSettingsOptions.querySelectorAll("button,input").forEach(function (control) { control.disabled = !enabled; });
      }
    }

    function syncSecretAssignmentControls() {
      const st = settings.state;
      const enabled = Boolean(st.secretAssignmentsEnabled);
      if (dom.chkSecretAssignmentsEnabled) dom.chkSecretAssignmentsEnabled.checked = enabled;
      if (dom.chkSecretAssignmentsShowTasks) dom.chkSecretAssignmentsShowTasks.checked = Boolean(st.secretAssignmentsShowTasksToOpponent);
      if (dom.chkSecretAssignmentsShowSelection) dom.chkSecretAssignmentsShowSelection.checked = Boolean(st.secretAssignmentsShowSelectionToOpponent);
      if (dom.chkSecretAssignmentsCategoryAreas) dom.chkSecretAssignmentsCategoryAreas.checked = st.secretAssignmentsIncludeCategories !== false;
      if (dom.chkSecretAssignmentsCategoryDifficulties) dom.chkSecretAssignmentsCategoryDifficulties.checked = st.secretAssignmentsIncludeDifficulties !== false;
      if (dom.chkSecretAssignmentsCategoryMechanics) dom.chkSecretAssignmentsCategoryMechanics.checked = st.secretAssignmentsIncludeMechanics !== false;
      if (dom.chkSecretAssignmentsCategoryUniversal) dom.chkSecretAssignmentsCategoryUniversal.checked = st.secretAssignmentsIncludeUniversal !== false;
      if (dom.chkSecretAssignmentsRandomizeCategories) dom.chkSecretAssignmentsRandomizeCategories.checked = Boolean(st.secretAssignmentsRandomizeCategories);
      if (dom.chkSecretAssignmentsRandomChance) dom.chkSecretAssignmentsRandomChance.checked = Boolean(st.secretAssignmentsRandomChanceEnabled);
      if (dom.secretAssignmentsChanceMin) setInputValueUnlessFocused(dom.secretAssignmentsChanceMin, st.secretAssignmentsRandomChanceMinPercent);
      if (dom.secretAssignmentsChanceMax) setInputValueUnlessFocused(dom.secretAssignmentsChanceMax, st.secretAssignmentsRandomChanceMaxPercent);
      if (dom.secretAssignmentsChanceRow) dom.secretAssignmentsChanceRow.hidden = !st.secretAssignmentsRandomChanceEnabled;
      if (dom.chkSecretAssignmentsTimerEnabled) dom.chkSecretAssignmentsTimerEnabled.checked = Boolean(st.secretAssignmentsTimerEnabled);
      if (dom.secretAssignmentsTimeOptions) dom.secretAssignmentsTimeOptions.hidden = !st.secretAssignmentsTimerEnabled;
      if (dom.secretAssignmentsTimeFixedRow) dom.secretAssignmentsTimeFixedRow.hidden = st.secretAssignmentsTimeMode !== "fixed";
      if (dom.secretAssignmentsTimeRandomRow) dom.secretAssignmentsTimeRandomRow.hidden = st.secretAssignmentsTimeMode !== "random";
      setInputValueUnlessFocused(dom.secretAssignmentsDuration, st.secretAssignmentsDurationSec);
      setInputValueUnlessFocused(dom.secretAssignmentsTimeMin, st.secretAssignmentsTimeMinSec);
      setInputValueUnlessFocused(dom.secretAssignmentsTimeMax, st.secretAssignmentsTimeMaxSec);
      setInputValueUnlessFocused(dom.secretAssignmentsOptionsCount, st.secretAssignmentsOptionsCount);
      setInputValueUnlessFocused(dom.secretAssignmentsOptionsMin, st.secretAssignmentsOptionsMin);
      setInputValueUnlessFocused(dom.secretAssignmentsOptionsMax, st.secretAssignmentsOptionsMax);
      syncModeButtons("secretAssignmentsTimeMode", st.secretAssignmentsTimeMode);
      syncModeButtons("secretAssignmentsOptionsMode", st.secretAssignmentsOptionsMode);
      if (dom.secretAssignmentsOptionsFixedRow) dom.secretAssignmentsOptionsFixedRow.hidden = st.secretAssignmentsOptionsMode !== "fixed";
      if (dom.secretAssignmentsOptionsRandomRow) dom.secretAssignmentsOptionsRandomRow.hidden = st.secretAssignmentsOptionsMode !== "random";
      if (dom.secretAssignmentsSettingsOptions) {
        dom.secretAssignmentsSettingsOptions.classList.toggle("is-disabled", !enabled);
        dom.secretAssignmentsSettingsOptions.setAttribute("aria-disabled", enabled ? "false" : "true");
        dom.secretAssignmentsSettingsOptions.querySelectorAll("input,button").forEach(function (control) { control.disabled = !enabled; });
      }
    }

    function syncDurationModeControls() {
      const st = settings.state;
      const mode = ["score", "rounds", "time"].indexOf(st.durationMode) !== -1 ? st.durationMode : null;
      if (dom.durationModeButtons.length) {
        const options = dom.durationModeButtons[0].parentElement;
        if (options) options.classList.toggle("has-selection", Boolean(mode));
      }
      dom.durationModeButtons.forEach(function (button) {
        const buttonMode = button.getAttribute("data-duration-mode");
        const active = mode === buttonMode;
        button.hidden = Boolean(mode && !active);
        button.classList.toggle("active", active);
        button.setAttribute("aria-pressed", active ? "true" : "false");
      });
      if (dom.roundsSettingsGroup) dom.roundsSettingsGroup.hidden = mode !== "rounds";
      if (dom.targetScoreSettingsGroup) dom.targetScoreSettingsGroup.hidden = mode !== "score";
      if (dom.timeLimitSettingsGroup) dom.timeLimitSettingsGroup.hidden = mode !== "time";
      const roundDurationGroup = document.querySelector(".round-duration-group");
      if (roundDurationGroup) roundDurationGroup.hidden = mode === "time";
      dom.timeLimitModeButtons.forEach(function (button) {
        const active = button.getAttribute("data-time-limit-mode") === st.timeLimitMode;
        button.classList.toggle("active", active);
        button.setAttribute("aria-pressed", active ? "true" : "false");
      });
      if (dom.timeLimitFixedRow) dom.timeLimitFixedRow.hidden = st.timeLimitMode !== "fixed";
      if (dom.timeLimitRandomRow) dom.timeLimitRandomRow.hidden = st.timeLimitMode !== "random";
      setInputValueUnlessFocused(dom.timeLimitFixedInput, st.timeLimitFixedSec);
      setInputValueUnlessFocused(dom.timeLimitMinInput, st.timeLimitMinSec);
      setInputValueUnlessFocused(dom.timeLimitMaxInput, st.timeLimitMaxSec);
      setInputValueUnlessFocused(dom.timeBankSecondsPerPointInput, st.timeBankSecondsPerPoint);
      if (dom.targetScoreInput && document.activeElement !== dom.targetScoreInput) dom.targetScoreInput.value = String(st.targetScore);
      if (dom.roundsCustomInput && document.activeElement !== dom.roundsCustomInput) dom.roundsCustomInput.value = String(st.rounds);
    }

    function updateScoreTargetPanel(matchState, currentMatchStats) {
      if (!dom.scoreTargetPanel) return;
      const scoreMode = Boolean(matchState && matchState.durationMode === "score");
      dom.scoreTargetPanel.hidden = !scoreMode;
      if (!scoreMode) return;
      const target = Number(matchState.targetScore) || 0;
      const p1 = Number(currentMatchStats && currentMatchStats.p1 && currentMatchStats.p1.score) || 0;
      const p2 = Number(currentMatchStats && currentMatchStats.p2 && currentMatchStats.p2.score) || 0;
      if (dom.scoreTargetTitle) dom.scoreTargetTitle.textContent = "Цель матча — " + global.GeoScoring.formatScore(target) + " очков";
      if (dom.scoreTargetP1Text) dom.scoreTargetP1Text.textContent = global.GeoScoring.formatScore(p1) + " / " + global.GeoScoring.formatScore(target);
      if (dom.scoreTargetP2Text) dom.scoreTargetP2Text.textContent = global.GeoScoring.formatScore(p2) + " / " + global.GeoScoring.formatScore(target);
      const progress = function (score) { return Math.max(0, Math.min(100, target > 0 ? (score / target) * 100 : 0)); };
      if (dom.scoreTargetP1Fill) dom.scoreTargetP1Fill.style.width = progress(p1) + "%";
      if (dom.scoreTargetP2Fill) dom.scoreTargetP2Fill.style.width = progress(p2) + "%";
      if (dom.scoreOvertimeStatus) {
        dom.scoreOvertimeStatus.hidden = !matchState.overtimeActive;
        dom.scoreOvertimeStatus.textContent = "ДОПОЛНИТЕЛЬНАЯ ИГРА · преимущество по счёту определит победителя";
      }
    }

    function clearSeriesTimers() {
      // Между играми нет автоматических таймеров: следующий запуск всегда ручной.
    }

    function getPublicSeriesState() {
      if (!seriesState || !seriesState.enabled) return null;
      return safeNetworkClone({
        enabled: true, totalGames: seriesState.totalGames, currentGame: seriesState.currentGame,
        autoContinue: Boolean(seriesState.autoContinue), completedGames: seriesState.completedGames,
        p1Wins: seriesState.p1Wins, p2Wins: seriesState.p2Wins, draws: seriesState.draws,
        isComplete: Boolean(seriesState.isComplete), awaitingNext: Boolean(seriesState.awaitingNext),
        startedAt: seriesState.startedAt, results: Array.isArray(seriesState.results) ? seriesState.results : []
      });
    }

    function buildCompactSeriesPlayer(metrics, totalScore) {
      const m = metrics || {};
      return {
        score: Number.isFinite(Number(totalScore)) ? Number(totalScore) : Number(m.currentMatchScore) || 0,
        roundsPlayed: Number(m.roundsPlayed) || 0, correctCount: Number(m.correctCount) || 0,
        wrongCount: Number(m.wrongCount) || 0, multiplePartialCount: Number(m.multiplePartialCount) || 0,
        multipleQuestions: Number(m.multipleQuestions) || 0, multipleExactCount: Number(m.multipleExactCount) || 0, multipleQualitySum: Number(m.multipleQualitySum) || 0, multipleQualityPercent: Number.isFinite(Number(m.multipleQualityPercent)) ? Number(m.multipleQualityPercent) : null,
        sequenceQuestions: Number(m.sequenceQuestions) || 0, sequenceExactCount: Number(m.sequenceExactCount) || 0, sequencePartialCount: Number(m.sequencePartialCount) || 0, sequenceQualitySum: Number(m.sequenceQualitySum) || 0, sequenceQualityPercent: Number.isFinite(Number(m.sequenceQualityPercent)) ? Number(m.sequenceQualityPercent) : null,
        refusalCount: Number(m.refusalCount) || 0,
        timeoutCount: Number(m.timeoutCount) || 0, specialQuestionsPlayed: Number(m.specialQuestionsPlayed) || 0,
        specialCorrectCount: Number(m.specialCorrectCount) || 0, specialWrongCount: Number(m.specialWrongCount) || 0,
        specialMultipleQuestions: Number(m.specialMultipleQuestions) || 0, specialMultipleExactCount: Number(m.specialMultipleExactCount) || 0, specialMultiplePartialCount: Number(m.specialMultiplePartialCount) || 0, specialMultipleQualitySum: Number(m.specialMultipleQualitySum) || 0,
        specialSequenceQuestions: Number(m.specialSequenceQuestions) || 0, specialSequenceExactCount: Number(m.specialSequenceExactCount) || 0, specialSequencePartialCount: Number(m.specialSequencePartialCount) || 0, specialSequenceQualitySum: Number(m.specialSequenceQualitySum) || 0, specialSequenceQualityPercent: Number.isFinite(Number(m.specialSequenceQualityPercent)) ? Number(m.specialSequenceQualityPercent) : null,
        specialRefusalCount: Number(m.specialRefusalCount) || 0, specialTimeoutCount: Number(m.specialTimeoutCount) || 0,
        averageTimeMs: Number.isFinite(Number(m.averageTimeMs)) ? Number(m.averageTimeMs) : null,
        averageSpecialResponseTimeMs: Number.isFinite(Number(m.averageSpecialResponseTimeMs)) ? Number(m.averageSpecialResponseTimeMs) : null,
        maxStreak: Number(m.maxStreak) || 0
      };
    }

    function recordSeriesGame(summary, computedMatchStats, matchRecord) {
      if (!seriesState || !seriesState.enabled || seriesState.isComplete) return;
      const gameNumber = Math.max(1, Number(seriesState.currentGame) || (seriesState.results.length + 1));
      if (seriesState.results.some(function (item) { return Number(item.gameNumber) === gameNumber; })) return;
      const p1Score = Number(summary && summary.p1Score) || 0;
      const p2Score = Number(summary && summary.p2Score) || 0;
      const result = {
        gameNumber: gameNumber,
        winner: summary && (summary.winner === "p1" || summary.winner === "p2") ? summary.winner : "draw",
        p1Score: p1Score, p2Score: p2Score,
        rounds: Number(summary && summary.rounds) || 0,
        normalRounds: Number(summary && summary.normalRounds) || 0,
        specialRounds: Number(summary && summary.specialRounds) || 0,
        durationMs: Number(summary && summary.durationMs) || Number(matchRecord && matchRecord.durationMs) || 0,
        completedAt: matchRecord && matchRecord.completedAt ? matchRecord.completedAt : new Date().toISOString(),
        p1: buildCompactSeriesPlayer(computedMatchStats && computedMatchStats.p1, p1Score),
        p2: buildCompactSeriesPlayer(computedMatchStats && computedMatchStats.p2, p2Score)
      };
      seriesState.results.push(result);
      seriesState.results.sort(function (a, b) { return a.gameNumber - b.gameNumber; });
      seriesState.completedGames = seriesState.results.length;
      seriesState.p1Wins = seriesState.results.filter(function (item) { return item.winner === "p1"; }).length;
      seriesState.p2Wins = seriesState.results.filter(function (item) { return item.winner === "p2"; }).length;
      seriesState.draws = seriesState.results.filter(function (item) { return item.winner === "draw"; }).length;
      seriesState.isComplete = seriesState.completedGames >= seriesState.totalGames;
      seriesState.awaitingNext = !seriesState.isComplete;
    }

    function renderSeriesTransition(current) {
      if (!current || !current.enabled) return;
      const nextGame = Math.max(1, Number(current.currentGame) || (Number(current.completedGames) + 1));
      const title = document.getElementById("series-transition-title");
      const subtitle = document.getElementById("series-transition-subtitle");
      const score = document.getElementById("series-transition-score");
      const guest = Boolean(networkMode && network.role === "guest");
      const englishUI = isEnglishUI();
      if (title) title.textContent = (englishUI ? "Game " : "Игра ") + nextGame;
      if (subtitle) subtitle.textContent = englishUI
        ? "Game " + nextGame + " of " + current.totalGames + " · series continues"
        : "Игра " + nextGame + " из " + current.totalGames + " · серия продолжается";
      if (score) score.textContent = activeGameMode === "solo"
        ? (englishUI ? "Games completed: " : "Завершено игр: ") + (Number(current.completedGames) || 0) + " / " + (Number(current.totalGames) || 0)
        : (englishUI ? "Series score: " : "Счёт серии: ") + (Number(current.p1Wins) || 0) + " : " + (Number(current.p2Wins) || 0) +
          (englishUI ? " · draws: " + (Number(current.draws) || 0) + " · games played: " + (Number(current.completedGames) || 0) + " of " + current.totalGames
            : " · ничьих: " + (Number(current.draws) || 0) + " · сыграно игр: " + (Number(current.completedGames) || 0) + " из " + current.totalGames);
      if (dom.seriesStartNext) {
        dom.seriesStartNext.disabled = guest || !current.awaitingNext;
        dom.seriesStartNext.textContent = guest ? (englishUI ? "Waiting for the room host" : "Ожидайте создателя комнаты")
          : (englishUI ? "Start Game " + nextGame + " →" : "Начать игру " + nextGame + " →");
      }
      if (dom.seriesTransitionWaiting) dom.seriesTransitionWaiting.hidden = !guest;
    }

    function beginSeriesGame(gameNumber, showTransition) {
      if (!seriesState || !seriesState.enabled || seriesState.isComplete) return;
      clearSeriesTimers();
      const nextGame = Math.max(1, Math.min(seriesState.totalGames, Number(gameNumber) || (seriesState.results.length + 1)));
      seriesState.currentGame = nextGame;
      seriesState.awaitingNext = Boolean(showTransition);
      if (!showTransition) {
        startCurrentModeMatch();
        return;
      }
      renderSeriesTransition(seriesState);
      showScreen("screen-series-transition");
      if (networkMode && network.role === "host" && network.isConnected) {
        network.send("SERIES_TRANSITION", { seriesState: getPublicSeriesState() });
      }
    }

    function launchAwaitingSeriesGame() {
      if (!seriesState || !seriesState.enabled || seriesState.isComplete || !seriesState.awaitingNext) return;
      if (networkMode && network.role === "guest") return;
      const gameNumber = seriesState.currentGame;
      seriesState.awaitingNext = false;
      try {
        startCurrentModeMatch();
      } catch (error) {
        seriesState.awaitingNext = true;
        if (dom.setupWarningMsg) {
          dom.setupWarningMsg.textContent = error && error.message ? error.message : "Не удалось запустить следующую игру.";
          dom.setupWarningMsg.style.display = "block";
        }
        showScreen("screen-setup");
      }
    }

    function startConfiguredGame() {
      clearSeriesTimers();
      if (seriesState && seriesState.enabled && !seriesState.isComplete) {
        const nextGame = seriesState.results.length + 1;
        if (nextGame > seriesState.totalGames) return;
        // Если игрок вернулся к настройкам, нажатие «Начать игру N» уже
        // является ручной командой запуска; дополнительный экран-переход
        // не должен требовать второго нажатия. При пропуске настроек переход
        // показывается отдельно на финальном экране серии.
        beginSeriesGame(nextGame, false);
        return;
      }
      if (settings.state.competitionMode === "series") {
        const totalGames = Math.max(2, Math.min(20, Number(settings.state.seriesGames) || 3));
        seriesState = {
          enabled: true,
          totalGames: totalGames,
          currentGame: 1,
          autoContinue: Boolean(settings.state.seriesAutoContinue),
          completedGames: 0,
          p1Wins: 0,
          p2Wins: 0,
          draws: 0,
          isComplete: false,
          awaitingNext: false,
          startedAt: new Date().toISOString(),
          results: []
        };
        beginSeriesGame(1, false);
        return;
      }
      seriesState = null;
      startCurrentModeMatch();
    }

    function syncSeriesSetupControls() {
      const lockedToCurrentSeries = Boolean(seriesState && seriesState.enabled && !seriesState.isComplete);
      const mode = lockedToCurrentSeries ? "series" : (settings.state.competitionMode === "series" ? "series" : "single");
      const totalGames = lockedToCurrentSeries ? seriesState.totalGames : settings.state.seriesGames;
      dom.competitionModeButtons.forEach(function (button) {
        const active = button.getAttribute("data-competition-mode") === mode;
        button.classList.toggle("active", active);
        button.setAttribute("aria-pressed", active ? "true" : "false");
        button.disabled = lockedToCurrentSeries;
      });
      if (dom.seriesCountRow) dom.seriesCountRow.hidden = mode !== "series";
      if (dom.seriesGamesInput) {
        if (document.activeElement !== dom.seriesGamesInput) dom.seriesGamesInput.value = String(totalGames);
        dom.seriesGamesInput.disabled = lockedToCurrentSeries;
        dom.seriesGamesInput.setAttribute("aria-valuenow", String(totalGames));
      }
      if (dom.seriesAutoContinueRow) dom.seriesAutoContinueRow.hidden = mode !== "series";
      if (dom.chkSeriesAutoContinue) {
        dom.chkSeriesAutoContinue.checked = lockedToCurrentSeries ? Boolean(seriesState.autoContinue) : Boolean(settings.state.seriesAutoContinue);
        dom.chkSeriesAutoContinue.disabled = lockedToCurrentSeries;
      }
      const englishUI = Boolean(global.GameI18n && global.GameI18n.getLanguage() === "en");
      const gameNumber = seriesState ? seriesState.results.length + 1 : 1;
      const setupTitle = document.querySelector("#screen-setup .panel-title");
      if (setupTitle) setupTitle.textContent = englishUI
        ? (lockedToCurrentSeries ? "Game " + gameNumber + " of " + seriesState.totalGames + " Setup"
          : (activeGameMode === "solo" ? "Solo Game Setup" : (activeGameMode === "bot" ? "CPU Match Setup" : "Match Setup")))
        : (lockedToCurrentSeries ? "Настройка игры " + gameNumber + " из " + seriesState.totalGames
          : (activeGameMode === "solo" ? "Настройка одиночной игры" : (activeGameMode === "bot" ? "Настройка игры с компьютером" : "Настройка матча")));
      if (dom.btnLaunchMatch) {
        dom.btnLaunchMatch.textContent = englishUI
          ? (lockedToCurrentSeries ? "Start Game " + gameNumber + " of " + seriesState.totalGames + " →"
            : (mode === "series" ? "Start a series of " + totalGames + " games →"
              : (activeGameMode === "solo" ? "Start Solo Game →" : (activeGameMode === "bot" ? "Start Game vs. CPU →" : "Start Duel →"))))
          : (lockedToCurrentSeries ? "Начать игру " + gameNumber + " из " + seriesState.totalGames + " →"
            : (mode === "series" ? "Начать серию из " + totalGames + " игр →"
              : (activeGameMode === "solo" ? "Начать одиночную игру →" : (activeGameMode === "bot" ? "Начать игру с компьютером →" : "Начать дуэль →"))));
      }
    }

    function updateFinalSeriesControls() {
      const playAgain = document.getElementById("btn-play-again");
      const guest = Boolean(networkMode && network.role === "guest");
      const englishUI = isEnglishUI();
      const activeSeries = Boolean(seriesState && seriesState.enabled);
      const pendingSeries = activeSeries && !seriesState.isComplete;
      if (!playAgain) return;
      if (!activeSeries) {
        playAgain.disabled = guest;
        playAgain.hidden = false;
        playAgain.textContent = guest ? (englishUI ? "Waiting for the host to start" : "Ожидайте запуска создателем") : (englishUI ? "Play Again" : "Сыграть ещё раз");
        playAgain.title = guest ? (englishUI ? "The room host starts the next game" : "Следующую игру запускает создатель комнаты") : (englishUI ? "Start a new game with the current settings" : "Начать новую игру с текущими настройками");
        if (dom.btnFinalSettings) dom.btnFinalSettings.hidden = guest;
        return;
      }
      if (pendingSeries) {
        playAgain.hidden = false;
        if (guest) {
          playAgain.disabled = true;
          playAgain.textContent = englishUI ? "Waiting for the next game" : "Ожидайте следующую игру";
          playAgain.title = englishUI ? "The room host starts the next game" : "Продолжение серии запускает создатель комнаты";
        } else {
          playAgain.disabled = false;
          playAgain.textContent = seriesState.autoContinue
            ? (englishUI ? "Go to Game " + (seriesState.results.length + 1) + " →" : "Перейти к игре " + (seriesState.results.length + 1) + " →")
            : (englishUI ? "Set Up Game " + (seriesState.results.length + 1) + " of " + seriesState.totalGames : "Настроить игру " + (seriesState.results.length + 1) + " из " + seriesState.totalGames);
          playAgain.title = seriesState.autoContinue
            ? (englishUI ? "Go to the next game launch screen" : "Перейти к экрану ручного запуска следующей игры")
            : (englishUI ? "Open the next game settings" : "Открыть настройки следующей игры");
        }
        if (dom.btnFinalSettings) dom.btnFinalSettings.hidden = true;
        return;
      }
      playAgain.hidden = false;
      playAgain.disabled = guest;
      playAgain.textContent = guest ? (englishUI ? "Waiting for a new series" : "Ожидайте новую серию") : (englishUI ? "Start a New Series" : "Начать новую серию");
      playAgain.title = guest ? (englishUI ? "The room host starts the new series" : "Новую серию запускает создатель комнаты") : (englishUI ? "Set up and start a new series" : "Настроить и запустить новую серию");
      if (dom.btnFinalSettings) dom.btnFinalSettings.hidden = guest;
    }

    function appendSeriesOverallRow(label, p1Value, p2Value) {
      if (!dom.seriesOverallBody) return;
      const tr = document.createElement("tr");
      [label, p1Value, p2Value].forEach(function (value) {
        const td = document.createElement("td");
        td.textContent = localizeUiText(String(value));
        tr.appendChild(td);
      });
      dom.seriesOverallBody.appendChild(tr);
    }

    function renderSeriesFinalPanel(current) {
      if (!dom.seriesFinalPanel) return;
      const active = Boolean(current && current.enabled);
      dom.seriesFinalPanel.hidden = !active;
      if (!active) return;
      const results = Array.isArray(current.results) ? current.results.slice().sort(function (a, b) { return a.gameNumber - b.gameNumber; }) : [];
      const p1Wins = Number(current.p1Wins) || 0;
      const p2Wins = Number(current.p2Wins) || 0;
      const draws = Number(current.draws) || 0;
      const englishUI = Boolean(global.GameI18n && global.GameI18n.getLanguage() === "en");
      if (dom.seriesFinalTitle) dom.seriesFinalTitle.textContent = englishUI
        ? (current.isComplete ? "Series Results" : "Series Standings")
        : (current.isComplete ? "Итоги серии" : "Промежуточный счёт серии");
      if (dom.seriesFinalScore) dom.seriesFinalScore.textContent = activeGameMode === "solo"
        ? (englishUI ? "Games completed: " : "Завершено игр: ") + results.length + " / " + current.totalGames
        : p1Wins + " : " + p2Wins;
      if (dom.seriesFinalSubtitle) {
        const autoHint = !current.isComplete && current.autoContinue
          ? (englishUI ? " · between-game setup is skipped; the next game starts manually" : " · настройки между играми пропускаются, запуск — вручную")
          : "";
        dom.seriesFinalSubtitle.textContent = englishUI
          ? "Games played: " + results.length + " of " + current.totalGames +
            (activeGameMode === "solo" ? "" : " · draws: " + draws) + autoHint
          : "Сыграно игр: " + results.length + " из " + current.totalGames +
            (activeGameMode === "solo" ? "" : " · ничьих: " + draws) + autoHint;
      }
      if (dom.seriesGamesBody) {
        dom.seriesGamesBody.innerHTML = "";
        results.forEach(function (item) {
          const tr = document.createElement("tr");
          const values = [
            (englishUI ? "Game " : "Игра ") + item.gameNumber,
            activeGameMode === "solo"
              ? (englishUI ? "Result: " : "Результат: ") + global.GeoScoring.formatScore(item.p1Score)
              : global.GeoScoring.formatScore(item.p1Score) + " : " + global.GeoScoring.formatScore(item.p2Score),
            activeGameMode === "solo" ? (englishUI ? "Game complete" : "Игра завершена") : (item.winner === "p1" ? (englishUI ? "Player 1" : "Левый игрок") : (item.winner === "p2" ? getOpponentDisplayName() : (englishUI ? "Draw" : "Ничья")))
          ];
          values.forEach(function (value) {
            const td = document.createElement("td");
            td.textContent = value;
            tr.appendChild(td);
          });
          dom.seriesGamesBody.appendChild(tr);
        });
        if (!results.length) {
          const tr = document.createElement("tr");
          const td = document.createElement("td");
          td.colSpan = 3;
          td.textContent = englishUI ? "Game results will appear here." : "Результаты игр появятся здесь.";
          tr.appendChild(td);
          dom.seriesGamesBody.appendChild(tr);
        }
      }
      if (dom.seriesOverallSection) dom.seriesOverallSection.hidden = !current.isComplete;
      if (!current.isComplete || !dom.seriesOverallBody) return;
      const aggregate = {
        p1: { points: 0, questions: 0, correct: 0, qualityPoints: 0, partial: 0, wrong: 0, refusals: 0, timeouts: 0, answered: 0, responseMs: 0, maxStreak: 0 },
        p2: { points: 0, questions: 0, correct: 0, qualityPoints: 0, partial: 0, wrong: 0, refusals: 0, timeouts: 0, answered: 0, responseMs: 0, maxStreak: 0 }
      };
      results.forEach(function (item) {
        ["p1", "p2"].forEach(function (key) {
          const source = item[key] || {};
          const target = aggregate[key];
          target.points += Number(source.score) || 0;
          const ordinaryRounds = Number(source.roundsPlayed) || 0;
          const specialRounds = Number(source.specialQuestionsPlayed) || 0;
          const correct = (Number(source.correctCount) || 0) + (Number(source.specialCorrectCount) || 0);
          const wrong = (Number(source.wrongCount) || 0) + (Number(source.specialWrongCount) || 0);
          target.questions += ordinaryRounds + specialRounds;
          target.correct += correct;
          target.qualityPoints += correct
            + (Number(source.multipleQualitySum) || 0) - (Number(source.multipleExactCount) || 0)
            + (Number(source.sequenceQualitySum) || 0) - (Number(source.sequenceExactCount) || 0)
            + (Number(source.specialMultipleQualitySum) || 0) - (Number(source.specialMultipleExactCount) || 0)
            + (Number(source.specialSequenceQualitySum) || 0) - (Number(source.specialSequenceExactCount) || 0)
          target.partial += (Number(source.multiplePartialCount) || 0) + (Number(source.sequencePartialCount) || 0)
            + (Number(source.specialMultiplePartialCount) || 0)
            + (Number(source.specialSequencePartialCount) || 0);
          target.wrong += Math.max(0, wrong - Number(source.multiplePartialCount || 0) - Number(source.sequencePartialCount || 0)
            - Number(source.specialMultiplePartialCount || 0)
            - Number(source.specialSequencePartialCount || 0));
          target.refusals += (Number(source.refusalCount) || 0) + (Number(source.specialRefusalCount) || 0);
          target.timeouts += (Number(source.timeoutCount) || 0) + (Number(source.specialTimeoutCount) || 0);
          const ordinaryAnswered = (Number(source.correctCount) || 0) + (Number(source.wrongCount) || 0);
          const specialAnswered = (Number(source.specialCorrectCount) || 0) + (Number(source.specialWrongCount) || 0);
          const ordinaryTime = Number.isFinite(Number(source.averageTimeMs)) ? Number(source.averageTimeMs) * ordinaryAnswered : 0;
          const specialTime = Number.isFinite(Number(source.averageSpecialResponseTimeMs)) ? Number(source.averageSpecialResponseTimeMs) * specialAnswered : 0;
          target.answered += ordinaryAnswered + specialAnswered;
          target.responseMs += ordinaryTime + specialTime;
          target.maxStreak = Math.max(target.maxStreak, Number(source.maxStreak) || 0);
        });
      });
      const formatAccuracy = function (player) {
        const locale = isEnglishUI() ? "en-US" : "ru-RU";
        return player.questions ? player.qualityPoints.toLocaleString(locale, { maximumFractionDigits: 2 }) + " / " + player.questions + " (" + formatPercent(player.qualityPoints / player.questions * 100) + ")" : "0 / 0 (0%)";
      };
      const formatAverage = function (player) {
        if (!player.answered) return "—";
        const formatted = global.GeoTimer.formatResponseTime(player.responseMs / player.answered, 1);
        return isEnglishUI() ? formatted.replace(",", ".").replace(/\s*с$/, " s") : formatted;
      };
      dom.seriesOverallBody.innerHTML = "";
      appendSeriesOverallRow("Суммарные очки за все игры", global.GeoScoring.formatScore(aggregate.p1.points), global.GeoScoring.formatScore(aggregate.p2.points));
      appendSeriesOverallRow("Точные ответы / взвешенная точность", formatAccuracy(aggregate.p1), formatAccuracy(aggregate.p2));
      appendSeriesOverallRow("Частично верные множественные и последовательные ответы", String(aggregate.p1.partial), String(aggregate.p2.partial));
      appendSeriesOverallRow("Неправильные ответы", String(aggregate.p1.wrong), String(aggregate.p2.wrong));
      appendSeriesOverallRow("Отказы", String(aggregate.p1.refusals), String(aggregate.p2.refusals));
      appendSeriesOverallRow("Тайм-ауты", String(aggregate.p1.timeouts), String(aggregate.p2.timeouts));
      appendSeriesOverallRow("Среднее время ответа", formatAverage(aggregate.p1), formatAverage(aggregate.p2));
      appendSeriesOverallRow("Максимальная серия побед", String(aggregate.p1.maxStreak), String(aggregate.p2.maxStreak));
    }

    function syncAbilitySettingsControls() {
      const st = settings.state;
      const abilities = st.abilities || {};
      document.querySelectorAll("[data-ability-enabled]").forEach(function (input) {
        const name = input.getAttribute("data-ability-enabled");
        const config = abilities[name] || {};
        input.checked = Boolean(config.enabled);
        const card = input.closest("[data-ability-card]");
        if (card) {
          card.classList.toggle("is-disabled", !config.enabled);
          card.querySelectorAll("[data-ability-field], [data-ability-mode-name]").forEach(function (control) { control.disabled = !config.enabled; });
        }
      });
      document.querySelectorAll("[data-ability-field]").forEach(function (input) {
        const parts = input.getAttribute("data-ability-field").split(".");
        const config = abilities[parts[0]] || {};
        if (document.activeElement !== input) input.value = String(config[parts[1]] == null ? "" : config[parts[1]]);
      });
      document.querySelectorAll("[data-ability-mode-name][data-ability-mode-group]").forEach(function (button) {
        const name = button.getAttribute("data-ability-mode-name");
        const group = button.getAttribute("data-ability-mode-group");
        const mode = button.getAttribute("data-ability-mode");
        const active = (abilities[name] || {})[group] === mode;
        button.classList.toggle("active", active);
        button.setAttribute("aria-pressed", active ? "true" : "false");
      });
      document.querySelectorAll("[data-ability-values]").forEach(function (row) {
        const parts = row.getAttribute("data-ability-values").split(".");
        row.hidden = (abilities[parts[0]] || {})[parts[1]] !== parts[2];
      });
      const networkPrivacy = st.networkPrivacy || {};
      document.querySelectorAll("[data-network-privacy]").forEach(function (input) {
        const key = input.getAttribute("data-network-privacy");
        input.checked = Boolean(networkPrivacy[key]);
      });
      document.querySelectorAll("[data-ability-selection-mode]").forEach(function (button) {
        const active = (st.abilitySelectionMode === "random" ? "random" : "fixed") === button.getAttribute("data-ability-selection-mode");
        button.classList.toggle("active", active);
        button.setAttribute("aria-pressed", active ? "true" : "false");
      });
    }

    function syncSettingsPresetControls() {
      const storedPreset = ["random", "normal", "custom"].indexOf(settings.state.settingsPreset) !== -1
        ? settings.state.settingsPreset : "custom";
      const customPreset = networkMode ? "online-custom"
        : (activeGameMode === "solo" ? "solo-custom" : (activeGameMode === "bot" ? "bot-custom" : "custom"));
      const preset = storedPreset === "custom" ? customPreset : storedPreset;
      const englishUI = Boolean(global.GameI18n && global.GameI18n.getLanguage() === "en");
      const descriptions = englishUI ? {
        random: "Random profile: mechanics, categories, difficulties, timers and frequencies are generated for a complete match. Select it again to roll a new setup.",
        normal: "Standard profile: core rules without random extra mechanics or parameters.",
        custom: "Custom profile: match parameters are configured manually and saved separately for two-player duels.",
        "solo-custom": "Solo custom profile: your solo-game settings are saved locally and kept separate from other modes.",
        "bot-custom": "CPU custom profile: your bot-match settings are saved locally and kept separate from other modes.",
        "online-custom": "Online custom profile: online match settings and privacy options are saved separately."
      } : {
        random: "Случайный профиль: механики, категории, сложности, таймеры и частоты подобраны для полноценного матча. Нажмите повторно, чтобы получить другой набор.",
        normal: "Обычный профиль: базовые правила без случайного выбора дополнительных механик и параметров.",
        custom: "Свой профиль: параметры матча задаются вручную и сохраняются отдельно для дуэли двух игроков.",
        "solo-custom": "Свой профиль соло: настройки одиночной игры хранятся локально и отдельно от остальных режимов.",
        "bot-custom": "Свой профиль игры с ботом: настройки сохраняются локально и отдельно от остальных режимов.",
        "online-custom": "Свой онлайн-профиль: параметры и приватность онлайн-матча сохраняются отдельно от обычной игры."
      };
      dom.settingsPresetButtons.forEach(function (button) {
        const buttonPreset = button.getAttribute("data-settings-preset");
        const modeSpecificCustom = buttonPreset === "custom" || buttonPreset === "solo-custom" || buttonPreset === "bot-custom" || buttonPreset === "online-custom";
        button.hidden = modeSpecificCustom && buttonPreset !== customPreset;
        const active = buttonPreset === preset;
        button.classList.toggle("active", active);
        button.setAttribute("aria-pressed", active ? "true" : "false");
      });
      if (dom.settingsPresetDescription) dom.settingsPresetDescription.textContent = descriptions[preset] || descriptions.custom;
    }

    function applySettingsPreset(preset) {
      if (preset === "online-custom") {
        if (!networkMode) return;
        preset = "custom";
      }
      if (preset === "solo-custom") {
        if (networkMode || activeGameMode !== "solo") return;
        preset = "custom";
      }
      if (preset === "bot-custom") {
        if (networkMode || activeGameMode !== "bot") return;
        preset = "custom";
      }
      if (["random", "normal", "custom"].indexOf(preset) === -1) return;
      applyingSettingsPreset = true;
      try {
        if (preset === "custom") {
          settings.update({ settingsPreset: "custom" });
        } else {
          const defaults = global.GeoSettings.DEFAULT_SETTINGS;
          const current = settings.state;
          const patch = preset === "normal"
            ? global.GeoSettingsPresets.buildNormalPreset(defaults, current)
            : global.GeoSettingsPresets.buildRandomPreset(defaults, global.QuestionCategoryRegistry.getAll(), current);
          settings.update(patch);
        }
        syncSetupControlsFromSettings();
      } finally {
        applyingSettingsPreset = false;
      }
    }

    function markSettingsPresetCustom() {
      if (applyingSettingsPreset || settings.state.settingsPreset === "custom") return;
      settings.update({ settingsPreset: "custom" });
      syncSettingsPresetControls();
    }

    function syncSetupControlsFromSettings() {
      const st = settings.state;
      syncSettingsPresetControls();
      syncBotSettingsControls();
      syncOpponentSelectionControl();
      syncAbilitySettingsControls();
      syncDurationModeControls();
      syncSeriesSetupControls();
      setInputValueUnlessFocused(dom.easyDurationInput, st.easyDurationSec);
      setInputValueUnlessFocused(dom.mediumDurationInput, st.mediumDurationSec);
      setInputValueUnlessFocused(dom.hardDurationInput, st.hardDurationSec);
      setInputValueUnlessFocused(dom.multipleDurationInput, st.multipleDurationSec);
      setInputValueUnlessFocused(dom.sequenceDurationInput, st.sequenceDurationSec);

      const selected = st.enabledCategories || [];
      if (dom.categoryGrid) {
        dom.categoryGrid.querySelectorAll("[data-category-checkbox]").forEach(function (chk) {
          const categoryId = chk.getAttribute("data-category-checkbox");
          const category = global.QuestionCategoryRegistry.get(categoryId);
          const active = selected.indexOf(categoryId) !== -1;
          chk.checked = active;
          const card = chk.closest("[data-category-card]");
          if (card) card.classList.toggle("selected", active);
          const count = card && card.querySelector("[data-category-count]");
          if (count && category) {
            const total = global.QuestionCategoryRegistry.getQuestionCount(categoryId, "all");
            const easy = global.QuestionCategoryRegistry.getQuestionCount(categoryId, "easy");
            const medium = global.QuestionCategoryRegistry.getQuestionCount(categoryId, "medium");
            const hard = global.QuestionCategoryRegistry.getQuestionCount(categoryId, "hard");
            const multiple = global.QuestionCategoryRegistry.getQuestionCount(categoryId, "multiple");
            const sequence = global.QuestionCategoryRegistry.getQuestionCount(categoryId, "sequence");
            count.textContent = isEnglishUI()
              ? total + " questions · Easy " + easy + " · Medium " + medium + " · Hard " + hard + " · Multiple-choice " + multiple + " · Ordering " + sequence
              : total + " вопросов · лёгкие " + easy + " · средние " + medium + " · высокие " + hard + " · множественные " + multiple + " · последовательные " + sequence;
          }
        });
      }

      const activeDifficulties = Array.isArray(st.difficulty)
        ? st.difficulty
        : (st.difficulty === "all" ? ["easy", "medium", "hard", "multiple", "sequence"] : [st.difficulty]);
      if (dom.sequenceVariantCheckboxes) {
        const selectedVariants = Array.isArray(st.sequenceVariants) ? st.sequenceVariants.map(String) : ["2", "3", "4"];
        dom.sequenceVariantCheckboxes.forEach(function (checkbox) {
          checkbox.checked = selectedVariants.indexOf(String(checkbox.getAttribute("data-sequence-variant"))) !== -1;
        });
      }
      dom.difficultyButtons.forEach(function (button) {
        const level = button.getAttribute("data-difficulty");
        const active = activeDifficulties.indexOf(level) !== -1;
        button.classList.toggle("selected", active);
        button.setAttribute("aria-pressed", active ? "true" : "false");
        const countNode = button.querySelector("[data-difficulty-count]");
        if (countNode) {
          const count = questions.getAvailableCount(selected, level, true, st.sequenceVariants);
          const mod10 = count % 10;
          const mod100 = count % 100;
          const noun = mod10 === 1 && mod100 !== 11 ? "вопрос" :
            (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14) ? "вопроса" : "вопросов");
          countNode.textContent = count + " " + noun;
        }
      });

      if (dom.chkAutoNextRound) dom.chkAutoNextRound.checked = Boolean(st.autoNextRound);
      if (dom.chkWinStreakEnabled) dom.chkWinStreakEnabled.checked = st.winStreakEnabled !== false;
      if (dom.chkLossStreakEnabled) dom.chkLossStreakEnabled.checked = st.lossStreakEnabled !== false;
      setInputValueUnlessFocused(dom.winStreakChanceMin, st.winStreakRandomChanceMinPercent);
      setInputValueUnlessFocused(dom.winStreakChanceMax, st.winStreakRandomChanceMaxPercent);
      setInputValueUnlessFocused(dom.lossStreakChanceMin, st.lossStreakRandomChanceMinPercent);
      setInputValueUnlessFocused(dom.lossStreakChanceMax, st.lossStreakRandomChanceMaxPercent);
      if (dom.chkRandomizeCategoriesOnMatch) dom.chkRandomizeCategoriesOnMatch.checked = Boolean(st.randomizeCategoriesOnMatch);
      if (dom.chkRandomizeDifficultiesOnMatch) dom.chkRandomizeDifficultiesOnMatch.checked = Boolean(st.randomizeDifficultiesOnMatch);
      syncAnswerRefusalControls();
      syncSpecialSettingsControls();
      syncMathSettingsControls();
      syncRiskSettingsControls();
      syncHiddenPredictionControls();
      syncTopicSelectionControls();
      syncSecretAssignmentControls();
      validateSetupState();
    }

    function isIntegerInRange(raw, min, max) {
      const text = String(raw == null ? "" : raw).trim();
      if (!/^\d+$/.test(text)) return false;
      const value = Number(text);
      return Number.isInteger(value) && value >= min && value <= max;
    }

    function validateSetupState() {
      const st = settings.state;
      const selected = st.enabledCategories || [];
      const difficulty = Array.isArray(st.difficulty)
        ? st.difficulty
        : (st.difficulty === "all" ? ["easy", "medium", "hard", "multiple", "sequence"] : [st.difficulty]);
      const sequenceVariants = Array.isArray(st.sequenceVariants) ? st.sequenceVariants : [];
      const hasDifficulty = difficulty.some(function (level) {
        return ["easy", "medium", "hard", "multiple"].indexOf(level) !== -1 || (level === "sequence" && sequenceVariants.length > 0);
      });
      const available = questions.getAvailableCount(selected, difficulty, true, sequenceVariants);
      const scoreMode = st.durationMode === "score";
      const roundsMode = st.durationMode === "rounds";
      const timeMode = st.durationMode === "time";
      const modeSelected = scoreMode || roundsMode || timeMode;
      const durationInput = scoreMode ? dom.targetScoreInput : roundsMode ? dom.roundsCustomInput : null;
      const durationValid = timeMode
        ? (st.timeLimitMode === "fixed"
          ? isIntegerInRange(dom.timeLimitFixedInput && dom.timeLimitFixedInput.value, 1, 3600)
          : st.timeLimitMode === "random" && isIntegerInRange(dom.timeLimitMinInput && dom.timeLimitMinInput.value, 1, 3600) &&
            isIntegerInRange(dom.timeLimitMaxInput && dom.timeLimitMaxInput.value, 1, 3600) &&
            Number(dom.timeLimitMinInput.value) <= Number(dom.timeLimitMaxInput.value)) &&
          isIntegerInRange(dom.timeBankSecondsPerPointInput && dom.timeBankSecondsPerPointInput.value, 1, 600)
        : modeSelected && isIntegerInRange(durationInput && durationInput.value, 1, 999);
      const difficultyTimersValid =
        isIntegerInRange(dom.easyDurationInput && dom.easyDurationInput.value, 1, 180) &&
        isIntegerInRange(dom.mediumDurationInput && dom.mediumDurationInput.value, 1, 180) &&
        isIntegerInRange(dom.hardDurationInput && dom.hardDurationInput.value, 1, 180) &&
        isIntegerInRange(dom.multipleDurationInput && dom.multipleDurationInput.value, 1, 180) &&
        isIntegerInRange(dom.sequenceDurationInput && dom.sequenceDurationInput.value, 1, 180);
      const configuredSeriesMode = seriesState && seriesState.enabled && !seriesState.isComplete ? "series" : st.competitionMode;
      const seriesGamesValue = seriesState && seriesState.enabled && !seriesState.isComplete
        ? Number(seriesState.totalGames)
        : Number(dom.seriesGamesInput ? dom.seriesGamesInput.value : st.seriesGames);
      const seriesValid = configuredSeriesMode !== "series" || (Number.isInteger(seriesGamesValue) && seriesGamesValue >= 2 && seriesGamesValue <= 20);
      const roundsValue = durationInput ? Number(durationInput.value) : Number(st.rounds);
      const enoughQuestions = scoreMode || timeMode ? available > 0 : (roundsMode && available >= roundsValue);

      const currentValue = function (input, key) { return input ? input.value : st[key]; };
      const specialFrequencyValid = st.specialFrequencyMode === "fixed"
        ? isIntegerInRange(currentValue(dom.specialFrequencyFixedInterval, "specialFixedInterval"), 1, 999)
        : st.specialFrequencyMode === "random" && isIntegerInRange(currentValue(dom.specialIntervalMin, "specialRandomChanceMinPercent"), 0, 100) &&
          isIntegerInRange(currentValue(dom.specialIntervalMax, "specialRandomChanceMaxPercent"), 0, 100) &&
          Number(currentValue(dom.specialIntervalMin, "specialRandomChanceMinPercent")) <= Number(currentValue(dom.specialIntervalMax, "specialRandomChanceMaxPercent"));
      const specialTimeValid = st.specialTimeMode === "fixed"
        ? isIntegerInRange(currentValue(dom.specialFixedTime, "specialFixedDurationSec"), 1, 180)
        : st.specialTimeMode === "random" && isIntegerInRange(currentValue(dom.specialTimeMin, "specialTimeMinSec"), 1, 180) &&
          isIntegerInRange(currentValue(dom.specialTimeMax, "specialTimeMaxSec"), 1, 180) &&
          Number(currentValue(dom.specialTimeMin, "specialTimeMinSec")) <= Number(currentValue(dom.specialTimeMax, "specialTimeMaxSec"));
      const specialDifficultyValid = Array.isArray(st.specialDifficulty) && st.specialDifficulty.length > 0;
      const specialCategoriesValid = st.specialCategoryMode !== "custom" || (Array.isArray(st.specialCategories) && st.specialCategories.length > 0);
      const specialValid = !st.specialQuestionsEnabled || (specialFrequencyValid && specialTimeValid && specialDifficultyValid && specialCategoriesValid);
      const riskFrequencyValid = st.riskFrequencyMode === "fixed"
        ? isIntegerInRange(currentValue(dom.riskFrequencyInput, "riskFrequency"), 1, 999)
        : st.riskFrequencyMode === "random" && isIntegerInRange(currentValue(dom.riskChanceMin, "riskRandomChanceMinPercent"), 0, 100) &&
          isIntegerInRange(currentValue(dom.riskChanceMax, "riskRandomChanceMaxPercent"), 0, 100) &&
          Number(currentValue(dom.riskChanceMin, "riskRandomChanceMinPercent")) <= Number(currentValue(dom.riskChanceMax, "riskRandomChanceMaxPercent"));
      const riskChoiceTimeValid = st.riskChoiceTimeMode === "fixed"
        ? isIntegerInRange(currentValue(dom.riskChoiceFixedTime, "riskChoiceDurationSec"), 1, 180)
        : st.riskChoiceTimeMode === "random" && isIntegerInRange(currentValue(dom.riskChoiceTimeMin, "riskChoiceTimeMinSec"), 1, 180) &&
          isIntegerInRange(currentValue(dom.riskChoiceTimeMax, "riskChoiceTimeMaxSec"), 1, 180) &&
          Number(currentValue(dom.riskChoiceTimeMin, "riskChoiceTimeMinSec")) <= Number(currentValue(dom.riskChoiceTimeMax, "riskChoiceTimeMaxSec"));
      const riskValid = !st.riskEnabled || (riskFrequencyValid && riskChoiceTimeValid);
      const hiddenPredictionFrequencyValid = st.hiddenPredictionFrequencyMode === "fixed"
        ? isIntegerInRange(currentValue(dom.hiddenPredictionFixedInterval, "hiddenPredictionFixedInterval"), 1, 999)
        : st.hiddenPredictionFrequencyMode === "random" && isIntegerInRange(currentValue(dom.hiddenPredictionIntervalMin, "hiddenPredictionRandomChanceMinPercent"), 0, 100) &&
          isIntegerInRange(currentValue(dom.hiddenPredictionIntervalMax, "hiddenPredictionRandomChanceMaxPercent"), 0, 100) &&
          Number(currentValue(dom.hiddenPredictionIntervalMin, "hiddenPredictionRandomChanceMinPercent")) <= Number(currentValue(dom.hiddenPredictionIntervalMax, "hiddenPredictionRandomChanceMaxPercent"));
      const hiddenPredictionTimeValid = st.hiddenPredictionTimeMode === "fixed"
        ? isIntegerInRange(currentValue(dom.hiddenPredictionDuration, "hiddenPredictionDurationSec"), 1, 180)
        : st.hiddenPredictionTimeMode === "random" && isIntegerInRange(currentValue(dom.hiddenPredictionTimeMin, "hiddenPredictionTimeMinSec"), 1, 180) &&
          isIntegerInRange(currentValue(dom.hiddenPredictionTimeMax, "hiddenPredictionTimeMaxSec"), 1, 180) &&
          Number(currentValue(dom.hiddenPredictionTimeMin, "hiddenPredictionTimeMinSec")) <= Number(currentValue(dom.hiddenPredictionTimeMax, "hiddenPredictionTimeMaxSec"));
      const hiddenPredictionValid = !st.hiddenPredictionEnabled || (hiddenPredictionFrequencyValid && hiddenPredictionTimeValid);
      const skipFrequencyValid = st.answerOrRefusalFrequencyMode === "fixed"
        ? isIntegerInRange(currentValue(dom.answerOrRefusalFrequencyFixed, "answerOrRefusalFixedInterval"), 1, 999)
        : st.answerOrRefusalFrequencyMode === "random" && isIntegerInRange(currentValue(dom.answerOrRefusalFrequencyMin, "answerOrRefusalRandomChanceMinPercent"), 0, 100) &&
          isIntegerInRange(currentValue(dom.answerOrRefusalFrequencyMax, "answerOrRefusalRandomChanceMaxPercent"), 0, 100) &&
          Number(currentValue(dom.answerOrRefusalFrequencyMin, "answerOrRefusalRandomChanceMinPercent")) <= Number(currentValue(dom.answerOrRefusalFrequencyMax, "answerOrRefusalRandomChanceMaxPercent"));
      const skipValid = !st.answerOrRefusalEnabled || skipFrequencyValid;
      const winStreakChanceValid = isIntegerInRange(currentValue(dom.winStreakChanceMin, "winStreakRandomChanceMinPercent"), 0, 100) &&
        isIntegerInRange(currentValue(dom.winStreakChanceMax, "winStreakRandomChanceMaxPercent"), 0, 100) &&
        Number(currentValue(dom.winStreakChanceMin, "winStreakRandomChanceMinPercent")) <= Number(currentValue(dom.winStreakChanceMax, "winStreakRandomChanceMaxPercent"));
      const lossStreakChanceValid = isIntegerInRange(currentValue(dom.lossStreakChanceMin, "lossStreakRandomChanceMinPercent"), 0, 100) &&
        isIntegerInRange(currentValue(dom.lossStreakChanceMax, "lossStreakRandomChanceMaxPercent"), 0, 100) &&
        Number(currentValue(dom.lossStreakChanceMin, "lossStreakRandomChanceMinPercent")) <= Number(currentValue(dom.lossStreakChanceMax, "lossStreakRandomChanceMaxPercent"));
      const streakChanceValid = winStreakChanceValid && lossStreakChanceValid;
      const secretChanceValid = isIntegerInRange(currentValue(dom.secretAssignmentsChanceMin, "secretAssignmentsRandomChanceMinPercent"), 0, 100) &&
        isIntegerInRange(currentValue(dom.secretAssignmentsChanceMax, "secretAssignmentsRandomChanceMaxPercent"), 0, 100) &&
        Number(currentValue(dom.secretAssignmentsChanceMin, "secretAssignmentsRandomChanceMinPercent")) <= Number(currentValue(dom.secretAssignmentsChanceMax, "secretAssignmentsRandomChanceMaxPercent"));
      const secretOptionsValid = st.secretAssignmentsOptionsMode === "random"
        ? isIntegerInRange(currentValue(dom.secretAssignmentsOptionsMin, "secretAssignmentsOptionsMin"), 1, 5) &&
          isIntegerInRange(currentValue(dom.secretAssignmentsOptionsMax, "secretAssignmentsOptionsMax"), 1, 5) &&
          Number(currentValue(dom.secretAssignmentsOptionsMin, "secretAssignmentsOptionsMin")) <= Number(currentValue(dom.secretAssignmentsOptionsMax, "secretAssignmentsOptionsMax"))
        : st.secretAssignmentsOptionsMode === "fixed" && isIntegerInRange(currentValue(dom.secretAssignmentsOptionsCount, "secretAssignmentsOptionsCount"), 1, 5);
      const secretTimeValid = st.secretAssignmentsTimeMode === "fixed"
        ? isIntegerInRange(currentValue(dom.secretAssignmentsDuration, "secretAssignmentsDurationSec"), 1, 180)
        : st.secretAssignmentsTimeMode === "random" && isIntegerInRange(currentValue(dom.secretAssignmentsTimeMin, "secretAssignmentsTimeMinSec"), 1, 180) &&
          isIntegerInRange(currentValue(dom.secretAssignmentsTimeMax, "secretAssignmentsTimeMaxSec"), 1, 180) &&
          Number(currentValue(dom.secretAssignmentsTimeMin, "secretAssignmentsTimeMinSec")) <= Number(currentValue(dom.secretAssignmentsTimeMax, "secretAssignmentsTimeMaxSec"));
      const secretAssignmentsValid = !st.secretAssignmentsEnabled || (secretOptionsValid &&
        (!st.secretAssignmentsRandomChanceEnabled || secretChanceValid) &&
        (!st.secretAssignmentsTimerEnabled || secretTimeValid));
      const topicSelectionFrequencyValid = st.topicSelectionFrequencyMode === "fixed"
        ? isIntegerInRange(currentValue(dom.topicSelectionFixedInterval, "topicSelectionFixedInterval"), 1, 999)
        : st.topicSelectionFrequencyMode === "random" && isIntegerInRange(currentValue(dom.topicSelectionIntervalMin, "topicSelectionRandomChanceMinPercent"), 0, 100) &&
          isIntegerInRange(currentValue(dom.topicSelectionIntervalMax, "topicSelectionRandomChanceMaxPercent"), 0, 100) &&
          Number(currentValue(dom.topicSelectionIntervalMin, "topicSelectionRandomChanceMinPercent")) <= Number(currentValue(dom.topicSelectionIntervalMax, "topicSelectionRandomChanceMaxPercent"));
      const topicSelectionValid = !st.topicSelectionEnabled || topicSelectionFrequencyValid;
      const mathFrequencyValid = st.mathFrequencyMode === "fixed"
        ? isIntegerInRange(currentValue(dom.mathFixedInterval, "mathFixedInterval"), 1, 999)
        : st.mathFrequencyMode === "random" && isIntegerInRange(currentValue(dom.mathIntervalMin, "mathRandomChanceMinPercent"), 0, 100) &&
          isIntegerInRange(currentValue(dom.mathIntervalMax, "mathRandomChanceMaxPercent"), 0, 100) &&
          Number(currentValue(dom.mathIntervalMin, "mathRandomChanceMinPercent")) <= Number(currentValue(dom.mathIntervalMax, "mathRandomChanceMaxPercent"));
      const mathTypesValid = Array.isArray(st.mathTypes) && st.mathTypes.some(function (type) { return type === "examples" || type === "equations"; });
      const mathLevelsValid = [st.mathExampleDifficulty, st.mathEquationDifficulty].every(function (level) { return ["easy", "medium", "hard"].indexOf(level) !== -1; });
      const mathTimersValid = isIntegerInRange(currentValue(dom.mathExampleDuration, "mathExampleDurationSec"), 1, 180) &&
        isIntegerInRange(currentValue(dom.mathEquationDuration, "mathEquationDurationSec"), 1, 180);
      const mathValid = !st.mathQuestionsEnabled || (mathFrequencyValid && mathTypesValid && mathLevelsValid && mathTimersValid);
      let requiredNormalQuestions = roundsValue;
      if (roundsMode && (st.specialQuestionsEnabled || st.mathQuestionsEnabled) && Number.isInteger(roundsValue) && roundsValue > 0) {
        const specialSourceCategories = st.specialCategoryMode === "custom" && Array.isArray(st.specialCategories)
          ? st.specialCategories : selected;
        const specialPoolAvailable = st.specialQuestionsEnabled
          ? questions.getAvailableCount(specialSourceCategories, st.specialDifficulty || ["hard"], true, sequenceVariants) : 0;
        const hasRandomFrequency = (st.specialQuestionsEnabled && st.specialFrequencyMode === "random") ||
          (st.mathQuestionsEnabled && st.mathFrequencyMode === "random");
        if (hasRandomFrequency) {
          const chance = function (minKey, maxKey) {
            return (Number(currentValue(null, minKey)) + Number(currentValue(null, maxKey))) / 200;
          };
          const estimatedSpecialCount = st.specialQuestionsEnabled && specialPoolAvailable > 0
            ? Math.min(specialPoolAvailable, st.specialFrequencyMode === "random"
              ? Math.floor(roundsValue * chance("specialRandomChanceMinPercent", "specialRandomChanceMaxPercent") /
                (1 + chance("specialRandomChanceMinPercent", "specialRandomChanceMaxPercent")))
              : Math.floor(roundsValue / (Number(st.specialFixedInterval) + 1))) : 0;
          const normalSlots = Math.max(0, roundsValue - estimatedSpecialCount);
          const mathChance = st.mathQuestionsEnabled
            ? (st.mathFrequencyMode === "random" ? chance("mathRandomChanceMinPercent", "mathRandomChanceMaxPercent") : 1 / (Number(st.mathFixedInterval) + 1)) : 0;
          const estimatedMathCount = st.mathQuestionsEnabled ? Math.min(normalSlots, Math.floor(normalSlots * mathChance)) : 0;
          requiredNormalQuestions = Math.max(0, roundsValue - estimatedSpecialCount - estimatedMathCount);
        } else {
          const specialInterval = Number(currentValue(dom.specialFrequencyFixedInterval, "specialFixedInterval"));
          const mathInterval = Number(currentValue(dom.mathFixedInterval, "mathFixedInterval"));
          let slotsLeft = roundsValue;
          let ordinarySinceSpecial = 0;
          let roundsSinceMath = 0;
          let estimatedSpecialCount = 0;
          let estimatedMathCount = 0;
          while (slotsLeft > 0) {
            if (st.specialQuestionsEnabled && specialPoolAvailable > estimatedSpecialCount && ordinarySinceSpecial >= Math.max(1, specialInterval || 1)) {
              estimatedSpecialCount += 1;
              slotsLeft -= 1;
              ordinarySinceSpecial = 0;
              roundsSinceMath += 1;
            } else if (st.mathQuestionsEnabled && roundsSinceMath >= Math.max(1, mathInterval || 1)) {
              estimatedMathCount += 1;
              slotsLeft -= 1;
              roundsSinceMath = 0;
              ordinarySinceSpecial += 1;
            } else {
              slotsLeft -= 1;
              ordinarySinceSpecial += 1;
              roundsSinceMath += 1;
            }
          }
          requiredNormalQuestions = Math.max(0, roundsValue - estimatedSpecialCount - estimatedMathCount);
        }
      }
      const enoughQuestionPool = scoreMode || timeMode ? available > 0 : (roundsMode && available >= requiredNormalQuestions);
      const enough = selected.length > 0 && hasDifficulty && modeSelected && durationValid && difficultyTimersValid && enoughQuestionPool && specialValid && riskValid && hiddenPredictionValid && skipValid && topicSelectionValid && mathValid && seriesValid && streakChanceValid && secretAssignmentsValid;

      if (dom.setupWarningMsg) {
        dom.setupWarningMsg.style.display = enough ? "none" : "block";
        if (!modeSelected) {
          dom.setupWarningMsg.textContent = "Выберите способ определения продолжительности матча.";
        } else if (!durationValid) {
          dom.setupWarningMsg.textContent = timeMode
            ? "Проверьте время на игрока (1–3600 секунд), диапазон и соотношение секунд к одному очку (1–600)."
            : scoreMode ? "Укажите целое количество очков от 1 до 999." : "Укажите целое количество раундов от 1 до 999.";
        } else if (!seriesValid) {
          dom.setupWarningMsg.textContent = "Укажите количество игр в серии от 2 до 20.";
        } else if (!difficultyTimersValid) {
          dom.setupWarningMsg.textContent = "Проверьте индивидуальные таймеры всех шести сложностей (1–180 секунд).";
        } else if (!selected.length) {
          dom.setupWarningMsg.textContent = "Выберите хотя бы одну область знаний.";
        } else if (!hasDifficulty) {
          dom.setupWarningMsg.textContent = difficulty.indexOf("sequence") !== -1
            ? "Выберите хотя бы один уровень сложности и хотя бы одну длину последовательности (2, 3 или 4)."
            : "Выберите хотя бы один уровень сложности.";
        } else if (!enoughQuestions) {
          dom.setupWarningMsg.textContent = (scoreMode || timeMode)
            ? "В выбранных областях знаний нет доступных вопросов."
            : "В доступном пуле " + available + " обычных вопросов, а с учётом контрольных и математических раундов требуется " + requiredNormalQuestions + ". Уменьшите число раундов или выберите больше областей/уровней сложности.";
        } else if (!specialFrequencyValid && st.specialQuestionsEnabled) {
          dom.setupWarningMsg.textContent = "Проверьте частоту контрольных вопросов: фиксированный интервал 1–999 или диапазон шанса 0–100%.";
        } else if (!specialTimeValid && st.specialQuestionsEnabled) {
          dom.setupWarningMsg.textContent = "Выберите время контрольного вопроса и проверьте его значение или диапазон (1–180 секунд).";
        } else if (!specialDifficultyValid && st.specialQuestionsEnabled) {
          dom.setupWarningMsg.textContent = "Для контрольных вопросов выберите хотя бы одну допустимую сложность.";
        } else if (!specialCategoriesValid && st.specialQuestionsEnabled) {
          dom.setupWarningMsg.textContent = "Для контрольных вопросов выберите хотя бы одну область знаний или вернитесь к категориям обычной игры.";
        } else if (!riskValid && st.riskEnabled) {
          dom.setupWarningMsg.textContent = "Проверьте частоту «Права на риск» (фиксированный интервал или диапазон шанса 0–100%) и время выбора (1–180 секунд).";
        } else if (!hiddenPredictionValid && st.hiddenPredictionEnabled) {
          dom.setupWarningMsg.textContent = "Проверьте частоту и время «Скрытого прогноза»: интервал/шанс 0–100% и время 1–180 секунд.";
        } else if (!topicSelectionValid && st.topicSelectionEnabled) {
          dom.setupWarningMsg.textContent = "Проверьте частоту выбора области и сложности: фиксированный интервал 1–999 или диапазон шанса 0–100%.";
        } else if (!streakChanceValid) {
          dom.setupWarningMsg.textContent = "Проверьте отдельные диапазоны шанса серий побед и поражений (0–100%).";
        } else if (!secretAssignmentsValid && st.secretAssignmentsEnabled) {
          dom.setupWarningMsg.textContent = "Проверьте количество доступных секретных заданий (1–5), диапазон вероятности (0–100%) и таймер выбора (1–180 секунд).";
        } else if (!mathValid && st.mathQuestionsEnabled) {
          dom.setupWarningMsg.textContent = "Проверьте настройки математических раундов: частоту (интервал или диапазон шанса 0–100%), тип задания, уровни и таймеры (1–180 секунд).";
        }
      }
      if (dom.categorySelectionSummary) {
        const totalCategories = global.QuestionCategoryRegistry.getAll().length;
        const englishUI = Boolean(global.GameI18n && global.GameI18n.getLanguage() === "en");
        const modeLabel = englishUI
          ? (selected.length === totalCategories ? "All categories selected" : selected.length + " of " + totalCategories + " categories selected")
          : (selected.length === totalCategories ? "Все области выбраны" : selected.length + " из " + totalCategories + " областей выбрано");
        dom.categorySelectionSummary.textContent = englishUI
          ? modeLabel + " · " + available + " questions available"
          : modeLabel + " · доступно " + available + " вопросов";
      }
      if (dom.setupWarningMsg && dom.setupWarningMsg.textContent) {
        dom.setupWarningMsg.textContent = localizeUiText(dom.setupWarningMsg.textContent);
      }
      if (dom.btnLaunchMatch) dom.btnLaunchMatch.disabled = !enough;
      return enough;
    }

    function commitIntegerField(input, settingKey, min, max) {
      if (!input) return;
      const maxDigits = Number(input.maxLength) > 0 ? Number(input.maxLength) : 3;
      const cleaned = String(input.value || "").replace(/\D/g, "").slice(0, maxDigits);
      input.value = cleaned;
      if (input.hasAttribute("role") && input.getAttribute("role") === "spinbutton") {
        if (isIntegerInRange(cleaned, min, max)) input.setAttribute("aria-valuenow", cleaned);
        else input.removeAttribute("aria-valuenow");
      }
      if (isIntegerInRange(cleaned, min, max)) {
        const patch = {};
        patch[settingKey] = Number(cleaned);
        settings.update(patch);
      }
      validateSetupState();
    }

    function finalizeIntegerField(input, settingKey, min, max) {
      if (!input) return;
      const maxDigits = Number(input.maxLength) > 0 ? Number(input.maxLength) : 3;
      const cleaned = String(input.value || "").replace(/\D/g, "").slice(0, maxDigits);
      if (!isIntegerInRange(cleaned, min, max)) {
        input.value = String(settings.state[settingKey]);
        if (input.hasAttribute("role")) input.setAttribute("aria-valuenow", input.value);
      } else {
        input.value = String(Number(cleaned));
        if (input.hasAttribute("role")) input.setAttribute("aria-valuenow", input.value);
        const patch = {};
        patch[settingKey] = Number(cleaned);
        settings.update(patch);
      }
      validateSetupState();
    }

    function stepIntegerField(inputId, settingKey, min, max, step) {
      const input = document.getElementById(inputId);
      if (!input) return;
      const current = isIntegerInRange(input.value, min, max) ? Number(input.value) : Number(settings.state[settingKey]);
      const next = Math.max(min, Math.min(max, current + step));
      input.value = String(next);
      if (input.hasAttribute("role")) input.setAttribute("aria-valuenow", input.value);
      const patch = {};
      patch[settingKey] = next;
      settings.update(patch);
      validateSetupState();
    }

    // Общий рендерер необязательных материалов вопроса/ответа. Все текстовые данные
    // вставляются через textContent, а изображения загружаются из локальных путей.
    function createMediaContent(media, altText) {
      if (!media || typeof media !== "object") return null;
      if (media.type === "flag" && media.countryId) {
        return global.GeoFlags.createFlagImageElement(media.countryId, altText || "Флаг");
      }
      if (["image", "diagram", "illustration", "svg"].indexOf(media.type) !== -1 && media.src) {
        const src = String(media.src).trim();
        if (!src || /^[a-z][a-z0-9+.-]*:/i.test(src) || src.indexOf("//") === 0 || src.split("/").indexOf("..") !== -1) return null;
        const img = document.createElement("img");
        img.src = src;
        img.alt = altText || media.alt || "Иллюстрация к вопросу";
        img.loading = "lazy";
        return img;
      }
      if (media.type === "formula") {
        const formula = document.createElement("div");
        formula.className = "media-formula";
        formula.textContent = String(media.content || media.formula || "");
        return formula.textContent ? formula : null;
      }
      if (media.type === "table" && Array.isArray(media.headers) && Array.isArray(media.rows)) {
        const wrapper = document.createElement("div");
        wrapper.className = "media-table-wrap";
        const table = document.createElement("table");
        table.className = "media-table";
        const head = document.createElement("thead");
        const headRow = document.createElement("tr");
        media.headers.forEach(function (value) {
          const th = document.createElement("th");
          th.textContent = String(value);
          headRow.appendChild(th);
        });
        head.appendChild(headRow);
        table.appendChild(head);
        const body = document.createElement("tbody");
        media.rows.forEach(function (row) {
          const tr = document.createElement("tr");
          (Array.isArray(row) ? row : []).forEach(function (value) {
            const td = document.createElement("td");
            td.textContent = String(value);
            tr.appendChild(td);
          });
          body.appendChild(tr);
        });
        table.appendChild(body);
        wrapper.appendChild(table);
        return wrapper;
      }
      return null;
    }

    // ==================== ЭКРАН ИГРОВОГО РАУНДА ====================
    function updateStreakIndicators(p1Streak, p2Streak, p1LossStreak, p2LossStreak, matchState) {
      const winEnabled = !matchState || matchState.winStreakEnabled !== false;
      const lossEnabled = Boolean(matchState && matchState.lossStreakEnabled !== false);
      [[dom.hudP1Streak, p1Streak], [dom.hudP2Streak, p2Streak]].forEach(function (item) {
        const el = item[0], length = Number(item[1]) || 0;
        if (!el) return;
        el.hidden = !winEnabled;
        if (length >= 3) el.textContent = "Серия побед: " + length + " · +" + global.GeoScoring.formatScore(global.GeoScoring.getStreakBonus(length));
        else el.textContent = length > 0 ? "Серия побед: " + length : "Серия побед: 0";
      });
      [[dom.hudP1LossStreak, p1LossStreak], [dom.hudP2LossStreak, p2LossStreak]].forEach(function (item) {
        const el = item[0], length = Number(item[1]) || 0;
        if (!el) return;
        el.hidden = !lossEnabled;
        el.textContent = "Серия поражений: " + length;
      });
    }

    function renderSpecialRoundIntro() {
      if (dom.specialRoundToast) dom.specialRoundToast.hidden = true;
    }

    let specialToastTimeout = null;
    function showSpecialRoundToast(message) {
      if (!dom.specialRoundToast) return;
      dom.specialRoundToast.textContent = message;
      dom.specialRoundToast.hidden = false;
      if (specialToastTimeout !== null) clearTimeout(specialToastTimeout);
      specialToastTimeout = setTimeout(function () {
        if (dom.specialRoundToast) dom.specialRoundToast.hidden = true;
        specialToastTimeout = null;
      }, 4200);
    }

    function setCenterTimerVisible(visible) {
      const show = Boolean(visible);
      if (dom.timerNumeric) dom.timerNumeric.hidden = !show;
      if (dom.timerBarTrack) dom.timerBarTrack.hidden = !show;
    }

    function renderSecretAssignmentSelection(matchState, roundState) {
      const assignments = matchState && matchState.secretAssignments;
      if (!assignments || !assignments.enabled || !dom.secretAssignmentList) {
        controls.setSecretAssignmentActive(false);
        return;
      }
      controls.setRoundInputActive(false);
      controls.setTopicSelectionActive(false);
      const activePlayer = Number(assignments.activePlayer) === 2 ? 2 : 1;
      const botTurn = Boolean(game.matchState.botMode && activePlayer === 2);
      const hideBotSelection = Boolean(botTurn && game.matchState.botConfig && game.matchState.botConfig.hideSecretAssignment);
      const localSide = networkMode ? network.localSide : null;
      const canControl = !botTurn && (!networkMode || activePlayer === localSide);
      const pendingOwnConfirm = Boolean(guestPendingAction && guestPendingAction.type === "MISSION_CONFIRM");
      const actionable = canControl && !pendingOwnConfirm && game.matchState.active;
      const options = Array.isArray(assignments.options) ? assignments.options : [];
      const showList = options.length > 0 && !hideBotSelection && (!networkMode || canControl || Boolean(assignments.showTasksToOpponent));
      const showOpponentSelection = Boolean(networkMode && !canControl && assignments.showSelectionToOpponent && assignments.selectedIds);
      const opponentKey = network.localSide === 1 ? "p2" : "p1";
      const visibleSelectedId = showOpponentSelection && networkMode ? assignments.selectedIds[opponentKey] : null;
      if (dom.secretAssignmentTimer) {
        dom.secretAssignmentTimer.hidden = !Boolean(assignments.timerEnabled);
        if (dom.secretAssignmentTimerText && assignments.timerEnabled) {
          const timeValue = Number(assignments.activeTurnDurationSec || (roundState && roundState.durationSec)) || 0;
          dom.secretAssignmentTimerText.textContent = timeValue.toFixed(1).replace(".", ",") + " с";
        }
        if (dom.secretAssignmentTimerFill) dom.secretAssignmentTimerFill.style.width = "100%";
      }

      if (dom.secretAssignmentKicker) {
        dom.secretAssignmentKicker.textContent = "ЛИЧНАЯ ЦЕЛЬ · " + (networkMode ? "СЕТЕВАЯ ДУЭЛЬ" : (game.matchState.soloMode ? "ОДИНОЧНАЯ ИГРА" : "ПОДГОТОВКА К ИГРЕ"));
      }
      if (dom.secretAssignmentTitle) {
        dom.secretAssignmentTitle.textContent = actionable ? "Выберите секретное задание" : "Выбор секретного задания";
      }
      if (dom.secretAssignmentInstruction) {
        const countLabel = options.length === 1 ? "одного варианта" : options.length + " вариантов";
        dom.secretAssignmentInstruction.textContent = actionable
          ? (game.matchState.soloMode ? "Выберите одну личную цель из " + countLabel + ". Задание будет действовать до конца этой игры." : "Игрок " + activePlayer + " выбирает одну цель из " + countLabel + ". Задание будет действовать до конца этой игры.")
          : (botTurn ? "Компьютер выбирает личную цель." : ("Сейчас секретное задание выбирает " + (networkMode ? "соперник" : (game.matchState.soloMode ? "вы" : "Игрок " + activePlayer)) + "."));
      }
      if (dom.secretAssignmentList) {
        dom.secretAssignmentList.replaceChildren();
        dom.secretAssignmentList.hidden = !showList;
        dom.secretAssignmentList.style.setProperty("--secret-assignment-option-count", String(Math.max(1, options.length)));
        if (showList) {
          options.forEach(function (option, index) {
            const button = document.createElement("button");
            button.type = "button";
            button.className = "secret-assignment-option";
            button.setAttribute("role", "option");
            const isCursor = (actionable || (botTurn && !hideBotSelection)) && index === (Number(assignments.cursorIndex) || 0);
            const isOpponentSelected = Boolean(visibleSelectedId && option.id === visibleSelectedId);
            button.setAttribute("aria-selected", isCursor || isOpponentSelected ? "true" : "false");
            button.disabled = !actionable;
            const number = document.createElement("span");
            number.className = "secret-assignment-option-number";
            number.textContent = String(index + 1).padStart(2, "0");
            const content = document.createElement("span");
            content.className = "secret-assignment-option-content";
            const title = document.createElement("strong");
            title.className = "secret-assignment-option-title";
            title.textContent = String(option.title || "Задание " + (index + 1));
            const description = document.createElement("small");
            description.className = "secret-assignment-option-description";
            description.textContent = String(option.description || "Выполните дополнительную цель до окончания игры.");
            button.title = title.textContent + ". " + description.textContent;
            content.appendChild(title);
            content.appendChild(description);
            const marker = document.createElement("span");
            marker.className = "secret-assignment-option-marker";
            marker.textContent = isOpponentSelected ? "ВЫБРАНО" : (isCursor ? "●" : "○");
            button.appendChild(number);
            button.appendChild(content);
            button.appendChild(marker);
            button.addEventListener("click", function () {
              if (!actionable || !controls.onSecretAssignmentMove) return;
              const current = Number(assignments.cursorIndex) || 0;
              if (index !== current) controls.onSecretAssignmentMove(activePlayer, index - current);
            });
            dom.secretAssignmentList.appendChild(button);
          });
        }
      }
      if (dom.secretAssignmentWaiting) {
        dom.secretAssignmentWaiting.hidden = showList;
      }
      if (!showList) {
        if (dom.secretAssignmentWaitingTitle) {
          dom.secretAssignmentWaitingTitle.textContent = botTurn ? "Компьютер выбирает секретное задание" : (networkMode
            ? "Соперник выбирает секретное задание"
            : (game.matchState.soloMode ? "Вы выбираете секретное задание" : "Игрок " + activePlayer + " выбирает секретное задание"));
        }
        if (dom.secretAssignmentWaitingDetail) {
          dom.secretAssignmentWaitingDetail.textContent = botTurn
            ? (hideBotSelection ? "Промежуточный выбор компьютера скрыт." : "Компьютер просматривает доступные цели и подтвердит одну из них.")
            : (networkMode
              ? "Список вариантов и содержание выбора скрыты настройками комнаты. Игра начнётся автоматически после подтверждения."
              : "Ожидайте, пока игрок подтвердит один из вариантов.");
        }
      } else if (dom.secretAssignmentWaitingTitle && !actionable) {
        dom.secretAssignmentWaitingTitle.textContent = "Соперник выбирает один из вариантов";
        if (dom.secretAssignmentWaitingDetail) {
          dom.secretAssignmentWaitingDetail.textContent = assignments.showSelectionToOpponent && visibleSelectedId
            ? "Выбор соперника показан пометкой «Выбрано»."
            : "Варианты доступны для просмотра, но выбор соперника скрыт.";
        }
      }
      if (dom.secretAssignmentWaiting) dom.secretAssignmentWaiting.hidden = showList;
      if (dom.secretAssignmentConfirm) {
        dom.secretAssignmentConfirm.hidden = !showList;
        dom.secretAssignmentConfirm.disabled = !actionable || options.length < 1;
      }
      if (dom.secretAssignmentKeyHint) {
        dom.secretAssignmentKeyHint.textContent = actionable
          ? getPlayerMoveConfirmHint(activePlayer, "выбор задания")
          : "Ожидаем подтверждения выбора соперником…";
      }
      controls.setSecretAssignmentActive(actionable, activePlayer);
      // Список полностью помещается в viewport, поэтому автоматическая прокрутка
      // к курсору не нужна и не должна сдвигать страницу или родительский экран.
      applyNetworkLocalSideView();
    }

    function renderSecretAssignmentHud(matchState) {
      const assignments = matchState && matchState.secretAssignments;
      [[1, dom.hudP1SecretAssignment, "p1"], [2, dom.hudP2SecretAssignment, "p2"]].forEach(function (item) {
        const playerNum = item[0], node = item[1], key = item[2];
        if (!node) return;
        node.textContent = "";
        node.hidden = true;
        // В локальной игре два человека смотрят на один экран, поэтому цели не
        // выводятся до финала. В онлайне своя цель видна всегда, чужая — только
        // если настройка явно разрешает раскрывать выбранный вариант.
        if (!networkMode || !assignments || !assignments.enabled) return;
        const isOwn = playerNum === network.localSide;
        if (!isOwn && !assignments.showSelectionToOpponent) return;
        const id = assignments.selectedIds && assignments.selectedIds[key];
        const task = Array.isArray(assignments.options) ? assignments.options.find(function (entry) { return entry.id === id; }) : null;
        if (!task) return;
        const progress = isOwn ? Number(assignments.progress && assignments.progress[key]) || 0 : null;
        node.textContent = isOwn
          ? (isEnglishUI() ? "Secret objective · " : "Секретная цель · ") + progress + "/" + task.target + " · " + localizeUiText(task.title)
          : (isEnglishUI() ? "Opponent's objective · " : "Цель соперника · ") + localizeUiText(task.title);
        node.hidden = false;
      });
    }

    function renderSecretAssignmentFinal(summary) {
      if (!dom.finalSecretAssignments) return;
      const available = Boolean(summary && summary.enabled);
      dom.finalSecretAssignments.hidden = !available;
      if (!available) return;
      const update = function (titleNode, progressNode, player) {
        if (titleNode) titleNode.textContent = player && player.title ? localizeUiText(player.title) : (isEnglishUI() ? "No objective selected" : "Задание не выбрано");
        if (progressNode) {
          const progress = Number(player && player.progress) || 0;
          const target = Number(player && player.target) || 0;
          const done = Boolean(player && player.completed);
          progressNode.textContent = isEnglishUI()
            ? "Progress: " + progress + " / " + target + (done ? " · completed" : " · incomplete")
            : "Прогресс: " + progress + " / " + target + (done ? " · выполнено" : " · не выполнено");
          progressNode.classList.toggle("is-complete", done);
        }
      };
      update(dom.finalSecretP1Title, dom.finalSecretP1Progress, summary.p1);
      const p2Card = dom.finalSecretAssignments.querySelector(".final-secret-assignment-card.p2-card");
      const isSolo = Boolean(summary.soloMode || (game && game.matchState && game.matchState.soloMode));
      if (p2Card) p2Card.hidden = isSolo;
      if (!isSolo) update(dom.finalSecretP2Title, dom.finalSecretP2Progress, summary.p2);
    }

    function renderTopicSelection(roundState) {
      controls.setSecretAssignmentActive(false);
      const selection = roundState && roundState.topicSelection;
      if (!selection || !dom.topicSelectionList) return;
      controls.setRoundInputActive(false);
      const activePlayer = Number(selection.activePlayer) === 2 ? 2 : 1;
      const isCategoryStep = selection.step === "category";
      const options = isCategoryStep ? selection.categories : selection.difficultyOptions;
      // Шаг выбора сложности использует вертикальный список. Число вариантов
      // задаёт высоту строк, чтобы один вариант не растягивался на весь экран.
      dom.topicSelectionList.classList.toggle("is-difficulty-step", !isCategoryStep);
      const topicOptionCount = Math.max(1, Array.isArray(options) ? options.length : 0);
      dom.topicSelectionList.style.setProperty("--topic-selection-option-count", String(topicOptionCount));
      const botTurn = Boolean(game.matchState.botMode && activePlayer === 2);
      const hideBotSelection = Boolean(botTurn && game.matchState.botConfig && game.matchState.botConfig.hideTopicSelection);
      const canControl = !botTurn && (!networkMode || activePlayer === network.localSide);
      const categoryName = (selection.categories || []).find(function (item) {
        return item.id === selection.selectedCategoryId;
      });
      const englishUI = Boolean(global.GameI18n && global.GameI18n.getLanguage() === "en");
      const displayedCategoryName = categoryName
        ? (englishUI && global.GameI18n ? global.GameI18n.t(categoryName.name) : categoryName.name)
        : (englishUI ? "selected category" : "выбранной области");
      const roundLabel = roundState.roundType === "special"
        ? (englishUI ? "CHALLENGE QUESTION" : "КОНТРОЛЬНЫЙ ВОПРОС")
        : (englishUI ? "STANDARD QUESTION" : "ОБЫЧНЫЙ ВОПРОС");
      if (dom.topicSelectionRoundType) dom.topicSelectionRoundType.textContent = roundLabel + (englishUI ? " · PRE-ROUND SELECTION" : " · ВЫБОР ПЕРЕД РАУНДОМ");
      if (dom.topicSelectionTitle) dom.topicSelectionTitle.textContent = isCategoryStep
        ? (englishUI ? "Category Selection" : "Выбор области знаний")
        : (englishUI ? "Difficulty Selection" : "Выбор сложности");
      if (dom.topicSelectionInstruction) {
        if (englishUI) {
          const chooser = botTurn ? "The CPU" : "Player " + activePlayer;
          if (game.matchState.soloMode) {
            dom.topicSelectionInstruction.textContent = selection.onlyCategory
              ? "You are choosing a knowledge category. Difficulty will be selected automatically."
              : (selection.onlyDifficulty
                ? "You are choosing the difficulty. The knowledge category will be selected automatically."
                : (isCategoryStep ? "You are choosing a knowledge category." : "You are choosing the difficulty for “" + displayedCategoryName + "”."));
          } else if (selection.onlyCategory) {
            dom.topicSelectionInstruction.textContent = chooser + " is choosing a knowledge category. Difficulty will be selected automatically.";
          } else if (selection.onlyDifficulty) {
            dom.topicSelectionInstruction.textContent = chooser + " is choosing the difficulty. The knowledge category will be selected automatically.";
          } else if (isCategoryStep) {
            dom.topicSelectionInstruction.textContent = chooser + " is choosing a knowledge category.";
          } else {
            const chooserText = selection.singleChooser ? "the same player" : "the other player";
            dom.topicSelectionInstruction.textContent = chooser + " (" + chooserText + ") is choosing the difficulty for “" + displayedCategoryName + "”.";
          }
        } else if (game.matchState.soloMode) {
          dom.topicSelectionInstruction.textContent = selection.onlyCategory
            ? "Вы выбираете область знаний. Сложность будет подобрана автоматически."
            : (selection.onlyDifficulty
              ? "Вы выбираете сложность. Область знаний будет подобрана автоматически."
              : (isCategoryStep ? "Вы выбираете область знаний." : "Вы выбираете сложность для области «" + displayedCategoryName + "»."));
        } else if (selection.onlyCategory) {
          dom.topicSelectionInstruction.textContent = (botTurn ? "Компьютер" : "Игрок " + activePlayer) + " выбирает область знаний. Сложность будет подобрана автоматически.";
        } else if (selection.onlyDifficulty) {
          dom.topicSelectionInstruction.textContent = (botTurn ? "Компьютер" : "Игрок " + activePlayer) + " выбирает сложность. Область знаний будет подобрана автоматически.";
        } else if (isCategoryStep) {
          dom.topicSelectionInstruction.textContent = (botTurn ? "Компьютер" : "Игрок " + activePlayer) + " выбирает область знаний.";
        } else {
          const chooserText = selection.singleChooser ? "тот же игрок" : "другой игрок";
          dom.topicSelectionInstruction.textContent = (botTurn ? "Компьютер" : "Игрок " + activePlayer) + " (" + chooserText + ") выбирает сложность для области «" + displayedCategoryName + "».";
        }
      }
      if (dom.topicSelectionProgressCategory) {
        dom.topicSelectionProgressCategory.hidden = Boolean(selection.onlyDifficulty);
        dom.topicSelectionProgressCategory.classList.toggle("is-current", isCategoryStep && !selection.onlyDifficulty);
        dom.topicSelectionProgressCategory.classList.toggle("is-complete", !isCategoryStep);
      }
      if (dom.topicSelectionProgressDifficulty) {
        dom.topicSelectionProgressDifficulty.hidden = Boolean(selection.onlyCategory);
        dom.topicSelectionProgressDifficulty.classList.toggle("is-current", !isCategoryStep && !selection.onlyCategory);
        dom.topicSelectionProgressDifficulty.classList.toggle("is-complete", false);
      }
      dom.topicSelectionList.innerHTML = "";
      dom.topicSelectionList.hidden = hideBotSelection;
      (Array.isArray(options) ? options : []).forEach(function (option, index) {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "topic-selection-option";
        button.setAttribute("role", "option");
        button.setAttribute("aria-selected", index === selection.cursorIndex ? "true" : "false");
        button.setAttribute("data-topic-option-index", String(index));
        button.disabled = !canControl;
        const number = document.createElement("span");
        number.className = "topic-selection-option-number";
        number.textContent = String(index + 1).padStart(2, "0");
        const label = document.createElement("span");
        label.className = "topic-selection-option-label";
        label.textContent = String(option.name || option.id || "Вариант " + (index + 1));
        const marker = document.createElement("span");
        marker.className = "topic-selection-option-marker";
        marker.setAttribute("aria-hidden", "true");
        marker.textContent = index === selection.cursorIndex ? "●" : "○";
        button.appendChild(number);
        button.appendChild(label);
        button.appendChild(marker);
        button.addEventListener("click", function () {
          if (!canControl) return;
          const targetIndex = index;
          const currentIndex = Number(selection.cursorIndex) || 0;
          if (targetIndex !== currentIndex) controls.onTopicSelectionMove(activePlayer, targetIndex - currentIndex);
        });
        dom.topicSelectionList.appendChild(button);
      });
      if (dom.topicSelectionConfirm) {
        dom.topicSelectionConfirm.disabled = !canControl || !options || !options.length;
        const confirmCategory = englishUI ? "Confirm Category ↵" : "Подтвердить область ↵";
        const confirmDifficulty = englishUI ? "Confirm Difficulty ↵" : "Подтвердить сложность ↵";
        dom.topicSelectionConfirm.textContent = selection.onlyCategory ? confirmCategory :
          selection.onlyDifficulty ? confirmDifficulty : isCategoryStep ? confirmCategory : confirmDifficulty;
      }
      if (dom.topicSelectionKeyHint) {
        dom.topicSelectionKeyHint.textContent = canControl
          ? getPlayerMoveConfirmHint(activePlayer, "перемещение")
          : (botTurn ? "Компьютер принимает решение…" : "Выбор сейчас делает игрок " + activePlayer + ".");
      }
      if (dom.topicSelectionWaiting) {
        dom.topicSelectionWaiting.hidden = canControl;
        dom.topicSelectionWaiting.textContent = englishUI
          ? (botTurn ? "The CPU is choosing the " + (isCategoryStep ? "knowledge category" : "difficulty") + "…"
            : (game.matchState.soloMode ? "Waiting for your selection…" : (networkMode ? "Waiting for the connected player to choose…" : "Waiting for Player " + activePlayer + " to choose…")))
          : (botTurn ? "Компьютер выбирает " + (isCategoryStep ? "область знаний" : "сложность") + "…" :
            (game.matchState.soloMode ? "Ожидаем вашего выбора…" : (networkMode ? "Ожидаем выбора подключённого игрока…" : "Ожидаем выбора игрока " + activePlayer + "…")));
      }
      controls.setTopicSelectionActive(canControl, activePlayer);
      applyNetworkLocalSideView();
      const activeOption = dom.topicSelectionList.querySelector('[aria-selected="true"]');
      if (activeOption && typeof activeOption.scrollIntoView === "function") {
        activeOption.scrollIntoView({ block: "nearest" });
      }
    }

    function renderHiddenPredictionSelection(matchState, roundState) {
      controls.setRoundInputActive(false);
      controls.setSecretAssignmentActive(false);
      controls.setTopicSelectionActive(false);
      controls.setConfidenceSelectionActive(false);
      const selection = roundState && roundState.hiddenPrediction;
      if (!selection || !selection.enabled || selection.locked || !dom.hiddenPredictionPanel || !dom.hiddenPredictionList) {
        controls.setHiddenPredictionActive(false);
        if (dom.hiddenPredictionPanel) dom.hiddenPredictionPanel.hidden = true;
        return;
      }
      const activePlayer = Number(selection.activePlayer) === 2 ? 2 : 1;
      const activeKey = activePlayer === 1 ? "p1" : "p2";
      const previousPredictor = activePlayer === 1 ? 2 : 1;
      const previousKey = previousPredictor === 1 ? "p1" : "p2";
      const botTurn = Boolean(game.matchState.botMode && activePlayer === 2);
      const hideBotPrediction = Boolean(botTurn && game.matchState.botConfig && game.matchState.botConfig.hidePrediction);
      const canControl = !botTurn && (!networkMode || activePlayer === network.localSide) &&
        (!networkMode || network.isConnected) && !(guestPendingAction && guestPendingAction.type === "PREDICTION_CONFIRM");
      const isNetworkHidden = Boolean(networkMode && game.matchState.hiddenPredictionHideFromOpponent);
      const viewerSide = networkMode ? network.localSide : null;
      const previousChoice = selection.choices && selection.choices[previousKey];
      const previousChoiceIsOwn = Boolean(networkMode && viewerSide === previousPredictor);
      const previousChoiceIsOpponent = Boolean(networkMode && viewerSide === activePlayer);
      const englishUI = isEnglishUI();
      const optionLabel = function (id) {
        const map = englishUI ? {
          correct: game.matchState.soloMode ? "I will answer correctly" : "Will answer correctly",
          wrong: game.matchState.soloMode ? "I will answer incorrectly" : "Will answer incorrectly",
          refuse: game.matchState.soloMode ? "I will pass" : "Will pass",
          timeout: game.matchState.soloMode ? "I will run out of time" : "Will run out of time",
          partial: game.matchState.soloMode ? "I will submit a partial answer" : "Will submit a partial answer"
        } : {
          correct: game.matchState.soloMode ? "Отвечу правильно" : "Ответит правильно",
          wrong: game.matchState.soloMode ? "Отвечу неправильно" : "Ответит неправильно",
          refuse: game.matchState.soloMode ? "Откажусь" : "Откажется",
          timeout: game.matchState.soloMode ? "Не успею" : "Не успеет",
          partial: game.matchState.soloMode ? "Отвечу не в полном объёме" : "Ответит не в полном объёме"
        };
        return map[id] || (englishUI ? "No prediction selected" : "Прогноз не выбран");
      };
      const screen = document.getElementById("screen-round");
      if (screen) {
        screen.classList.add("is-hidden-prediction-selection");
        screen.classList.remove("is-confidence-selection", "is-special-round", "is-time-bank-mode");
      }
      dom.hiddenPredictionPanel.hidden = false;
      if (dom.confidenceSelectionPanel) dom.confidenceSelectionPanel.hidden = true;
      if (dom.skipActions) dom.skipActions.hidden = true;
      if (dom.multipleAnswerActions) dom.multipleAnswerActions.hidden = true;
      const hiddenPredictionTitle = document.querySelector("#hidden-prediction-panel .hidden-prediction-heading h2");
      if (hiddenPredictionTitle) hiddenPredictionTitle.textContent = englishUI
        ? (game.matchState.soloMode ? "PREDICT YOUR OWN RESULT" : "PREDICT YOUR OPPONENT'S RESULT")
        : (game.matchState.soloMode ? "ПРЕДСКАЖИ ИСХОД СВОЕГО ОТВЕТА" : "ПРЕДСКАЖИ ИСХОД ОТВЕТА СОПЕРНИКА");
      if (dom.hiddenPredictionInstruction) {
        const englishUI = Boolean(global.GameI18n && global.GameI18n.getLanguage() === "en");
        dom.hiddenPredictionInstruction.textContent = englishUI
          ? (game.matchState.soloMode
            ? "Predict your own result before the next question is shown."
            : (botTurn ? "The CPU predicts the outcome of the next answer. The prediction is made before the question is shown."
              : "Player " + activePlayer + " predicts how " + (activePlayer === 1 ? getOpponentDisplayName() : "Player 1") + " will answer. The prediction is made before the question is shown."))
          : (game.matchState.soloMode
            ? "Спрогнозируйте собственный результат следующего ответа до показа вопроса."
            : (botTurn ? "Компьютер прогнозирует результат следующего ответа. Выбор делается до показа вопроса."
              : "Игрок " + activePlayer + " прогнозирует, как ответит " +
              (activePlayer === 1 ? getOpponentDisplayName() : "Левый игрок") + ". Выбор делается до показа вопроса."));
      }
      if (dom.hiddenPredictionTurn) {
        dom.hiddenPredictionTurn.textContent = englishUI
          ? (game.matchState.soloMode ? "Your prediction" : (botTurn ? "The CPU is choosing" : "Choosing: " + (activePlayer === 1 ? "Player 1" : "Player 2")))
          : (game.matchState.soloMode ? "Ваш прогноз" : (botTurn ? "Сейчас выбирает Компьютер" : "Сейчас выбирает " + (activePlayer === 1 ? "Левый игрок" : "Правый игрок")));
        dom.hiddenPredictionTurn.classList.toggle("p1", activePlayer === 1);
        dom.hiddenPredictionTurn.classList.toggle("p2", activePlayer === 2);
      }
      dom.hiddenPredictionList.replaceChildren();
      const options = Array.isArray(selection.options) ? selection.options : [];
      const maySeeActiveCursor = (!networkMode || activePlayer === viewerSide || !isNetworkHidden) && !hideBotPrediction;
      const cursorValue = selection.cursorIndex && selection.cursorIndex[activeKey];
      const cursorIndex = maySeeActiveCursor && Number.isFinite(Number(cursorValue))
        ? Math.max(0, Math.min(options.length - 1, Number(cursorValue))) : -1;
      options.forEach(function (option, index) {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "hidden-prediction-option";
        button.setAttribute("role", "option");
        button.setAttribute("aria-selected", index === cursorIndex ? "true" : "false");
        button.disabled = !canControl;
        const number = document.createElement("span");
        number.className = "hidden-prediction-option-number";
        number.textContent = String(index + 1).padStart(2, "0");
        const label = document.createElement("span");
        label.className = "hidden-prediction-option-label";
        // In English mode, compose prediction labels from stable IDs instead
        // of depending on the asynchronous DOM translation observer.
        label.textContent = englishUI
          ? optionLabel(option.id)
          : (game.matchState.soloMode
            ? optionLabel(option.id)
            : String(option.label || option.id || "Вариант " + (index + 1)));
        const marker = document.createElement("span");
        marker.className = "hidden-prediction-option-marker";
        marker.setAttribute("aria-hidden", "true");
        marker.textContent = index === cursorIndex ? "●" : "○";
        button.appendChild(number);
        button.appendChild(label);
        button.appendChild(marker);
        button.addEventListener("click", function () {
          if (!canControl) return;
          if (typeof controls.onHiddenPredictionConfirm === "function") controls.onHiddenPredictionConfirm(activePlayer, index);
        });
        dom.hiddenPredictionList.appendChild(button);
      });
      if (dom.hiddenPredictionOpponentStatus) {
        const previousSelectionConfirmed = Boolean(previousChoice || (selection && selection[previousKey + "SelectedAt"]));
        dom.hiddenPredictionOpponentStatus.hidden = !previousSelectionConfirmed;
        if (previousSelectionConfirmed && !networkMode) {
          dom.hiddenPredictionOpponentStatus.textContent = englishUI
            ? "The previous player's prediction has been recorded and will remain hidden until the question ends."
            : "Прогноз предыдущего игрока зафиксирован и скрыт до завершения вопроса.";
        } else if (previousChoice && previousChoiceIsOwn) {
          dom.hiddenPredictionOpponentStatus.textContent = englishUI
            ? "Your prediction has been recorded: “" + optionLabel(previousChoice) + "”. Waiting for your opponent to choose."
            : "Ваш прогноз зафиксирован: «" + optionLabel(previousChoice) + "». Ожидается выбор соперника.";
        } else if (previousSelectionConfirmed && previousChoiceIsOpponent && isNetworkHidden) {
          dom.hiddenPredictionOpponentStatus.textContent = englishUI
            ? "Your opponent's prediction has been recorded and is hidden until the result is revealed."
            : "Прогноз соперника зафиксирован и скрыт до раскрытия результата.";
        } else if (previousChoice) {
          const predictorName = previousKey === "p1" ? (englishUI ? "Player 1" : "Левый игрок") : getOpponentDisplayName();
          dom.hiddenPredictionOpponentStatus.textContent = englishUI
            ? "Your opponent's prediction for your answer: “" + optionLabel(previousChoice) + "” · " + predictorName
            : "Прогноз соперника о твоём ответе: «" + optionLabel(previousChoice) + "» · " + predictorName;
        } else if (previousSelectionConfirmed) {
          dom.hiddenPredictionOpponentStatus.textContent = englishUI
            ? "Your opponent's prediction has been recorded; its contents are hidden until the result is revealed."
            : "Прогноз соперника зафиксирован; содержание скрыто до раскрытия результата.";
        } else {
          dom.hiddenPredictionOpponentStatus.textContent = "";
        }
      }
      if (dom.hiddenPredictionWaiting) {
        dom.hiddenPredictionWaiting.hidden = canControl;
        dom.hiddenPredictionWaiting.textContent = englishUI
          ? (botTurn ? "The CPU is choosing a prediction…" : (game.matchState.soloMode
            ? "Waiting for you to confirm your prediction…"
            : (networkMode
              ? "Waiting for connected Player " + activePlayer + " to confirm their prediction…"
              : "Waiting for Player " + activePlayer + " to choose…")))
          : (botTurn ? "Компьютер выбирает прогноз…" : (game.matchState.soloMode
            ? "Ожидаем подтверждения вашего прогноза…"
            : (networkMode
              ? "Ожидаем, пока подключённый игрок " + activePlayer + " подтвердит прогноз…"
              : "Ожидаем выбора игрока " + activePlayer + "…")));
      }
      if (dom.hiddenPredictionKeyHint) {
        dom.hiddenPredictionKeyHint.textContent = canControl
          ? getPlayerMoveConfirmHint(activePlayer, "прогноз")
          : (englishUI
            ? (botTurn ? "The CPU is making its decision…" : "Player " + activePlayer + " is choosing a prediction now.")
            : (botTurn ? "Компьютер принимает решение…" : "Сейчас прогноз выбирает " + (activePlayer === 1 ? "Левый" : "Правый") + " игрок."));
      }
      if (dom.hiddenPredictionConfirm) {
        dom.hiddenPredictionConfirm.disabled = !canControl;
        dom.hiddenPredictionConfirm.textContent = englishUI ? "Confirm Prediction" : "Подтвердить прогноз";
        dom.hiddenPredictionConfirm.onclick = function () {
          if (canControl && typeof controls.onHiddenPredictionConfirm === "function") {
            controls.onHiddenPredictionConfirm(activePlayer, cursorIndex);
          }
        };
      }
      if (dom.questionCategoryTag) dom.questionCategoryTag.textContent = "";
      if (dom.questionPromptText) dom.questionPromptText.textContent = "";
      if (dom.questionTargetHighlight) { dom.questionTargetHighlight.textContent = ""; dom.questionTargetHighlight.style.display = "none"; }
      if (dom.questionMediaFrame) { dom.questionMediaFrame.innerHTML = ""; dom.questionMediaFrame.style.display = "none"; }
      dom.answerCards.forEach(function (card) { if (card) card.className = "answer-card"; });
      if (dom.roundCounterText) dom.roundCounterText.textContent = englishUI ? "Hidden Prediction · Before Risk It and the Question" : "Скрытый прогноз · до права на риск и вопроса";
      setCenterTimerVisible(Number(selection.durationSec) > 0);
      if (Number(selection.durationSec) > 0 && !game.timer.isRunning) updateTimerDisplay(Number(selection.durationSec) * 1000, 1, roundState);
      if (dom.hiddenPredictionFootnote) {
        dom.hiddenPredictionFootnote.textContent = Number(selection.durationSec) > 0
          ? (englishUI
            ? "You have " + selection.durationSec + " seconds to choose. When time runs out, “" + (game.matchState.soloMode ? "I will run out of time" : "Will run out of time") + "” is selected automatically."
            : (game.matchState.soloMode
              ? "На выбор даётся " + selection.durationSec + " секунд. По истечении времени автоматически фиксируется «Не успею»."
              : "На выбор даётся " + selection.durationSec + " секунд. По истечении времени автоматически фиксируется «Не успеет»."))
          : (englishUI
            ? (game.matchState.soloMode ? "You will lock in your own prediction before the question starts." : "Both players take turns locking in their predictions before the question starts.")
            : (game.matchState.soloMode
              ? "Вы фиксируете собственный прогноз до начала вопроса."
              : "Оба игрока по очереди фиксируют прогноз до начала вопроса."));
      }
      if (dom.hudP1Status) dom.hudP1Status.textContent = englishUI
        ? (game.matchState.soloMode ? "Your prediction" : "Opponent's prediction")
        : (game.matchState.soloMode ? "Ваш прогноз" : "Прогноз соперника");
      if (dom.hudP2Status) dom.hudP2Status.textContent = englishUI
        ? (game.matchState.soloMode ? "" : (game.matchState.botMode ? "CPU prediction" : "Opponent's prediction"))
        : (game.matchState.soloMode ? "" : (game.matchState.botMode ? "Прогноз компьютера" : "Прогноз соперника"));
      controls.setHiddenPredictionActive(canControl, activePlayer);
      if (typeof applyNetworkLocalSideView === "function") applyNetworkLocalSideView();
      const selectedOption = cursorIndex >= 0 ? dom.hiddenPredictionList.querySelector('[aria-selected="true"]') : null;
      if (selectedOption && typeof selectedOption.scrollIntoView === "function") selectedOption.scrollIntoView({ block: "nearest" });
    }

    function renderPlayerConfidenceLabels(selection) {
      const enabled = Boolean(selection && selection.enabled && selection.choices);
      [
        { node: dom.hudP1Confidence, choice: enabled ? selection.choices.p1 : null },
        { node: dom.hudP2Confidence, choice: enabled ? selection.choices.p2 : null }
      ].forEach(function (item) {
        if (!item.node) return;
        if (!item.choice) {
          item.node.textContent = "";
          item.node.hidden = true;
          return;
        }
        item.node.textContent = item.choice === "confident" ? "Уверенно" : "Осторожно";
        item.node.hidden = false;
      });
    }

    function renderConfidenceSelection(roundState, isPaused) {
      controls.setSecretAssignmentActive(false);
      controls.setTopicSelectionActive(false);
      const selection = roundState && roundState.confidenceSelection;
      if (dom.hiddenPredictionPanel) dom.hiddenPredictionPanel.hidden = true;
      const roundScreen = document.getElementById("screen-round");
      if (roundScreen) roundScreen.classList.remove("is-hidden-prediction-selection");
      if (!selection || !selection.enabled || !dom.confidenceSelectionPanel) {
        controls.setConfidenceSelectionActive(false);
        return;
      }
      const screen = document.getElementById("screen-round");
      if (screen) {
        screen.classList.add("is-confidence-selection");
        screen.classList.remove("is-special-round", "is-time-bank-mode");
      }
      dom.confidenceSelectionPanel.hidden = false;
      if (dom.skipActions) dom.skipActions.hidden = true;
      // Вопрос, категория, сложность, медиа и варианты остаются невыведенными
      // до фиксации обоих выборов; очищаем прежнее содержимое предыдущего раунда.
      if (dom.questionCategoryTag) dom.questionCategoryTag.textContent = "";
      if (dom.questionPromptText) dom.questionPromptText.textContent = "";
      if (dom.questionTargetHighlight) { dom.questionTargetHighlight.textContent = ""; dom.questionTargetHighlight.style.display = "none"; }
      if (dom.questionMediaFrame) { dom.questionMediaFrame.innerHTML = ""; dom.questionMediaFrame.style.display = "none"; }
      dom.answerCards.forEach(function (card) { if (card) card.className = "answer-card"; });
      if (dom.roundCounterText) dom.roundCounterText.textContent = "Право на риск · выберите уверенность до вопроса";
      setCenterTimerVisible(Number(selection.durationSec) > 0);
      if (dom.hudP1Status) dom.hudP1Status.textContent = "Выбор уверенности";
      if (dom.hudP2Status) dom.hudP2Status.textContent = "Выбор уверенности";
      const statusText = function (key) {
        if (selection.hiddenChoices && selection.hiddenChoices[key]) return "Выбор сделан";
        const selectedChoice = selection.choices[key];
        if (selectedChoice !== null) {
          const privacy = game.matchState.networkPrivacy || {};
          const mayShowChoice = networkMode && (key === (network.localSide === 1 ? "p1" : "p2") || !privacy.hideRiskChoices);
          if (mayShowChoice) {
            const label = selectedChoice === "confident" ? "Уверенно" : "Осторожно";
            return isEnglishUI() ? (selectedChoice === "confident" ? "Confident" : "Cautious") : label;
          }
          return "Выбор сделан";
        }
        return isPaused ? "Пауза" : "Ожидается выбор";
      };
      const confidenceP1Title = document.querySelector("#confidence-selection-panel .confidence-player.p1 h3");
      if (confidenceP1Title) confidenceP1Title.textContent = game.matchState.soloMode ? "Игрок" : "Левый игрок";
      if (dom.confidenceP1Status) dom.confidenceP1Status.textContent = statusText("p1");
      if (dom.confidenceP2Status) dom.confidenceP2Status.textContent = statusText("p2");
      dom.confidenceChoiceButtons.forEach(function (button) {
        const playerNum = Number(button.getAttribute("data-confidence-player"));
        const key = playerNum === 1 ? "p1" : "p2";
        const choice = button.getAttribute("data-confidence-choice");
        const hotkey = button.querySelector("kbd");
        if (hotkey) hotkey.textContent = getMechanicKeyLabel(playerNum, choice === "cautious" ? "riskCautious" : "riskConfident");
        button.disabled = isPaused || selection.locked || selection.choices[key] !== null || (game.matchState.botMode && playerNum === 2);
      });
      const localConfidencePlayer = game.matchState.botMode ? 1 : (networkMode && (network.localSide === 1 || network.localSide === 2)
        ? network.localSide : (game.matchState.soloMode ? 1 : null));
      const localChoicePending = !localConfidencePlayer || selection.choices[localConfidencePlayer === 1 ? "p1" : "p2"] === null;
      controls.setConfidenceSelectionActive(!isPaused && !selection.locked && localChoicePending &&
        (!networkMode || localConfidencePlayer !== null), localConfidencePlayer);
      if (dom.confidenceSelectionFootnote) {
        const revealRiskChoices = Boolean(networkMode && !(game.matchState.networkPrivacy && game.matchState.networkPrivacy.hideRiskChoices));
        const riskChoiceNotice = revealRiskChoices
          ? "Выбор каждого игрока виден сопернику сразу после фиксации. Через "
          : "Выборы скрыты до тех пор, пока оба игрока не подтвердят решение. Через ";
        dom.confidenceSelectionFootnote.textContent = isPaused
          ? "Таймер выбора приостановлен из-за потери фокуса. Возобновите матч, чтобы продолжить."
          : (game.matchState.soloMode
            ? "Выберите осторожный или уверенный вариант. Если время истечёт, автоматически будет выбран осторожный вариант."
            : riskChoiceNotice + selection.durationSec + " секунд оставшиеся выборы автоматически станут осторожными.");
      }
      if (dom.timerNumeric && !game.timer.isRunning) dom.timerNumeric.textContent = selection.durationSec.toFixed(1).replace(".", ",") + " с";
      if (dom.timerBarFill && !game.timer.isRunning) dom.timerBarFill.style.width = "100%";
      applyNetworkLocalSideView();
    }

    function getSkipCostLabel(playerKey, roundState) {
      if (!roundState || !game.matchState.answerOrRefusalEnabled || roundState.answerOrRefusalAvailable === false) return "";
      if (roundState.roundType === "special") return "Отказ на контрольном вопросе — −3 очка";
      const selection = roundState.confidenceSelection;
      if (selection && selection.enabled && selection.choices && selection.choices[playerKey] === "confident") {
        return "Уверенный отказ — −1 очко";
      }
      const used = Number(game.skipStreaks && game.skipStreaks[playerKey]) || 0;
      return used === 0 ? "Первый отказ — 0 очков" : "Повторный отказ — −0,5 очка";
    }

    function updateSkipControls(roundState) {
      if (!dom.skipActions) return;
      const enabled = Boolean(game.matchState.answerOrRefusalEnabled &&
        roundState && roundState.answerOrRefusalAvailable !== false && roundState.phase === "playing");
      dom.skipActions.hidden = !enabled;
      if (!enabled) return;
      const bindings = settings.state.keybinds && settings.state.keybinds.skip ? settings.state.keybinds.skip : {};
      [
        { key: "p1", profile: getBindingProfileKey(1), button: dom.skipP1Button, keyNode: dom.skipP1Key, cost: dom.skipP1Cost, record: roundState.p1 },
        { key: "p2", profile: "p2", button: dom.skipP2Button, keyNode: dom.skipP2Key, cost: dom.skipP2Cost, record: roundState.p2 }
      ].forEach(function (item) {
        const pending = item.record && item.record.status === "pending";
        const inputActive = !game.timer.isPaused;
        if (item.button) {
          item.button.disabled = !pending || !inputActive || (game.matchState.botMode && item.key === "p2");
          item.button.classList.toggle("is-locked", !pending);
        }
        if (item.keyNode) item.keyNode.textContent = global.GeoControls.formatKeyCodeLabel(bindings[item.profile] || "");
        if (item.cost) {
          if (item.record && item.record.status === "skipped") item.cost.textContent = "Отказ зафиксирован · " + global.GeoScoring.formatScore(item.record.skipPenalty, true) + " очков";
          else if (item.record && item.record.status === "answered") item.cost.textContent = "Ответ принят";
          else if (item.record && item.record.status === "timeout") item.cost.textContent = "Время истекло";
          else item.cost.textContent = getSkipCostLabel(item.key, roundState);
        }
      });
    }

    function shouldConcealPlayerSelection(playerNum, forceVisible) {
      if (networkMode || forceVisible || !settings.state.hideOpponentSelection) return false;
      if (activeGameMode === "solo" || (game.matchState && game.matchState.soloMode)) return false;
      if (isBotModeActive()) return playerNum === 2;
      // На общем экране дуо скрываем обе промежуточные подсветки,
      // чтобы один игрок не мог увидеть выбор другого.
      return playerNum === 1 || playerNum === 2;
    }

    function markPlayerMultipleSelection(playerNum, selectedIndices, isLocked, record, forceVisible) {
      const selected = Array.isArray(selectedIndices) ? selectedIndices : [];
      const className = playerNum === 1 ? "selected-p1" : "selected-p2";
      const concealed = shouldConcealPlayerSelection(playerNum, forceVisible);
      dom.answerCards.forEach(function (card, index) {
        if (!card) return;
        card.classList.remove(className);
        if (!concealed && selected.indexOf(index) !== -1) card.classList.add(className);
      });
      const hudCard = playerNum === 1 ? dom.hudP1Card : dom.hudP2Card;
      const status = playerNum === 1 ? dom.hudP1Status : dom.hudP2Status;
      const responseTime = record && Number.isFinite(record.responseTimeMs)
        ? " · время " + global.GeoTimer.formatResponseTime(record.responseTimeMs, 3) : "";
      if (isLocked) {
        if (hudCard) hudCard.classList.add(playerNum === 1 ? "locked-p1" : "locked-p2");
        if (status) {
          status.textContent = (record && record.noCorrectGuess ? "Ответ принят: нет правильных ответов" : "Ответ принят: " + selected.length + " вариантов") + responseTime;
          status.className = "player-status-pill answered";
        }
      } else if (status) {
        status.textContent = selected.length ? "Выбрано: " + selected.length + " · не подтверждено" : "Выбор не сделан";
        status.className = "player-status-pill";
      }
    }

    function markPlayerSequenceSelection(playerNum, selectedIndices, isLocked, record, forceVisible) {
      const selected = Array.isArray(selectedIndices) ? selectedIndices : [];
      const className = playerNum === 1 ? "selected-p1" : "selected-p2";
      const concealed = shouldConcealPlayerSelection(playerNum, forceVisible);
      dom.answerCards.forEach(function (card) {
        if (!card) return;
        card.classList.remove(className);
        card.querySelectorAll('[data-sequence-player="' + playerNum + '"]').forEach(function (badge) { badge.remove(); });
      });
      if (concealed) {
        // Подсветка и номера порядка остаются скрыты до раскрытия раунда.
      } else selected.forEach(function (optionIndex, orderIndex) {
        const card = dom.answerCards[optionIndex];
        if (!card) return;
        card.classList.add(className);
        const badge = document.createElement("span");
        badge.className = "sequence-order-badge sequence-order-p" + playerNum;
        badge.setAttribute("data-sequence-player", String(playerNum));
        badge.textContent = String(orderIndex + 1);
        badge.setAttribute("aria-label", "Позиция " + (orderIndex + 1) + " в последовательности игрока " + playerNum);
        card.appendChild(badge);
      });
      const hudCard = playerNum === 1 ? dom.hudP1Card : dom.hudP2Card;
      const status = playerNum === 1 ? dom.hudP1Status : dom.hudP2Status;
      if (isLocked) {
        if (hudCard) hudCard.classList.add(playerNum === 1 ? "locked-p1" : "locked-p2");
        if (status) {
          // Не раскрываем длину ключа до общего раскрытия; собственное время реакции показываем.
          const responseTime = record && Number.isFinite(record.responseTimeMs)
            ? " · время " + global.GeoTimer.formatResponseTime(record.responseTimeMs, 3) : "";
          status.textContent = "Последовательность подтверждена" + responseTime;
          status.className = "player-status-pill answered";
        }
      } else if (status) {
        status.textContent = selected.length ? "Порядок собран: " + selected.length + " · не подтверждён" : "Соберите последовательность";
        status.className = "player-status-pill";
      }
    }

        function updateMultipleAnswerControls(roundState) {
      const difficulty = roundState && roundState.question && roundState.question.difficulty;
      const isMultiple = difficulty === "multiple";
      const isSequence = difficulty === "sequence";
      const isSelectionQuestion = Boolean((isMultiple || isSequence) && roundState.phase === "playing");
      if (dom.multipleAnswerActions) dom.multipleAnswerActions.hidden = !isSelectionQuestion;
      if (!isSelectionQuestion) return;
      const submitLabel = isSequence ? "Подтвердить последовательность " : "Подтвердить выбор ";
      const noneLabel = isSequence ? "Сбросить последовательность " : "Правильных ответов нет ";
      if (dom.multipleSubmitP1) {
        dom.multipleSubmitP1.childNodes[0].nodeValue = submitLabel;
        const key = dom.multipleSubmitP1.querySelector("kbd");
        if (key) key.textContent = getMechanicKeyLabel(1, "multipleSubmit");
      }
      if (dom.multipleSubmitP2) {
        dom.multipleSubmitP2.childNodes[0].nodeValue = submitLabel;
        const key = dom.multipleSubmitP2.querySelector("kbd");
        if (key) key.textContent = getMechanicKeyLabel(2, "multipleSubmit");
      }
      if (dom.multipleNoneP1) {
        dom.multipleNoneP1.childNodes[0].nodeValue = noneLabel;
        const key = dom.multipleNoneP1.querySelector("kbd");
        if (key) key.textContent = getMechanicKeyLabel(1, "multipleNone");
      }
      if (dom.multipleNoneP2) {
        dom.multipleNoneP2.childNodes[0].nodeValue = noneLabel;
        const key = dom.multipleNoneP2.querySelector("kbd");
        if (key) key.textContent = getMechanicKeyLabel(2, "multipleNone");
      }
      if (dom.multipleAnswerHint) {
        const p1Submit = getMechanicKeyLabel(1, "multipleSubmit");
        const p2Submit = getMechanicKeyLabel(2, "multipleSubmit");
        const p1None = getMechanicKeyLabel(1, "multipleNone");
        const p2None = getMechanicKeyLabel(2, "multipleNone");
        const p2Actions = game.matchState.botMode ? "Компьютер выполняет свой выбор самостоятельно." :
          (p2Submit + " — действие P2; " + p2None + " — сброс P2.");
        dom.multipleAnswerHint.textContent = localizeUiText(isSequence
          ? "Нажимайте варианты в нужном порядке. Повторное нажатие отменяет выбранный элемент. " + p1Submit + " — подтвердить; " + p1None + " — сбросить. Длина заранее не показывается. " + p2Actions
          : "Отметьте все подходящие варианты. " + p1Submit + " — подтвердить выбор; " + p1None + " — указать, что правильных вариантов нет. " + p2Actions);
      }
      [
        { record: roundState.p1, submit: dom.multipleSubmitP1, none: dom.multipleNoneP1 },
        { record: roundState.p2, submit: dom.multipleSubmitP2, none: dom.multipleNoneP2 }
      ].forEach(function (item) {
        const pending = item.record && item.record.status === "pending" && !game.timer.isPaused;
        const hasSelection = Boolean(item.record && Array.isArray(item.record.selectedIndices) && item.record.selectedIndices.length > 0);
        const botLocked = Boolean(game.matchState.botMode && item.record === roundState.p2);
        if (item.submit) item.submit.disabled = !pending || !hasSelection || botLocked;
        if (item.none) item.none.disabled = !pending || !hasSelection || botLocked;
      });
    }

    function markPlayerSkip(playerNum, elapsedMs, playerRecord, penalty) {
      const status = playerNum === 1 ? dom.hudP1Status : dom.hudP2Status;
      const card = playerNum === 1 ? dom.hudP1Card : dom.hudP2Card;
      if (card) card.classList.add(playerNum === 1 ? "locked-p1" : "locked-p2");
      dom.answerCards.forEach(function (answerCard) {
        if (!answerCard) return;
        answerCard.classList.add(playerNum === 1 ? "skip-locked-p1" : "skip-locked-p2");
        answerCard.classList.remove(playerNum === 1 ? "selected-p1" : "selected-p2");
        answerCard.querySelectorAll('[data-sequence-player="' + playerNum + '"]').forEach(function (badge) { badge.remove(); });
      });
      if (status) {
        status.textContent = "Отказался от ответа";
        status.className = "player-status-pill skipped";
      }
      const target = playerNum === 1 ? dom.skipP1Cost : dom.skipP2Cost;
      if (target) target.textContent = "Отказ зафиксирован · " + global.GeoScoring.formatScore(penalty, true) + " очков";
      const button = playerNum === 1 ? dom.skipP1Button : dom.skipP2Button;
      if (button) button.disabled = true;
    }

    function renderMathAnswerPanel(roundState) {
      const isMath = Boolean(roundState && roundState.roundType === "math" && roundState.phase === "playing");
      if (dom.mathAnswerPanel) dom.mathAnswerPanel.hidden = !isMath;
      if (!isMath) { controls.mathInputMode = false; return; }
      const keybinds = settings.state.keybinds;
      const englishUI = isEnglishUI();
      const mathP1Title = document.querySelector("#math-answer-panel .math-player-p1 header strong");
      const mathP2Title = document.querySelector("#math-answer-panel .math-player-p2 header strong");
      if (mathP1Title) mathP1Title.textContent = game.matchState.soloMode ? (englishUI ? "Player" : "Игрок") : (englishUI ? "Player 1" : "Левый игрок");
      if (mathP2Title) mathP2Title.textContent = game.matchState.botMode ? (englishUI ? "CPU" : "Компьютер") : (englishUI ? "Player 2" : "Правый игрок");
      [1, 2].forEach(function (playerNum) {
        const playerKey = getBindingProfileKey(playerNum);
        const mechanics = keybinds.mechanics[playerKey];
        const digits = mechanics.mathDigits.map(function (code) { return global.GeoControls.formatKeyCodeLabel(code); });
        const hint = document.getElementById("math-" + playerKey + "-digit-hint");
        const summary = document.getElementById("math-" + playerKey + "-key-summary");
        if (hint) hint.textContent = (englishUI ? "Digits 0–9: " : "Цифры 0–9: ") + digits.join(" · ");
        const deleteCode = networkMode
          ? (keybinds.network && keybinds.network.mathBackspace)
          : mechanics.mathBackspace;
        if (summary) summary.textContent = englishUI
          ? "Submit: " + global.GeoControls.formatKeyCodeLabel(mechanics.mathConfirm) +
            " · delete character: " + global.GeoControls.formatKeyCodeLabel(deleteCode) +
            " · clear all: " + global.GeoControls.formatKeyCodeLabel(mechanics.mathClear)
          : "Подтвердить: " + global.GeoControls.formatKeyCodeLabel(mechanics.mathConfirm) +
            " · удалить символ: " + global.GeoControls.formatKeyCodeLabel(deleteCode) +
            " · очистить полностью: " + global.GeoControls.formatKeyCodeLabel(mechanics.mathClear);
      });
      const mathHint = document.getElementById("math-answer-hint");
      const networkDeleteLabel = global.GeoControls.formatKeyCodeLabel(keybinds.network && keybinds.network.mathBackspace);
      if (mathHint) mathHint.textContent = englishUI
        ? (game.matchState.soloMode
          ? "Submit: " + getMechanicKeyLabel(1, "mathConfirm") + " · delete character: " + getMechanicKeyLabel(1, "mathBackspace") +
            " · clear all: " + getMechanicKeyLabel(1, "mathClear") + ". You can edit the number before submitting."
          : (game.matchState.botMode
            ? "Your input: " + getMechanicKeyLabel(1, "mathConfirm") + " · delete character: " + getMechanicKeyLabel(1, "mathBackspace") +
              " · clear all: " + getMechanicKeyLabel(1, "mathClear") + ". The CPU enters its answer automatically."
            : networkMode
              ? "Submit: Player 1 — " + getMechanicKeyLabel(1, "mathConfirm") + ", Player 2 — " + getMechanicKeyLabel(2, "mathConfirm") +
                " · delete character: " + networkDeleteLabel + " · clear all: " + getMechanicKeyLabel(1, "mathClear") + " / " + getMechanicKeyLabel(2, "mathClear")
              : "Submit: Player 1 — " + getMechanicKeyLabel(1, "mathConfirm") + ", Player 2 — " + getMechanicKeyLabel(2, "mathConfirm") +
                " · delete character: " + getMechanicKeyLabel(1, "mathBackspace") + " / " + getMechanicKeyLabel(2, "mathBackspace") +
                " · clear all: " + getMechanicKeyLabel(1, "mathClear") + " / " + getMechanicKeyLabel(2, "mathClear")))
        : (game.matchState.soloMode
          ? "Подтвердить: " + getMechanicKeyLabel(1, "mathConfirm") + " · удалить символ: " + getMechanicKeyLabel(1, "mathBackspace") +
            " · очистить полностью: " + getMechanicKeyLabel(1, "mathClear") + ". Можно исправить число до подтверждения."
          : (game.matchState.botMode
            ? "Ваш ввод: " + getMechanicKeyLabel(1, "mathConfirm") + " · удалить символ: " + getMechanicKeyLabel(1, "mathBackspace") +
              " · очистить полностью: " + getMechanicKeyLabel(1, "mathClear") + ". Компьютер вводит свой ответ самостоятельно."
            : networkMode
              ? "Подтверждение: Левый — " + getMechanicKeyLabel(1, "mathConfirm") + ", Правый — " + getMechanicKeyLabel(2, "mathConfirm") +
                " · удалить символ: " + networkDeleteLabel + " · очистить полностью: " + getMechanicKeyLabel(1, "mathClear") + " / " + getMechanicKeyLabel(2, "mathClear")
              : "Подтверждение: Левый — " + getMechanicKeyLabel(1, "mathConfirm") + ", Правый — " + getMechanicKeyLabel(2, "mathConfirm") +
                " · удалить символ: " + getMechanicKeyLabel(1, "mathBackspace") + " / " + getMechanicKeyLabel(2, "mathBackspace") +
                " · очистить полностью: " + getMechanicKeyLabel(1, "mathClear") + " / " + getMechanicKeyLabel(2, "mathClear")) +
          ". Можно исправить число до подтверждения.");
      [1, 2].forEach(function (playerNum) {
        const key = playerNum === 1 ? "p1" : "p2";
        const record = roundState[key] || {};
        const output = playerNum === 1 ? dom.mathDraftP1 : dom.mathDraftP2;
        const clearButton = playerNum === 1 ? dom.mathClearP1 : dom.mathClearP2;
        const canSeeDraft = !networkMode || playerNum === network.localSide;
        const canControlPlayer = canSeeDraft && !(game.matchState.botMode && playerNum === 2);
        const draft = networkMode && network.role === "guest"
          ? (canSeeDraft ? String(mathDraftClient[key] || "") : "")
          : (canSeeDraft ? String(record.mathDraft || "") : "");
        if (output) {
          if (record.status === "answered") {
            output.textContent = canSeeDraft && draft ? draft : "Ответ подтверждён";
            output.classList.add("is-locked");
          } else if (record.status === "skipped") {
            output.textContent = "Отказ от ответа";
            output.classList.add("is-locked");
          } else if (record.status === "timeout") {
            output.textContent = "Время вышло";
            output.classList.add("is-locked");
          } else {
            output.textContent = draft || "Введите число";
            output.classList.toggle("is-locked", false);
          }
        }
        if (clearButton) clearButton.disabled = !canControlPlayer || record.status !== "pending" ||
          roundState.phase !== "playing" || Boolean(game.timer && game.timer.isPaused);
      });
      applyNetworkLocalSideView();
    }

    function renderAbilitiesHud(matchState, roundState) {
      if (!matchState || !roundState) return;
      let visibleMatchState = matchState;
      let visibleRoundState = roundState;
      if (networkMode && (network.localSide === 1 || network.localSide === 2)) {
        const snapshot = { matchState: safeNetworkClone(matchState), roundState: safeNetworkClone(roundState) };
        sanitizeAbilitiesForViewer(snapshot, network.localSide);
        visibleMatchState = snapshot.matchState;
        visibleRoundState = snapshot.roundState;
      }
      const configs = visibleMatchState.abilitiesConfig || {};
      const privacy = visibleMatchState.networkPrivacy || {};
      const inventory = visibleMatchState.abilityInventory || {};
      const states = visibleRoundState.abilities && visibleRoundState.abilities.players || {};
      const abilityLabels = { fiftyFifty: "50/50", answerCheck: "Проверка", shield: "Щит" };
      [1, 2].forEach(function (playerNum) {
        const key = playerNum === 1 ? "p1" : "p2";
        const row = document.getElementById("hud-" + key + "-abilities");
        const playerState = states[key] || {};
        const playerInventory = inventory[key] || {};
        const isLocalSide = !networkMode || network.localSide === playerNum;
        const hiddenUsage = Boolean(networkMode && !isLocalSide && privacy.hideAbilityUsage);
        const hiddenCount = Boolean(networkMode && !isLocalSide && privacy.hideAbilityCount);
        const hiddenBotUsage = Boolean(visibleMatchState.botMode && playerNum === 2 && visibleMatchState.botConfig && visibleMatchState.botConfig.hideAbilityUsage);
        const hasEnabled = Object.keys(abilityLabels).some(function (name) { return configs[name] && configs[name].enabled; });
        if (!row) return;
        row.hidden = !hasEnabled || hiddenBotUsage;
        const hudCard = document.getElementById("hud-" + key + "-card");
        if (hudCard) hudCard.classList.toggle("ability-shield-active", !hiddenUsage && Boolean(playerState.shieldActive));
        const feedback = document.getElementById("hud-" + key + "-ability-feedback");
        if (feedback) {
          const info = playerState.feedback;
          feedback.hidden = hiddenUsage || !(playerState.checkArmed || (info && info.message));
          feedback.textContent = hiddenUsage ? "" : playerState.checkArmed ? "Выберите вариант для проверки" : (info && info.message ? info.message : "");
          feedback.classList.toggle("is-correct", !hiddenUsage && Boolean(info && info.isCorrect === true));
          feedback.classList.toggle("is-wrong", !hiddenUsage && Boolean(info && info.isCorrect === false));
        }
        const shieldIndicator = document.getElementById("hud-" + key + "-shield-active");
        if (shieldIndicator) shieldIndicator.hidden = hiddenUsage || !playerState.shieldActive;
        Object.keys(abilityLabels).forEach(function (name) {
          const button = row.querySelector('[data-ability="' + name + '"]');
          const count = document.getElementById("hud-" + key + "-count-" + name);
          const keyNode = document.getElementById("hud-" + key + "-key-" + name);
          const config = configs[name] || {};
          const stock = playerInventory[name] || {};
          const used = Boolean(playerState.used && playerState.used[name]);
          const isEligible = name !== "fiftyFifty" || (visibleRoundState.roundType !== "math" && visibleRoundState.question &&
            ["multiple", "sequence"].indexOf(visibleRoundState.question.difficulty) === -1 &&
            Number.isInteger(visibleRoundState.question.correctIndex) && visibleRoundState.question.correctIndex >= 0 &&
            visibleRoundState.question.correctIndex < 4 && !visibleRoundState.question.hasNoCorrectOptions);
          const playerRecord = visibleRoundState[key] || {};
          if (count) count.textContent = hiddenCount ? "— / —" : (Number(stock.available) || 0) + " / " + (Number(stock.cap) || 0);
          if (keyNode) {
            const profileKey = getBindingProfileKey(playerNum);
            const code = settings.state.keybinds && settings.state.keybinds.abilities && settings.state.keybinds.abilities[profileKey] && settings.state.keybinds.abilities[profileKey][name];
            keyNode.textContent = global.GeoControls.formatKeyCodeLabel(code);
          }
          if (button) {
            button.hidden = !config.enabled;
            button.disabled = !config.enabled || !isEligible || used || Number(stock.available) < 1 ||
              !visibleMatchState.active || visibleRoundState.phase !== "playing" || playerRecord.status !== "pending" ||
              (networkMode && !isLocalSide) || (visibleMatchState.botMode && playerNum === 2);
            button.title = name === "fiftyFifty" && !isEligible ? "Не работает в этой сложности" : abilityLabels[name];
            button.classList.toggle("is-used", !hiddenUsage && used);
          }
        });
      });
    }

    function renderAbilityHighlights(roundState) {
      const cards = Array.from(document.querySelectorAll(".answer-card"));
      const classNames = ["ability-fifty-p1", "ability-fifty-p2", "ability-check-p1-correct", "ability-check-p1-wrong", "ability-check-p2-correct", "ability-check-p2-wrong"];
      cards.forEach(function (card) { classNames.forEach(function (name) { card.classList.remove(name); }); });
      if (!roundState || !roundState.abilities || !roundState.abilities.players) return;
      // Не раскрываем скрытое применение через подсветку вариантов: для
      // визуализации используем тот же отфильтрованный снимок, что и в P2P.
      let visibleRoundState = roundState;
      if (game.matchState && game.matchState.botMode && game.matchState.botConfig && game.matchState.botConfig.hideAbilityUsage) {
        visibleRoundState = safeNetworkClone(roundState);
        if (visibleRoundState.abilities && visibleRoundState.abilities.players && visibleRoundState.abilities.players.p2) {
          visibleRoundState.abilities.players.p2.fiftyFiftyOptions = [];
          visibleRoundState.abilities.players.p2.checkArmed = false;
          visibleRoundState.abilities.players.p2.feedback = null;
          visibleRoundState.abilities.players.p2.shieldActive = false;
        }
      }
      if (networkMode && (network.localSide === 1 || network.localSide === 2)) {
        const abilitySnapshot = {
          matchState: { networkPrivacy: game.matchState.networkPrivacy || {} },
          roundState: safeNetworkClone(roundState)
        };
        sanitizeAbilitiesForViewer(abilitySnapshot, network.localSide);
        visibleRoundState = abilitySnapshot.roundState;
      }
      if (!visibleRoundState.abilities || !visibleRoundState.abilities.players) return;
      [1, 2].forEach(function (playerNum) {
        const key = playerNum === 1 ? "p1" : "p2";
        const state = visibleRoundState.abilities.players[key] || {};
        if (state.hidden) return;
        (Array.isArray(state.fiftyFiftyOptions) ? state.fiftyFiftyOptions : []).forEach(function (index) {
          if (cards[index]) cards[index].classList.add("ability-fifty-" + key);
        });
        const info = state.feedback;
        if (info && Number.isInteger(info.optionIndex) && cards[info.optionIndex] && info.isCorrect !== null) {
          cards[info.optionIndex].classList.add("ability-check-" + key + "-" + (info.isCorrect ? "correct" : "wrong"));
        }
      });
    }

    function renderRoundStart(matchState, roundState, currentMatchStats) {
      updateGlobalHotkeyLabels();
      controls.setSecretAssignmentActive(false);
      controls.setTopicSelectionActive(false);
      controls.setConfidenceSelectionActive(false);
      renderSecretAssignmentHud(networkMode ? getSecretAssignmentViewerState(matchState, network.localSide) : matchState);
      const q = roundState.question;
      const kb = settings.state.keybinds;
      const isSpecial = roundState.roundType === "special";
      const roundScreen = document.getElementById("screen-round");
      const isMultiple = q && q.difficulty === "multiple";
      const isSequence = q && q.difficulty === "sequence";
      const isMathQuestion = roundState.roundType === "math";
      const isSelectionQuestion = Boolean(isMultiple || isSequence);
      if (isMathQuestion && lastMathQuestionId !== q.id) {
        mathDraftClient = { p1: "", p2: "" };
        lastMathQuestionId = q.id;
      }
      if (roundScreen) {
        roundScreen.classList.toggle("is-special-round", isSpecial);
        roundScreen.classList.toggle("is-multiple-question", Boolean(isMultiple));
        roundScreen.classList.toggle("is-sequence-question", Boolean(isSequence));
        roundScreen.classList.toggle("is-math-round", Boolean(isMathQuestion));
        roundScreen.classList.remove("is-confidence-selection", "is-hidden-prediction-selection");
      }
      controls.multipleChoiceMode = isSelectionQuestion;
      controls.mathInputMode = Boolean(isMathQuestion);
      if (dom.multipleAnswerActions) dom.multipleAnswerActions.hidden = !isSelectionQuestion;
      if (dom.mathAnswerPanel) dom.mathAnswerPanel.hidden = !isMathQuestion;
      if (dom.confidenceSelectionPanel) dom.confidenceSelectionPanel.hidden = true;
      if (dom.hiddenPredictionPanel) dom.hiddenPredictionPanel.hidden = true;
      controls.setHiddenPredictionActive(false);
      renderPlayerConfidenceLabels(!isSpecial ? getNetworkViewerRoundState(roundState, networkMode ? network.localSide : null).confidenceSelection : null);
      if (dom.specialRoundToast) dom.specialRoundToast.hidden = true;

      dom.hudP1Card.classList.remove("locked-p1");
      dom.hudP2Card.classList.remove("locked-p2");
      dom.hudP1Score.textContent = global.GeoScoring.formatScore(currentMatchStats.p1.score);
      dom.hudP2Score.textContent = global.GeoScoring.formatScore(currentMatchStats.p2.score);
      dom.hudP1Status.textContent = "Ожидание ответа...";
      dom.hudP1Status.className = "player-status-pill";
      dom.hudP2Status.textContent = matchState.botMode ? "Компьютер думает" : "Ожидание ответа...";
      dom.hudP2Status.className = "player-status-pill";
      updateStreakIndicators(
        currentMatchStats.p1.currentStreak || 0,
        currentMatchStats.p2.currentStreak || 0,
        game.wrongAnswerStreaks.p1 || 0,
        game.wrongAnswerStreaks.p2 || 0,
        matchState
      );

      const englishRoundUi = isEnglishUI();
      const seriesRoundPrefix = seriesState && seriesState.enabled
        ? (englishRoundUi ? "Game " : "Игра ") + seriesState.currentGame + " · "
        : "";
      if (isSpecial) {
        dom.roundCounterText.textContent = matchState.durationMode === "time"
          ? seriesRoundPrefix + (englishRoundUi ? "Challenge Question · Round " : "Контрольный вопрос · раунд ") + matchState.totalPlayedRounds
          : seriesRoundPrefix + (englishRoundUi ? "Challenge Question · Round " : "Контрольный вопрос · раунд ") + matchState.totalPlayedRounds + (englishRoundUi ? " of " : " из ") + matchState.totalRounds;
      } else if (matchState.durationMode === "score") {
        if (matchState.overtimeActive) {
          dom.roundCounterText.textContent = seriesRoundPrefix + (englishRoundUi ? "OVERTIME GAME · round " : "ДОПОЛНИТЕЛЬНАЯ ИГРА · раунд ") + (matchState.overtimeRounds + 1);
        } else {
          dom.roundCounterText.textContent = seriesRoundPrefix + (englishRoundUi ? "Standard Round " : "Обычный раунд ") + matchState.currentRoundNumber + (englishRoundUi ? " · played " : " · сыграно ") + matchState.totalPlayedRounds;
        }
      } else if (matchState.durationMode === "time") {
        dom.roundCounterText.textContent = seriesRoundPrefix + (englishRoundUi ? "Timed Duel · Round " : "Временная дуэль · раунд ") + matchState.totalPlayedRounds;
      } else {
        dom.roundCounterText.textContent = seriesRoundPrefix + (englishRoundUi ? "Round " : "Раунд ") + matchState.totalPlayedRounds + (englishRoundUi ? " of " : " из ") + matchState.totalRounds;
      }
      const playerBankMode = matchState.durationMode === "time";
      setCenterTimerVisible(!playerBankMode && Number(roundState.durationSec) > 0);
      if (roundScreen) roundScreen.classList.toggle("is-time-bank-mode", playerBankMode);
      updatePlayerTimeBankDisplay(game.getPlayerTimeBankSnapshot ? game.getPlayerTimeBankSnapshot() : null);
      updateScoreTargetPanel(matchState, currentMatchStats);

      if (isMathQuestion) {
        const mathTypeLabel = q.mathType === "equations" ? "Уравнение" : "Пример";
        const mathDifficultyLabel = q.mathDifficulty === "easy" ? "Лёгкий" : q.mathDifficulty === "hard" ? "Сложный" : "Средний";
        dom.questionCategoryTag.textContent = "МАТЕМАТИКА · " + mathTypeLabel.toUpperCase() + " · " + mathDifficultyLabel.toUpperCase();
      } else {
        dom.questionCategoryTag.textContent = q.categoryName || q.categoryId;
      }
      dom.questionPromptText.textContent = q.question;
      dom.questionTargetHighlight.textContent = "";
      dom.questionTargetHighlight.style.display = "none";

      dom.questionMediaFrame.innerHTML = "";
      const questionMedia = createMediaContent(q.media, "Иллюстрация к вопросу");
      if (questionMedia) {
        dom.questionMediaFrame.style.display = "flex";
        dom.questionMediaFrame.appendChild(questionMedia);
      } else {
        dom.questionMediaFrame.style.display = "none";
      }

      // Отрисовка 4 карточек вариантов ответа
      for (let i = 0; i < 4; i++) {
        const card = dom.answerCards[i];
        const opt = q.options[i];
        if (!card || !opt) continue;

        card.className = "answer-card";
        const p1KeyEl = card.querySelector("[data-role='p1-key']");
        const p2KeyEl = card.querySelector("[data-role='p2-key']");
        const contentEl = card.querySelector("[data-role='answer-content']");

        if (p1KeyEl) p1KeyEl.textContent = global.GeoControls.formatKeyCodeLabel(kb.p1[i]);
        if (p2KeyEl) p2KeyEl.textContent = global.GeoControls.formatKeyCodeLabel(kb.p2[i]);

        if (contentEl) {
          contentEl.innerHTML = "";
          const optionMedia = createMediaContent(opt.media, "Материал варианта " + (i + 1));
          if (optionMedia) {
            const box = document.createElement("div");
            box.className = "answer-media-box";
            box.appendChild(optionMedia);
            contentEl.appendChild(box);
          } else {
            const span = document.createElement("span");
            span.className = "answer-text";
            span.textContent = opt.text;
            contentEl.appendChild(span);
          }
        }
      }

      if (matchState.durationMode !== "time") updateTimerDisplay(roundState.durationSec * 1000, 1, roundState);
      updatePlayerTimeBankDisplay(game.getPlayerTimeBankSnapshot ? game.getPlayerTimeBankSnapshot() : null);
      updateSkipControls(roundState);
      if (isMultiple) {
        markPlayerMultipleSelection(1, roundState.p1.selectedIndices || [], false);
        markPlayerMultipleSelection(2, roundState.p2.selectedIndices || [], false);
      } else if (isSequence) {
        markPlayerSequenceSelection(1, roundState.p1.selectedIndices || [], false, roundState.p1);
        markPlayerSequenceSelection(2, roundState.p2.selectedIndices || [], false, roundState.p2);
      } else if (isMathQuestion) {
        renderMathAnswerPanel(roundState);
      }
      updateMultipleAnswerControls(roundState);
      renderAbilitiesHud(matchState, roundState);
      renderAbilityHighlights(roundState);
      applyNetworkLocalSideView();
    }

    function updateTimerDisplay(remainingMs, ratio, roundState) {
      const state = roundState || game.roundState || {};
      const phase = state.phase || "";
      const timeBankMode = Boolean(game.matchState && game.matchState.durationMode === "time");
      const hasCenterTimer = phase === "risk-selection" || phase === "prediction-selection" ||
        (phase === "playing" && !timeBankMode && Number(state.durationSec) > 0);
      setCenterTimerVisible(hasCenterTimer);
      const sec = Math.max(0, Number(remainingMs) / 1000);
      const pct = Math.max(0, Math.min(100, Number(ratio) * 100));
      if (hasCenterTimer) {
        if (dom.timerNumeric) dom.timerNumeric.textContent = sec.toFixed(1).replace(".", ",") + " с";
        if (dom.timerBarFill) dom.timerBarFill.style.width = pct.toFixed(2) + "%";
        if (dom.timerNumeric) dom.timerNumeric.classList.remove("warning", "danger");
        if (dom.timerBarFill) dom.timerBarFill.classList.remove("warning", "danger");
        const screen = document.getElementById("screen-round");
        const specialRound = Boolean(screen && screen.classList.contains("is-special-round"));
        const riskSelection = phase === "risk-selection";
        const warningThreshold = riskSelection ? 2.0 : (specialRound ? 5.0 : 6.0);
        const dangerThreshold = riskSelection ? 1.0 : 3.0;
        if (sec <= dangerThreshold) {
          if (dom.timerNumeric) dom.timerNumeric.classList.add("danger");
          if (dom.timerBarFill) dom.timerBarFill.classList.add("danger");
        } else if (sec <= warningThreshold) {
          if (dom.timerNumeric) dom.timerNumeric.classList.add("warning");
          if (dom.timerBarFill) dom.timerBarFill.classList.add("warning");
        }
      }
      if (phase === "prediction-selection" && dom.hiddenPredictionFootnote) {
        dom.hiddenPredictionFootnote.textContent = "Осталось " + sec.toFixed(1).replace(".", ",") + " с. По истечении времени автоматически фиксируется «Не успеет».";
      }
      if (phase === "secret-assignment-selection") {
        if (dom.secretAssignmentTimer) dom.secretAssignmentTimer.hidden = !Boolean(state.timerEnabled);
        if (dom.secretAssignmentTimerText && state.timerEnabled) dom.secretAssignmentTimerText.textContent = sec.toFixed(1).replace(".", ",") + " с";
        if (dom.secretAssignmentTimerFill && state.timerEnabled) dom.secretAssignmentTimerFill.style.width = pct.toFixed(2) + "%";
      }
    }

    function updatePlayerTimeBankDisplay(snapshot) {
      const active = Boolean(snapshot && snapshot.enabled);
      const values = snapshot && snapshot.remainingMs ? snapshot.remainingMs : {};
      [[1, dom.hudP1TimeBank, "p1"], [2, dom.hudP2TimeBank, "p2"]].forEach(function (entry) {
        const el = entry[1];
        if (!el) return;
        el.hidden = !active;
        el.classList.remove("warning", "danger", "paused", "locked");
        if (!active) return;
        const remaining = Math.max(0, Number(values[entry[2]]) || 0);
        el.textContent = "Время: " + (remaining / 1000).toFixed(1).replace(".", ",") + " с";
        const expired = snapshot.expired && Boolean(snapshot.expired[entry[2]]);
        const locked = snapshot.locked && Boolean(snapshot.locked[entry[2]]);
        if (expired) el.classList.add("danger");
        else if (remaining <= 10000) el.classList.add("warning");
        if (locked) el.classList.add("locked");
        if (snapshot.paused) el.classList.add("paused");
      });
    }

    function revealPlayerSelectionsOnBoard() {
      const state = game && game.roundState;
      const question = state && state.question;
      if (!question || !state) return;
      [1, 2].forEach(function (playerNum) {
        const record = playerNum === 1 ? state.p1 : state.p2;
        if (!record) return;
        if (question.difficulty === "multiple") markPlayerMultipleSelection(playerNum, record.selectedIndices || [], record.status === "answered", record, true);
        else if (question.difficulty === "sequence") markPlayerSequenceSelection(playerNum, record.selectedIndices || [], record.status === "answered", record, true);
        else if (record.status === "answered" && Number.isInteger(record.selectedIndex)) markPlayerCardSelection(playerNum, record.selectedIndex, record.responseTimeMs, true);
      });
    }

    function refreshOpponentSelectionIndicators() {
      const state = game && game.roundState;
      const question = state && state.question;
      if (!question || !state) return;
      if (question.difficulty === "multiple") {
        [1, 2].forEach(function (playerNum) {
          const record = playerNum === 1 ? state.p1 : state.p2;
          if (record) markPlayerMultipleSelection(playerNum, record.selectedIndices || [], record.status === "answered", record);
        });
      } else if (question.difficulty === "sequence") {
        [1, 2].forEach(function (playerNum) {
          const record = playerNum === 1 ? state.p1 : state.p2;
          if (record) markPlayerSequenceSelection(playerNum, record.selectedIndices || [], record.status === "answered", record);
        });
      } else {
        [1, 2].forEach(function (playerNum) {
          const record = playerNum === 1 ? state.p1 : state.p2;
          if (record && record.status === "answered" && Number.isInteger(record.selectedIndex)) {
            markPlayerCardSelection(playerNum, record.selectedIndex, record.responseTimeMs);
          }
        });
      }
    }

    function markPlayerCardSelection(playerNum, optionIndex, elapsedMs, forceVisible) {
      const card = dom.answerCards[optionIndex];
      const className = playerNum === 1 ? "selected-p1" : "selected-p2";
      dom.answerCards.forEach(function (answerCard) { if (answerCard) answerCard.classList.remove(className); });
      const timeStr = global.GeoTimer.formatResponseTime(elapsedMs, 3);
      if (playerNum === 1) {
        if (card && !shouldConcealPlayerSelection(playerNum, forceVisible)) card.classList.add("selected-p1");
        dom.hudP1Card.classList.add("locked-p1");
        dom.hudP1Status.textContent = "Ответ принят (" + timeStr + ")";
        dom.hudP1Status.className = "player-status-pill answered";
      } else {
        if (card && !shouldConcealPlayerSelection(playerNum, forceVisible)) card.classList.add("selected-p2");
        dom.hudP2Card.classList.add("locked-p2");
        dom.hudP2Status.textContent = "Ответ принят (" + timeStr + ")";
        dom.hudP2Status.className = "player-status-pill answered";
      }
    }

    function revealCorrectCardOnBoard(correctIndex) {
      const correct = Array.isArray(correctIndex) ? new Set(correctIndex) : new Set([correctIndex]);
      for (let i = 0; i < 4; i++) {
        const card = dom.answerCards[i];
        if (!card) continue;
        if (correct.has(i)) card.classList.add("reveal-correct");
        else card.classList.add("reveal-wrong");
      }
    }

    // ==================== ЭКРАН РЕЗУЛЬТАТА РАУНДА ====================
    function renderConfidenceResultDetail(target, confidence, beforeRiskDelta, finalDelta) {
      if (!target) return;
      if (!confidence || !confidence.enabled) {
        target.hidden = true;
        target.textContent = "";
        return;
      }
      const before = global.GeoScoring.formatScore(beforeRiskDelta, true);
      const after = global.GeoScoring.formatScore(finalDelta, true);
      const modifier = global.GeoScoring.formatScore(confidence.modifier, true);
      let detail;
      if (confidence.outcome === "timeout") {
        detail = "Базовый результат: " + before + " · тайм-аут не изменяет штраф из-за выбора уверенности.";
      } else if (confidence.outcome === "skipped") {
        detail = "Отказ от ответа: применено отдельное правило отказа · итог: " + after + ". Модификатор уверенности не начислялся повторно.";
      } else if (confidence.modifier > 0) {
        detail = "До уверенности: " + before + " · бонус уверенности: " + modifier + " · итого: " + after + ".";
      } else if (confidence.modifier < 0) {
        detail = "До уверенности: " + before + " · дополнительная потеря за уверенную ошибку: " + modifier + " · итого: " + after + ".";
      } else {
        detail = "Осторожный выбор: базовый результат " + before + " · итого: " + after + ".";
      }
      if (confidence.autoSelected) detail += " Выбор «Осторожно» установлен автоматически.";
      target.textContent = detail;
      target.hidden = false;
    }

    function renderRoundSummaryScreen(matchState, roundState, evalResult, currentMatchStats) {
      const resultP1Title = document.querySelector("#screen-round-result .player-result-card.p1-card > div:first-child");
      const resultP2Title = document.querySelector("#screen-round-result .player-result-card.p2-card > div:first-child");
      if (resultP1Title) resultP1Title.textContent = matchState.soloMode ? "Игрок" : "Левый игрок";
      if (resultP2Title) resultP2Title.textContent = matchState.botMode ? "Компьютер" : "Правый игрок";
      renderSecretAssignmentHud(networkMode ? getSecretAssignmentViewerState(matchState, network.localSide) : matchState);
      controls.multipleChoiceMode = false;
      controls.mathInputMode = false;
      if (dom.multipleAnswerActions) dom.multipleAnswerActions.hidden = true;
      if (dom.mathAnswerPanel) dom.mathAnswerPanel.hidden = true;
      const roundScreen = document.getElementById("screen-round");
      if (roundScreen) roundScreen.classList.remove("is-math-round");
      const q = roundState.question;
      const correctOption = q.correctOption;
      const isMathQuestion = roundState.roundType === "math";

      const englishUI = isEnglishUI();
      dom.resRoundTitle.textContent = isMathQuestion
        ? (englishUI ? "MATH ROUND COMPLETE" : "МАТЕМАТИЧЕСКИЙ РАУНД ЗАВЕРШЁН")
        : roundState.roundType === "special"
        ? (englishUI ? "CHALLENGE QUESTION COMPLETE" : "КОНТРОЛЬНЫЙ ВОПРОС ЗАВЕРШЁН")
        : matchState.durationMode === "time"
          ? (englishUI ? "Question complete · timed duel" : "Вопрос завершён · временная дуэль")
        : matchState.durationMode === "score"
          ? (roundState.isScoreOvertimeRound
              ? (englishUI ? "Overtime round " + matchState.overtimeRounds + " complete" : "Дополнительный раунд " + matchState.overtimeRounds + " завершён")
              : (englishUI ? "Regular round " + matchState.currentRoundNumber + " complete" : "Обычный раунд " + matchState.currentRoundNumber + " завершён"))
          : (englishUI
              ? "Round " + matchState.totalPlayedRounds + " of " + matchState.totalRounds + " completed"
              : "Раунд " + matchState.totalPlayedRounds + " из " + matchState.totalRounds + " завершён");
      const isMultipleQuestion = q && q.difficulty === "multiple";
      const isSequenceQuestion = q && q.difficulty === "sequence";
      const correctIndices = isMultipleQuestion && Array.isArray(q.correctIndices) ? q.correctIndices : [];
      const correctSequenceIndices = isSequenceQuestion && Array.isArray(q.correctSequenceIndices) ? q.correctSequenceIndices : [];
      const correctTexts = isMultipleQuestion ? correctIndices.map(function (index) { return q.options[index] ? q.options[index].text : ""; }).filter(Boolean) : [];
      const correctSequenceTexts = isSequenceQuestion ? correctSequenceIndices.map(function (index) { return q.options[index] ? q.options[index].text : ""; }).filter(Boolean) : [];
      if (dom.resCorrectAnswerLabel) {
        dom.resCorrectAnswerLabel.textContent = isMathQuestion ? (q.mathType === "equations" ? "Значение x" : "Правильный числовой ответ") : isMultipleQuestion ? "Правильные ответы" : isSequenceQuestion ? "Правильная последовательность" : "Правильный ответ";
      }
      if (isMathQuestion) {
        dom.resCorrectAnswerText.classList.remove("multiple-correct-answer-list");
        dom.resCorrectAnswerText.textContent = String(q.correctValue);
      } else if (isMultipleQuestion) {
        // Для множественной сложности каждый правильный вариант — отдельная строка.
        // Не используем innerHTML: тексты вопросов вставляются только через textContent.
        dom.resCorrectAnswerText.classList.add("multiple-correct-answer-list");
        dom.resCorrectAnswerText.replaceChildren();
        const heading = document.createElement("div");
        heading.className = "multiple-correct-answer-heading";
        heading.textContent = correctTexts.length
          ? "Верные варианты (" + correctTexts.length + ")"
          : "Правильных ответов нет (0 из 4)";
        dom.resCorrectAnswerText.appendChild(heading);
        if (correctTexts.length) {
          const list = document.createElement("div");
          list.className = "multiple-correct-answer-items";
          correctTexts.forEach(function (answerText) {
            const item = document.createElement("div");
            item.className = "multiple-correct-answer-item";
            item.textContent = answerText;
            list.appendChild(item);
          });
          dom.resCorrectAnswerText.appendChild(list);
        }
      } else if (isSequenceQuestion) {
        dom.resCorrectAnswerText.classList.remove("multiple-correct-answer-list");
        dom.resCorrectAnswerText.replaceChildren();
        const list = document.createElement("div");
        list.className = "sequence-correct-answer-list";
        correctSequenceTexts.forEach(function (answerText, index) {
          const item = document.createElement("div");
          item.className = "sequence-correct-answer-item";
          const number = document.createElement("strong");
          number.textContent = String(index + 1) + ".";
          const text = document.createElement("span");
          text.textContent = answerText;
          item.appendChild(number);
          item.appendChild(text);
          list.appendChild(item);
        });
        dom.resCorrectAnswerText.appendChild(list);
      } else {
        dom.resCorrectAnswerText.classList.remove("multiple-correct-answer-list");
        dom.resCorrectAnswerText.textContent = correctOption ? correctOption.text : "Правильный ответ";
      }

      dom.resCorrectMediaBox.innerHTML = "";
      const resultMediaData = (correctOption && correctOption.media) ? correctOption.media : q.media;
      const resultMedia = createMediaContent(resultMediaData, "Материал правильного ответа");
      if (resultMedia) {
        dom.resCorrectMediaBox.style.display = "flex";
        dom.resCorrectMediaBox.appendChild(resultMedia);
      } else {
        dom.resCorrectMediaBox.style.display = "none";
      }
      if (dom.resAnswerExplanation) {
        // Для множественного и последовательного вопроса отдельное объяснение
        // дублирует уже показанный ключ ответа и убирается из итогового экрана.
        const showExplanation = !isMultipleQuestion && !isSequenceQuestion && Boolean(q.explanation);
        dom.resAnswerExplanation.style.display = showExplanation ? "block" : "none";
        dom.resAnswerExplanation.textContent = showExplanation ? q.explanation : "";
      }

      dom.resSituationText.hidden = Boolean(isMultipleQuestion || isSequenceQuestion);
      dom.resSituationText.textContent = (isMultipleQuestion || isSequenceQuestion) ? "" : evalResult.explanation;
      const streakNotes = [];
      const isSoloRound = Boolean(matchState.soloMode);
      const soloPlayerLabel = isSoloRound ? "Игрок" : "Левый игрок";
      if (roundState.roundType !== "special" && evalResult.p1StreakBonus > 0) streakNotes.push(soloPlayerLabel + ": серия " + evalResult.streaks.p1 + ", бонус " + global.GeoScoring.formatScore(evalResult.p1StreakBonus, true) + ".");
      if (!isSoloRound && roundState.roundType !== "special" && evalResult.p2StreakBonus > 0) streakNotes.push(getOpponentDisplayName() + ": серия " + evalResult.streaks.p2 + ", бонус " + global.GeoScoring.formatScore(evalResult.p2StreakBonus, true) + ".");
      if (roundState.roundType !== "special" && evalResult.p1CompensatedPenalty) streakNotes.push(soloPlayerLabel + ": компенсация за серию соперника, штраф −0,5.");
      if (!isSoloRound && roundState.roundType !== "special" && evalResult.p2CompensatedPenalty) streakNotes.push(getOpponentDisplayName() + ": компенсация за серию соперника, штраф −0,5.");
      if (roundState.roundType !== "special" && evalResult.p1StreakBroken) streakNotes.push("Серия " + soloPlayerLabel + " прервана.");
      if (!isSoloRound && roundState.roundType !== "special" && evalResult.p2StreakBroken) streakNotes.push("Серия " + getOpponentDisplayName() + " прервана.");
      if (roundState.roundType !== "special" && evalResult.confidence && evalResult.confidence.enabled) {
        (isSoloRound ? [["Игрок", "p1"]] : [["Левый игрок", "p1"], [getOpponentDisplayName(), "p2"]]).forEach(function (entry) {
          const risk = evalResult.confidence[entry[1]];
          if (!risk) return;
          if (risk.outcome === "timeout") streakNotes.push(entry[0] + ": базовый штраф за тайм-аут −1 независимо от выбора уверенности.");
          else if (risk.outcome === "skipped") streakNotes.push(entry[0] + ": отказ обработан по отдельному правилу, модификатор уверенности повторно не начислялся.");
          else if (risk.modifier > 0) streakNotes.push(entry[0] + ": уверенный правильный ответ, бонус " + global.GeoScoring.formatScore(risk.modifier, true) + ".");
          else if (risk.modifier < 0) streakNotes.push(entry[0] + ": уверенная ошибка, дополнительная потеря " + global.GeoScoring.formatScore(risk.modifier) + ".");
          else streakNotes.push(entry[0] + ": выбор «Осторожно», без модификатора уверенности.");
          if (risk.autoSelected) streakNotes.push(entry[0] + ": вариант «Осторожно» выбран автоматически по истечении времени.");
        });
      }
      if (matchState.durationMode === "score") {
        if (roundState.scoreOvertimeStarted) {
          streakNotes.push("Оба игрока достигли цели " + global.GeoScoring.formatScore(matchState.targetScore) + " с равным счётом. Начинается дополнительная игра: победит игрок, который после завершения раунда окажется впереди.");
        } else if (matchState.pendingMatchEnd) {
          streakNotes.push(isSoloRound
            ? "Целевое количество очков достигнуто. После просмотра результата одиночная игра будет завершена."
            : "Целевое количество очков достигнуто. После просмотра результата матч будет завершён.");
        } else if (matchState.overtimeActive) {
          streakNotes.push("Продолжается дополнительная игра. Текущий счёт: " + global.GeoScoring.formatScore(currentMatchStats.p1.score) + " : " + global.GeoScoring.formatScore(currentMatchStats.p2.score) + ".");
        }
      }
      if (streakNotes.length) dom.resSituationText.textContent += " " + streakNotes.join(" ");

      // Подробное текстовое описание скрытого прогноза удалено из итогового экрана:
      // оно слишком длинное и не помещается в доступную область ни в одной локализации.

      // Левый игрок
      fillPlayerRoundResult(
        roundState.p1,
        evalResult.p1Delta,
        currentMatchStats.p1.score,
        dom.resP1Answer,
        dom.resP1Status,
        dom.resP1Time,
        dom.resP1Delta,
        dom.resP1Total
      );

      // Компьютер или второй человек (слот P2)
      fillPlayerRoundResult(
        roundState.p2,
        evalResult.p2Delta,
        currentMatchStats.p2.score,
        dom.resP2Answer,
        dom.resP2Status,
        dom.resP2Time,
        dom.resP2Delta,
        dom.resP2Total
      );
      renderConfidenceResultDetail(dom.resP1ConfidenceDetail, (isMultipleQuestion || isSequenceQuestion) ? null : (evalResult.confidence && evalResult.confidence.p1),
        evalResult.p1PreRiskDelta, evalResult.p1Delta);
      renderConfidenceResultDetail(dom.resP2ConfidenceDetail, (isMultipleQuestion || isSequenceQuestion) ? null : (evalResult.confidence && evalResult.confidence.p2),
        evalResult.p2PreRiskDelta, evalResult.p2Delta);

      const controlQuestionDue = roundState.roundType === "normal" && matchState.specialQuestionsEnabled &&
        Number.isInteger(matchState.nextSpecialRoundInterval) &&
        matchState.completedNormalRoundsSinceSpecial >= matchState.nextSpecialRoundInterval;
      if (matchState.pendingMatchEnd || (matchState.durationMode === "rounds" && matchState.totalPlayedRounds >= matchState.totalRounds)) {
        dom.btnNextRound.textContent = "Показать итоги матча →";
      } else if (controlQuestionDue) {
        dom.btnNextRound.textContent = "Контрольный вопрос →";
      } else if (matchState.durationMode === "score" && matchState.overtimeActive) {
        dom.btnNextRound.textContent = "Продолжить дополнительную игру →";
      } else {
        dom.btnNextRound.textContent = "Следующий раунд →";
      }
    }

    function fillPlayerRoundResult(pData, delta, totalScore, elAns, elStatus, elTime, elDelta, elTotal) {
      elAns.textContent = pData.selectedLabel || "Нет ответа";
      if (pData.status === "skipped") {
        elStatus.textContent = "Отказ от ответа";
        elStatus.style.color = "var(--text-secondary)";
      } else if (pData.status === "timeout") {
        elStatus.textContent = "Тайм-аут";
        elStatus.style.color = "var(--status-wrong)";
      } else if (pData.status === "interrupted") {
        elStatus.textContent = pData.timeBankExpired ? "Общее время истекло" : "Раунд прерван завершением матча";
        elStatus.style.color = "var(--text-secondary)";
      } else if (typeof pData.sequenceAccuracy === "number" && Number.isFinite(pData.sequenceAccuracy)) {
        const matched = Number(pData.sequenceCorrectPositions) || 0;
        const length = Number(pData.sequenceLength) || 0;
        if (pData.isCorrect === true) {
          elStatus.textContent = "Точная последовательность · " + matched + "/" + length + " позиций";
          elStatus.style.color = "var(--status-correct)";
        } else if (matched > 0) {
          elStatus.textContent = "Частично · " + matched + "/" + length + " правильных позиций";
          elStatus.style.color = "var(--text-primary)";
        } else {
          elStatus.textContent = "Нет верных позиций · 0/" + length;
          elStatus.style.color = "var(--status-wrong)";
        }
      } else if (pData.multipleAccuracy !== null && pData.multipleAccuracy !== undefined && Number.isFinite(Number(pData.multipleAccuracy))) {
        const net = Number.isFinite(Number(pData.multipleNetCorrect)) ? Number(pData.multipleNetCorrect) : 0;
        const selectedCorrect = Number.isFinite(Number(pData.multipleSelectedCorrect)) ? Number(pData.multipleSelectedCorrect) : 0;
        const selectedWrong = Number.isFinite(Number(pData.multipleSelectedWrong)) ? Number(pData.multipleSelectedWrong) : 0;
        const correctCount = Number.isFinite(Number(pData.multipleCorrectCount)) ? Number(pData.multipleCorrectCount) : 0;
        if (pData.isCorrect) {
          elStatus.textContent = "Точно · " + selectedCorrect + "/" + correctCount + " правильных";
          elStatus.style.color = "var(--status-correct)";
        } else if (net >= 1) {
          elStatus.textContent = "Частично · +" + net + " к расчёту (верных " + selectedCorrect + ", неверных " + selectedWrong + ")";
          elStatus.style.color = "var(--text-primary)";
        } else {
          elStatus.textContent = "Не достигнут минимум · итог " + net + " (верных " + selectedCorrect + ", неверных " + selectedWrong + ")";
          elStatus.style.color = "var(--status-wrong)";
        }
      } else if (pData.isCorrect) {
        elStatus.textContent = "Правильно";
        elStatus.style.color = "var(--status-correct)";
      } else {
        elStatus.textContent = "Неправильно";
        elStatus.style.color = "var(--status-wrong)";
      }

      elTime.textContent = pData.status === "skipped"
        ? (Number.isFinite(pData.skipTimeMs) ? "Отказ через " + global.GeoTimer.formatResponseTime(pData.skipTimeMs, 3) : "—")
        : global.GeoTimer.formatResponseTime(pData.responseTimeMs, 3);
      elDelta.textContent = global.GeoScoring.formatScore(delta, true);
      elDelta.className = "delta-score " + (delta > 0 ? "delta-positive" : delta < 0 ? "delta-negative" : "delta-neutral");
      elTotal.textContent = global.GeoScoring.formatScore(totalScore, false);
    }

    // ==================== ФИНАЛЬНЫЙ ЭКРАН И ПОСЛЕМАТЧЕВАЯ АНАЛИТИКА ====================
    function isEnglishUI() {
      return Boolean(global.GameI18n && global.GameI18n.getLanguage() === "en");
    }

    function localizeUiText(value) {
      const text = value == null ? "" : String(value);
      return isEnglishUI() && global.GameI18n ? global.GameI18n.t(text) : text;
    }

    function formatPercent(value) {
      if (typeof value !== "number" || !Number.isFinite(value)) return "—";
      const formatted = value.toFixed(1);
      return (isEnglishUI() ? formatted : formatted.replace(".", ",")) + "%";
    }

    function formatAverageTime(value) {
      const formatted = global.GeoTimer.formatResponseTime(value, 2);
      return isEnglishUI() ? formatted.replace(",", ".").replace(/\s*с$/, " s") : formatted;
    }

    function formatAggregate(aggregate) {
      if (!aggregate || !aggregate.questions) return "—";
      if (isEnglishUI()) {
        return aggregate.correct + "/" + aggregate.questions + " fully correct · " + formatPercent(aggregate.accuracyPercent) +
          (aggregate.partial ? " · partially correct " + aggregate.partial : "") +
          " · incorrect " + aggregate.wrong + " · passes " + (aggregate.refused || 0) +
          " · timeouts " + (aggregate.timeouts || 0) +
          " · avg. " + formatAverageTime(aggregate.averageTimeMs);
      }
      return aggregate.correct + "/" + aggregate.questions + " точных · " + formatPercent(aggregate.accuracyPercent) +
        (aggregate.partial ? " · частичных " + aggregate.partial : "") +
        " · ошибок " + aggregate.wrong + " · отказов " + (aggregate.refused || 0) +
        " · тайм-аутов " + (aggregate.timeouts || 0) +
        " · ср. " + formatAverageTime(aggregate.averageTimeMs);
    }

    function appendText(parent, tag, className, value) {
      const el = document.createElement(tag || "div");
      if (className) el.className = className;
      el.textContent = localizeUiText(value);
      parent.appendChild(el);
      return el;
    }

    function makeAnalyticsPlayerPanel(playerKey, titleText, metrics) {
      const panel = document.createElement("div");
      panel.className = "analytics-player-panel " + (playerKey === "p1" ? "p1" : "p2");
      appendText(panel, "h5", "analytics-player-title", titleText);
      const grid = document.createElement("div");
      grid.className = "analytics-metric-grid";
      const cards = isEnglishUI() ? [
        ["Accuracy", formatPercent(metrics.accuracyPercent), metrics.correct + (metrics.correct === 1 ? " correct answer out of " : " correct answers out of ") + metrics.questions + " questions"],
        ["Fully correct answers", metrics.correct, "Answers that were completely correct"],
        ["Partially correct answers", metrics.partial || 0, "Multiple-choice and ordering responses that earned partial credit"],
        ["Ordering questions", metrics.sequenceQuestions || 0, "Standard and challenge ordering questions"],
        ["Ordering accuracy", formatPercent(metrics.sequenceAccuracyPercent), "Average proportion of items placed in the correct position"],
        ["Incorrect answers", metrics.wrong, "Answers that received no credit"],
        ["Average response time", formatAverageTime(metrics.averageTimeMs), "Across all submitted answers"],
        ["Average response time for correct answers", formatAverageTime(metrics.averageCorrectTimeMs), "Correct answers only"],
        ["Average response time for incorrect answers", formatAverageTime(metrics.averageWrongTimeMs), "Incorrect answers only"]
      ] : [
        ["Точность", formatPercent(metrics.accuracyPercent), metrics.correct + " точных из " + metrics.questions + " вопросов"],
        ["Точные ответы", metrics.correct, "полностью верные ответы"],
        ["Частично верные", metrics.partial || 0, "множественные и последовательные ответы с неполным совпадением"],
        ["Последовательные вопросы", metrics.sequenceQuestions || 0, "обычные и контрольные последовательности"],
        ["Точность последовательностей", formatPercent(metrics.sequenceAccuracyPercent), "доля совпавших позиций в среднем"],
        ["Ошибки", metrics.wrong, "ответы с нулевой точностью"],
        ["Среднее время", formatAverageTime(metrics.averageTimeMs), "по всем данным ответам"],
        ["Среднее время правильного ответа", formatAverageTime(metrics.averageCorrectTimeMs), "только правильные ответы"],
        ["Среднее время ошибочного ответа", formatAverageTime(metrics.averageWrongTimeMs), "только неправильные ответы"]
      ];
      cards.forEach(function (card) {
        const item = document.createElement("div");
        item.className = "analytics-metric-card";
        appendText(item, "span", "analytics-metric-label", card[0]);
        appendText(item, "strong", "analytics-metric-value", card[1]);
        appendText(item, "small", "analytics-metric-note", card[2]);
        grid.appendChild(item);
      });
      panel.appendChild(grid);
      return panel;
    }

    function appendAnalyticsTableRow(tbody, label, p1Value, p2Value) {
      const tr = document.createElement("tr");
      appendText(tr, "td", "analytics-row-label", label);
      appendText(tr, "td", "analytics-p1-value", p1Value);
      appendText(tr, "td", "analytics-p2-value", p2Value);
      tbody.appendChild(tr);
    }

    function renderFinalScreen(summary, matchMetrics, specialSkipMessage, matchRecord, completedSeriesState) {
      lastFinalScreenArgs = [summary, matchMetrics, specialSkipMessage, matchRecord, completedSeriesState];
      renderSecretAssignmentFinal(summary && summary.secretAssignments);
      const englishUI = isEnglishUI();
      const soloMode = Boolean(summary.soloMode || game.matchState.soloMode);
      const botMode = Boolean(summary.botMode || game.matchState.botMode);
      const opponentName = botMode ? (englishUI ? "CPU" : "Компьютер") : (englishUI ? "Player 2" : "Правый игрок");
      const playerOneName = englishUI ? "Player 1" : "Левый игрок";

      if (soloMode) {
        dom.finalWinnerBanner.textContent = englishUI ? "Solo game completed" : "Одиночная игра завершена";
        dom.finalWinnerBanner.style.color = "var(--p1-color)";
      } else if (summary.winner === "p1") {
        dom.finalWinnerBanner.textContent = englishUI ? "Player 1 wins!" : "Победил Левый игрок!";
        dom.finalWinnerBanner.style.color = "var(--p1-color)";
      } else if (summary.winner === "p2") {
        dom.finalWinnerBanner.textContent = englishUI ? (botMode ? "The CPU wins!" : "Player 2 wins!") : (botMode ? "Победил Компьютер!" : "Победил Правый игрок!");
        dom.finalWinnerBanner.style.color = "var(--p2-color)";
      } else {
        dom.finalWinnerBanner.textContent = englishUI ? "It's a draw!" : "Ничья!";
        dom.finalWinnerBanner.style.color = "var(--text-primary)";
      }

      const normalRounds = summary.normalRounds != null ? summary.normalRounds : summary.rounds;
      const specialRounds = summary.specialRounds != null ? summary.specialRounds : 0;
      const completedRounds = summary.rounds != null ? summary.rounds : normalRounds + specialRounds;
      const durationValue = typeof summary.durationMs === "number"
        ? global.GeoTimer.formatResponseTime(summary.durationMs, 1)
        : "";
      const durationText = durationValue
        ? (englishUI ? " · duration " + durationValue.replace(",", ".").replace(/\s*с$/, " s") : " · продолжительность " + durationValue)
        : "";
      if (englishUI) {
        dom.finalWinnerSub.textContent = (soloMode
          ? "Your score: " + global.GeoScoring.formatScore(summary.p1Score)
          : "Final score: " + global.GeoScoring.formatScore(summary.p1Score) + " : " + global.GeoScoring.formatScore(summary.p2Score) +
            " · margin: " + global.GeoScoring.formatScore(Math.abs(summary.p1Score - summary.p2Score))) +
          " · standard rounds: " + normalRounds + " · challenge questions: " + specialRounds +
          " · completed rounds: " + completedRounds + durationText;
      } else {
        dom.finalWinnerSub.textContent = (soloMode
          ? "Ваш результат: " + global.GeoScoring.formatScore(summary.p1Score)
          : "Итоговый счёт: " + global.GeoScoring.formatScore(summary.p1Score) + " : " + global.GeoScoring.formatScore(summary.p2Score) +
            " · разница: " + global.GeoScoring.formatScore(Math.abs(summary.p1Score - summary.p2Score))) +
          " · обычных раундов: " + normalRounds + " · контрольных: " + specialRounds +
          " · всего завершено: " + completedRounds + durationText;
      }

      const matchConfig = matchRecord && matchRecord.config ? matchRecord.config : {};
      const durationMode = matchConfig.durationMode || summary.durationMode || "rounds";
      if (durationMode === "time" && summary.timeBankResult) {
        const result = summary.timeBankResult;
        const seconds = Number(result.secondsPerPoint) || 5;
        const fmt = function (value) {
          const formatted = Number(value || 0).toFixed(2);
          return englishUI ? formatted : formatted.replace(".", ",");
        };
        const p1Remain = Math.max(0, Number(result.remainingMs && result.remainingMs.p1) || 0) / 1000;
        const p2Remain = Math.max(0, Number(result.remainingMs && result.remainingMs.p2) || 0) / 1000;
        const p1Bonus = Number(result.p1TimeBonus) || 0;
        const p2Bonus = Number(result.p2TimeBonus) || 0;
        if (englishUI) {
          dom.finalWinnerSub.textContent += soloMode
            ? " · mode: personal time bank · remaining: " + fmt(p1Remain) + " s · conversion: " + seconds + " s = 1 point · final score including time: " + fmt(result.p1EffectiveScore) + " (time bonus " + fmt(p1Bonus) + ")"
            : " · mode: until a player's time bank runs out · remaining: " + fmt(p1Remain) + " s / " + fmt(p2Remain) +
              " s · conversion: " + seconds + " s = 1 point · final score including time: " + fmt(result.p1EffectiveScore) + " : " + fmt(result.p2EffectiveScore) +
              " (time bonus " + fmt(p1Bonus) + " / " + fmt(p2Bonus) + ")";
        } else {
          dom.finalWinnerSub.textContent += soloMode
            ? " · режим: личный запас времени · осталось: " + fmt(p1Remain) + " с · перевод: " + seconds + " с = 1 очко · итог с учётом времени: " + fmt(result.p1EffectiveScore) + " (бонус времени " + fmt(p1Bonus) + ")"
            : " · режим: до истечения личного запаса времени · остаток: " + fmt(p1Remain) + " с / " + fmt(p2Remain) +
              " с · перевод: " + seconds + " с = 1 очко · итог с учётом времени: " + fmt(result.p1EffectiveScore) + " : " + fmt(result.p2EffectiveScore) +
              " (бонус времени " + fmt(p1Bonus) + " / " + fmt(p2Bonus) + ")";
        }
      }
      if (durationMode === "score") {
        const target = Number(matchConfig.targetScore || summary.targetScore);
        let durationInfo = englishUI
          ? " · mode: first to " + global.GeoScoring.formatScore(target) + " points"
          : " · режим: до " + global.GeoScoring.formatScore(target) + " очков";
        if (summary.overtimeActive || (matchRecord && matchRecord.matchDuration && matchRecord.matchDuration.overtimeStarted)) {
          durationInfo += englishUI
            ? " · overtime game: " + (Number(summary.overtimeRounds) || 0) + " rounds"
            : " · дополнительная игра: " + (Number(summary.overtimeRounds) || 0) + " раундов";
          if (summary.overtimeStartScores) {
            durationInfo += englishUI
              ? " · score at overtime start: " + global.GeoScoring.formatScore(summary.overtimeStartScores.p1) + " : " + global.GeoScoring.formatScore(summary.overtimeStartScores.p2)
              : " · счёт при её начале " + global.GeoScoring.formatScore(summary.overtimeStartScores.p1) + " : " + global.GeoScoring.formatScore(summary.overtimeStartScores.p2);
          }
        }
        if (summary.endReason === "question-pool-exhausted") {
          durationInfo += englishUI
            ? " · the question pool was exhausted before the target was reached; the final score determined the result"
            : " · пул вопросов исчерпан до достижения цели; результат определён по итоговому счёту";
        }
        dom.finalWinnerSub.textContent += durationInfo;
      }
      const skipNote = document.getElementById("final-special-skip-note");
      if (skipNote) {
        skipNote.textContent = englishUI ? localizeUiText(specialSkipMessage || "") : (specialSkipMessage || "");
        skipNote.hidden = !specialSkipMessage;
      }

      const analytics = matchRecord && matchRecord.analytics
        ? matchRecord.analytics
        : (matchRecord && Array.isArray(matchRecord.roundHistory)
          ? global.GeoMatchAnalytics.build(matchRecord.roundHistory, {
            durationMs: matchRecord.durationMs,
            skipEnabled: Boolean(matchRecord.config && matchRecord.config.answerOrRefusalEnabled),
            riskEnabled: Boolean(matchRecord.config && matchRecord.config.riskEnabled),
            riskFrequencyMode: matchRecord.config && matchRecord.config.riskFrequencyMode,
            riskFrequency: matchRecord.config && matchRecord.config.riskFrequency,
            riskRandomChance: matchRecord.config && matchRecord.config.riskRandomChance,
            riskRandomChanceMinPercent: matchRecord.config && matchRecord.config.riskRandomChanceMinPercent,
            riskRandomChanceMaxPercent: matchRecord.config && matchRecord.config.riskRandomChanceMaxPercent
          })
          : null);
      if (analytics) {
        renderMatchAnalytics(analytics, matchRecord.roundHistory || []);
      } else {
        renderUnavailableAnalytics();
      }
      const series = completedSeriesState || seriesState;
      renderSeriesFinalPanel(series);
      // Analytics panels are created dynamically; render the selected language at source.
      syncGameModeUI(soloMode ? "solo" : (botMode ? "bot" : "duo"));
      if (series && series.enabled && soloMode) {
        const gameNumber = Number(series.currentGame) || Number(series.completedGames) || 1;
        if (series.isComplete) {
          dom.finalWinnerBanner.textContent = englishUI ? "Solo series completed" : "Серия одиночных игр завершена";
          if (dom.finalScreenKicker) dom.finalScreenKicker.textContent = englishUI ? "SOLO SERIES COMPLETE" : "СЕРИЯ ОДИНОЧНЫХ ИГР ЗАВЕРШЕНА";
        } else {
          dom.finalWinnerBanner.textContent = englishUI ? "Solo Game " + gameNumber + " completed" : "Одиночная игра " + gameNumber + " завершена";
          if (dom.finalScreenKicker) dom.finalScreenKicker.textContent = englishUI ? "GAME " + gameNumber + " OF " + series.totalGames + " COMPLETE" : "ИГРА " + gameNumber + " ИЗ " + series.totalGames + " ЗАВЕРШЕНА";
        }
        dom.finalWinnerSub.textContent = englishUI
          ? "Your score: " + global.GeoScoring.formatScore(summary.p1Score) + " · games completed: " + (Number(series.completedGames) || 0) + " of " + series.totalGames
          : "Ваш результат: " + global.GeoScoring.formatScore(summary.p1Score) + " · завершено игр: " + (Number(series.completedGames) || 0) + " из " + series.totalGames;
      } else if (series && series.enabled) {
        const gameNumber = Number(series.currentGame) || Number(series.completedGames) || 1;
        if (series.isComplete) {
          const seriesWinner = Number(series.p1Wins) > Number(series.p2Wins) ? "p1" :
            (Number(series.p2Wins) > Number(series.p1Wins) ? "p2" : "draw");
          if (seriesWinner === "p1") {
            dom.finalWinnerBanner.textContent = englishUI ? "Player 1 won the series!" : "Левый игрок выиграл серию!";
            dom.finalWinnerBanner.style.color = "var(--p1-color)";
          } else if (seriesWinner === "p2") {
            dom.finalWinnerBanner.textContent = englishUI ? (botMode ? "The CPU won the series!" : "Player 2 won the series!") : getOpponentDisplayName() + " выиграл серию!";
            dom.finalWinnerBanner.style.color = "var(--p2-color)";
          } else {
            dom.finalWinnerBanner.textContent = englishUI ? "The series ended in a draw!" : "Серия завершилась вничью!";
            dom.finalWinnerBanner.style.color = "var(--text-primary)";
          }
          if (dom.finalScreenKicker) dom.finalScreenKicker.textContent = englishUI ? "GAME SERIES COMPLETE" : "СЕРИЯ ИГР ЗАВЕРШЕНА";
          dom.finalWinnerSub.textContent = englishUI
            ? "Series score: " + (Number(series.p1Wins) || 0) + " : " + (Number(series.p2Wins) || 0) +
              " · draws: " + (Number(series.draws) || 0) + " · games played: " + (Number(series.completedGames) || 0) + " of " + series.totalGames +
              " · last game score: " + global.GeoScoring.formatScore(summary.p1Score) + " : " + global.GeoScoring.formatScore(summary.p2Score)
            : "Счёт по играм: " + (Number(series.p1Wins) || 0) + " : " + (Number(series.p2Wins) || 0) +
              " · ничьих: " + (Number(series.draws) || 0) + " · сыграно игр: " + (Number(series.completedGames) || 0) + " из " + series.totalGames +
              " · счёт последней игры: " + global.GeoScoring.formatScore(summary.p1Score) + " : " + global.GeoScoring.formatScore(summary.p2Score);
        } else {
          if (dom.finalScreenKicker) dom.finalScreenKicker.textContent = englishUI ? "GAME " + gameNumber + " OF " + series.totalGames + " COMPLETE" : "ИГРА " + gameNumber + " ИЗ " + series.totalGames + " ЗАВЕРШЕНА";
          if (summary.winner === "p1") dom.finalWinnerBanner.textContent = englishUI ? "Player 1 won Game " + gameNumber + "!" : "Левый игрок выиграл игру " + gameNumber + "!";
          else if (summary.winner === "p2") dom.finalWinnerBanner.textContent = englishUI ? (botMode ? "The CPU won Game " + gameNumber + "!" : "Player 2 won Game " + gameNumber + "!") : (botMode ? "Компьютер" : "Правый игрок") + " выиграл игру " + gameNumber + "!";
          else dom.finalWinnerBanner.textContent = englishUI ? "Draw in Game " + gameNumber + "!" : "Ничья в игре " + gameNumber + "!";
          dom.finalWinnerSub.textContent += englishUI
            ? " · Series score: " + (Number(series.p1Wins) || 0) + " : " + (Number(series.p2Wins) || 0) + " · games played: " + (Number(series.completedGames) || 0) + " of " + series.totalGames
            : " · Счёт серии: " + (Number(series.p1Wins) || 0) + " : " + (Number(series.p2Wins) || 0) + " · сыграно " + (Number(series.completedGames) || 0) + " из " + series.totalGames;
        }
      } else {
        if (dom.finalScreenKicker) dom.finalScreenKicker.textContent = englishUI ? "MATCH COMPLETE" : "Матч завершён";
      }
    }

    function renderMatchAnalytics(analytics, history) {
      if (!analytics || !analytics.players) return renderUnavailableAnalytics();
      activeChartAnalytics = analytics;
      const p1 = analytics.players.p1;
      const p2 = analytics.players.p2;
      dom.analyticsOverview.innerHTML = "";
      dom.analyticsOverview.appendChild(makeAnalyticsPlayerPanel("p1", "Левый игрок", p1.overall));
      dom.analyticsOverview.appendChild(makeAnalyticsPlayerPanel("p2", getOpponentDisplayName(), p2.overall));

      const mathAnalytics = analytics.math || { played: 0, examples: 0, equations: 0, difficulties: { easy: 0, medium: 0, hard: 0 } };
      if (dom.analyticsMathSection) dom.analyticsMathSection.hidden = !(mathAnalytics.played > 0);
      if (dom.analyticsMathContent) {
        dom.analyticsMathContent.innerHTML = "";
        if (mathAnalytics.played > 0) {
          appendText(dom.analyticsMathContent, "p", "analytics-note", "Формат заданий: примеры " + mathAnalytics.examples + " · уравнения " + mathAnalytics.equations +
            " · уровни: лёгкий " + (mathAnalytics.difficulties.easy || 0) + ", средний " + (mathAnalytics.difficulties.medium || 0) + ", сложный " + (mathAnalytics.difficulties.hard || 0));
          [ ["p1", p1], ["p2", p2] ].forEach(function (entry) {
            const key = entry[0]; const metric = entry[1].math || {};
            const panel = document.createElement("div"); panel.className = "analytics-player-panel " + key;
            appendText(panel, "h5", "analytics-player-title", key === "p1" ? "Левый игрок" : getOpponentDisplayName());
            const lines = [
              ["Сыграно / подтверждено", (metric.played || 0) + " / " + (metric.answered || 0)],
              ["Верные / неверные ответы", (metric.correct || 0) + " / " + (metric.wrong || 0)],
              ["Победы / ничьи", (metric.wins || 0) + " / " + (metric.draws || 0)],
              ["Отказы / тайм-ауты", (metric.refusals || 0) + " / " + (metric.timeouts || 0)],
              ["Среднее время ответа", formatAverageTime(metric.averageResponseTimeMs)],
              ["Среднее отклонение от ответа", metric.averageDistance == null ? "—" : String(isEnglishUI() ? Number(metric.averageDistance).toFixed(1) : Number(metric.averageDistance).toFixed(1).replace(".", ","))],
              ["Очки за математические раунды", global.GeoScoring.formatScore(metric.points || 0, true)]
            ];
            lines.forEach(function (line) { const row = document.createElement("div"); row.className = "analytics-detail-row"; appendText(row, "span", "", line[0]); appendText(row, "strong", "", line[1]); panel.appendChild(row); });
            dom.analyticsMathContent.appendChild(panel);
          });
        }
      }

      dom.analyticsSpeedContent.innerHTML = "";
      ["p1", "p2"].forEach(function (key) {
        const player = analytics.players[key];
        const panel = document.createElement("div");
        panel.className = "analytics-player-panel " + key;
        appendText(panel, "h5", "analytics-player-title", key === "p1" ? "Левый игрок" : getOpponentDisplayName());
        const lines = isEnglishUI() ? [
          ["Fast-answer wins", player.fastWins.total + " (standard: " + player.fastWins.normal + ", challenge: " + player.fastWins.special + ", maths: " + (player.fastWins.math || 0) + ")"],
          ["Simultaneous answers", player.simultaneous.total + " (standard: " + player.simultaneous.normal + ", challenge: " + player.simultaneous.special + ", maths: " + (player.simultaneous.math || 0) + ")"]
        ] : [
          ["Победы в быстрых ответах", player.fastWins.total + " (обычные: " + player.fastWins.normal + ", контрольные: " + player.fastWins.special + ", математика: " + (player.fastWins.math || 0) + ")"],
          ["Одновременные ответы", player.simultaneous.total + " (обычные: " + player.simultaneous.normal + ", контрольные: " + player.simultaneous.special + ", математика: " + (player.simultaneous.math || 0) + ")"]
        ];
        lines.forEach(function (line) {
          const row = document.createElement("div"); row.className = "analytics-detail-row";
          appendText(row, "span", "", line[0]); appendText(row, "strong", "", line[1]); panel.appendChild(row);
        });
        dom.analyticsSpeedContent.appendChild(panel);
      });

      dom.analyticsCategoryBody.innerHTML = "";
      if (!p1.categories.length && !p2.categories.length) {
        appendAnalyticsTableRow(dom.analyticsCategoryBody, "Нет сыгранных вопросов по категориям", "—", "—");
      } else {
        const categoryIds = Array.from(new Set(p1.categories.concat(p2.categories).map(function (item) { return item.id; })));
        categoryIds.sort(function (a, b) {
          const ca = p1.categories.find(function (x) { return x.id === a; }) || p2.categories.find(function (x) { return x.id === a; });
          const cb = p1.categories.find(function (x) { return x.id === b; }) || p2.categories.find(function (x) { return x.id === b; });
          return ca.name.localeCompare(cb.name, "ru");
        });
        categoryIds.forEach(function (id) {
          const a = p1.categories.find(function (x) { return x.id === id; });
          const b = p2.categories.find(function (x) { return x.id === id; });
          appendAnalyticsTableRow(dom.analyticsCategoryBody, (a || b).name, formatAggregate(a), formatAggregate(b));
        });
      }

      dom.analyticsDifficultyBody.innerHTML = "";
      const labels = isEnglishUI()
        ? { easy: "Easy", medium: "Medium", hard: "Hard", multiple: "Multiple Choice", sequence: "Ordering" }
        : { easy: "Лёгкая", medium: "Средняя", hard: "Высокая", multiple: "Множественная", sequence: "Последовательная" };
      ["easy", "medium", "hard", "multiple", "sequence"].forEach(function (level) {
        const a = p1.difficulties[level]; const b = p2.difficulties[level];
        appendAnalyticsTableRow(dom.analyticsDifficultyBody, labels[level], formatAggregate(a), formatAggregate(b));
      });
      appendAnalyticsTableRow(dom.analyticsDifficultyBody, isEnglishUI() ? "Standard hard questions" : "Обычные вопросы высокой сложности", formatAggregate(analytics.difficultyBreakdown.hard.normal.p1), formatAggregate(analytics.difficultyBreakdown.hard.normal.p2));
      appendAnalyticsTableRow(dom.analyticsDifficultyBody, isEnglishUI() ? "Challenge hard questions" : "Контрольные вопросы высокой сложности", formatAggregate(analytics.difficultyBreakdown.hard.special.p1), formatAggregate(analytics.difficultyBreakdown.hard.special.p2));

      dom.analyticsStreakBody.innerHTML = "";
      const streakRows = [
        ["Максимальная серия", "max", false],
        ["Достигнуто серий длиной от 3", "reached", false],
        ["Количество бонусных начислений", "bonusAwards", false],
        ["Бонусные очки за серии", "bonusPoints", true],
        ["Компенсированные штрафы −0,5", "compensatedPenalties", false],
        ["Сэкономлено благодаря компенсации", "compensatedPointsSaved", true]
      ];
      streakRows.forEach(function (row) {
        appendAnalyticsTableRow(dom.analyticsStreakBody, row[0], row[2] ? global.GeoScoring.formatScore(p1.streaks[row[1]]) : String(p1.streaks[row[1]]), row[2] ? global.GeoScoring.formatScore(p2.streaks[row[1]]) : String(p2.streaks[row[1]]));
      });

      const skipAnalytics = analytics.skip;
      if (dom.analyticsSkipSection) dom.analyticsSkipSection.hidden = !skipAnalytics || !skipAnalytics.enabled;
      if (dom.analyticsSkipContent) {
        dom.analyticsSkipContent.innerHTML = "";
        if (!skipAnalytics || !skipAnalytics.enabled) {
          // Для матчей, в которых механика не была включена, раздел скрывается.
        } else {
          ["p1", "p2"].forEach(function (key) {
            const item = skipAnalytics.players[key];
            const panel = document.createElement("div");
            panel.className = "analytics-player-panel " + key;
            appendText(panel, "h5", "analytics-player-title", key === "p1" ? "Левый игрок" : getOpponentDisplayName());
            const rows = [
              ["Всего отказов", item.total],
              ["Бесплатные отказы", item.free],
              ["Повторные отказы −0,5", item.repeated],
              ["Уверенные отказы −1", item.confident],
              ["Отказы после выбора «Осторожно»", item.cautious],
              ["Отказы без активного «Права на риск»", item.withoutRisk],
              ["Отказы на контрольных −3", item.special],
              ["Потеряно очков из-за отказов", global.GeoScoring.formatScore(item.penaltyPoints)],
              ["Бесплатный отказ восстановлен после ответа", item.resetsAfterAnswer],
              ["Бесплатный отказ восстановлен после тайм-аута", item.resetsAfterTimeout]
            ];
            rows.forEach(function (line) {
              const row = document.createElement("div");
              row.className = "analytics-detail-row";
              appendText(row, "span", "", line[0]);
              appendText(row, "strong", "", String(line[1]));
              panel.appendChild(row);
            });
            const categories = Object.keys(item.byCategory || {});
            if (categories.length) {
              categories.sort(function (a, b) {
                const ca = analytics.categories[a] ? analytics.categories[a].name : a;
                const cb = analytics.categories[b] ? analytics.categories[b].name : b;
                return ca.localeCompare(cb, "ru");
              });
              const categorySummary = categories.map(function (id) {
                return (analytics.categories[id] ? analytics.categories[id].name : id) + ": " + item.byCategory[id];
              }).join(" · ");
              appendText(panel, "p", "analytics-note", "Отказы по категориям: " + categorySummary);
            }
            const difficultyLabels = { easy: "лёгкая", medium: "средняя", hard: "высокая", sequence: "последовательная" };
            const difficultySummary = ["easy", "medium", "hard", "sequence"].filter(function (level) { return item.byDifficulty[level] > 0; })
              .map(function (level) { return difficultyLabels[level] + ": " + item.byDifficulty[level]; }).join(" · ");
            if (difficultySummary) appendText(panel, "p", "analytics-note", "Отказы по сложности: " + difficultySummary);
            dom.analyticsSkipContent.appendChild(panel);
          });
        }
      }

      const riskAnalytics = analytics.risk;
      if (dom.analyticsRiskSection) dom.analyticsRiskSection.hidden = false;
      if (dom.analyticsRiskContent) {
        dom.analyticsRiskContent.innerHTML = "";
        if (!riskAnalytics || !riskAnalytics.enabled) {
          appendText(dom.analyticsRiskContent, "p", "analytics-empty-note", "Механика «Право на риск» в этом матче не использовалась.");
        } else {
          if (riskAnalytics.frequencyMode === "random") {
            const chanceLow = Number(riskAnalytics.randomChanceMinPercent) || 50;
            const chanceHigh = Number(riskAnalytics.randomChanceMaxPercent) || chanceLow;
            const rangeText = chanceLow === chanceHigh ? chanceLow + "%" : chanceLow + "–" + chanceHigh + "%";
            const randomSummary = "Перед каждым обычным раундом выбирался новый шанс из диапазона " + rangeText + ". В этом матче фактически выбранный шанс менялся от " + (riskAnalytics.randomActualMinPercent == null ? "—" : riskAnalytics.randomActualMinPercent + "%") + " до " + (riskAnalytics.randomActualMaxPercent == null ? "—" : riskAnalytics.randomActualMaxPercent + "%") + ". Право на риск выпало " + (riskAnalytics.randomSelectedRounds || 0) + " раз, не выпало " + (riskAnalytics.randomSkippedRounds || 0) + " раз из " + (riskAnalytics.randomEligibleRounds || 0) + " обычных раундов. Контрольные вопросы не участвуют.";
            appendText(dom.analyticsRiskContent, "p", "analytics-note", randomSummary);
          } else {
            const frequency = Math.max(1, Number(riskAnalytics.frequency) || 1);
            const frequencyLabel = frequency === 1
              ? "перед каждым обычным вопросом"
              : "перед обычными раундами " + frequency + ", " + (frequency * 2) + ", " + (frequency * 3) + " и далее";
            appendText(dom.analyticsRiskContent, "p", "analytics-note", "Настроенная периодичность: " + frequencyLabel + ". Контрольные вопросы не учитываются.");
          }
          if (!riskAnalytics.rounds) {
            appendText(dom.analyticsRiskContent, "p", "analytics-empty-note", "В этом матче не было раундов, в которых выпал выбор уверенности, поэтому статистики решений нет.");
          }
          if (riskAnalytics.rounds) ["p1", "p2"].forEach(function (key) {
            const player = riskAnalytics.players[key];
            const panel = document.createElement("div"); panel.className = "analytics-player-panel " + key;
            appendText(panel, "h5", "analytics-player-title", key === "p1" ? "Левый игрок" : getOpponentDisplayName());
            const cautious = player.cautious, confident = player.confident;
            const data = [
              ["Осторожно: выборов (доля) / верно / ошибки / отказы / тайм-ауты", cautious.choices + " (" + formatPercent(cautious.choicePercent) + ") / " + cautious.correct + " / " + cautious.wrong + " / " + cautious.refusals + " / " + cautious.timeouts],
              ["Точность осторожных решений", formatPercent(cautious.accuracyPercent) + " · среднее время: " + formatAverageTime(cautious.averageTimeMs)],
              ["Уверенно: выборов (доля) / верно / ошибки / отказы / тайм-ауты", confident.choices + " (" + formatPercent(confident.choicePercent) + ") / " + confident.correct + " / " + confident.wrong + " / " + confident.refusals + " / " + confident.timeouts],
              ["Точность уверенных решений", formatPercent(confident.accuracyPercent) + " · среднее время: " + formatAverageTime(confident.averageTimeMs)],
              ["Бонусы / дополнительные потери / чистый эффект", global.GeoScoring.formatScore(player.bonusPoints, true) + " / −" + global.GeoScoring.formatScore(player.additionalLossPoints) + " / " + global.GeoScoring.formatScore(player.netImpact, true)]
            ];
            data.forEach(function (line) { const row = document.createElement("div"); row.className = "analytics-detail-row"; appendText(row, "span", "", line[0]); appendText(row, "strong", "", line[1]); panel.appendChild(row); });
            dom.analyticsRiskContent.appendChild(panel);
          });
        }
      }
      if (dom.analyticsRiskBreakdown) {
        dom.analyticsRiskBreakdown.innerHTML = "";
        if (riskAnalytics && riskAnalytics.enabled && riskAnalytics.rounds) {
          const wrap = document.createElement("div"); wrap.className = "analytics-table-wrap";
          const table = document.createElement("table"); table.className = "analytics-table";
          const thead = document.createElement("thead");
          const headRow = document.createElement("tr");
          ["Разрез", game.matchState.soloMode ? "Игрок · Осторожно / Уверенно" : "Левый игрок · Осторожно / Уверенно", (game.matchState.botMode ? "Компьютер" : "Правый игрок") + " · Осторожно / Уверенно"].forEach(function (v) { appendText(headRow, "th", "", v); });
          thead.appendChild(headRow); table.appendChild(thead);
          const tbody = document.createElement("tbody");
          function riskAggregateText(map, id) {
            const item = map && map[id];
            if (!item) return "—";
            const acc = function (x) { return x && x.choices ? formatPercent(x.accuracyPercent) + " (" + x.correct + "/" + x.choices + ")" : "—"; };
            return "Ост.: " + acc(item.cautious) + " · Увер.: " + acc(item.confident);
          }
          const difficultyLabels = { easy: "Лёгкая сложность", medium: "Средняя сложность", hard: "Высокая сложность", sequence: "Последовательные вопросы" };
          ["easy", "medium", "hard", "sequence"].forEach(function (id) {
            const row = document.createElement("tr");
            appendText(row, "td", "analytics-row-label", difficultyLabels[id]);
            appendText(row, "td", "analytics-p1-value", riskAggregateText(riskAnalytics.players.p1.byDifficulty, id));
            appendText(row, "td", "analytics-p2-value", riskAggregateText(riskAnalytics.players.p2.byDifficulty, id));
            tbody.appendChild(row);
          });
          const categoryIds = Object.keys(analytics.categories || {}).sort(function (a, b) { return analytics.categories[a].name.localeCompare(analytics.categories[b].name, "ru"); });
          categoryIds.forEach(function (id) {
            const row = document.createElement("tr");
            appendText(row, "td", "analytics-row-label", analytics.categories[id].name);
            appendText(row, "td", "analytics-p1-value", riskAggregateText(riskAnalytics.players.p1.byCategory, id));
            appendText(row, "td", "analytics-p2-value", riskAggregateText(riskAnalytics.players.p2.byCategory, id));
            tbody.appendChild(row);
          });
          table.appendChild(tbody); wrap.appendChild(table); dom.analyticsRiskBreakdown.appendChild(wrap);
          appendText(dom.analyticsRiskBreakdown, "p", "analytics-note", "Точность считается только внутри соответствующего выбора. В скобках указано число правильных ответов / число завершённых выборов; пропуски входят в знаменатель.");
        }
      }

      const hasSpecial = analytics.special.played > 0;
      dom.analyticsSpecialSection.hidden = !hasSpecial;
      dom.analyticsSpecialContent.innerHTML = "";
      if (hasSpecial) {
        ["p1", "p2"].forEach(function (key) {
          const player = analytics.players[key]; const s = player.special;
          const panel = document.createElement("div"); panel.className = "analytics-player-panel " + key;
          appendText(panel, "h5", "analytics-player-title", key === "p1" ? "Левый игрок" : getOpponentDisplayName());
          const data = [
            ["Сыграно / точные / частичные / ошибки", s.played + " / " + s.correct + " / " + (s.partial || 0) + " / " + s.wrong],
            ["Средняя точность множественных", formatPercent(s.multipleAccuracyPercent)],
            ["Средняя точность последовательностей", formatPercent(s.sequenceAccuracyPercent)],
            ["Отказы / тайм-ауты", (s.refused || 0) + " / " + (s.timeouts || 0)],
            ["Награды +10 / +7 / +5 / +3", s.reward10 + " / " + s.reward7 + " / " + s.reward5 + " / " + s.reward3],
            ["Штрафы −5", s.penalty5],
            ["Очки получено / потеряно / итог", global.GeoScoring.formatScore(s.pointsEarned) + " / −" + global.GeoScoring.formatScore(s.pointsLost) + " / " + global.GeoScoring.formatScore(s.netPoints)],
            ["Среднее время ответа", formatAverageTime(s.averageTimeMs)]
          ];
          data.forEach(function (line) { const row = document.createElement("div"); row.className = "analytics-detail-row"; appendText(row, "span", "", line[0]); appendText(row, "strong", "", line[1]); panel.appendChild(row); });
          dom.analyticsSpecialContent.appendChild(panel);
        });
        const note = document.createElement("p"); note.className = "analytics-note";
        note.textContent = game.matchState.soloMode
          ? "Результат одного игрока рассчитан по правилам контрольного вопроса без соперника."
          : "Одиночных побед Левого игрока: " + analytics.special.soloWins.p1 + " · Правого игрока: " + analytics.special.soloWins.p2 + " · оба ответили правильно: " + analytics.special.bothCorrect + " · одновременные правильные ответы: " + analytics.special.simultaneous + ".";
        dom.analyticsSpecialContent.appendChild(note);
      }

      dom.analyticsChartCaption.textContent = isEnglishUI()
        ? analytics.roundCount + " events · including the initial state"
        : analytics.roundCount + " событий · включая начальную точку";
      renderRoundHistory(history || []);
    }

    function renderUnavailableAnalytics() {
      activeChartAnalytics = null;
      if (dom.analyticsOverview) {
        dom.analyticsOverview.innerHTML = "";
        appendText(dom.analyticsOverview, "p", "analytics-empty-note", "Подробная аналитика недоступна: в сохранённой версии матча нет журнала завершённых раундов.");
      }
      [dom.analyticsSpeedContent, dom.analyticsCategoryBody, dom.analyticsDifficultyBody, dom.analyticsStreakBody, dom.analyticsRiskContent, dom.analyticsRiskBreakdown, dom.analyticsSkipContent, dom.analyticsSpecialContent, dom.analyticsMathContent, dom.analyticsRoundHistory].forEach(function (node) { if (node) node.innerHTML = ""; });
      if (dom.analyticsMathSection) dom.analyticsMathSection.hidden = true;
      if (dom.analyticsRiskSection) dom.analyticsRiskSection.hidden = true;
      if (dom.analyticsSkipSection) dom.analyticsSkipSection.hidden = true;
      if (dom.analyticsSpecialSection) dom.analyticsSpecialSection.hidden = true;
      if (dom.analyticsChartCaption) dom.analyticsChartCaption.textContent = isEnglishUI() ? "No saved round history" : "Нет сохранённой истории раундов";
      if (dom.analyticsScoreChart) {
        const ctx = dom.analyticsScoreChart.getContext("2d");
        if (ctx) ctx.clearRect(0, 0, dom.analyticsScoreChart.width, dom.analyticsScoreChart.height);
      }
    }

    function renderRoundHistory(history) {
      dom.analyticsRoundHistory.innerHTML = "";
      if (!history.length) {
        appendText(dom.analyticsRoundHistory, "p", "analytics-empty-note", "В этом матче не было завершённых раундов.");
        return;
      }
      const list = document.createElement("div"); list.className = "analytics-history-list";
      history.forEach(function (round, index) {
        const details = document.createElement("details"); details.className = "analytics-history-item";
        const summary = document.createElement("summary");
        const isMathRound = round.roundType === "math";
        const englishHistoryUi = isEnglishUI();
        const roundNumber = round.roundNumber || index + 1;
        const kind = isMathRound
          ? (englishHistoryUi ? "Maths" : "Математический")
          : round.roundType === "special"
            ? (englishHistoryUi ? "Challenge" : "Контрольный")
            : (englishHistoryUi ? "Standard" : "Обычный");
        const mathTypeLabel = round.mathType === "equations"
          ? (englishHistoryUi ? "Equation" : "Уравнение")
          : (englishHistoryUi ? "Calculation" : "Пример");
        const categoryLabel = localizeUiText(round.categoryName || round.categoryId || (englishHistoryUi ? "Category not specified" : "Категория не указана"));
        const title = englishHistoryUi
          ? (isMathRound
            ? "Round " + roundNumber + " · Mathematics · " + mathTypeLabel
            : "Round " + roundNumber + " · " + kind + " · " + categoryLabel)
          : (isMathRound
            ? "Раунд " + roundNumber + " · Математика · " + mathTypeLabel
            : "Раунд " + roundNumber + " · " + kind + " · " + categoryLabel);
        appendText(summary, "span", "analytics-history-title", title);
        appendText(summary, "strong", "analytics-history-score", game.matchState.soloMode
          ? "Счёт: " + global.GeoScoring.formatScore(round.p1ScoreAfter)
          : global.GeoScoring.formatScore(round.p1ScoreAfter) + " : " + global.GeoScoring.formatScore(round.p2ScoreAfter));
        details.appendChild(summary);
        const body = document.createElement("div"); body.className = "analytics-history-body";
        appendText(body, "p", "analytics-history-question", round.questionText || "Текст вопроса отсутствует в сохранении.");
        const historyMeta = isMathRound
          ? "Тип: " + mathTypeLabel + " · уровень: " + ({ easy: "лёгкий", medium: "средний", hard: "сложный" }[round.mathDifficulty] || "—") + " · операций: " + (round.mathOperationCount || "—") + " · ID: " + (round.questionId || "—")
          : "Сложность: " + (round.difficulty || "—") + " · ID вопроса: " + (round.questionId || "—") + (round.roundType === "special" ? " · специальный раунд" : "");
        appendText(body, "div", "analytics-history-meta", historyMeta);
        if (round.roundType !== "special" && round.riskOpportunity && round.riskOpportunity.mode === "random") {
          const sampledChance = Number.isFinite(Number(round.riskOpportunity.randomChancePercent))
            ? Number(round.riskOpportunity.randomChancePercent) + "%"
            : "значение не сохранено";
          appendText(body, "div", "analytics-history-meta", round.riskOpportunity.selected
            ? "Случайное право на риск выпало (выбранный шанс: " + sampledChance + ")."
            : "Случайное право на риск не выпало (выбранный шанс: " + sampledChance + ").");
        }
        const answerGrid = document.createElement("div"); answerGrid.className = "analytics-history-answers";
        (game.matchState.soloMode ? [["p1", "Игрок"]] : [["p1", "Левый игрок"], ["p2", getOpponentDisplayName()]]).forEach(function (entry) {
          const answer = round[entry[0]] || {};
          const card = document.createElement("div"); card.className = "analytics-history-answer " + entry[0];
          appendText(card, "strong", "", entry[1]);
          appendText(card, "span", "", "Ответ: " + (answer.selectedAnswer || "Пропуск"));
          const hasSequence = typeof answer.sequenceAccuracy === "number" && Number.isFinite(answer.sequenceAccuracy);
          const hasMultiple = typeof answer.multipleNetCorrect === "number" && Number.isFinite(answer.multipleNetCorrect);
          const net = hasMultiple ? Number(answer.multipleNetCorrect) : null;
          const statusLabel = answer.status === "skipped" ? "Отказ" : answer.status === "timeout" ? "Тайм-аут" :
            hasSequence ? (answer.isCorrect ? "Точная последовательность" : Number(answer.sequenceCorrectPositions) > 0 ? "Частичная последовательность" : "Нет верных позиций") :
            hasMultiple ? (answer.isCorrect ? "Точный набор" : net >= 1 ? "Частичный положительный ответ" : "Итог меньше одного")
              : answer.isCorrect ? "Правильно" : "Ошибка";
          appendText(card, "span", "", "Результат: " + (isMathRound && answer.status === "answered" ? (answer.isCorrect ? "Точный ответ" : "Неверно") : statusLabel));
          if (isMathRound && answer.status === "answered") {
            appendText(card, "span", "", "Отклонение от правильного ответа: " + (typeof answer.mathDistance === "number" ? answer.mathDistance : "—"));
            appendText(card, "span", "", game.matchState.soloMode
              ? "Результат игрока: " + (answer.isCorrect ? "точный ответ" : "ответ неверный")
              : "Победитель математического раунда: " + (round.mathWinner === "p1" ? "Левый игрок" : round.mathWinner === "p2" ? getOpponentDisplayName() : "Ничья"));
          }
          if (hasSequence && answer.status === "answered") {
            appendText(card, "span", "", "Совпало позиций: " + (answer.sequenceCorrectPositions || 0) + " из " + (answer.sequenceLength || "—"));
          } else if (hasMultiple && answer.status === "answered") {
            appendText(card, "span", "", "Расчёт: " + (answer.multipleSelectedCorrect || 0) + " верных − " + (answer.multipleSelectedWrong || 0) + " неверных = " + net + " зачтённых");
            appendText(card, "span", "", "Всего правильных вариантов в вопросе: " + (answer.multipleCorrectCount == null ? "—" : answer.multipleCorrectCount));
          }
          appendText(card, "span", "", (answer.status === "skipped" ? "Время до отказа: " : "Время реакции: ") +
            (answer.status === "skipped" ? global.GeoTimer.formatResponseTime(answer.skipTimeMs, 2) : global.GeoTimer.formatResponseTime(answer.responseTimeMs, 2)));
          if (answer.status === "skipped") {
            appendText(card, "span", "", "Последовательность отказов: " + (answer.skipStreakBefore || 0) + " → " + (answer.skipStreakAfter || 0));
            appendText(card, "span", "", "Штраф за отказ: " + global.GeoScoring.formatScore(answer.skipPenalty, true) + " · тип: " + (answer.skipPenaltyType || "обычный"));
            if (Number.isFinite(answer.wrongAnswerStreakBefore)) {
              const afterWrong = Number.isFinite(answer.wrongAnswerStreakAfter) ? answer.wrongAnswerStreakAfter : answer.wrongAnswerStreakBefore;
              appendText(card, "span", "", "Серия неправильных ответов сохранена: " + answer.wrongAnswerStreakBefore + " → " + afterWrong);
            }
          }
          const delta = entry[0] + "Delta";
          appendText(card, "span", "", "Изменение счёта: " + global.GeoScoring.formatScore(round[delta], true));
          const confidence = round[entry[0] + "Confidence"];
          if (confidence && confidence.enabled) {
            const confidenceLabel = confidence.choice === "confident" ? "Уверенно" : "Осторожно";
            appendText(card, "span", "", "Право на риск: " + confidenceLabel + (confidence.autoSelected ? " (автоматически)" : ""));
            if (confidence.modifier > 0) appendText(card, "span", "", "Бонус уверенности: " + global.GeoScoring.formatScore(confidence.modifier, true));
            else if (confidence.modifier < 0) appendText(card, "span", "", "Дополнительная потеря за уверенную ошибку: " + global.GeoScoring.formatScore(confidence.modifier));
            else if (confidence.outcome === "timeout") appendText(card, "span", "", "Тайм-аут: базовый штраф −1 независимо от уверенности");
          }
          const streak = round[entry[0] + "Streak"];
          if (streak) {
            appendText(card, "span", "", "Серия: " + streak.before + " → " + streak.after + (streak.bonus ? " · бонус " + global.GeoScoring.formatScore(streak.bonus, true) : ""));
            if (streak.compensated) appendText(card, "span", "", "Компенсация: сэкономлено 0,5 очка (штраф −0,5 вместо −1)");
            appendText(card, "span", "", "Очки за вопрос без бонуса серии: " + global.GeoScoring.formatScore(round[entry[0] + "BaseDelta"], true));
          }
          answerGrid.appendChild(card);
        });
        body.appendChild(answerGrid);
        appendText(body, "p", "analytics-history-correct", "Правильный ответ: " + (round.correctAnswer || "—"));
        if (round.explanation) appendText(body, "p", "analytics-history-explanation", round.explanation);
        details.appendChild(body); list.appendChild(details);
      });
      dom.analyticsRoundHistory.appendChild(list);
    }

    function drawScoreChart() {
      const canvas = dom.analyticsScoreChart;
      if (!canvas || !activeChartAnalytics || !activeChartAnalytics.scoreTimeline) return;
      const points = activeChartAnalytics.scoreTimeline;
      const soloChart = Boolean(game && game.matchState && game.matchState.soloMode);
      const rect = canvas.getBoundingClientRect();
      const width = Math.max(320, Math.floor(rect.width || canvas.parentElement.clientWidth || 800));
      const height = 310;
      const ratio = Math.max(1, global.devicePixelRatio || 1);
      canvas.width = Math.floor(width * ratio);
      canvas.height = Math.floor(height * ratio);
      canvas.style.height = height + "px";
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      ctx.clearRect(0, 0, width, height);
      const pad = { left: 58, right: 24, top: 20, bottom: 42 };
      const plotW = width - pad.left - pad.right;
      const plotH = height - pad.top - pad.bottom;
      const allScores = points.reduce(function (values, point) {
        values.push(point.p1Score);
        if (!soloChart) values.push(point.p2Score);
        return values;
      }, []);
      let min = Math.min(0, ...allScores); let max = Math.max(0, ...allScores);
      if (min === max) { min -= 1; max += 1; }
      const range = max - min; min -= range * .12; max += range * .12;
      const xAt = function (i) { return pad.left + (points.length <= 1 ? plotW / 2 : (i / (points.length - 1)) * plotW); };
      const yAt = function (value) { return pad.top + ((max - value) / (max - min)) * plotH; };
      const colorP1 = getComputedStyle(document.documentElement).getPropertyValue("--p1-color").trim() || "#55a7ff";
      const colorP2 = getComputedStyle(document.documentElement).getPropertyValue("--p2-color").trim() || "#ff9a4a";
      ctx.font = "11px system-ui, sans-serif";
      ctx.textAlign = "right"; ctx.textBaseline = "middle";
      for (let tick = 0; tick <= 4; tick++) {
        const value = min + (max - min) * tick / 4; const y = yAt(value);
        ctx.strokeStyle = "rgba(148,163,184,.18)"; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(pad.left, y); ctx.lineTo(width - pad.right, y); ctx.stroke();
        const englishUI = Boolean(global.GameI18n && global.GameI18n.getLanguage() === "en");
        ctx.fillStyle = "rgba(190,198,211,.88)"; ctx.fillText(englishUI ? value.toFixed(1) : value.toFixed(1).replace(".", ","), pad.left - 10, y);
      }
      ctx.strokeStyle = "rgba(148,163,184,.5)"; ctx.beginPath(); ctx.moveTo(pad.left, pad.top); ctx.lineTo(pad.left, height - pad.bottom); ctx.lineTo(width - pad.right, height - pad.bottom); ctx.stroke();
      ctx.textAlign = "center"; ctx.textBaseline = "top"; ctx.fillStyle = "rgba(190,198,211,.88)";
      const labelStep = Math.max(1, Math.ceil((points.length - 1) / 8));
      points.forEach(function (point, i) {
        if (i === 0 || i === points.length - 1 || i % labelStep === 0) ctx.fillText(String(point.roundNumber), xAt(i), height - pad.bottom + 9);
      });
      const chartEnglishUI = Boolean(global.GameI18n && global.GameI18n.getLanguage() === "en");
      ctx.fillText(chartEnglishUI ? "Completed round number" : "Номер завершённого раунда", pad.left + plotW / 2, height - 17);
      ctx.save();
      ctx.translate(14, pad.top + plotH / 2);
      ctx.rotate(-Math.PI / 2);
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(chartEnglishUI ? "Points" : "Очки", 0, 0);
      ctx.restore();
      const overtimeStartIndex = points.findIndex(function (point) { return point.isOvertimeStart; });
      if (overtimeStartIndex >= 0) {
        const markerX = xAt(overtimeStartIndex);
        ctx.save();
        ctx.strokeStyle = "rgba(190,198,211,.72)";
        ctx.lineWidth = 1.2;
        ctx.setLineDash([4, 4]);
        ctx.beginPath(); ctx.moveTo(markerX, pad.top); ctx.lineTo(markerX, height - pad.bottom); ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = "rgba(190,198,211,.9)";
        ctx.textAlign = markerX > width - 125 ? "right" : "left";
        ctx.textBaseline = "top";
        ctx.fillText(chartEnglishUI ? "Overtime game" : "Дополнительная игра", markerX > width - 125 ? markerX - 5 : markerX + 5, pad.top + 3);
        ctx.restore();
      }
      function drawLine(key, color) {
        ctx.strokeStyle = color; ctx.lineWidth = 2.6; ctx.lineJoin = "round"; ctx.lineCap = "round";
        ctx.beginPath();
        points.forEach(function (point, i) { const x = xAt(i), y = yAt(point[key]); if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y); });
        ctx.stroke();
        points.forEach(function (point, i) {
          const x = xAt(i), y = yAt(point[key]); ctx.beginPath(); ctx.fillStyle = color;
          if (point.isSpecial) {
            ctx.moveTo(x, y - 5); ctx.lineTo(x + 5, y); ctx.lineTo(x, y + 5); ctx.lineTo(x - 5, y); ctx.closePath();
          } else ctx.arc(x, y, i === 0 ? 3 : 3.5, 0, Math.PI * 2);
          ctx.fill();
        });
      }
      drawLine("p1Score", colorP1);
      if (!soloChart) drawLine("p2Score", colorP2);
      canvas._chartPoints = points.map(function (point, i) {
        return { x: xAt(i), y1: yAt(point.p1Score), y2: soloChart ? null : yAt(point.p2Score), data: point };
      });
      canvas._chartBounds = { width: width, height: height };
      canvas.onpointermove = function (event) {
        if (!dom.analyticsChartTooltip || !canvas._chartPoints) return;
        const box = canvas.getBoundingClientRect();
        const x = event.clientX - box.left;
        let nearest = canvas._chartPoints[0];
        canvas._chartPoints.forEach(function (point) { if (Math.abs(point.x - x) < Math.abs(nearest.x - x)) nearest = point; });
        const d = nearest.data;
        const englishUI = Boolean(global.GameI18n && global.GameI18n.getLanguage() === "en");
        const type = englishUI
          ? (d.roundType === "special" ? "Challenge question" : d.roundType === "start" ? "Starting state" : "Standard question")
          : (d.roundType === "special" ? "Контрольный вопрос" : d.roundType === "start" ? "Начальное состояние" : "Обычный вопрос");
        const difficultyNames = { easy: "Easy", medium: "Medium", hard: "Hard", multiple: "Multiple Choice", sequence: "Ordering" };
        const diff = d.difficulty ? " · " + (englishUI ? (difficultyNames[String(d.difficulty).toLowerCase()] || d.difficulty) : d.difficulty) : "";
        const player1 = englishUI ? "Player 1" : "Левый игрок";
        const player2 = getOpponentDisplayName();
        const confidenceLabel = function (confidence) {
          return confidence.choice === "confident" ? (englishUI ? "Confident" : "Уверенно") : (englishUI ? "Cautious" : "Осторожно");
        };
        const riskPrefix = englishUI ? "\nRisk It — " : "\nПраво на риск — ";
        const riskLines = soloChart
          ? (d.p1Confidence ? riskPrefix + (englishUI ? "Player" : "Игрок") + ": " + confidenceLabel(d.p1Confidence) + " (" + global.GeoScoring.formatScore(d.p1Confidence.modifier, true) + ")" : "")
          : (d.p1Confidence || d.p2Confidence
            ? riskPrefix + player1 + ": " + (d.p1Confidence ? confidenceLabel(d.p1Confidence) + " (" + global.GeoScoring.formatScore(d.p1Confidence.modifier, true) + ")" : "—") +
              "\n" + player2 + ": " + (d.p2Confidence ? confidenceLabel(d.p2Confidence) + " (" + global.GeoScoring.formatScore(d.p2Confidence.modifier, true) + ")" : "—") : "");
        const passLabel = englishUI ? "passed" : "отказ";
        const timeoutLabel = englishUI ? "timed out" : "тайм-аут";
        const actionLines = [];
        if (d.p1Status === "skipped") actionLines.push((soloChart ? (englishUI ? "Player" : "Игрок") : player1) + ": " + passLabel + " (" + global.GeoScoring.formatScore(d.p1SkipPenalty, true) + ")");
        else if (d.p1Status === "timeout") actionLines.push((soloChart ? (englishUI ? "Player" : "Игрок") : player1) + ": " + timeoutLabel);
        if (!soloChart && d.p2Status === "skipped") actionLines.push(player2 + ": " + passLabel + " (" + global.GeoScoring.formatScore(d.p2SkipPenalty, true) + ")");
        else if (!soloChart && d.p2Status === "timeout") actionLines.push(player2 + ": " + timeoutLabel);
        const actionText = actionLines.length ? "\n" + actionLines.join("\n") : "";
        const overtimeText = d.isOvertimeStart ? (englishUI ? "\nOvertime game started" : "\nНачало дополнительной игры") : d.isScoreOvertimeRound ? (englishUI ? "\nOvertime game" : "\nДополнительная игра") : "";
        const scoreLines = soloChart
          ? (englishUI ? "Player: " : "Игрок: ") + global.GeoScoring.formatScore(d.p1Score) + " (" + global.GeoScoring.formatScore(d.p1Delta, true) + ")"
          : player1 + ": " + global.GeoScoring.formatScore(d.p1Score) + " (" + global.GeoScoring.formatScore(d.p1Delta, true) + ")\n" +
            player2 + ": " + global.GeoScoring.formatScore(d.p2Score) + " (" + global.GeoScoring.formatScore(d.p2Delta, true) + ")";
        const roundLabel = d.roundNumber === 0 ? (englishUI ? "Before the match" : "До начала") : (englishUI ? "Round " + d.roundNumber : "Раунд " + d.roundNumber);
        const categoryLabel = englishUI && global.GameI18n ? global.GameI18n.t(d.categoryName || "") : (d.categoryName || "");
        dom.analyticsChartTooltip.textContent = roundLabel + " · " + type + "\n" + categoryLabel + diff + "\n" +
          scoreLines + actionText + riskLines + overtimeText;
        dom.analyticsChartTooltip.hidden = false;
        const left = Math.max(8, Math.min(box.width - 245, nearest.x + 12));
        dom.analyticsChartTooltip.style.left = left + "px";
        dom.analyticsChartTooltip.style.top = "12px";
      };
      canvas.onpointerleave = function () { if (dom.analyticsChartTooltip) dom.analyticsChartTooltip.hidden = true; };
    }

    // Все подсказки управления читаются из единого профиля привязок.
    function getMechanicBinding(playerNum, actionName) {
      const playerKey = getBindingProfileKey(playerNum);
      const mechanics = settings.state.keybinds && settings.state.keybinds.mechanics;
      return mechanics && mechanics[playerKey] ? mechanics[playerKey][actionName] : "";
    }

    function getMechanicKeyLabel(playerNum, actionName) {
      return global.GeoControls.formatKeyCodeLabel(getMechanicBinding(playerNum, actionName));
    }

    function getPlayerMoveConfirmHint(playerNum, prefix) {
      const englishUI = Boolean(global.GameI18n && global.GameI18n.getLanguage() === "en");
      const label = englishUI
        ? (prefix === "выбор задания" ? "choose assignment" : (prefix === "прогноз" ? "make prediction" : "move"))
        : (prefix || "перемещение");
      const upName = prefix === "выбор задания" ? "secretUp" : (prefix === "прогноз" ? "hiddenUp" : "topicUp");
      const downName = prefix === "выбор задания" ? "secretDown" : (prefix === "прогноз" ? "hiddenDown" : "topicDown");
      const confirmName = prefix === "выбор задания" ? "secretConfirm" : (prefix === "прогноз" ? "hiddenConfirm" : "topicConfirm");
      return getMechanicKeyLabel(playerNum, upName) + " / " + getMechanicKeyLabel(playerNum, downName) +
        " — " + label + " · " + getMechanicKeyLabel(playerNum, confirmName) + " — " + (englishUI ? "confirm" : "подтвердить");
    }

    // Переключение независимых наборов переназначения: дуо и соло.
    function syncKeybindTabs(tab) {
      activeKeybindTab = tab === "solo" ? "solo" : "duo";
      document.querySelectorAll("[data-keybind-tab]").forEach(function (button) {
        const active = button.getAttribute("data-keybind-tab") === activeKeybindTab;
        button.classList.toggle("active", active);
        button.setAttribute("aria-selected", active ? "true" : "false");
        button.tabIndex = active ? 0 : -1;
      });
      const duoPage = document.getElementById("keybind-page-duo");
      const soloPage = document.getElementById("keybind-page-solo");
      if (duoPage) duoPage.hidden = activeKeybindTab !== "duo";
      if (soloPage) soloPage.hidden = activeKeybindTab !== "solo";
    }

    // ==================== ЭКРАН НАСТРОЕК И УПРАВЛЕНИЯ ====================
    function renderSettingsScreen() {
      const st = settings.state;

      renderPlayerKeybindList(dom.keybindRowsP1, "p1", st.keybinds.p1);
      renderPlayerKeybindList(dom.keybindRowsP2, "p2", st.keybinds.p2);
      renderPlayerKeybindList(dom.keybindRowsSolo, "solo", st.keybinds.solo);
      syncKeybindTabs(activeKeybindTab);
      renderGlobalKeybindList(dom.keybindRowsGlobal);
      updateGlobalHotkeyLabels();
      [1, 2].forEach(function (playerNum) {
        const key = playerNum === 1 ? "p1" : "p2";
        const mechanics = st.keybinds.mechanics[key];
        const digitLabels = mechanics.mathDigits.map(function (code) { return global.GeoControls.formatKeyCodeLabel(code); });
        const confirmLabel = global.GeoControls.formatKeyCodeLabel(mechanics.mathConfirm);
        const deleteLabel = global.GeoControls.formatKeyCodeLabel(mechanics.mathBackspace);
        const clearLabel = global.GeoControls.formatKeyCodeLabel(mechanics.mathClear);
        const summary = document.getElementById("math-" + key + "-key-summary");
        const digits = document.getElementById("math-" + key + "-digit-hint");
        if (summary) summary.textContent = isEnglishUI()
          ? "Submit: " + confirmLabel + " · delete character: " + deleteLabel + " · clear all: " + clearLabel
          : "Подтвердить: " + confirmLabel + " · удалить символ: " + deleteLabel + " · очистить полностью: " + clearLabel;
        if (digits) digits.textContent = isEnglishUI()
          ? "Digits 0–9: " + digitLabels.join(" · ")
          : "Цифры 0–9: " + digitLabels.join(" · ");
      });

      if (dom.chkMusicEnabled) dom.chkMusicEnabled.checked = st.musicEnabled;
      if (dom.rangeMusicVol) dom.rangeMusicVol.value = Math.round(st.musicVolume * 100);
      if (dom.valMusicVol) dom.valMusicVol.textContent = Math.round(st.musicVolume * 100) + "%";

      if (dom.chkSfxEnabled) dom.chkSfxEnabled.checked = st.sfxEnabled;
      if (dom.rangeSfxVol) dom.rangeSfxVol.value = Math.round(st.sfxVolume * 100);
      if (dom.valSfxVol) dom.valSfxVol.textContent = Math.round(st.sfxVolume * 100) + "%";

      if (dom.selectSoundStyle) dom.selectSoundStyle.value = st.soundStyle;
      if (dom.chkReducedMotion) dom.chkReducedMotion.checked = st.reducedMotion;

      dom.themeButtons.forEach(function (btn) {
        const th = btn.getAttribute("data-theme-choice");
        const active = th === st.theme;
        btn.classList.toggle("active", active);
        btn.setAttribute("aria-pressed", active ? "true" : "false");
      });
    }

    function createKeybindRow(container, title, keyClass, keyLabel, onChange, extraClass) {
      const row = document.createElement("div");
      row.className = "keybind-row" + (extraClass ? " " + extraClass : "");

      const titleWrap = document.createElement("div");
      const titleStrong = document.createElement("strong");
      titleStrong.textContent = localizeUiText(title);
      titleWrap.appendChild(titleStrong);

      const controlsWrap = document.createElement("div");
      controlsWrap.style.display = "flex";
      controlsWrap.style.alignItems = "center";
      controlsWrap.style.gap = "12px";

      const keycap = document.createElement("span");
      keycap.className = "keycap " + keyClass;
      // Подпись может происходить из старого/повреждённого localStorage:
      // отображаем её только как текст, а не как HTML.
      keycap.textContent = keyLabel;

      const button = document.createElement("button");
      button.type = "button";
      button.className = "btn btn-sm";
      button.textContent = isEnglishUI() ? "Change" : "Изменить";
      button.addEventListener("click", onChange);

      controlsWrap.appendChild(keycap);
      controlsWrap.appendChild(button);
      row.appendChild(titleWrap);
      row.appendChild(controlsWrap);
      container.appendChild(row);
    }

    function renderPlayerKeybindList(container, playerKey, codesArray) {
      if (!container) return;
      container.textContent = "";
      const keyClass = playerKey === "p2" ? "p2-key" : "p1-key";
      const playerLabel = playerKey === "solo" ? "Игрок" : (playerKey === "p1" ? "Левый игрок" : getOpponentDisplayName());

      for (let i = 0; i < 4; i++) {
        const label = global.GeoControls.formatKeyCodeLabel(codesArray[i]);
        createKeybindRow(container, "Вариант " + (i + 1), keyClass, label, function () {
          openKeyRemapModal(playerKey, playerLabel, i, "answer");
        });
      }

      const skipCode = settings.state.keybinds.skip && settings.state.keybinds.skip[playerKey];
      createKeybindRow(container, "Отказ от ответа", keyClass,
        global.GeoControls.formatKeyCodeLabel(skipCode), function () {
          openKeyRemapModal(playerKey, playerLabel, null, "skip");
        }, "keybind-row-skip");
      const abilityLabels = { fiftyFifty: "Способность · 50/50", answerCheck: "Способность · проверка", shield: "Способность · щит" };
      const abilityKeys = settings.state.keybinds.abilities && settings.state.keybinds.abilities[playerKey] || {};
      Object.keys(abilityLabels).forEach(function (abilityName) {
        createKeybindRow(container, abilityLabels[abilityName], keyClass,
          global.GeoControls.formatKeyCodeLabel(abilityKeys[abilityName]), function () {
            openKeyRemapModal(playerKey, playerLabel, abilityName, "ability");
          }, "keybind-row-ability");
      });
      renderMechanicKeybindGroups(container, playerKey, keyClass, playerLabel);
    }

    function renderMechanicKeybindGroups(container, playerKey, keyClass, playerLabel) {
      if (!container) return;
      const groups = [
        { title: "Выбор области и сложности", actions: [
          ["Перемещение вверх", "topicUp"], ["Перемещение вниз", "topicDown"], ["Подтвердить выбор", "topicConfirm"]
        ] },
        { title: "Секретные задания", actions: [
          ["Перемещение вверх", "secretUp"], ["Перемещение вниз", "secretDown"], ["Подтвердить задание", "secretConfirm"]
        ] },
        { title: "Скрытый прогноз", actions: [
          ["Перемещение вверх", "hiddenUp"], ["Перемещение вниз", "hiddenDown"], ["Подтвердить прогноз", "hiddenConfirm"]
        ] },
        { title: "Право на риск", actions: [
          ["Осторожный выбор", "riskCautious"], ["Уверенный выбор", "riskConfident"]
        ] },
        { title: "Множественные / последовательные вопросы", actions: [
          ["Подтвердить / отменить последнее действие", "multipleSubmit"], ["Нет вариантов / сбросить выбор", "multipleNone"]
        ] },
        { title: "Математические вопросы", actions: [
          ["Подтвердить число", "mathConfirm"], ["Удалить последний символ", "mathBackspace"], ["Очистить всё число", "mathClear"]
        ].concat(Array.from({ length: 10 }, function (_, digit) { return ["Ввести цифру " + digit, "mathDigits." + digit]; })) }
      ];

      const root = document.createElement("div");
      root.className = "keybind-mechanics-groups";
      groups.forEach(function (group, groupIndex) {
        if (playerKey === "solo" && group.title === "Скрытый прогноз") return;
        const details = document.createElement("details");
        details.className = "keybind-mechanic-group";
        if (groupIndex === 0) details.open = false;
        const summary = document.createElement("summary");
        summary.textContent = localizeUiText(group.title);
        details.appendChild(summary);
        const rows = document.createElement("div");
        rows.className = "keybind-list keybind-mechanic-rows";
        group.actions.forEach(function (actionItem) {
          const actionName = actionItem[1];
          const code = actionName.indexOf("mathDigits.") === 0
            ? settings.state.keybinds.mechanics[playerKey].mathDigits[Number(actionName.split(".")[1])]
            : settings.state.keybinds.mechanics[playerKey][actionName];
          createKeybindRow(rows, actionItem[0], keyClass, global.GeoControls.formatKeyCodeLabel(code), function () {
            openKeyRemapModal(playerKey, playerLabel, actionName, "mechanic");
          }, "keybind-row-mechanic");
        });
        details.appendChild(rows);
        root.appendChild(details);
      });
      container.appendChild(root);
    }

    function renderGlobalKeybindList(container) {
      if (!container) return;
      container.textContent = "";
      const binds = settings.state.keybinds.global || {};
      createKeybindRow(container, "Поставить матч на паузу", "system-key",
        global.GeoControls.formatKeyCodeLabel(binds.pause), function () {
          openKeyRemapModal("global", "Системные действия", "pause", "global");
        }, "keybind-row-system");
      createKeybindRow(container, "Продолжить матч", "system-key",
        global.GeoControls.formatKeyCodeLabel(binds.resume), function () {
          openKeyRemapModal("global", "Системные действия", "resume", "global");
        }, "keybind-row-system");
      const networkBackspace = settings.state.keybinds.network && settings.state.keybinds.network.mathBackspace;
      createKeybindRow(container, "Удалить последний символ в математическом ответе (онлайн)", "system-key",
        global.GeoControls.formatKeyCodeLabel(networkBackspace), function () {
          openKeyRemapModal("network", "Общие сетевые действия", "mathBackspace", "network");
        }, "keybind-row-system");
    }

    function updateGlobalHotkeyLabels() {
      const binds = settings.state.keybinds && settings.state.keybinds.global || {};
      const pauseLabel = global.GeoControls.formatKeyCodeLabel(binds.pause);
      const resumeLabel = global.GeoControls.formatKeyCodeLabel(binds.resume);
      const pauseNode = document.getElementById("pause-key-label");
      const resumeNode = document.getElementById("resume-key-label");
      const overlayNode = document.getElementById("pause-overlay-resume-key");
      if (pauseNode) pauseNode.textContent = pauseLabel;
      if (resumeNode) resumeNode.textContent = resumeLabel;
      if (overlayNode) overlayNode.textContent = resumeLabel;
      document.querySelectorAll("[data-global-hotkey='pause']").forEach(function (node) { node.textContent = pauseLabel; });
      document.querySelectorAll("[data-global-hotkey='resume']").forEach(function (node) { node.textContent = resumeLabel; });
    }

    function getModalFocusableElements(modal) {
      if (!modal) return [];
      return Array.from(modal.querySelectorAll(
        'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
      )).filter(function (element) {
        return !element.hidden && element.getAttribute("aria-hidden") !== "true" && element.getClientRects().length > 0;
      });
    }

    function focusModalPrimaryAction(modal) {
      if (!modal || !modal.classList.contains("active") || document.hidden) return;
      const focusable = getModalFocusableElements(modal);
      const target = focusable[0] || modal.querySelector(".modal-box h3") || modal;
      if (target === modal && !modal.hasAttribute("tabindex")) modal.setAttribute("tabindex", "-1");
      if (typeof target.focus === "function") target.focus({ preventScroll: true });
    }

    function openAccessibleModal(modal) {
      if (!modal) return;
      if (!modal.classList.contains("active")) {
        modal._previousFocusElement = document.activeElement;
        modal._focusTrapHandler = function (event) {
          if (event.key !== "Tab") return;
          // Не даём глобальному обработчику переназначения клавиш принять Tab
          // за новую игровую клавишу; стандартная Tab-навигация при этом сохраняется.
          event.stopPropagation();
          const focusable = getModalFocusableElements(modal);
          if (!focusable.length) {
            event.preventDefault();
            focusModalPrimaryAction(modal);
            return;
          }
          const first = focusable[0];
          const last = focusable[focusable.length - 1];
          if (event.shiftKey && (document.activeElement === first || !modal.contains(document.activeElement))) {
            event.preventDefault();
            last.focus();
          } else if (!event.shiftKey && (document.activeElement === last || !modal.contains(document.activeElement))) {
            event.preventDefault();
            first.focus();
          }
        };
        modal.addEventListener("keydown", modal._focusTrapHandler);
        modal.classList.add("active");
      }
      focusModalPrimaryAction(modal);
    }

    function closeAccessibleModal(modal, restoreFocus) {
      if (!modal) return;
      modal.classList.remove("active");
      if (modal._focusTrapHandler) {
        modal.removeEventListener("keydown", modal._focusTrapHandler);
        modal._focusTrapHandler = null;
      }
      const previous = modal._previousFocusElement;
      modal._previousFocusElement = null;
      if (restoreFocus !== false && previous && previous.isConnected && !document.hidden && typeof previous.focus === "function") {
        previous.focus({ preventScroll: true });
      }
    }

    function openKeyRemapModal(playerKey, playerLabel, optionIndex, action) {
      if (!dom.modalRemap) return;
      const abilityLabels = { fiftyFifty: "50/50", answerCheck: "проверка ответа", shield: "щит" };
      const mechanicLabels = {
        topicUp: "перемещение вверх при выборе области/сложности", topicDown: "перемещение вниз при выборе области/сложности", topicConfirm: "подтверждение выбора области/сложности",
        secretUp: "перемещение вверх при выборе секретного задания", secretDown: "перемещение вниз при выборе секретного задания", secretConfirm: "подтверждение секретного задания",
        hiddenUp: "перемещение вверх при скрытом прогнозе", hiddenDown: "перемещение вниз при скрытом прогнозе", hiddenConfirm: "подтверждение скрытого прогноза",
        riskCautious: "осторожный выбор в Праве на риск", riskConfident: "уверенный выбор в Праве на риск",
        multipleSubmit: "подтверждение / отмена последнего действия", multipleNone: "ответ «нет вариантов» / сброс выбора",
        mathConfirm: "подтверждение математического ответа", mathClear: "полная очистка математического ответа",
        mathBackspace: "удаление последнего символа математического ответа"
      };
      let description;
      if (action === "skip") description = playerLabel + " — клавиша отказа от ответа.";
      else if (action === "ability") description = playerLabel + " — способность «" + abilityLabels[optionIndex] + "».";
      else if (action === "mechanic") {
        const label = String(optionIndex).indexOf("mathDigits.") === 0
          ? "ввод цифры " + String(optionIndex).split(".")[1] + " в математическом вопросе"
          : (mechanicLabels[optionIndex] || "действие механики");
        description = playerLabel + " — " + label + ".";
      } else if (action === "global") {
        description = optionIndex === "pause" ? "Системное действие — поставить матч на паузу." : "Системное действие — продолжить матч.";
      } else if (action === "network") {
        description = "Сетевое действие — удалить последний символ математического ответа на этом устройстве.";
      } else description = playerLabel + " — вариант ответа №" + (optionIndex + 1) + ".";
      dom.modalRemapDesc.textContent = description + " Нажмите желаемую клавишу. Esc отменяет переназначение.";
      dom.modalRemapError.style.display = "none";
      dom.modalRemapError.textContent = "";
      openAccessibleModal(dom.modalRemap);

      controls.startRemap(playerKey, optionIndex, {
        onSuccess: function () {
          closeAccessibleModal(dom.modalRemap, false);
          renderSettingsScreen();
          const fallback = document.querySelector("#screen-settings button, #screen-settings input, #screen-settings select");
          if (fallback && typeof fallback.focus === "function") fallback.focus({ preventScroll: true });
          if (playerKey === "p1" || playerKey === "p2") audio.playSelect(playerKey === "p1" ? 1 : 2);
          else audio.playUiClick();
        },
        onError: function (reason) {
          dom.modalRemapError.textContent = reason;
          dom.modalRemapError.style.display = "block";
          audio.playWrong();
        },
        onCancel: function () {
          closeAccessibleModal(dom.modalRemap, true);
        }
      }, action);
    }

    // Если вкладка была скрыта, фокус нельзя надёжно переместить в модальное окно
    // до возвращения пользователя. Повторяем фокус при восстановлении видимости.
    function focusVisibleModal() {
      if (document.hidden) return;
      if (dom.modalPause && dom.modalPause.classList.contains("active")) focusModalPrimaryAction(dom.modalPause);
      else if (dom.modalRemap && dom.modalRemap.classList.contains("active")) focusModalPrimaryAction(dom.modalRemap);
    }
    document.addEventListener("visibilitychange", focusVisibleModal);
    window.addEventListener("focus", focusVisibleModal);

    // ==================== ПРИВЯЗКА СОБЫТИЙ ИНТЕРФЕЙСА ====================
    // ==================== ПОДКЛЮЧЕНИЕ P2P БЕЗ СЕРВЕРА СИГНАЛИЗАЦИИ ====================
    if (networkDom.openButton) {
      networkDom.openButton.addEventListener("click", function () {
        syncGameModeUI("duo");
        if (networkMode) endNetworkSession(true);
        if (networkDom.offerInput) networkDom.offerInput.value = "";
        if (networkDom.answerOutput) networkDom.answerOutput.value = "";
        if (networkDom.answerSection) networkDom.answerSection.hidden = true;
        if (networkDom.joinButton) networkDom.joinButton.disabled = false;
        if (networkDom.joinStatus) {
          networkDom.joinStatus.textContent = "Чтобы пригласить друга, создайте игру. Чтобы присоединиться — вставьте приглашение.";
          networkDom.joinStatus.classList.remove("is-error", "is-success");
        }
        showScreen("screen-network");
      });
    }

    if (networkDom.createButton) {
      networkDom.createButton.addEventListener("click", async function () {
        const attemptId = ++networkAttemptId;
        networkDom.createButton.disabled = true;
        if (networkDom.joinButton) networkDom.joinButton.disabled = true;
        if (networkDom.joinStatus) networkDom.joinStatus.textContent = "Создаём приглашение и собираем сетевые адреса…";
        setNetworkModeEnabled(true);
        const sideInput = document.querySelector('input[name="network-host-side"]:checked');
        const hostSide = sideInput ? Number(sideInput.value) : 1;
        try {
          const offer = await network.createHost(hostSide);
          if (attemptId !== networkAttemptId || network.role !== "host") {
            network.close();
            return;
          }
          if (networkDom.hostOffer) networkDom.hostOffer.value = offer;
          if (networkDom.hostAnswer) networkDom.hostAnswer.value = "";
          if (networkDom.hostPanel) networkDom.hostPanel.hidden = false;
          if (networkDom.acceptAnswerButton) networkDom.acceptAnswerButton.disabled = false;
          updateNetworkSideSelection(hostSide);
          showNetworkStatus("Приглашение готово. Отправьте его другу, затем вставьте сюда ответ, который он пришлёт.", false);
          showScreen("screen-setup");
        } catch (error) {
          if (attemptId !== networkAttemptId) return;
          setNetworkModeEnabled(false);
          if (networkDom.joinStatus) {
            networkDom.joinStatus.textContent = error.message || "Не удалось создать приглашение.";
            networkDom.joinStatus.classList.add("is-error");
          }
          network.close();
        } finally {
          if (attemptId === networkAttemptId) {
            networkDom.createButton.disabled = false;
            if (networkDom.joinButton) networkDom.joinButton.disabled = false;
          }
        }
      });
    }

    if (networkDom.joinButton) {
      networkDom.joinButton.addEventListener("click", async function () {
        const attemptId = ++networkAttemptId;
        const offerText = networkDom.offerInput ? networkDom.offerInput.value.trim() : "";
        networkDom.joinButton.disabled = true;
        if (networkDom.createButton) networkDom.createButton.disabled = true;
        if (networkDom.joinStatus) {
          networkDom.joinStatus.textContent = "Проверяем приглашение и формируем ответ…";
          networkDom.joinStatus.classList.remove("is-error");
        }
        setNetworkModeEnabled(true);
        try {
          const answer = await network.createGuest(offerText);
          if (attemptId !== networkAttemptId || network.role !== "guest") {
            network.close();
            return;
          }
          if (networkDom.answerOutput) networkDom.answerOutput.value = answer;
          if (networkDom.answerSection) networkDom.answerSection.hidden = false;
          if (networkDom.joinStatus) {
            networkDom.joinStatus.textContent = "Ответ готов. Скопируйте его и отправьте создателю комнаты. После его подтверждения соединение установится автоматически.";
            networkDom.joinStatus.classList.remove("is-error");
          }
        } catch (error) {
          if (attemptId !== networkAttemptId) return;
          setNetworkModeEnabled(false);
          network.close();
          if (networkDom.joinStatus) {
            networkDom.joinStatus.textContent = error.message || "Не удалось подключиться по этому приглашению.";
            networkDom.joinStatus.classList.add("is-error");
          }
          networkDom.joinButton.disabled = false;
          if (networkDom.createButton) networkDom.createButton.disabled = false;
        }
      });
    }

    if (networkDom.copyAnswerButton) {
      networkDom.copyAnswerButton.addEventListener("click", function () {
        copyNetworkText(networkDom.answerOutput, networkDom.joinStatus, "Ответ скопирован. Отправьте его создателю комнаты.");
      });
    }

    if (networkDom.copyOfferButton) {
      networkDom.copyOfferButton.addEventListener("click", function () {
        copyNetworkText(networkDom.hostOffer, networkDom.hostStatus, "Приглашение скопировано. Отправьте его второму игроку.");
      });
    }

    if (networkDom.acceptAnswerButton) {
      networkDom.acceptAnswerButton.addEventListener("click", async function () {
        const answerText = networkDom.hostAnswer ? networkDom.hostAnswer.value.trim() : "";
        const attemptId = networkAttemptId;
        networkDom.acceptAnswerButton.disabled = true;
        try {
          await network.acceptAnswer(answerText);
          if (attemptId !== networkAttemptId || network.role !== "host") return;
          showNetworkStatus("Ответ принят. Устанавливаем прямое соединение с другом…", false);
        } catch (error) {
          if (attemptId !== networkAttemptId) return;
          networkDom.acceptAnswerButton.disabled = false;
          showNetworkStatus(error.message || "Не удалось принять ответ.", true);
        }
      });
    }

    document.querySelectorAll('input[name="network-host-side"]').forEach(function (input) {
      input.addEventListener("change", function () {
        if (input.checked) updateNetworkSideSelection(Number(input.value));
      });
    });

    document.addEventListener("click", function (event) {
      const button = event.target && event.target.closest ? event.target.closest("[data-ability-player][data-ability]") : null;
      if (!button || button.disabled || button.hidden) return;
      const playerNum = Number(button.getAttribute("data-ability-player"));
      const abilityName = button.getAttribute("data-ability");
      submitNetworkAbilityUse(playerNum, abilityName, global.performance.now());
    });

    // Навигация между экранами
    document.querySelectorAll("[data-nav-screen]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        const target = btn.getAttribute("data-nav-screen");
        const requestedMode = btn.getAttribute("data-game-mode");
        if (requestedMode) {
          if (requestedMode !== "bot" && botController) { botController.stop(); botController = null; }
          syncGameModeUI(requestedMode);
        }
        if (target === "screen-menu") {
          syncGameModeUI("duo");
          clearSeriesTimers();
          seriesState = null;
          if (networkMode) endNetworkSession(true);
          if (game.matchState && game.matchState.active) game.abortMatch();
        }
        showScreen(target);
      });
    });

    if (dom.topAbortBtn) {
      dom.topAbortBtn.addEventListener("click", function () {
        if (botController) { botController.stop(); botController = null; }
        clearSeriesTimers();
        seriesState = null;
        if (networkMode) endNetworkSession(true);
        game.abortMatch();
        syncGameModeUI("duo");
        showScreen("screen-menu");
      });
    }

    // Глобальные пресеты игровых настроек.
    dom.settingsPresetButtons.forEach(function (button) {
      button.addEventListener("click", function () {
        applySettingsPreset(button.getAttribute("data-settings-preset"));
      });
    });
    document.querySelectorAll("[data-bot-setting]").forEach(function (control) {
      control.addEventListener("change", function () {
        const next = global.GeoBot.normalizeBotSettings(settings.state.botSettings);
        const key = control.getAttribute("data-bot-setting");
        if (!Object.prototype.hasOwnProperty.call(next, key)) return;
        next[key] = control.type === "checkbox" ? Boolean(control.checked) : control.value;
        settings.update({ botSettings: next });
        syncBotSettingsControls();
        if (botController) botController.setSettings(next);
      });
    });
    const hideOpponentSelectionControl = document.getElementById("chk-hide-opponent-selection");
    if (hideOpponentSelectionControl) {
      hideOpponentSelectionControl.addEventListener("change", function () {
        settings.update({ hideOpponentSelection: Boolean(hideOpponentSelectionControl.checked) });
        syncOpponentSelectionControl();
        refreshOpponentSelectionIndicators();
      });
    }
    const setupScreenForPreset = document.getElementById("screen-setup");
    if (setupScreenForPreset) {
      ["input", "change", "click"].forEach(function (eventName) {
        setupScreenForPreset.addEventListener(eventName, function (event) {
          if (applyingSettingsPreset) return;
          const target = event.target && event.target.closest
            ? event.target.closest("input,select,textarea,button") : null;
          if (!target || target.disabled) return;
          // Клик по текстовому полю лишь устанавливает фокус и не считается
          // изменением профиля; фактическое редактирование ловится input/change.
          if (eventName === "click" && target.tagName !== "BUTTON") return;
          if (target.closest(".settings-preset-options") || target.id === "btn-launch-match" || target.hasAttribute("data-nav-screen")) return;
          markSettingsPresetCustom();
        });
      });
    }

    // Выбор режима продолжительности. Повторное нажатие на выбранный режим
    // возвращает исходное состояние, в котором доступны обе кнопки.
    dom.durationModeButtons.forEach(function (button) {
      button.addEventListener("click", function () {
        const requestedMode = button.getAttribute("data-duration-mode");
        const currentMode = settings.state.durationMode;
        settings.update({ durationMode: currentMode === requestedMode ? null : requestedMode });
        syncSetupControlsFromSettings();
      });
    });
    dom.timeLimitModeButtons.forEach(function (button) {
      button.addEventListener("click", function () {
        settings.update({ timeLimitMode: button.getAttribute("data-time-limit-mode") === "random" ? "random" : "fixed" });
        syncSetupControlsFromSettings();
      });
    });

    if (dom.roundsCustomInput) {
      dom.roundsCustomInput.addEventListener("input", function () { commitIntegerField(dom.roundsCustomInput, "rounds", 1, 999); });
      dom.roundsCustomInput.addEventListener("change", function () { finalizeIntegerField(dom.roundsCustomInput, "rounds", 1, 999); });
      dom.roundsCustomInput.addEventListener("blur", function () { finalizeIntegerField(dom.roundsCustomInput, "rounds", 1, 999); });
    }
    if (dom.targetScoreInput) {
      dom.targetScoreInput.addEventListener("input", function () { commitIntegerField(dom.targetScoreInput, "targetScore", 1, 999); });
      dom.targetScoreInput.addEventListener("change", function () { finalizeIntegerField(dom.targetScoreInput, "targetScore", 1, 999); });
      dom.targetScoreInput.addEventListener("blur", function () { finalizeIntegerField(dom.targetScoreInput, "targetScore", 1, 999); });
    }
    [
      [dom.timeLimitFixedInput, "timeLimitFixedSec", 1, 3600],
      [dom.timeLimitMinInput, "timeLimitMinSec", 1, 3600],
      [dom.timeLimitMaxInput, "timeLimitMaxSec", 1, 3600],
      [dom.timeBankSecondsPerPointInput, "timeBankSecondsPerPoint", 1, 600]
    ].forEach(function (entry) {
      const input = entry[0];
      if (!input) return;
      input.addEventListener("input", function () { commitIntegerField(input, entry[1], entry[2], entry[3]); });
      input.addEventListener("change", function () { finalizeIntegerField(input, entry[1], entry[2], entry[3]); });
      input.addEventListener("blur", function () { finalizeIntegerField(input, entry[1], entry[2], entry[3]); });
    });
    if (dom.seriesGamesInput) {
      dom.seriesGamesInput.addEventListener("input", function () { commitIntegerField(dom.seriesGamesInput, "seriesGames", 2, 20); });
      dom.seriesGamesInput.addEventListener("change", function () { finalizeIntegerField(dom.seriesGamesInput, "seriesGames", 2, 20); });
      dom.seriesGamesInput.addEventListener("blur", function () { finalizeIntegerField(dom.seriesGamesInput, "seriesGames", 2, 20); });
    }
    dom.stepperButtons.forEach(function (button) {
      button.addEventListener("click", function () {
        const inputId = button.getAttribute("data-step-input");
        const step = Number(button.getAttribute("data-step")) || 0;
        const config = {
          "input-custom-rounds": { key: "rounds", min: 1, max: 999 },
          "input-target-score": { key: "targetScore", min: 1, max: 999 },
          "input-time-limit-fixed": { key: "timeLimitFixedSec", min: 1, max: 3600 },
          "input-time-limit-min": { key: "timeLimitMinSec", min: 1, max: 3600 },
          "input-time-limit-max": { key: "timeLimitMaxSec", min: 1, max: 3600 },
          "input-time-bank-seconds-per-point": { key: "timeBankSecondsPerPoint", min: 1, max: 600 },
          "input-series-games": { key: "seriesGames", min: 2, max: 20 }
        }[inputId];
        if (config && step) stepIntegerField(inputId, config.key, config.min, config.max, step);
      });
    });

    // Выбор категорий и уровня сложности.
    if (dom.categoryGrid) {
      dom.categoryGrid.addEventListener("change", function (event) {
        const checkbox = event.target.closest("[data-category-checkbox]");
        if (!checkbox) return;
        const active = Array.from(dom.categoryGrid.querySelectorAll("[data-category-checkbox]:checked"))
          .map(function (c) { return c.getAttribute("data-category-checkbox"); });
        settings.update({ enabledCategories: active });
        syncSetupControlsFromSettings();
      });
    }
    if (dom.btnSelectAllCategories) {
      dom.btnSelectAllCategories.addEventListener("click", function () {
        settings.update({ enabledCategories: global.QuestionCategoryRegistry.getAll().map(function (c) { return c.id; }) });
        syncSetupControlsFromSettings();
      });
    }
    if (dom.btnClearAllCategories) {
      dom.btnClearAllCategories.addEventListener("click", function () {
        settings.update({ enabledCategories: [] });
        syncSetupControlsFromSettings();
      });
    }
    dom.difficultyButtons.forEach(function (button) {
      button.addEventListener("click", function () {
        const level = button.getAttribute("data-difficulty");
        const current = Array.isArray(settings.state.difficulty)
          ? settings.state.difficulty.slice()
          : (settings.state.difficulty === "all" ? ["easy", "medium", "hard", "multiple", "sequence"] : [settings.state.difficulty]);
        const next = current.filter(function (item) { return item !== level; });
        if (next.length === current.length) next.push(level);
        settings.update({ difficulty: next });
        syncSetupControlsFromSettings();
      });
    });

    function updateAbilitySettings(mutator) {
      const next = JSON.parse(JSON.stringify(settings.state.abilities || {}));
      mutator(next);
      settings.update({ abilities: next });
      syncAbilitySettingsControls();
      validateSetupState();
    }

    document.querySelectorAll("[data-ability-enabled]").forEach(function (input) {
      input.addEventListener("change", function () {
        const name = input.getAttribute("data-ability-enabled");
        updateAbilitySettings(function (next) { next[name].enabled = input.checked; });
      });
    });
    document.querySelectorAll("[data-ability-field]").forEach(function (input) {
      input.addEventListener("change", function () {
        const parts = input.getAttribute("data-ability-field").split(".");
        const value = Number(input.value);
        const minimum = Number(input.min || 0);
        const maximum = Number(input.max || 999);
        if (!Number.isInteger(value) || value < minimum || value > maximum) {
          syncAbilitySettingsControls();
          return;
        }
        updateAbilitySettings(function (next) {
          next[parts[0]][parts[1]] = value;
          if (parts[1].endsWith("Min")) {
            const maxKey = parts[1].replace(/Min$/, "Max");
            if (value > Number(next[parts[0]][maxKey])) next[parts[0]][maxKey] = value;
          } else if (parts[1].endsWith("Max")) {
            const minKey = parts[1].replace(/Max$/, "Min");
            if (value < Number(next[parts[0]][minKey])) next[parts[0]][minKey] = value;
          }
        });
      });
    });
    document.querySelectorAll("[data-ability-mode-name][data-ability-mode-group]").forEach(function (button) {
      button.addEventListener("click", function () {
        const name = button.getAttribute("data-ability-mode-name");
        const group = button.getAttribute("data-ability-mode-group");
        const mode = button.getAttribute("data-ability-mode");
        updateAbilitySettings(function (next) { next[name][group] = mode; });
      });
    });
    document.querySelectorAll("[data-ability-selection-mode]").forEach(function (button) {
      button.addEventListener("click", function () {
        settings.update({ abilitySelectionMode: button.getAttribute("data-ability-selection-mode") === "random" ? "random" : "fixed" });
        syncAbilitySettingsControls();
      });
    });
    document.querySelectorAll("[data-network-privacy]").forEach(function (input) {
      input.addEventListener("change", function () {
        const privacy = Object.assign({ hideAbilityUsage: false, hideAbilityCount: false, hideRiskChoices: false, hideTopicSelections: false }, settings.state.networkPrivacy || {});
        privacy[input.getAttribute("data-network-privacy")] = Boolean(input.checked);
        settings.update({ networkPrivacy: privacy });
        syncAbilitySettingsControls();
      });
    });

    const settingNumberConfig = {
      specialFixedInterval: { min: 1, max: 999 },
      specialRandomChanceMinPercent: { min: 0, max: 100, pair: "specialRandomChanceMaxPercent" },
      specialRandomChanceMaxPercent: { min: 0, max: 100, pair: "specialRandomChanceMinPercent" },
      specialFixedDurationSec: { min: 1, max: 180 },
      specialTimeMinSec: { min: 1, max: 180, pair: "specialTimeMaxSec" },
      specialTimeMaxSec: { min: 1, max: 180, pair: "specialTimeMinSec" },
      mathFixedInterval: { min: 1, max: 999 },
      mathRandomChanceMinPercent: { min: 0, max: 100, pair: "mathRandomChanceMaxPercent" },
      mathRandomChanceMaxPercent: { min: 0, max: 100, pair: "mathRandomChanceMinPercent" },
      mathExampleDurationSec: { min: 1, max: 180 },
      mathEquationDurationSec: { min: 1, max: 180 },
      easyDurationSec: { min: 1, max: 180 },
      mediumDurationSec: { min: 1, max: 180 },
      hardDurationSec: { min: 1, max: 180 },
      multipleDurationSec: { min: 1, max: 180 },
      sequenceDurationSec: { min: 1, max: 180 },
      riskFrequency: { min: 1, max: 999 },
      hiddenPredictionFixedInterval: { min: 1, max: 999 },
      hiddenPredictionDurationSec: { min: 1, max: 180 },
      hiddenPredictionTimeMinSec: { min: 1, max: 180, pair: "hiddenPredictionTimeMaxSec" },
      hiddenPredictionTimeMaxSec: { min: 1, max: 180, pair: "hiddenPredictionTimeMinSec" },
      hiddenPredictionRandomChanceMinPercent: { min: 0, max: 100, pair: "hiddenPredictionRandomChanceMaxPercent" },
      hiddenPredictionRandomChanceMaxPercent: { min: 0, max: 100, pair: "hiddenPredictionRandomChanceMinPercent" },
      riskRandomChanceMinPercent: { min: 0, max: 100, pair: "riskRandomChanceMaxPercent" },
      riskRandomChanceMaxPercent: { min: 0, max: 100, pair: "riskRandomChanceMinPercent" },
      riskChoiceDurationSec: { min: 1, max: 180 },
      riskChoiceTimeMinSec: { min: 1, max: 180, pair: "riskChoiceTimeMaxSec" },
      riskChoiceTimeMaxSec: { min: 1, max: 180, pair: "riskChoiceTimeMinSec" },
      answerOrRefusalFixedInterval: { min: 1, max: 999 },
      answerOrRefusalRandomChanceMinPercent: { min: 0, max: 100, pair: "answerOrRefusalRandomChanceMaxPercent" },
      answerOrRefusalRandomChanceMaxPercent: { min: 0, max: 100, pair: "answerOrRefusalRandomChanceMinPercent" },
      topicSelectionFixedInterval: { min: 1, max: 999 },
      topicSelectionRandomChanceMinPercent: { min: 0, max: 100, pair: "topicSelectionRandomChanceMaxPercent" },
      topicSelectionRandomChanceMaxPercent: { min: 0, max: 100, pair: "topicSelectionRandomChanceMinPercent" },
      winStreakRandomChanceMinPercent: { min: 0, max: 100, pair: "winStreakRandomChanceMaxPercent" },
      winStreakRandomChanceMaxPercent: { min: 0, max: 100, pair: "winStreakRandomChanceMinPercent" },
      lossStreakRandomChanceMinPercent: { min: 0, max: 100, pair: "lossStreakRandomChanceMaxPercent" },
      lossStreakRandomChanceMaxPercent: { min: 0, max: 100, pair: "lossStreakRandomChanceMinPercent" },
      secretAssignmentsRandomChanceMinPercent: { min: 0, max: 100, pair: "secretAssignmentsRandomChanceMaxPercent" },
      secretAssignmentsRandomChanceMaxPercent: { min: 0, max: 100, pair: "secretAssignmentsRandomChanceMinPercent" },
      secretAssignmentsDurationSec: { min: 1, max: 180 },
      secretAssignmentsOptionsCount: { min: 1, max: 5 },
      secretAssignmentsOptionsMin: { min: 1, max: 5, pair: "secretAssignmentsOptionsMax" },
      secretAssignmentsOptionsMax: { min: 1, max: 5, pair: "secretAssignmentsOptionsMin" },
      secretAssignmentsTimeMinSec: { min: 1, max: 180, pair: "secretAssignmentsTimeMaxSec" },
      secretAssignmentsTimeMaxSec: { min: 1, max: 180, pair: "secretAssignmentsTimeMinSec" }
    };

    function applySettingNumber(input, shouldRestore) {
      if (!input) return;
      const key = input.getAttribute("data-setting-number");
      const config = settingNumberConfig[key];
      if (!config) return;
      const cleaned = String(input.value || "").replace(/[^0-9]/g, "").slice(0, 3);
      input.value = cleaned;
      if (!isIntegerInRange(cleaned, config.min, config.max)) {
        if (shouldRestore) input.value = String(settings.state[key]);
        validateSetupState();
        return;
      }
      const value = Number(cleaned);
      const patch = {};
      patch[key] = value;
      if (config.pair) {
        const pairValue = Number(settings.state[config.pair]);
        const isMin = /Min/.test(key);
        if ((isMin && value > pairValue) || (!isMin && value < pairValue)) patch[config.pair] = value;
      }
      settings.update(patch);
      if (input !== document.activeElement) input.value = String(settings.state[key]);
      if (key.startsWith("special")) syncSpecialSettingsControls();
      else if (key.startsWith("math")) syncMathSettingsControls();
      else if (key.startsWith("risk")) syncRiskSettingsControls();
      else if (key.startsWith("hiddenPrediction")) syncHiddenPredictionControls();
      else if (key.startsWith("secretAssignments")) syncSecretAssignmentControls();
      else if (key.startsWith("answerOrRefusal")) syncAnswerRefusalControls();
      else if (key.startsWith("winStreak") || key.startsWith("lossStreak")) syncSetupControlsFromSettings();
      else if (key.startsWith("topicSelection")) syncTopicSelectionControls();
      validateSetupState();
    }

    dom.settingNumberInputs.forEach(function (input) {
      input.addEventListener("keydown", function (event) {
        if (event.ctrlKey || event.metaKey || event.altKey || ["Backspace", "Delete", "Tab", "Enter", "Escape", "ArrowLeft", "ArrowRight", "Home", "End"].indexOf(event.key) !== -1) return;
        if (event.key.length === 1 && !/[0-9]/.test(event.key)) event.preventDefault();
      });
      input.addEventListener("beforeinput", function (event) {
        if (event.inputType && event.inputType.indexOf("insert") === 0 && event.data && !/^\d+$/.test(event.data)) event.preventDefault();
      });
      input.addEventListener("input", function () { applySettingNumber(input, false); });
      input.addEventListener("change", function () { applySettingNumber(input, true); });
      input.addEventListener("blur", function () { applySettingNumber(input, true); });
    });

    dom.settingModeButtons.forEach(function (button) {
      button.addEventListener("click", function () {
        const group = button.getAttribute("data-setting-mode-group");
        const requestedMode = button.getAttribute("data-setting-mode");
        const currentMode = settings.state[group];
        // Для частоты выбора области/сложности режим всегда выбран; переключение
        // между «Фиксированная» и «Случайная» выполняется одним нажатием.
        const nextMode = (["topicSelectionFrequencyMode", "mathFrequencyMode", "hiddenPredictionFrequencyMode", "hiddenPredictionTimeMode", "secretAssignmentsTimeMode", "secretAssignmentsOptionsMode", "riskChoiceTimeMode"].indexOf(group) !== -1)
          ? requestedMode
          : (currentMode === requestedMode ? null : requestedMode);
        const patch = {};
        patch[group] = nextMode;
        settings.update(patch);
        if (group === "specialFrequencyMode" || group === "specialTimeMode") syncSpecialSettingsControls();
        else if (group === "mathFrequencyMode") syncMathSettingsControls();
        else if (group === "riskFrequencyMode" || group === "riskChoiceTimeMode") syncRiskSettingsControls();
        else if (group === "hiddenPredictionFrequencyMode" || group === "hiddenPredictionTimeMode") syncHiddenPredictionControls();
        else if (group === "secretAssignmentsTimeMode" || group === "secretAssignmentsOptionsMode") syncSecretAssignmentControls();
        else if (group === "answerOrRefusalFrequencyMode") syncAnswerRefusalControls();
        else if (group === "topicSelectionFrequencyMode") syncTopicSelectionControls();
        validateSetupState();
      });
    });

    dom.sequenceVariantCheckboxes.forEach(function (checkbox) {
      checkbox.addEventListener("change", function () {
        const selected = Array.from(dom.sequenceVariantCheckboxes).filter(function (item) { return item.checked; })
          .map(function (item) { return String(item.getAttribute("data-sequence-variant")); });
        settings.update({ sequenceVariants: selected });
        syncSetupControlsFromSettings();
      });
    });

    if (dom.chkSpecialEnabled) dom.chkSpecialEnabled.addEventListener("change", function () {
      settings.update({ specialQuestionsEnabled: dom.chkSpecialEnabled.checked });
      syncSpecialSettingsControls();
      validateSetupState();
    });
    dom.specialDifficultyCheckboxes.forEach(function (checkbox) {
      checkbox.addEventListener("change", function () {
        const selected = Array.from(dom.specialDifficultyCheckboxes).filter(function (item) { return item.checked; })
          .map(function (item) { return item.getAttribute("data-special-difficulty"); });
        settings.update({ specialDifficulty: selected });
        syncSpecialSettingsControls();
        validateSetupState();
      });
    });
    if (dom.chkSpecialMatchCategories) dom.chkSpecialMatchCategories.addEventListener("change", function () {
      const useMatch = dom.chkSpecialMatchCategories.checked;
      const patch = { specialCategoryMode: useMatch ? "match" : "custom" };
      if (!useMatch && (!Array.isArray(settings.state.specialCategories) || !settings.state.specialCategories.length)) {
        patch.specialCategories = (settings.state.enabledCategories || []).slice();
      }
      settings.update(patch);
      syncSpecialSettingsControls();
      validateSetupState();
    });
    if (dom.specialCategoryGrid) dom.specialCategoryGrid.addEventListener("change", function (event) {
      const checkbox = event.target.closest("[data-special-category]");
      if (!checkbox) return;
      const selected = Array.from(dom.specialCategoryGrid.querySelectorAll("[data-special-category]:checked"))
        .map(function (item) { return item.getAttribute("data-special-category"); });
      settings.update({ specialCategoryMode: "custom", specialCategories: selected });
      syncSpecialSettingsControls();
      validateSetupState();
    });
    if (dom.btnSelectAllSpecialCategories) dom.btnSelectAllSpecialCategories.addEventListener("click", function () {
      settings.update({ specialCategoryMode: "custom", specialCategories: global.QuestionCategoryRegistry.getAll().map(function (category) { return category.id; }) });
      syncSpecialSettingsControls();
      validateSetupState();
    });
    if (dom.btnClearAllSpecialCategories) dom.btnClearAllSpecialCategories.addEventListener("click", function () {
      settings.update({ specialCategoryMode: "custom", specialCategories: [] });
      syncSpecialSettingsControls();
      validateSetupState();
    });
    if (dom.chkMathQuestionsEnabled) dom.chkMathQuestionsEnabled.addEventListener("change", function () {
      settings.update({ mathQuestionsEnabled: dom.chkMathQuestionsEnabled.checked });
      syncMathSettingsControls();
      validateSetupState();
    });
    if (dom.mathTypeCheckboxes) dom.mathTypeCheckboxes.forEach(function (checkbox) {
      checkbox.addEventListener("change", function () {
        let selected = Array.from(dom.mathTypeCheckboxes).filter(function (item) { return item.checked; })
          .map(function (item) { return item.getAttribute("data-math-type"); });
        if (!selected.length) {
          checkbox.checked = true;
          selected = [checkbox.getAttribute("data-math-type")];
        }
        settings.update({ mathTypes: selected });
        syncMathSettingsControls();
        validateSetupState();
      });
    });
    if (dom.mathDifficultySelects) dom.mathDifficultySelects.forEach(function (select) {
      select.addEventListener("change", function () {
        const type = select.getAttribute("data-math-difficulty");
        const patch = {};
        patch[type === "equations" ? "mathEquationDifficulty" : "mathExampleDifficulty"] = select.value;
        settings.update(patch);
        validateSetupState();
      });
    });

    if (dom.chkRiskEnabled) dom.chkRiskEnabled.addEventListener("change", function () {
      settings.update({ riskEnabled: dom.chkRiskEnabled.checked });
      syncRiskSettingsControls();
      validateSetupState();
    });
    if (dom.chkHiddenPredictionEnabled) dom.chkHiddenPredictionEnabled.addEventListener("change", function () {
      settings.update({ hiddenPredictionEnabled: dom.chkHiddenPredictionEnabled.checked });
      syncHiddenPredictionControls();
      validateSetupState();
    });
    if (dom.chkHiddenPredictionHideOpponent) dom.chkHiddenPredictionHideOpponent.addEventListener("change", function () {
      settings.update({ hiddenPredictionHideFromOpponent: dom.chkHiddenPredictionHideOpponent.checked });
      syncHiddenPredictionControls();
    });
    if (dom.chkAnswerOrRefusalEnabled) dom.chkAnswerOrRefusalEnabled.addEventListener("change", function () {
      settings.update({ answerOrRefusalEnabled: dom.chkAnswerOrRefusalEnabled.checked });
      syncAnswerRefusalControls();
      validateSetupState();
    });
    if (dom.chkSecretAssignmentsEnabled) dom.chkSecretAssignmentsEnabled.addEventListener("change", function () {
      settings.update({ secretAssignmentsEnabled: dom.chkSecretAssignmentsEnabled.checked });
      syncSecretAssignmentControls();
      validateSetupState();
    });
    if (dom.chkSecretAssignmentsRandomizeCategories) dom.chkSecretAssignmentsRandomizeCategories.addEventListener("change", function () {
      settings.update({ secretAssignmentsRandomizeCategories: dom.chkSecretAssignmentsRandomizeCategories.checked });
      syncSecretAssignmentControls();
    });
    if (dom.chkSecretAssignmentsRandomChance) dom.chkSecretAssignmentsRandomChance.addEventListener("change", function () {
      settings.update({ secretAssignmentsRandomChanceEnabled: dom.chkSecretAssignmentsRandomChance.checked });
      syncSecretAssignmentControls();
      validateSetupState();
    });
    if (dom.chkSecretAssignmentsTimerEnabled) dom.chkSecretAssignmentsTimerEnabled.addEventListener("change", function () {
      settings.update({ secretAssignmentsTimerEnabled: dom.chkSecretAssignmentsTimerEnabled.checked });
      syncSecretAssignmentControls();
      validateSetupState();
    });
    if (dom.chkSecretAssignmentsShowTasks) dom.chkSecretAssignmentsShowTasks.addEventListener("change", function () {
      settings.update({ secretAssignmentsShowTasksToOpponent: dom.chkSecretAssignmentsShowTasks.checked,
        secretAssignmentsShowSelectionToOpponent: dom.chkSecretAssignmentsShowTasks.checked ? settings.state.secretAssignmentsShowSelectionToOpponent : false });
      syncSecretAssignmentControls();
    });
    if (dom.chkSecretAssignmentsShowSelection) dom.chkSecretAssignmentsShowSelection.addEventListener("change", function () {
      settings.update({ secretAssignmentsShowSelectionToOpponent: dom.chkSecretAssignmentsShowSelection.checked,
        secretAssignmentsShowTasksToOpponent: dom.chkSecretAssignmentsShowSelection.checked ? true : settings.state.secretAssignmentsShowTasksToOpponent });
      syncSecretAssignmentControls();
    });

    if (dom.chkSecretAssignmentsCategoryAreas) dom.chkSecretAssignmentsCategoryAreas.addEventListener("change", function () {
      settings.update({ secretAssignmentsIncludeCategories: dom.chkSecretAssignmentsCategoryAreas.checked });
      syncSecretAssignmentControls();
      validateSetupState();
    });
    if (dom.chkSecretAssignmentsCategoryDifficulties) dom.chkSecretAssignmentsCategoryDifficulties.addEventListener("change", function () {
      settings.update({ secretAssignmentsIncludeDifficulties: dom.chkSecretAssignmentsCategoryDifficulties.checked });
      syncSecretAssignmentControls();
      validateSetupState();
    });
    if (dom.chkSecretAssignmentsCategoryMechanics) dom.chkSecretAssignmentsCategoryMechanics.addEventListener("change", function () {
      settings.update({ secretAssignmentsIncludeMechanics: dom.chkSecretAssignmentsCategoryMechanics.checked });
      syncSecretAssignmentControls();
      validateSetupState();
    });
    if (dom.chkSecretAssignmentsCategoryUniversal) dom.chkSecretAssignmentsCategoryUniversal.addEventListener("change", function () {
      settings.update({ secretAssignmentsIncludeUniversal: dom.chkSecretAssignmentsCategoryUniversal.checked });
      syncSecretAssignmentControls();
      validateSetupState();
    });

    if (dom.chkTopicSelectionEnabled) dom.chkTopicSelectionEnabled.addEventListener("change", function () {
      settings.update({ topicSelectionEnabled: dom.chkTopicSelectionEnabled.checked });
      syncTopicSelectionControls();
      validateSetupState();
    });
    if (dom.chkTopicSelectionAllCategories) dom.chkTopicSelectionAllCategories.addEventListener("change", function () {
      settings.update({ topicSelectionCategoryMode: dom.chkTopicSelectionAllCategories.checked ? "all" : "selected" });
      syncTopicSelectionControls();
      validateSetupState();
    });
    if (dom.chkTopicSelectionAllDifficulties) dom.chkTopicSelectionAllDifficulties.addEventListener("change", function () {
      settings.update({ topicSelectionDifficultyMode: dom.chkTopicSelectionAllDifficulties.checked ? "all" : "selected" });
      syncTopicSelectionControls();
      validateSetupState();
    });
    if (dom.chkTopicSelectionSingleChooser) dom.chkTopicSelectionSingleChooser.addEventListener("change", function () {
      settings.update({ topicSelectionSingleChooser: dom.chkTopicSelectionSingleChooser.checked });
      syncTopicSelectionControls();
    });
    if (dom.chkTopicSelectionOnlyCategory) dom.chkTopicSelectionOnlyCategory.addEventListener("change", function () {
      settings.update({ topicSelectionOnlyCategory: dom.chkTopicSelectionOnlyCategory.checked,
        topicSelectionOnlyDifficulty: dom.chkTopicSelectionOnlyCategory.checked ? false : settings.state.topicSelectionOnlyDifficulty });
      syncTopicSelectionControls();
      validateSetupState();
    });
    if (dom.chkTopicSelectionOnlyDifficulty) dom.chkTopicSelectionOnlyDifficulty.addEventListener("change", function () {
      settings.update({ topicSelectionOnlyDifficulty: dom.chkTopicSelectionOnlyDifficulty.checked,
        topicSelectionOnlyCategory: dom.chkTopicSelectionOnlyDifficulty.checked ? false : settings.state.topicSelectionOnlyCategory });
      syncTopicSelectionControls();
      validateSetupState();
    });

    if (dom.chkAutoNextRound) {
      dom.chkAutoNextRound.addEventListener("change", function () {
        settings.update({ autoNextRound: dom.chkAutoNextRound.checked });
      });
    }
    dom.competitionModeButtons.forEach(function (button) {
      button.addEventListener("click", function () {
        if (seriesState && seriesState.enabled && !seriesState.isComplete) return;
        settings.update({ competitionMode: button.getAttribute("data-competition-mode") === "series" ? "series" : "single" });
        syncSetupControlsFromSettings();
      });
    });
    if (dom.chkSeriesAutoContinue) dom.chkSeriesAutoContinue.addEventListener("change", function () {
      if (seriesState && seriesState.enabled && !seriesState.isComplete) return;
      settings.update({ seriesAutoContinue: dom.chkSeriesAutoContinue.checked });
      syncSeriesSetupControls();
    });
    if (dom.chkRandomizeCategoriesOnMatch) dom.chkRandomizeCategoriesOnMatch.addEventListener("change", function () {
      settings.update({ randomizeCategoriesOnMatch: dom.chkRandomizeCategoriesOnMatch.checked });
      validateSetupState();
    });
    if (dom.chkRandomizeDifficultiesOnMatch) dom.chkRandomizeDifficultiesOnMatch.addEventListener("change", function () {
      settings.update({ randomizeDifficultiesOnMatch: dom.chkRandomizeDifficultiesOnMatch.checked });
      validateSetupState();
    });
    if (dom.chkWinStreakEnabled) dom.chkWinStreakEnabled.addEventListener("change", function () {
      settings.update({ winStreakEnabled: dom.chkWinStreakEnabled.checked });
    });
    if (dom.chkLossStreakEnabled) dom.chkLossStreakEnabled.addEventListener("change", function () {
      settings.update({ lossStreakEnabled: dom.chkLossStreakEnabled.checked });
    });

    // Запуск матча
    if (dom.btnLaunchMatch) {
      dom.btnLaunchMatch.addEventListener("click", function () {
        if (networkMode && (network.role !== "host" || !network.isConnected)) {
          if (dom.setupWarningMsg) {
            dom.setupWarningMsg.textContent = "Сначала подключите второго игрока и дождитесь статуса «Подключён».";
            dom.setupWarningMsg.style.display = "block";
          }
          return;
        }
        if (networkMode && !network.isClockSynchronized()) {
          if (dom.setupWarningMsg) {
            dom.setupWarningMsg.textContent = "Соединение установлено. Подождите несколько секунд, пока синхронизируются часы игроков.";
            dom.setupWarningMsg.style.display = "block";
          }
          return;
        }
        if (!validateSetupState()) return;
        try {
          if (audio && typeof audio.playLaunch === "function") audio.playLaunch();
          startConfiguredGame();
        } catch (error) {
          if (dom.setupWarningMsg) {
            dom.setupWarningMsg.textContent = error && error.message ? error.message : "Не удалось запустить матч. Проверьте настройки.";
            dom.setupWarningMsg.style.display = "block";
          }
          validateSetupState();
        }
      });
    }

    dom.confidenceChoiceButtons.forEach(function (button) {
      button.addEventListener("click", function () {
        const playerNum = Number(button.getAttribute("data-confidence-player"));
        const choice = button.getAttribute("data-confidence-choice");
        submitNetworkConfidence(playerNum, choice, global.performance.now());
      });
    });

    // Клики мышью по левой (Левый игрок) и правой (Правый игрок) половине карточек ответа
    dom.answerCards.forEach(function (card, idx) {
      if (!card) return;
      const z1 = card.querySelector("[data-mouse-player='1']");
      const z2 = card.querySelector("[data-mouse-player='2']");
      if (z1) {
        z1.addEventListener("mousedown", function (e) {
          if (e.button !== 0) return;
          controls.triggerMouseAnswer(1, idx);
        });
      }
      if (z2) {
        z2.addEventListener("mousedown", function (e) {
          if (e.button !== 0) return;
          controls.triggerMouseAnswer(2, idx);
        });
      }
    });

    // Экранные кнопки отказа используют тот же обработчик, что и клавиатурные привязки.
    if (dom.skipP1Button) dom.skipP1Button.addEventListener("click", function () { controls.triggerMouseSkip(1); });
    if (dom.skipP2Button) dom.skipP2Button.addEventListener("click", function () { controls.triggerMouseSkip(2); });
    if (dom.mathClearP1) dom.mathClearP1.addEventListener("click", function () { controls.onPlayerMathClear && controls.onPlayerMathClear(1); });
    if (dom.mathClearP2) dom.mathClearP2.addEventListener("click", function () { controls.onPlayerMathClear && controls.onPlayerMathClear(2); });
    if (dom.multipleSubmitP1) dom.multipleSubmitP1.addEventListener("click", function () { controls.onPlayerMultipleSubmit && controls.onPlayerMultipleSubmit(1, global.performance.now()); });
    if (dom.multipleNoneP1) dom.multipleNoneP1.addEventListener("click", function () { controls.onPlayerMultipleNone && controls.onPlayerMultipleNone(1, global.performance.now()); });
    if (dom.multipleSubmitP2) dom.multipleSubmitP2.addEventListener("click", function () { controls.onPlayerMultipleSubmit && controls.onPlayerMultipleSubmit(2, global.performance.now()); });
    if (dom.multipleNoneP2) dom.multipleNoneP2.addEventListener("click", function () { controls.onPlayerMultipleNone && controls.onPlayerMultipleNone(2, global.performance.now()); });
    if (dom.secretAssignmentConfirm) dom.secretAssignmentConfirm.addEventListener("click", function () {
      const assignments = game.matchState && game.matchState.secretAssignments;
      if (assignments && controls.onSecretAssignmentConfirm) controls.onSecretAssignmentConfirm(assignments.activePlayer, assignments.cursorIndex);
    });

    if (dom.topicSelectionConfirm) dom.topicSelectionConfirm.addEventListener("click", function () {
      const selection = game.roundState && game.roundState.topicSelection;
      if (selection && controls.onTopicSelectionConfirm) controls.onTopicSelectionConfirm(selection.activePlayer);
    });

    // Переход к следующему раунду
    if (dom.btnNextRound) {
      dom.btnNextRound.addEventListener("click", function () {
        if (networkMode && network.role === "guest") {
          if (network.isConnected && !gameNetworkAutoNext) {
            network.sendCommand("NEXT_ROUND", { playerNum: network.localSide, roundId: getNetworkRoundId() });
            dom.btnNextRound.disabled = true;
            dom.btnNextRound.textContent = "Ожидаем создателя комнаты…";
          }
          return;
        }
        game.proceedAfterSummary();
      });
    }


    if (dom.seriesStartNext) dom.seriesStartNext.addEventListener("click", function () { launchAwaitingSeriesGame(); });

    // Перестраиваем canvas после изменения размера окна.
    global.addEventListener("resize", function () { if (activeChartAnalytics) drawScoreChart(); });

    // Кнопка «Сыграть ещё раз» на финальном экране
    const btnPlayAgain = document.getElementById("btn-play-again");
    if (btnPlayAgain) {
      btnPlayAgain.addEventListener("click", function () {
        if (networkMode && network.role === "guest") {
          showNetworkStatus("Следующую игру или новую серию может запустить только создатель комнаты.", false, true);
          return;
        }
        if (seriesState && seriesState.enabled && !seriesState.isComplete) {
          clearSeriesTimers();
          if (seriesState.autoContinue) {
            beginSeriesGame(seriesState.results.length + 1, true);
          } else {
            showScreen("screen-setup");
            syncSetupControlsFromSettings();
          }
          return;
        }
        if (seriesState && seriesState.enabled && seriesState.isComplete) {
          clearSeriesTimers();
          seriesState = null;
          showScreen("screen-setup");
          syncSetupControlsFromSettings();
          return;
        }
        if (!validateSetupState()) {
          showScreen("screen-setup");
          return;
        }
        startConfiguredGame();
      });
    }
    if (dom.btnFinalSettings) dom.btnFinalSettings.addEventListener("click", function () {
      if (networkMode && network.role === "guest") return;
      clearSeriesTimers();
      showScreen("screen-setup");
      syncSetupControlsFromSettings();
    });

    // Настройки управления и звука
    document.querySelectorAll("[data-keybind-tab]").forEach(function (button) {
      button.addEventListener("click", function () {
        syncKeybindTabs(button.getAttribute("data-keybind-tab"));
      });
    });
    if (dom.btnResetKeybinds) {
      dom.btnResetKeybinds.addEventListener("click", function () {
        settings.resetKeybindsToDefault();
        renderSettingsScreen();
      });
    }

    if (dom.btnCancelRemap) {
      dom.btnCancelRemap.addEventListener("click", function () {
        controls.cancelRemap();
      });
    }

    if (dom.btnResumePause) {
      dom.btnResumePause.addEventListener("click", function () {
        if (networkMode && network.role === "guest") return;
        game.resumeRoundFromPause();
      });
    }

    if (dom.chkMusicEnabled) {
      dom.chkMusicEnabled.addEventListener("change", function () {
        settings.update({ musicEnabled: dom.chkMusicEnabled.checked });
        audio.applySettings(settings.state);
      });
    }

    if (dom.rangeMusicVol) {
      dom.rangeMusicVol.addEventListener("input", function () {
        const v = Number(dom.rangeMusicVol.value) / 100;
        if (dom.valMusicVol) dom.valMusicVol.textContent = Math.round(v * 100) + "%";
        settings.update({ musicVolume: v });
        audio.applySettings(settings.state);
      });
    }

    if (dom.chkSfxEnabled) {
      dom.chkSfxEnabled.addEventListener("change", function () {
        settings.update({ sfxEnabled: dom.chkSfxEnabled.checked });
        audio.applySettings(settings.state);
      });
    }

    if (dom.selectSoundStyle) {
      dom.selectSoundStyle.addEventListener("change", function () {
        const style = ["calm", "arcade", "minimal"].indexOf(dom.selectSoundStyle.value) !== -1
          ? dom.selectSoundStyle.value : "calm";
        settings.update({ soundStyle: style });
        audio.applySettings(settings.state);
      });
    }

    if (dom.rangeSfxVol) {
      dom.rangeSfxVol.addEventListener("input", function () {
        const v = Number(dom.rangeSfxVol.value) / 100;
        if (dom.valSfxVol) dom.valSfxVol.textContent = Math.round(v * 100) + "%";
        settings.update({ sfxVolume: v });
        audio.applySettings(settings.state);
      });
    }

    if (dom.btnTestSound) {
      dom.btnTestSound.addEventListener("click", function () {
        audio.playCorrect();
      });
    }

    dom.themeButtons.forEach(function (btn) {
      btn.addEventListener("click", function () {
        const th = btn.getAttribute("data-theme-choice");
        settings.update({ theme: th });
        renderSettingsScreen();
      });
    });

    if (dom.chkReducedMotion) {
      dom.chkReducedMotion.addEventListener("change", function () {
        settings.update({ reducedMotion: dom.chkReducedMotion.checked });
      });
    }


    // Re-render app-owned dynamic labels whenever the player changes language.
    window.addEventListener("game-language-change", function () {
      syncGameModeUI(activeGameMode);
      syncSetupControlsFromSettings();
      const activeScreens = dom.screens ? Array.from(dom.screens).filter(function (screen) { return screen.classList.contains("active"); }) : [];
      if (activeScreens.some(function (screen) { return screen.id === "screen-setup"; })) validateSetupState();
      if (activeScreens.some(function (screen) { return screen.id === "screen-settings"; })) renderSettingsScreen();
      if (activeScreens.some(function (screen) { return screen.id === "screen-series-transition"; }) && seriesState) renderSeriesTransition(seriesState);
      if (activeScreens.some(function (screen) { return screen.id === "screen-topic-selection"; }) && game && game.roundState) {
        renderTopicSelection(getNetworkViewerRoundState(game.roundState, networkMode ? network.localSide : null));
      }
      if (activeScreens.some(function (screen) { return screen.id === "screen-round"; }) && game && game.roundState && game.roundState.hiddenPrediction) {
        renderHiddenPredictionSelection(game.matchState, getHiddenPredictionViewerRoundState(game.roundState, networkMode ? network.localSide : null));
      }
      if (activeScreens.some(function (screen) { return screen.id === "screen-final"; }) && lastFinalScreenArgs) {
        renderFinalScreen.apply(null, lastFinalScreenArgs);
        updateFinalSeriesControls();
      }
      if (game && game.roundState && game.roundState.roundType === "math") renderMathAnswerPanel(game.roundState);
      if (activeChartAnalytics) drawScoreChart();
      if (global.GameI18n) global.GameI18n.translateTree(document.body);
    });

    // Главный экран не содержит превью игроков или сводки последнего матча.
  });
})(window);
