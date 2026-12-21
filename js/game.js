/* ==========================================================================
   ВОПРОСИМУС — ИГРОВОЙ ДВИЖОК
   Обычные и контрольные раунды; единое состояние матча и единый источник очков.
   ========================================================================== */
(function (global) {
  "use strict";

  const SPECIAL_INTRO_DURATION_MS = 3000;
  const RISK_SELECTION_DEFAULT_SEC = 5;
  const RISK_RANDOM_CHANCE = 0.5;
  function compareScores(a, b) {
    const scoreA = Number(a);
    const scoreB = Number(b);
    if (scoreA === scoreB) return 0;
    return scoreA > scoreB ? 1 : -1;
  }

  function validTargetScore(value) {
    const target = Number(value);
    return Number.isFinite(target) && target > 0 && target <= 1000000000;
  }

  function randomIntInclusive(min, max, randomFn) {
    const low = Math.ceil(Number(min));
    const high = Math.floor(Number(max));
    if (!Number.isFinite(low) || !Number.isFinite(high) || low > high) {
      throw new RangeError("Некорректный диапазон случайного целого значения.");
    }
    const random = typeof randomFn === "function" ? randomFn() : Math.random();
    return low + Math.floor(Math.max(0, Math.min(0.999999999999, random)) * (high - low + 1));
  }

  class GameEngine {
    constructor(deps) {
      this.settings = deps.settings;
      this.stats = deps.stats;
      this.questions = deps.questions;
      this.timer = deps.timer;
      this.controls = deps.controls;
      this.audio = deps.audio;
      this.ui = deps.ui;
      this.networkTiming = deps.networkTiming || null;
      // Отдельный источник случайности можно подменить в тестах; в игре используется Math.random.
      this.riskRandom = typeof deps.riskRandom === "function" ? deps.riskRandom : Math.random;

      this.matchState = {
        active: false,
        soloMode: false,
        durationMode: null,
        winStreakEnabled: true,
        lossStreakEnabled: true,
        targetScore: 20,
        totalRounds: 10, // Общее число сыгранных раундов, включая контрольные; в score-режиме лимит не используется.
        currentRoundNumber: 0,
        overtimeActive: false,
        overtimeStartRound: null,
        overtimeStartNormalRound: null,
        overtimeStartScores: null,
        overtimeRounds: 0,
        pendingMatchEnd: null,
        endReason: null,
        multipleDurationSec: 15,
        sequenceDurationSec: 15,
        enabledCategories: [],
        difficulty: ["easy", "medium", "hard"],
        sequenceVariants: ["2", "3", "4"],
        specialQuestionsEnabled: false,
        specialDifficulty: ["hard"],
        specialUseAllCategories: false,
        answerOrRefusalEnabled: false,
        answerOrRefusalFrequencyMode: null,
        answerOrRefusalFixedInterval: 1,
        answerOrRefusalIntervalMin: 3,
        answerOrRefusalIntervalMax: 7,
        answerOrRefusalRandomChanceMinPercent: 14,
        answerOrRefusalRandomChanceMaxPercent: 34,
        answerOrRefusalRoundDecisions: Object.create(null),
        answerOrRefusalRoundsSinceAppearance: 0,
        answerOrRefusalNextInterval: null,
        topicSelectionEnabled: false,
        topicSelectionCategoryMode: "selected",
        topicSelectionDifficultyMode: "selected",
        topicSelectionSingleChooser: false,
        topicSelectionOnlyCategory: false,
        topicSelectionOnlyDifficulty: false,
        topicSelectionFrequencyMode: "fixed",
        topicSelectionFixedInterval: 1,
        topicSelectionIntervalMin: 2,
        topicSelectionIntervalMax: 7,
        topicSelectionRandomChanceMinPercent: 20,
        topicSelectionRandomChanceMaxPercent: 50,
        topicSelectionRoundDecisions: Object.create(null),
        topicSelectionRoundsSinceAppearance: 0,
        topicSelectionNextInterval: null,
        topicSelectionNextCategoryPicker: 1,
        topicSelectionAppearances: 0,
        secretAssignmentsEnabled: false,
        secretAssignmentsShowTasksToOpponent: false,
        secretAssignmentsShowSelectionToOpponent: false,
        secretAssignments: null,
        riskEnabled: false,
        riskFrequencyMode: null,
        riskFrequency: 1,
        riskRandomChanceMinPercent: 50,
        riskRandomChanceMaxPercent: 50,
        riskRoundDecisions: Object.create(null),
        riskChoiceTimeMode: null,
        riskChoiceDurationSec: RISK_SELECTION_DEFAULT_SEC,
        riskChoiceTimeMinSec: 3,
        riskChoiceTimeMaxSec: 7,
        riskConfig: { confidentCorrectBonus: 0.5, cautiousWrongPenalty: 1, confidentWrongPenalty: 1.5 },
        hiddenPredictionEnabled: false,
        hiddenPredictionFrequencyMode: "fixed",
        hiddenPredictionFixedInterval: 3,
        hiddenPredictionIntervalMin: 2,
        hiddenPredictionIntervalMax: 5,
        hiddenPredictionRandomChanceMinPercent: 20,
        hiddenPredictionRandomChanceMaxPercent: 50,
        hiddenPredictionRoundDecisions: Object.create(null),
        hiddenPredictionHideFromOpponent: true,
        hiddenPredictionRoundsSinceAppearance: 0,
        hiddenPredictionNextInterval: null,
        hiddenPredictionAppearances: 0,
        abilitiesConfig: { fiftyFifty: { enabled: false }, answerCheck: { enabled: false }, shield: { enabled: false } },
        abilitySelectionMode: "fixed",
        abilityCandidatePool: [],
        networkPrivacy: { hideAbilityUsage: false, hideAbilityCount: false, hideRiskChoices: false, hideTopicSelections: false },
        abilityInventory: { p1: {}, p2: {} },
        mathQuestionsEnabled: false,
        mathFrequencyMode: "fixed",
        mathFixedInterval: 4,
        mathIntervalMin: 3,
        mathIntervalMax: 7,
        mathRandomChanceMinPercent: 14,
        mathRandomChanceMaxPercent: 34,
        mathRoundDecisions: Object.create(null),
        mathTypes: ["examples", "equations"],
        mathExampleDifficulty: "medium",
        mathEquationDifficulty: "medium",
        mathExampleDurationSec: 20,
        mathEquationDurationSec: 30,
        mathRoundsSinceAppearance: 0,
        mathNextInterval: null,
        mathRoundsPlayed: 0,
        completedNormalRoundsSinceSpecial: 0,
        nextSpecialRoundInterval: null,
        specialRandomChanceMinPercent: 14,
        specialRandomChanceMaxPercent: 34,
        specialRoundDecisions: Object.create(null),
        specialRoundsPlayed: 0,
        totalPlayedRounds: 0,
        matchId: null,
        startedAt: null,
        startedPerfMs: null
      };

      this.roundState = {
        phase: "idle", // idle | topic-selection | intro | risk-selection | playing | resolving | summary | finished
        roundType: "normal",
        question: null,
        durationSec: 15,
        evaluated: false,
        isScoreOvertimeRound: false,
        scoreOvertimeStarted: false,
        scoreMatchCheck: null,
        abilities: this._createRoundAbilityState(),
        p1: this._createEmptyPlayerAnswer(),
        p2: this._createEmptyPlayerAnswer()
      };

      this.autoAdvanceTimeoutId = null;
      this.specialIntroTimeoutId = null;
      this.streaks = { p1: 0, p2: 0 };
      this.skipStreaks = { p1: 0, p2: 0 };
      this.wrongAnswerStreaks = { p1: 0, p2: 0 };
      this.pendingSpecialQuestion = null;
      this._completedRoundKeys = new Set();
      this.networkTimeoutGraceUntilPerf = 0;
      this.networkTimeoutGraceTimeoutId = null;
      this._playerTimeRunningSincePerf = { p1: null, p2: null };
      this._playerTimeElapsedRoundMs = { p1: 0, p2: 0 };
      this._playerTimeExpiryAtPerf = { p1: null, p2: null };
      this._playerTimeTickIntervalId = null;
      this._playerTimePaused = false;
      this._playerTimeMatchDeadlinePerf = null;

      const self = this;
      this.controls.onPlayerAnswer = function (playerNum, optionIndex, perfTimestamp) {
        self.handlePlayerInput(playerNum, optionIndex, perfTimestamp);
      };
      this.controls.onPlayerSkip = function (playerNum, perfTimestamp) {
        self.handlePlayerSkip(playerNum, perfTimestamp);
      };
      this.controls.onAbilityUse = function (playerNum, abilityName, perfTimestamp) {
        self.useAbility(playerNum, abilityName, perfTimestamp);
      };
      this.controls.onPlayerMultipleSubmit = function (playerNum, perfTimestamp) {
        self.handlePlayerMultipleSubmit(playerNum, perfTimestamp);
      };
      this.controls.onPlayerMultipleNone = function (playerNum, perfTimestamp) {
        self.handlePlayerMultipleNone(playerNum, perfTimestamp);
      };
      this.controls.onPlayerMathDigit = function (playerNum, digit, perfTimestamp) { self.handlePlayerMathDigit(playerNum, digit, perfTimestamp); };
      this.controls.onPlayerMathConfirm = function (playerNum, perfTimestamp) { self.handlePlayerMathConfirm(playerNum, perfTimestamp); };
      this.controls.onPlayerMathClear = function (playerNum) { self.handlePlayerMathClear(playerNum); };
      this.controls.onPlayerMathBackspace = function (playerNum) { self.handlePlayerMathBackspace(playerNum); };
      this.controls.onTopicSelectionMove = function (playerNum, delta) {
        self.moveTopicSelection(playerNum, delta);
      };
      this.controls.onTopicSelectionConfirm = function (playerNum) {
        self.confirmTopicSelection(playerNum);
      };
      this.controls.onHiddenPredictionMove = function (playerNum, delta) {
        self.moveHiddenPrediction(playerNum, delta);
      };
      this.controls.onHiddenPredictionConfirm = function (playerNum, optionIndex) {
        self.confirmHiddenPrediction(playerNum, optionIndex);
      };

      document.addEventListener("visibilitychange", function () {
        if (document.hidden && self.matchState.active && (self.roundState.phase === "playing" || self.roundState.phase === "risk-selection")) self.pauseRoundOnFocusLoss();
      });
      window.addEventListener("blur", function () {
        if (self.matchState.active && (self.roundState.phase === "playing" || self.roundState.phase === "risk-selection")) self.pauseRoundOnFocusLoss();
      });
    }

    _createRoundAbilityState() {
      const createPlayer = function () {
        return {
          used: { fiftyFifty: false, answerCheck: false, shield: false },
          fiftyFiftyOptions: [], checkArmed: false, feedback: null, shieldActive: false
        };
      };
      return { priorityPlayer: null, players: { p1: createPlayer(), p2: createPlayer() } };
    }

    _sampleAbilityValue(config, type) {
      const mode = config[type + "Mode"] === "random" ? "random" : "fixed";
      if (type === "initial") return mode === "random"
        ? randomIntInclusive(config.initialMin, config.initialMax, this.riskRandom) : Number(config.initialFixed);
      if (type === "recharge") return mode === "random"
        ? randomIntInclusive(config.rechargeMin, config.rechargeMax, this.riskRandom) : Number(config.rechargeFixed);
      return mode === "random"
        ? randomIntInclusive(config.capMin, config.capMax, this.riskRandom) : Number(config.capFixed);
    }

    _initializeAbilityInventory(cfg) {
      const normalized = global.GeoSettings && global.GeoSettings.normalizeAbilitiesSettings
        ? global.GeoSettings.normalizeAbilitiesSettings(cfg.abilities) : (cfg.abilities || {});
      const abilityNames = ["fiftyFifty", "answerCheck", "shield"];
      const candidatePool = abilityNames.filter((name) => Boolean(normalized[name] && normalized[name].enabled));
      const selectionMode = cfg.abilitySelectionMode === "random" ? "random" : "fixed";
      let selectedNames = candidatePool.slice();
      if (selectionMode === "random" && candidatePool.length > 1) {
        // Выбираем равновероятно одну из всех непустых комбинаций отмеченных
        // способностей. Хост делает выбор один раз до первого раунда; готовый
        // набор передаётся гостю в снимке матча и повторно не генерируется.
        const combinationMask = randomIntInclusive(1, Math.pow(2, candidatePool.length) - 1, this.riskRandom);
        selectedNames = candidatePool.filter(function (_, index) {
          return (combinationMask & (1 << index)) !== 0;
        });
      }
      const selectedSet = new Set(selectedNames);
      abilityNames.forEach((name) => {
        if (normalized[name]) normalized[name].enabled = Boolean(normalized[name].enabled && selectedSet.has(name));
      });
      this.matchState.abilitiesConfig = JSON.parse(JSON.stringify(normalized));
      this.matchState.abilitySelectionMode = selectionMode;
      this.matchState.abilityCandidatePool = candidatePool.slice();
      this.matchState.selectedAbilities = abilityNames.filter((name) => selectedSet.has(name));
      // Сетевые флаги приватности не относятся к локальному матчу с ботом.
      // Для компьютера используется только отдельная настройка видимости его действий.
      const privacy = cfg.networkPrivacy && typeof cfg.networkPrivacy === "object" ? cfg.networkPrivacy : {};
      this.matchState.networkPrivacy = cfg.networkMode && !this.matchState.soloMode && !this.matchState.botMode
        ? {
          hideAbilityUsage: Boolean(privacy.hideAbilityUsage),
          hideAbilityCount: Boolean(privacy.hideAbilityCount),
          hideRiskChoices: Boolean(privacy.hideRiskChoices),
          hideTopicSelections: Boolean(privacy.hideTopicSelections)
        }
        : { hideAbilityUsage: false, hideAbilityCount: false, hideRiskChoices: false, hideTopicSelections: false };
      this.matchState.abilityInventory = { p1: {}, p2: {} };
      ["p1", "p2"].forEach((playerKey) => {
        ["fiftyFifty", "answerCheck", "shield"].forEach((name) => {
          const config = this.matchState.abilitiesConfig[name] || { enabled: false };
          const cap = config.enabled ? Math.max(1, this._sampleAbilityValue(config, "cap")) : 0;
          const initial = config.enabled ? Math.min(cap, Math.max(0, this._sampleAbilityValue(config, "initial"))) : 0;
          this.matchState.abilityInventory[playerKey][name] = { available: initial, cap: cap, pending: [] };
        });
      });
    }

    _processAbilityRecharges() {
      const inventory = this.matchState.abilityInventory || {};
      ["p1", "p2"].forEach((playerKey) => {
        ["fiftyFifty", "answerCheck", "shield"].forEach((name) => {
          const item = inventory[playerKey] && inventory[playerKey][name];
          if (!item || !Array.isArray(item.pending)) return;
          const remaining = [];
          item.pending.forEach((ticket) => {
            if (Number(ticket.readyRound) <= this.matchState.totalPlayedRounds) {
              if (Number(item.available) < Number(item.cap)) item.available = Number(item.available) + 1;
            } else remaining.push(ticket);
          });
          item.pending = remaining;
        });
      });
    }

    _notifyAbilitiesChanged() {
      if (this.ui && typeof this.ui.onAbilitiesChanged === "function") {
        this.ui.onAbilitiesChanged(this.matchState, this.roundState);
      }
    }

    _resolveAbilityCheck(playerNum, optionIndex, submittedMathAnswer) {
      const playerKey = playerNum === 1 ? "p1" : "p2";
      const abilityState = this.roundState.abilities && this.roundState.abilities.players && this.roundState.abilities.players[playerKey];
      const question = this.roundState.question;
      if (!abilityState || !abilityState.checkArmed || !question) return false;
      let feedback = { kind: "answer", optionIndex: Number.isInteger(optionIndex) ? optionIndex : null, isCorrect: false, message: "Неверно" };

      if (this.roundState.roundType === "math") {
        const record = this.roundState[playerKey];
        const raw = String(submittedMathAnswer !== undefined && submittedMathAnswer !== null
          ? submittedMathAnswer : (record && record.mathDraft || ""));
        const evaluation = global.GeoMathQuestions.evaluate(question, raw);
        if (!evaluation.valid || raw.length > 4) {
          abilityState.feedback = { kind: "answer", optionIndex: null, isCorrect: false, message: "Введите ответ и подтвердите его" };
          abilityState.checkArmed = false;
          this._notifyAbilitiesChanged();
          return true;
        }
        feedback = { kind: "math", optionIndex: null, isCorrect: Boolean(evaluation.isCorrect), message: evaluation.isCorrect ? "Ответ правильный" : "Ответ неверный" };
      } else if (question.difficulty === "sequence") {
        const record = this.roundState[playerKey];
        if (!Number.isInteger(optionIndex) && record && Array.isArray(record.selectedIndices) && record.selectedIndices.length) {
          optionIndex = record.selectedIndices[record.selectedIndices.length - 1];
        }
        const position = Array.isArray(question.correctSequenceIndices) ? question.correctSequenceIndices.indexOf(optionIndex) : -1;
        const isCorrect = position !== -1;
        feedback = {
          kind: "sequence", optionIndex: optionIndex, isCorrect: isCorrect,
          position: isCorrect ? position + 1 : null,
          message: isCorrect ? "Верно · позиция " + (position + 1) : "Неверно"
        };
      } else if (question.difficulty === "multiple") {
        const record = this.roundState[playerKey];
        if (!Number.isInteger(optionIndex) && record) optionIndex = Number.isInteger(record.lastSelectedIndex) ? record.lastSelectedIndex :
          (Array.isArray(record.selectedIndices) && record.selectedIndices.length ? record.selectedIndices[0] : null);
        const correct = Array.isArray(question.correctIndices) ? question.correctIndices : [];
        const isCorrect = correct.indexOf(optionIndex) !== -1;
        feedback = { kind: "multiple", optionIndex: optionIndex, isCorrect: isCorrect, message: isCorrect ? "Ответ правильный" : "Ответ неверный" };
      } else {
        const isCorrect = optionIndex === question.correctIndex;
        feedback = { kind: "answer", optionIndex: optionIndex, isCorrect: isCorrect, message: isCorrect ? "Ответ правильный" : "Ответ неверный" };
      }
      abilityState.feedback = feedback;
      abilityState.checkArmed = false;
      this._notifyAbilitiesChanged();
      return true;
    }

    useAbility(playerNum, abilityName, perfTimestamp) {
      if (!this.matchState.active || this.roundState.phase !== "playing" || this.roundState.evaluated ||
          (playerNum !== 1 && playerNum !== 2) || ["fiftyFifty", "answerCheck", "shield"].indexOf(abilityName) === -1 ||
          !this._canAcceptTimerInput(perfTimestamp, playerNum)) return false;
      const playerKey = playerNum === 1 ? "p1" : "p2";
      const record = this.roundState[playerKey];
      const roundAbility = this.roundState.abilities && this.roundState.abilities.players && this.roundState.abilities.players[playerKey];
      const config = this.matchState.abilitiesConfig && this.matchState.abilitiesConfig[abilityName];
      const inventory = this.matchState.abilityInventory && this.matchState.abilityInventory[playerKey] && this.matchState.abilityInventory[playerKey][abilityName];
      if (!record || record.status !== "pending" || !roundAbility || !config || !config.enabled || !inventory ||
          Number(inventory.available) < 1 || roundAbility.used[abilityName]) return false;
      const question = this.roundState.question;
      if (abilityName === "fiftyFifty") {
        if (this.roundState.roundType === "math" || !question || ["multiple", "sequence"].indexOf(question.difficulty) !== -1 ||
            !Number.isInteger(question.correctIndex) || question.correctIndex < 0 || question.correctIndex > 3 || question.hasNoCorrectOptions) return false;
        const wrongOptions = [0, 1, 2, 3].filter((index) => index !== question.correctIndex);
        const wrongIndex = wrongOptions[randomIntInclusive(0, wrongOptions.length - 1, this.riskRandom)];
        roundAbility.fiftyFiftyOptions = [question.correctIndex, wrongIndex].sort(function (a, b) { return a - b; });
      } else if (abilityName === "answerCheck") {
        roundAbility.checkArmed = true;
      } else if (abilityName === "shield") {
        roundAbility.shieldActive = true;
      }
      roundAbility.used[abilityName] = true;
      inventory.available = Math.max(0, Number(inventory.available) - 1);
      const cooldown = Math.max(1, this._sampleAbilityValue(config, "recharge"));
      inventory.pending.push({ readyRound: this.matchState.totalPlayedRounds + cooldown + 1, cooldown: cooldown });

      if (!this.roundState.abilities.priorityPlayer) {
        this.roundState.abilities.priorityPlayer = playerKey;
      }
      if (this.audio && typeof this.audio.playAbilityUse === "function") this.audio.playAbilityUse(abilityName, playerNum);
      if (abilityName === "answerCheck") {
        const difficulty = question && question.difficulty;
        const hasExistingSelection = this.roundState.roundType === "math" ? Boolean(record.mathDraft) :
          (difficulty === "sequence" || difficulty === "multiple" ? Boolean(record.selectedIndices && record.selectedIndices.length) : false);
        if (hasExistingSelection) this._resolveAbilityCheck(playerNum, null);
        else this._notifyAbilitiesChanged();
      } else {
        this._notifyAbilitiesChanged();
      }
      return true;
    }

    _applyAbilityShields(evalResult) {
      if (!evalResult || !this.roundState.abilities || !this.roundState.abilities.players) return;
      ["p1", "p2"].forEach((playerKey) => {
        const abilityState = this.roundState.abilities.players[playerKey];
        const deltaKey = playerKey + "Delta";
        if (!abilityState || !abilityState.shieldActive || !(Number(evalResult[deltaKey]) < 0)) return;
        const cancelled = Math.abs(Number(evalResult[deltaKey]));
        evalResult[deltaKey] = 0;
        // Не добавляем в публичное объяснение, кто применил щит: онлайн-игрок
        // может скрыть само применение, сохранив только фактический итоговый счёт.
        evalResult[playerKey + "ShieldedPenalty"] = cancelled;
      });
    }

    _createEmptyPlayerAnswer() {
      return {
        status: "pending",
        selectedIndex: null,
        selectedLabel: "Нет ответа",
        isCorrect: false,
        responseTimeMs: null,
        skipTimeMs: null,
        skipPenalty: 0,
        skipPenaltyType: null,
        skipStreakBefore: 0,
        skipStreakAfter: 0,
        skipResetReason: null,
        skipSelectedAt: null,
        selectedIndices: [],
        noCorrectGuess: false,
        multipleAccuracy: null,
        multipleCorrectCount: null,
        multipleClassifiedCorrect: null,
        multipleSelectedCorrect: null,
        multipleSelectedWrong: null,
        multipleNetCorrect: null,
        sequenceAccuracy: null,
        sequenceCorrectPositions: null,
        sequenceLength: null,
        mathDraft: "",
        mathAnswer: null,
        mathDistance: null
      };
    }

    _clearAutoAdvance() {
      if (this.autoAdvanceTimeoutId !== null) {
        clearTimeout(this.autoAdvanceTimeoutId);
        this.autoAdvanceTimeoutId = null;
      }
    }

    _clearSpecialIntro() {
      if (this.specialIntroTimeoutId !== null) {
        clearTimeout(this.specialIntroTimeoutId);
        this.specialIntroTimeoutId = null;
      }
    }

    _clearNetworkTimeoutGrace() {
      if (this.networkTimeoutGraceTimeoutId !== null) {
        clearTimeout(this.networkTimeoutGraceTimeoutId);
        this.networkTimeoutGraceTimeoutId = null;
      }
      this.networkTimeoutGraceUntilPerf = 0;
    }

    _scheduleTimeoutWithNetworkGrace(callback) {
      const getGrace = this.networkTiming && this.networkTiming.getTimeoutGraceMs;
      const graceMs = typeof getGrace === "function" ? Number(getGrace()) : 0;
      if (!Number.isFinite(graceMs) || graceMs <= 0) {
        callback();
        return;
      }
      this._clearNetworkTimeoutGrace();
      this.networkTimeoutGraceUntilPerf = global.performance.now() + Math.max(0, Math.min(2000, graceMs));
      if (this.ui && typeof this.ui.onNetworkTimeoutGrace === "function") {
        this.ui.onNetworkTimeoutGrace(this.networkTimeoutGraceUntilPerf - global.performance.now());
      }
      this.networkTimeoutGraceTimeoutId = global.setTimeout(() => {
        this.networkTimeoutGraceTimeoutId = null;
        this.networkTimeoutGraceUntilPerf = 0;
        callback();
      }, this.networkTimeoutGraceUntilPerf - global.performance.now());
    }

    _canAcceptTimerInput(perfTimestamp, playerNum) {
      if (this.matchState.durationMode === "time" && this.roundState.phase === "playing") {
        if (this._playerTimePaused || (playerNum !== 1 && playerNum !== 2) ||
            typeof perfTimestamp !== "number" || !Number.isFinite(perfTimestamp)) return false;
        // После первого дедлайна матч уже должен закончиться. Во время короткого
        // сетевого grace-окна допускаются только пакеты, отправленные до него.
        if (this._playerTimeMatchDeadlinePerf !== null && perfTimestamp > this._playerTimeMatchDeadlinePerf) return false;
        const key = playerNum === 1 ? "p1" : "p2";
        const record = this.roundState[key];
        if (!record || record.status !== "pending" || this._playerTimeRunningSincePerf[key] === null) return false;
        // В сетевом режиме пакет может прийти после локального нуля, но
        // принимается только действие с временной меткой до точного дедлайна.
        return this._getPlayerTimeRemainingMs(key, perfTimestamp) > 0;
      }
      if (this.timer.isPaused) return false;
      if (this.timer.isRunning) return this.timer.canAcceptAnswer(perfTimestamp);
      if (!this.networkTimeoutGraceUntilPerf || global.performance.now() > this.networkTimeoutGraceUntilPerf) return false;
      if (typeof perfTimestamp !== "number" || !Number.isFinite(perfTimestamp)) return false;
      const eventElapsed = this.timer.getElapsedMs(perfTimestamp);
      const rawElapsed = perfTimestamp - this.timer.startTimePerf - this.timer.accumulatedPauseMs;
      return eventElapsed <= this.timer.durationMs && rawElapsed <= this.timer.durationMs && rawElapsed >= 0;
    }

    canAcceptPlayerInput(playerNum, perfTimestamp) {
      return this._canAcceptTimerInput(perfTimestamp, playerNum);
    }

    getPlayerClockStartPerf(playerNum) {
      const key = playerNum === 1 ? "p1" : "p2";
      return this._playerTimeRunningSincePerf[key];
    }

    _getPlayerTimeRemainingMs(key, atPerf) {
      const bank = this.matchState.playerTimeBank;
      if (!bank || !bank.enabled) return 0;
      const base = Math.max(0, Number(bank.remainingMs && bank.remainingMs[key]) || 0);
      const started = this._playerTimeRunningSincePerf[key];
      if (started === null || this._playerTimePaused) return base;
      const at = Number.isFinite(Number(atPerf)) ? Number(atPerf) : global.performance.now();
      return Math.max(0, base - Math.max(0, at - started));
    }

    getPlayerTimeBankSnapshot(atPerf) {
      const bank = this.matchState && this.matchState.playerTimeBank;
      if (!bank || !bank.enabled) return { enabled: false };
      const at = Number.isFinite(Number(atPerf)) ? Number(atPerf) : global.performance.now();
      const snapshotAt = this._playerTimeMatchDeadlinePerf === null
        ? at : Math.min(at, this._playerTimeMatchDeadlinePerf);
      const remaining = {
        p1: this._getPlayerTimeRemainingMs("p1", snapshotAt),
        p2: this._getPlayerTimeRemainingMs("p2", snapshotAt)
      };
      return {
        enabled: true,
        initialMs: bank.initialMs,
        remainingMs: remaining,
        expired: {
          p1: Boolean(bank.expired && bank.expired.p1) || remaining.p1 <= 0,
          // В соло второй банк не участвует и его нулевой остаток не является истечением времени.
          p2: this.matchState.soloMode ? false : (Boolean(bank.expired && bank.expired.p2) || remaining.p2 <= 0)
        },
        locked: {
          p1: Boolean(this.roundState.p1 && this.roundState.p1.status !== "pending"),
          p2: Boolean(this.roundState.p2 && this.roundState.p2.status !== "pending")
        },
        paused: Boolean(this._playerTimePaused),
        secondsPerPoint: bank.secondsPerPoint,
        initialSeconds: bank.initialSeconds
      };
    }

    _notifyPlayerTimeBank() {
      if (this.ui && typeof this.ui.onPlayerTimeBankTick === "function") {
        this.ui.onPlayerTimeBankTick(this.getPlayerTimeBankSnapshot());
      }
    }

    _stopPlayerTimeTick() {
      if (this._playerTimeTickIntervalId !== null) {
        global.clearInterval(this._playerTimeTickIntervalId);
        this._playerTimeTickIntervalId = null;
      }
    }

    _stopAllPlayerTimeClocks() {
      const now = global.performance.now();
      ["p1", "p2"].forEach((key) => {
        this._freezePlayerTimeClock(key, now);
        this._playerTimeRunningSincePerf[key] = null;
      });
      this._playerTimePaused = false;
      this._stopPlayerTimeTick();
      this._notifyPlayerTimeBank();
    }

    _freezePlayerTimeClock(key, atPerf) {
      const started = this._playerTimeRunningSincePerf[key];
      if (started === null) return;
      const at = Number.isFinite(Number(atPerf)) ? Number(atPerf) : global.performance.now();
      const elapsed = Math.max(0, at - started);
      const bank = this.matchState.playerTimeBank;
      if (bank && bank.enabled) bank.remainingMs[key] = Math.max(0, (Number(bank.remainingMs[key]) || 0) - elapsed);
      this._playerTimeElapsedRoundMs[key] = Math.max(0, Number(this._playerTimeElapsedRoundMs[key]) || 0) + elapsed;
      this._playerTimeRunningSincePerf[key] = null;
      this._playerTimeExpiryAtPerf[key] = null;
    }

    _getPlayerResponseElapsedMs(playerNum, atPerf) {
      if (this.matchState.durationMode !== "time") return this.timer.getElapsedMs(atPerf);
      const key = playerNum === 1 ? "p1" : "p2";
      const started = this._playerTimeRunningSincePerf[key];
      const at = Number.isFinite(Number(atPerf)) ? Number(atPerf) : global.performance.now();
      const active = started === null ? 0 : Math.max(0, at - started);
      return Math.max(0, Number(this._playerTimeElapsedRoundMs[key]) || 0) + active;
    }

    _startPlayerTimeBankRound() {
      const bank = this.matchState.playerTimeBank;
      if (!bank || !bank.enabled) return;
      this._stopPlayerTimeTick();
      this._playerTimePaused = false;
      this._playerTimeLastWarnSecond = null;
      if (this.audio && typeof this.audio.setTimerPressure === "function") this.audio.setTimerPressure(0);
      const now = global.performance.now();
      ["p1", "p2"].forEach((key) => {
        this._playerTimeElapsedRoundMs[key] = 0;
        const player = this.roundState[key];
        if (player && player.status === "pending" && Number(bank.remainingMs[key]) > 0) {
          this._playerTimeRunningSincePerf[key] = now;
          this._playerTimeExpiryAtPerf[key] = now + Number(bank.remainingMs[key]);
        } else {
          this._playerTimeRunningSincePerf[key] = null;
          this._playerTimeExpiryAtPerf[key] = null;
        }
      });
      this._playerTimeTickIntervalId = global.setInterval(() => this._tickPlayerTimeBank(), 50);
      this._notifyPlayerTimeBank();
    }

    _pausePlayerTimeBank() {
      if (this.matchState.durationMode !== "time" || this._playerTimePaused || this._playerTimeMatchDeadlinePerf !== null) return false;
      const now = global.performance.now();
      const alreadyExpired = ["p1", "p2"].some((key) => {
        return this._playerTimeRunningSincePerf[key] !== null && this._getPlayerTimeRemainingMs(key, now) <= 0;
      });
      if (alreadyExpired) {
        // Нельзя остановить игру в тот же момент, когда один из банков уже
        // дошёл до нуля: иначе пауза могла бы отменить законное завершение.
        this._tickPlayerTimeBank();
        return false;
      }
      ["p1", "p2"].forEach((key) => this._freezePlayerTimeClock(key, now));
      this._playerTimePaused = true;
      this._stopPlayerTimeTick();
      this._notifyPlayerTimeBank();
      return true;
    }

    _resumePlayerTimeBank() {
      if (this.matchState.durationMode !== "time" || !this._playerTimePaused) return false;
      const now = global.performance.now();
      const exhaustedKey = ["p1", "p2"].find((key) => {
        const player = this.roundState[key];
        return player && player.status === "pending" && Number(this.matchState.playerTimeBank.remainingMs[key]) <= 0;
      });
      this._playerTimePaused = false;
      if (exhaustedKey) {
        this._playerTimeRunningSincePerf[exhaustedKey] = now;
        this._playerTimeExpiryAtPerf[exhaustedKey] = now;
        this._tickPlayerTimeBank();
        return false;
      }
      ["p1", "p2"].forEach((key) => {
        const player = this.roundState[key];
        const remaining = Math.max(0, Number(this.matchState.playerTimeBank.remainingMs[key]) || 0);
        if (player && player.status === "pending" && remaining > 0) {
          this._playerTimeRunningSincePerf[key] = now;
          this._playerTimeExpiryAtPerf[key] = now + remaining;
        }
      });
      this._playerTimeTickIntervalId = global.setInterval(() => this._tickPlayerTimeBank(), 50);
      this._notifyPlayerTimeBank();
      return true;
    }

    _tickPlayerTimeBank() {
      if (!this.matchState.active || this.roundState.phase !== "playing" || this._playerTimePaused) return;
      const now = global.performance.now();
      const bank = this.matchState.playerTimeBank;
      if (bank && bank.enabled && this.audio) {
        const pendingRatios = ["p1", "p2"].filter((key) => this.roundState[key] && this.roundState[key].status === "pending")
          .map((key) => this._getPlayerTimeRemainingMs(key, now) / Math.max(1, Number(bank.initialMs) || 1));
        if (pendingRatios.length && typeof this.audio.setTimerPressure === "function") {
          this.audio.setTimerPressure(1 - Math.max(0, Math.min(1, Math.min.apply(null, pendingRatios))));
        }
        if (pendingRatios.length && typeof this.audio.playTimerWarn === "function") {
          const minimumRemainingMs = Math.min.apply(null, ["p1", "p2"].filter((key) => this.roundState[key] && this.roundState[key].status === "pending")
            .map((key) => this._getPlayerTimeRemainingMs(key, now)));
          const secondsLeft = Math.ceil(minimumRemainingMs / 1000);
          if ([3, 2, 1].indexOf(secondsLeft) !== -1 && this._playerTimeLastWarnSecond !== secondsLeft) {
            this._playerTimeLastWarnSecond = secondsLeft;
            this.audio.playTimerWarn(secondsLeft);
          } else if (secondsLeft > 3) this._playerTimeLastWarnSecond = null;
        }
      }
      const expiredKey = ["p1", "p2"].filter((key) => {
        return this._playerTimeRunningSincePerf[key] !== null && this._getPlayerTimeRemainingMs(key, now) <= 0;
      }).sort((a, b) => {
        return (Number(this._playerTimeExpiryAtPerf[a]) || now) - (Number(this._playerTimeExpiryAtPerf[b]) || now);
      })[0] || null;
      this._notifyPlayerTimeBank();
      if (expiredKey && !this._playerTimeExpiryGraceScheduled) {
        this._playerTimeExpiryGraceScheduled = true;
        const deadline = Number(this._playerTimeExpiryAtPerf[expiredKey]) || now;
        this._playerTimeMatchDeadlinePerf = deadline;
        this._notifyPlayerTimeBank();
        this._scheduleTimeoutWithNetworkGrace(() => {
          this._playerTimeExpiryGraceScheduled = false;
          this._handlePlayerTimeBankExpiry(expiredKey, deadline);
        });
      }
    }

    _handlePlayerTimeBankExpiry(expiredKey, deadline) {
      if (!this.matchState.active || this.roundState.phase !== "playing" || this.roundState.evaluated) return;
      const bank = this.matchState.playerTimeBank;
      if (!bank) return;
      const expiredRecord = this.roundState[expiredKey];
      // Гость мог прислать ответ, нажатый до дедлайна, уже во время сетевого
      // grace-окна. Такой ответ имеет приоритет, а устаревшее событие истечения
      // не должно завершать матч.
      if (!expiredRecord || expiredRecord.status !== "pending" || this._playerTimeRunningSincePerf[expiredKey] === null ||
          this._getPlayerTimeRemainingMs(expiredKey, deadline) > 0) {
        this._playerTimeExpiryGraceScheduled = false;
        this._playerTimeMatchDeadlinePerf = null;
        this._tickPlayerTimeBank();
        return;
      }
      const otherKey = expiredKey === "p1" ? "p2" : "p1";
      this._freezePlayerTimeClock(expiredKey, deadline);
      bank.remainingMs[expiredKey] = 0;
      bank.expired[expiredKey] = true;
      // Истечение общего запаса времени завершает матч без дополнительного
      // штрафа за незавершённый вопрос. Уже подтверждённые ответы сохраняются.
      expiredRecord.status = "interrupted";
      expiredRecord.timeBankExpired = true;
      expiredRecord.selectedLabel = "Истекло общее время игрока";
      expiredRecord.isCorrect = false;
      expiredRecord.responseTimeMs = null;
      const otherRecord = this.roundState[otherKey];
      if (otherRecord && otherRecord.status === "pending") {
        this._freezePlayerTimeClock(otherKey, deadline);
        otherRecord.status = "interrupted";
        otherRecord.selectedLabel = "Матч завершён по времени соперника";
        otherRecord.isCorrect = false;
        otherRecord.responseTimeMs = null;
      }
      this._stopAllPlayerTimeClocks();
      this.matchState.pendingMatchEnd = { reason: "time-limit", winner: null };
      this._finalizeRound();
    }

    _chooseRandomNonEmptySubset(items) {
      const source = Array.from(new Set((Array.isArray(items) ? items : []).filter(function (value) { return value != null && value !== ""; })));
      if (!source.length) return [];
      const shuffled = source.slice();
      for (let i = shuffled.length - 1; i > 0; i -= 1) {
        const j = randomIntInclusive(0, i, this.riskRandom);
        const temp = shuffled[i]; shuffled[i] = shuffled[j]; shuffled[j] = temp;
      }
      const count = randomIntInclusive(1, shuffled.length, this.riskRandom);
      return shuffled.slice(0, count);
    }

    _sampleMatchChance(enabled, minPercent, maxPercent) {
      if (!enabled) return { mode: "disabled", selected: false, randomChanceMinPercent: 0, randomChanceMaxPercent: 0 };
      const min = Math.max(0, Math.min(100, Math.floor(Number.isFinite(Number(minPercent)) ? Number(minPercent) : 100)));
      const max = Math.max(min, Math.min(100, Math.floor(Number.isFinite(Number(maxPercent)) ? Number(maxPercent) : min)));
      // Постоянные 0%/100% не требуют генератора случайных чисел. Это делает
      // результат полностью детерминированным и не сдвигает поток рандома
      // последующих раундовых механик при настройках по умолчанию.
      const chance = min === max ? min : randomIntInclusive(min, max, this.riskRandom);
      let roll = null;
      let selected;
      if (chance <= 0) selected = false;
      else if (chance >= 100) selected = true;
      else {
        roll = Number(this.riskRandom());
        if (!Number.isFinite(roll)) roll = 1;
        roll = Math.max(0, Math.min(0.999999999999, roll));
        selected = roll * 100 < chance;
      }
      return { mode: "random", selected: selected, randomChancePercent: chance,
        randomChanceMinPercent: min, randomChanceMaxPercent: max, randomRoll: roll };
    }

    _getRoundDecisionKey() {
      return String(Math.max(0, Number(this.matchState.currentRoundNumber) || 0)) + ":" +
        String(Math.max(0, Number(this.matchState.totalPlayedRounds) || 0) + 1);
    }

    _getRandomChanceDecision(cacheName, minPercent, maxPercent, roundKey) {
      const min = Math.max(0, Math.min(100, Math.floor(Number(minPercent) || 0)));
      const max = Math.max(min, Math.min(100, Math.floor(Number(maxPercent) || min)));
      const key = String(roundKey == null ? this._getRoundDecisionKey() : roundKey);
      const cache = this.matchState[cacheName] || (this.matchState[cacheName] = Object.create(null));
      if (cache[key]) return Object.assign({}, cache[key]);
      const selectedChance = randomIntInclusive(min, max, this.riskRandom);
      let roll = Number(this.riskRandom());
      if (!Number.isFinite(roll)) roll = 1;
      roll = Math.max(0, Math.min(0.999999999999, roll));
      const decision = {
        mode: "random",
        selected: roll * 100 < selectedChance,
        randomChancePercent: selectedChance,
        randomChance: selectedChance / 100,
        randomChanceMinPercent: min,
        randomChanceMaxPercent: max,
        randomRoll: roll
      };
      cache[key] = Object.assign({}, decision);
      return decision;
    }

    getNextSpecialRoundInterval() {
      const cfg = this.settings.state;
      if (!cfg.specialQuestionsEnabled) return null;
      if (cfg.specialFrequencyMode === "random") return null;
      return Math.max(1, Math.min(999, Math.floor(Number(cfg.specialFixedInterval) || 5)));
    }

    getNextMathInterval(config) {
      const cfg = config || this.matchState;
      if (cfg.mathFrequencyMode === "random") return null;
      return Math.max(1, Math.min(999, Math.floor(Number(cfg.mathFixedInterval) || 4)));
    }

    isMathDueForNextRound() {
      if (!this.matchState.mathQuestionsEnabled) return false;
      if (this.matchState.mathFrequencyMode === "random") {
        return this._getRandomChanceDecision("mathRoundDecisions",
          this.matchState.mathRandomChanceMinPercent, this.matchState.mathRandomChanceMaxPercent).selected;
      }
      const interval = Math.max(1, Number(this.matchState.mathNextInterval) || 1);
      return (Number(this.matchState.mathRoundsSinceAppearance) || 0) >= interval;
    }

    _commitMathRoundSchedule(appeared) {
      if (!this.matchState.mathQuestionsEnabled) return;
      if (appeared) {
        this.matchState.mathRoundsSinceAppearance = 0;
        this.matchState.mathRoundsPlayed = (Number(this.matchState.mathRoundsPlayed) || 0) + 1;
        if (this.matchState.mathFrequencyMode !== "random") this.matchState.mathNextInterval = this.getNextMathInterval();
      } else {
        this.matchState.mathRoundsSinceAppearance = Math.min(999,
          (Number(this.matchState.mathRoundsSinceAppearance) || 0) + 1);
      }
    }

    getSpecialRoundDuration() {
      const cfg = this.settings.state;
      if (cfg.specialTimeMode === "random") {
        return randomIntInclusive(cfg.specialTimeMinSec, cfg.specialTimeMaxSec);
      }
      return Math.max(1, Math.min(180, Number(cfg.specialFixedDurationSec) || 20));
    }

    getNextAnswerOrRefusalInterval(config) {
      const cfg = config || this.matchState;
      if (cfg.answerOrRefusalFrequencyMode === "random") return null;
      return Math.max(1, Math.min(999, Math.floor(Number(cfg.answerOrRefusalFixedInterval) || 1)));
    }

    getNextTopicSelectionInterval(config) {
      const cfg = config || this.matchState;
      if (cfg.topicSelectionFrequencyMode === "random") return null;
      return Math.max(1, Math.min(999, Math.floor(Number(cfg.topicSelectionFixedInterval) || 1)));
    }

    isTopicSelectionDueForNextRound() {
      if (!this.matchState.topicSelectionEnabled) return false;
      if (this.matchState.topicSelectionFrequencyMode === "random") {
        return this._getRandomChanceDecision("topicSelectionRoundDecisions",
          this.matchState.topicSelectionRandomChanceMinPercent, this.matchState.topicSelectionRandomChanceMaxPercent).selected;
      }
      const interval = Math.max(1, Number(this.matchState.topicSelectionNextInterval) || 1);
      return (Number(this.matchState.topicSelectionRoundsSinceAppearance) || 0) + 1 >= interval;
    }

    _commitTopicSelectionSchedule(appeared) {
      if (!this.matchState.topicSelectionEnabled) return;
      const interval = Math.max(1, Number(this.matchState.topicSelectionNextInterval) || 1);
      if (appeared) {
        this.matchState.topicSelectionRoundsSinceAppearance = 0;
        this.matchState.topicSelectionAppearances = (Number(this.matchState.topicSelectionAppearances) || 0) + 1;
        if (this.matchState.topicSelectionFrequencyMode !== "random") this.matchState.topicSelectionNextInterval = this.getNextTopicSelectionInterval();
        if (!this.matchState.soloMode) {
          this.matchState.topicSelectionNextCategoryPicker = this.matchState.topicSelectionNextCategoryPicker === 1 ? 2 : 1;
        } else {
          this.matchState.topicSelectionNextCategoryPicker = 1;
        }
      } else if (this.matchState.topicSelectionFrequencyMode === "random") {
        this.matchState.topicSelectionRoundsSinceAppearance = Math.min(999,
          (Number(this.matchState.topicSelectionRoundsSinceAppearance) || 0) + 1);
      } else {
        this.matchState.topicSelectionRoundsSinceAppearance = Math.min(interval - 1,
          (Number(this.matchState.topicSelectionRoundsSinceAppearance) || 0) + 1);
      }
    }

    _getRemainingNormalRoundReserve() {
      if (this.isScoreMode() || this.isTimeMode()) return 0;
      return Math.max(0, this.matchState.totalRounds - this.matchState.totalPlayedRounds - 1);
    }

    _getTopicSelectionDifficultyPool(roundType) {
      const supported = ["easy", "medium", "hard", "multiple", "sequence"];
      if (roundType === "special") {
        // У контрольных раундов отдельный список сложностей. Режим «выбранные»
        // означает именно specialDifficulty, а не обычные сложности матча.
        const allowed = Array.isArray(this.matchState.specialDifficulty) ? this.matchState.specialDifficulty : ["hard"];
        const selected = this.matchState.topicSelectionDifficultyMode === "all" ? supported : allowed.slice();
        return selected.filter(function (level) { return supported.indexOf(level) !== -1 && allowed.indexOf(level) !== -1; });
      }
      const selected = this.matchState.topicSelectionDifficultyMode === "all"
        ? supported : (Array.isArray(this.matchState.difficulty) ? this.matchState.difficulty.slice() : [this.matchState.difficulty]);
      return selected.filter(function (level) { return supported.indexOf(level) !== -1; });
    }

    _getTopicSelectionCategoryPool(roundType) {
      const allIds = global.QuestionCategoryRegistry && typeof global.QuestionCategoryRegistry.getAll === "function"
        ? global.QuestionCategoryRegistry.getAll().map(function (category) { return category.id; }) : [];
      if (roundType === "special") {
        // Контрольный режим может иметь собственный набор категорий, отличный
        // от обычного пула. Его ограничения остаются источником истины.
        const specialSource = this.matchState.specialCategoryMode === "custom" && Array.isArray(this.matchState.specialCategories)
          ? this.matchState.specialCategories : this.matchState.enabledCategories;
        const selected = this.matchState.topicSelectionCategoryMode === "all" ? allIds : specialSource;
        const allowed = new Set(Array.isArray(specialSource) ? specialSource : []);
        return Array.from(new Set((Array.isArray(selected) ? selected : []).filter(function (id) { return allowed.has(id); })));
      }
      const pool = this.matchState.topicSelectionCategoryMode === "all"
        ? allIds : (Array.isArray(this.matchState.enabledCategories) ? this.matchState.enabledCategories.slice() : []);
      return Array.from(new Set(pool));
    }

    _getTopicSelectionOptions(roundType, remainingNormalRounds) {
      const categoryIds = this._getTopicSelectionCategoryPool(roundType);
      const difficultyPool = this._getTopicSelectionDifficultyPool(roundType);
      if (!categoryIds.length || !difficultyPool.length) return { categories: [], pairs: [] };
      const variants = this.matchState.sequenceVariants;
      let pairs = [];
      if (roundType === "special") {
        const specialSource = this.matchState.specialCategoryMode === "custom" && Array.isArray(this.matchState.specialCategories)
          ? this.matchState.specialCategories : this.matchState.enabledCategories;
        pairs = this.questions.getAvailableSpecialOptions(
          this.matchState.enabledCategories,
          this.matchState.difficulty,
          remainingNormalRounds,
          this.matchState.specialDifficulty,
          specialSource,
          variants,
          categoryIds,
          difficultyPool
        );
      } else {
        categoryIds.forEach((categoryId) => {
          difficultyPool.forEach((difficulty) => {
            if (this.questions.getAvailableCount([categoryId], [difficulty], false, variants) > 0) {
              pairs.push({ categoryId: categoryId, difficulty: difficulty });
            }
          });
        });
      }
      const pairKeys = new Set();
      pairs = pairs.filter(function (pair) {
        const key = pair.categoryId + "::" + pair.difficulty;
        if (pairKeys.has(key)) return false;
        pairKeys.add(key);
        return true;
      });
      const categories = global.QuestionCategoryRegistry.getAll().filter(function (category) {
        return pairs.some(function (pair) { return pair.categoryId === category.id; });
      }).map(function (category) {
        return { id: category.id, name: category.name };
      });
      return { categories: categories, pairs: pairs };
    }

    _beginTopicSelection(roundType, options) {
      const firstPicker = this.matchState.soloMode ? 1 : (this.matchState.topicSelectionNextCategoryPicker === 2 ? 2 : 1);
      const singleChooser = Boolean(this.matchState.soloMode || this.matchState.topicSelectionSingleChooser);
      const onlyCategory = Boolean(this.matchState.topicSelectionOnlyCategory);
      const onlyDifficulty = Boolean(this.matchState.topicSelectionOnlyDifficulty);
      const difficultyPicker = singleChooser ? firstPicker : (firstPicker === 1 ? 2 : 1);
      const difficultyLabels = { easy: "Лёгкая", medium: "Средняя", hard: "Высокая", multiple: "Множественная", sequence: "Последовательная" };
      const initialDifficultyOptions = onlyDifficulty ? ["easy", "medium", "hard", "multiple", "sequence"]
        .filter((level) => options.pairs.some((pair) => pair.difficulty === level))
        .map((level) => ({ id: level, name: difficultyLabels[level] || level })) : [];
      this._commitTopicSelectionSchedule(true);
      if (this.controls && typeof this.controls.setRoundInputActive === "function") this.controls.setRoundInputActive(false);
      if (this.controls && typeof this.controls.setTopicSelectionActive === "function") this.controls.setTopicSelectionActive(false);
      if (this.controls && typeof this.controls.setHiddenPredictionActive === "function") this.controls.setHiddenPredictionActive(false);
      this.timer.stop();
      this.roundState = {
        phase: "topic-selection",
        roundType: roundType,
        question: null,
        durationSec: 0,
        evaluated: false,
        p1: this._createEmptyPlayerAnswer(),
        p2: this._createEmptyPlayerAnswer(),
        topicSelection: {
          token: "topic_" + this.matchState.matchId + "_" + this.matchState.topicSelectionAppearances,
          step: onlyDifficulty ? "difficulty" : "category",
          onlyCategory: onlyCategory,
          onlyDifficulty: onlyDifficulty,
          categoryPicker: firstPicker,
          difficultyPicker: difficultyPicker,
          activePlayer: firstPicker,
          singleChooser: singleChooser,
          cursorIndex: 0,
          categories: options.categories,
          difficultyOptions: initialDifficultyOptions,
          pairs: options.pairs,
          selectedCategoryId: null,
          selectedDifficulty: null
        }
      };
      if (this.audio && typeof this.audio.setMusicContext === "function") {
        this.audio.setMusicContext({ scene: "topic", mechanic: "topic" });
      }
      if (this.audio && typeof this.audio.playTopicSelectionStart === "function") this.audio.playTopicSelectionStart();
      if (this.ui && typeof this.ui.onTopicSelectionState === "function") this.ui.onTopicSelectionState(this.roundState, false);
    }

    moveTopicSelection(playerNum, delta) {
      if (!this.matchState.active || this.roundState.phase !== "topic-selection") return false;
      const selection = this.roundState.topicSelection;
      if (!selection || Number(playerNum) !== selection.activePlayer || !Number.isInteger(Number(delta))) return false;
      const list = selection.step === "category" ? selection.categories : selection.difficultyOptions;
      if (!Array.isArray(list) || !list.length) return false;
      const step = Number(delta);
      const next = Math.max(0, Math.min(list.length - 1, selection.cursorIndex + step));
      if (next === selection.cursorIndex) return true;
      selection.cursorIndex = next;
      if (this.audio && typeof this.audio.playMechanicMove === "function") this.audio.playMechanicMove("topic", playerNum, step);
      if (this.ui && typeof this.ui.onTopicSelectionState === "function") this.ui.onTopicSelectionState(this.roundState, true);
      return true;
    }

    confirmTopicSelection(playerNum, optionIndex) {
      if (!this.matchState.active || this.roundState.phase !== "topic-selection") return false;
      const selection = this.roundState.topicSelection;
      if (!selection || Number(playerNum) !== selection.activePlayer) return false;
      const options = selection.step === "category" ? selection.categories : selection.difficultyOptions;
      if (!Array.isArray(options) || !options.length) return false;
      const hasExplicitIndex = optionIndex !== null && optionIndex !== undefined && optionIndex !== "";
      const requestedIndex = hasExplicitIndex && Number.isInteger(Number(optionIndex)) ? Number(optionIndex) : selection.cursorIndex;
      if (requestedIndex < 0 || requestedIndex >= options.length) return false;
      selection.cursorIndex = requestedIndex;
      if (this.audio && typeof this.audio.playMechanicConfirm === "function") this.audio.playMechanicConfirm("topic", playerNum);
      if (selection.step === "category") {
        const category = options[requestedIndex];
        selection.selectedCategoryId = category.id;
        const allowedLevels = Array.from(new Set(selection.pairs.filter((pair) => pair.categoryId === category.id).map((pair) => pair.difficulty)));
        if (selection.onlyCategory) {
          if (!allowedLevels.length) return false;
          const difficulty = allowedLevels[randomIntInclusive(0, allowedLevels.length - 1, this.riskRandom)];
          selection.selectedDifficulty = difficulty;
          return this._completeTopicSelection(selection, category.id, difficulty);
        }
        const labels = { easy: "Лёгкая", medium: "Средняя", hard: "Высокая", multiple: "Множественная", sequence: "Последовательная" };
        selection.difficultyOptions = ["easy", "medium", "hard", "multiple", "sequence"].filter((level) => allowedLevels.indexOf(level) !== -1)
          .map((level) => ({ id: level, name: labels[level] || level }));
        if (!selection.difficultyOptions.length) return false;
        selection.step = "difficulty";
        selection.token = String(selection.token || "topic") + ":difficulty";
        selection.activePlayer = selection.difficultyPicker;
        selection.cursorIndex = 0;
        if (this.ui && typeof this.ui.onTopicSelectionState === "function") this.ui.onTopicSelectionState(this.roundState, true);
        return true;
      }

      const difficulty = options[requestedIndex].id;
      selection.selectedDifficulty = difficulty;
      let categoryId = selection.selectedCategoryId;
      if (selection.onlyDifficulty) {
        const compatibleCategories = Array.from(new Set(selection.pairs.filter((pair) => pair.difficulty === difficulty).map((pair) => pair.categoryId)));
        if (!compatibleCategories.length) return false;
        categoryId = compatibleCategories[randomIntInclusive(0, compatibleCategories.length - 1, this.riskRandom)];
        selection.selectedCategoryId = categoryId;
      }
      return this._completeTopicSelection(selection, categoryId, difficulty);
    }

    _completeTopicSelection(selection, categoryId, difficulty) {
      const roundType = this.roundState.roundType;
      let question = null;
      if (roundType === "special") {
        question = this.questions.selectSpecialQuestion(
          this.matchState.enabledCategories, this.matchState.difficulty, this._getRemainingNormalRoundReserve(),
          this.matchState.specialDifficulty,
          this.matchState.specialCategoryMode === "custom" ? this.matchState.specialCategories : this.matchState.enabledCategories,
          this.matchState.sequenceVariants, categoryId, difficulty
        );
      } else {
        question = this.questions.generateQuestion([categoryId], difficulty, this.matchState.sequenceVariants);
      }
      if (!question) {
        if (roundType === "special") this._skipSpecialRound("Выбранный пул контрольных вопросов закончился. Этот выбор пропущен без штрафа.");
        else this.finishMatch("question-pool-exhausted");
        return false;
      }
      const selectionResult = {
        categoryId: categoryId,
        categoryName: (selection.categories.find((item) => item.id === categoryId) || {}).name || categoryId,
        difficulty: difficulty,
        categoryPicker: selection.categoryPicker,
        difficultyPicker: selection.difficultyPicker,
        singleChooser: selection.singleChooser,
        onlyCategory: Boolean(selection.onlyCategory),
        onlyDifficulty: Boolean(selection.onlyDifficulty),
        appearance: this.matchState.topicSelectionAppearances
      };
      this.matchState.lastTopicSelection = Object.assign({}, selectionResult);
      if (this.controls && typeof this.controls.setTopicSelectionActive === "function") this.controls.setTopicSelectionActive(false);
      this._prepareRound(question, roundType, roundType === "special" ? this.getSpecialRoundDuration() : 15,
        roundType === "special", selectionResult);
      return true;
    }

    isAnswerOrRefusalAvailableForNextRound() {
      if (!this.matchState.answerOrRefusalEnabled) return false;
      if (this.matchState.answerOrRefusalFrequencyMode === "random") {
        const decision = this._getRandomChanceDecision("answerOrRefusalRoundDecisions",
          this.matchState.answerOrRefusalRandomChanceMinPercent, this.matchState.answerOrRefusalRandomChanceMaxPercent);
        this.matchState.answerOrRefusalLastChanceDecision = decision;
        return decision.selected;
      }
      const interval = Math.max(1, Number(this.matchState.answerOrRefusalNextInterval) || 1);
      return (Number(this.matchState.answerOrRefusalRoundsSinceAppearance) || 0) + 1 >= interval;
    }

    _commitAnswerOrRefusalRoundSchedule() {
      if (!this.matchState.answerOrRefusalEnabled) return;
      if (this.roundState && this.roundState.answerOrRefusalAvailable) {
        this.matchState.answerOrRefusalRoundsSinceAppearance = 0;
        if (this.matchState.answerOrRefusalFrequencyMode !== "random") {
          this.matchState.answerOrRefusalNextInterval = this.getNextAnswerOrRefusalInterval();
        }
      } else {
        this.matchState.answerOrRefusalRoundsSinceAppearance = Math.min(999,
          (Number(this.matchState.answerOrRefusalRoundsSinceAppearance) || 0) + 1);
      }
    }

    shouldStartSpecialRound() {
      if (!this.matchState.active || !this.matchState.specialQuestionsEnabled) return false;
      if (this.matchState.specialFrequencyMode === "random") {
        // Проверка выполняется по завершённому раунду: отдельный бросок на
        // каждый eligible-раунд и кеширование защищают от повторной проверки.
        const key = String(this.matchState.currentRoundNumber) + ":" + String(this.matchState.totalPlayedRounds);
        return this._getRandomChanceDecision("specialRoundDecisions",
          this.matchState.specialRandomChanceMinPercent, this.matchState.specialRandomChanceMaxPercent, key).selected;
      }
      return Number.isInteger(this.matchState.nextSpecialRoundInterval) &&
        this.matchState.completedNormalRoundsSinceSpecial >= this.matchState.nextSpecialRoundInterval;
    }

    isScoreMode() {
      return this.matchState.durationMode === "score";
    }

    isTimeMode() {
      return this.matchState.durationMode === "time";
    }

    hasReachedConfiguredRoundLimit() {
      return !this.isScoreMode() && !this.isTimeMode() && this.matchState.totalPlayedRounds >= this.matchState.totalRounds;
    }

    _evaluateScoreTargetAfterRound() {
      if (!this.isScoreMode() || !this.matchState.active) return null;
      const p1Score = Number(this.stats.currentMatch.p1.score) || 0;
      const p2Score = Number(this.stats.currentMatch.p2.score) || 0;
      const comparison = compareScores(p1Score, p2Score);
      const target = this.matchState.targetScore;
      const result = {
        p1Score: p1Score,
        p2Score: p2Score,
        p1Reached: p1Score >= target,
        p2Reached: p2Score >= target,
        overtime: Boolean(this.matchState.overtimeActive),
        overtimeStarted: false,
        winner: null
      };

      if (this.roundState.isScoreOvertimeRound) this.matchState.overtimeRounds += 1;

      if (this.matchState.soloMode) {
        result.p2Reached = false;
        result.overtime = false;
        if (result.p1Reached) {
          result.winner = "p1";
          this.matchState.pendingMatchEnd = { winner: "p1", reason: "score-target-reached" };
        }
        this.roundState.scoreMatchCheck = result;
        return result;
      }

      if (this.matchState.overtimeActive) {
        if (comparison !== 0) {
          result.winner = comparison > 0 ? "p1" : "p2";
          this.matchState.pendingMatchEnd = { winner: result.winner, reason: "score-overtime-win" };
        }
        this.roundState.scoreMatchCheck = result;
        return result;
      }

      if (!result.p1Reached && !result.p2Reached) {
        this.roundState.scoreMatchCheck = result;
        return result;
      }

      if (result.p1Reached && result.p2Reached && comparison === 0) {
        this.matchState.overtimeActive = true;
        this.matchState.overtimeStartRound = this.matchState.totalPlayedRounds;
        this.matchState.overtimeStartNormalRound = this.matchState.currentRoundNumber;
        this.matchState.overtimeStartScores = { p1: p1Score, p2: p2Score };
        this.roundState.scoreOvertimeStarted = true;
        result.overtimeStarted = true;
        result.overtime = true;
      } else {
        result.winner = comparison > 0 ? "p1" : "p2";
        this.matchState.pendingMatchEnd = { winner: result.winner, reason: "score-target-reached" };
      }

      this.roundState.scoreMatchCheck = result;
      return result;
    }

    startMatch(options) {
      const soloMode = Boolean(options && (options.solo === true || options.mode === "solo"));
      const botMode = Boolean(!soloMode && options && options.mode === "bot");
      const botConfig = global.GeoBot && global.GeoBot.normalizeBotSettings
        ? global.GeoBot.normalizeBotSettings(options && options.botConfig || this.settings.state.botSettings)
        : (options && options.botConfig || this.settings.state.botSettings || {});
      if (this.controls && typeof this.controls.setSoloMode === "function") this.controls.setSoloMode(soloMode);
      if (this.controls && typeof this.controls.setBotMode === "function") this.controls.setBotMode(botMode);
      this._clearAutoAdvance();
      this._clearSpecialIntro();
      this._clearNetworkTimeoutGrace();
      this._stopPlayerTimeTick();
      this._playerTimeRunningSincePerf = { p1: null, p2: null };
      this._playerTimeElapsedRoundMs = { p1: 0, p2: 0 };
      this._playerTimeExpiryAtPerf = { p1: null, p2: null };
      this._playerTimePaused = false;
      this._playerTimeExpiryGraceScheduled = false;
      this._playerTimeMatchDeadlinePerf = null;
      this.timer.stop();

      const cfg = this.settings.state;
      const configuredCategories = Array.isArray(cfg.enabledCategories) ? cfg.enabledCategories.slice() : [];
      const difficultyOptions = ["easy", "medium", "hard", "multiple", "sequence"];
      const configuredDifficulty = Array.isArray(cfg.difficulty) ? cfg.difficulty.slice() : [cfg.difficulty || "all"];
      const difficultyPool = configuredDifficulty.indexOf("all") !== -1
        ? difficultyOptions.slice()
        : Array.from(new Set(configuredDifficulty.filter(function (value) { return difficultyOptions.indexOf(value) !== -1; })));
      let matchCategories = cfg.randomizeCategoriesOnMatch
        ? this._chooseRandomNonEmptySubset(configuredCategories) : configuredCategories.slice();
      let matchDifficulties = cfg.randomizeDifficultiesOnMatch
        ? this._chooseRandomNonEmptySubset(difficultyPool) : difficultyPool.slice();
      const sequenceVariants = Array.isArray(cfg.sequenceVariants)
        ? Array.from(new Set(cfg.sequenceVariants.map(String).filter(function (value) { return ["2", "3", "4"].indexOf(value) !== -1; })))
        : ["2", "3", "4"];
      const selectedDifficulty = matchDifficulties.slice();
      if (selectedDifficulty.indexOf("sequence") !== -1 && sequenceVariants.length === 0) {
        throw new Error("Для последовательных вопросов выберите хотя бы одну длину последовательности: 2, 3 или 4.");
      }
      if (cfg.mathQuestionsEnabled) {
        const validTypes = Array.isArray(cfg.mathTypes) ? cfg.mathTypes.filter(function (type) { return type === "examples" || type === "equations"; }) : [];
        const frequencyMode = cfg.mathFrequencyMode === "random" ? "random" : "fixed";
        const frequencyValid = frequencyMode === "fixed"
          ? Number.isInteger(Number(cfg.mathFixedInterval)) && Number(cfg.mathFixedInterval) >= 1 && Number(cfg.mathFixedInterval) <= 999
          : Number.isInteger(Number(cfg.mathRandomChanceMinPercent)) && Number.isInteger(Number(cfg.mathRandomChanceMaxPercent)) &&
            Number(cfg.mathRandomChanceMinPercent) >= 0 && Number(cfg.mathRandomChanceMaxPercent) <= 100 && Number(cfg.mathRandomChanceMinPercent) <= Number(cfg.mathRandomChanceMaxPercent);
        const levelsValid = [cfg.mathExampleDifficulty, cfg.mathEquationDifficulty].every(function (level) { return ["easy", "medium", "hard"].indexOf(level) !== -1; });
        const timersValid = Number.isInteger(Number(cfg.mathExampleDurationSec)) && Number(cfg.mathExampleDurationSec) >= 1 && Number(cfg.mathExampleDurationSec) <= 180 &&
          Number.isInteger(Number(cfg.mathEquationDurationSec)) && Number(cfg.mathEquationDurationSec) >= 1 && Number(cfg.mathEquationDurationSec) <= 180;
        if (!validTypes.length || !frequencyValid || !levelsValid || !timersValid) {
          throw new Error("Проверьте настройки математических раундов: тип заданий, частоту, уровни сложности и таймеры.");
        }
      }
      // Старые сохранения и прямые интеграционные вызовы без нового поля
      // сохраняют прежнее поведение: контрольные вопросы высокой сложности.
      const individualTimerSettings = [
        ["easyDurationSec", "Время на лёгкий вопрос"],
        ["mediumDurationSec", "Время на средний вопрос"],
        ["hardDurationSec", "Время на сложный вопрос"],
        ["multipleDurationSec", "Время на множественный вопрос"],
        ["sequenceDurationSec", "Время на последовательный вопрос"],
      ];
      individualTimerSettings.forEach(function (entry) {
        const value = Number(cfg[entry[0]] == null ? 15 : cfg[entry[0]]);
        if (!Number.isInteger(value) || value < 1 || value > 180) {
          throw new Error(entry[1] + " должно быть целым числом от 1 до 180 секунд.");
        }
      });
      const chanceRangeIsValid = function (minValue, maxValue) {
        const min = Number(minValue == null ? 100 : minValue);
        const max = Number(maxValue == null ? min : maxValue);
        return Number.isInteger(min) && Number.isInteger(max) && min >= 0 && max <= 100 && min <= max;
      };
      if (cfg.winStreakEnabled !== false && !chanceRangeIsValid(cfg.winStreakRandomChanceMinPercent, cfg.winStreakRandomChanceMaxPercent)) {
        throw new Error("Проверьте диапазон вероятности серии побед: от 0 до 100%.");
      }
      if (cfg.lossStreakEnabled !== false && !chanceRangeIsValid(cfg.lossStreakRandomChanceMinPercent, cfg.lossStreakRandomChanceMaxPercent)) {
        throw new Error("Проверьте диапазон вероятности серии поражений: от 0 до 100%.");
      }
      const specialDifficultyPool = Array.isArray(cfg.specialDifficulty) && cfg.specialDifficulty.length
        ? cfg.specialDifficulty.slice() : ["hard"];
      if (!Array.isArray(matchCategories) || matchCategories.length === 0 || !matchDifficulties.length) {
        throw new Error("Не выбрана ни одна категория вопросов.");
      }
      const rounds = Math.max(1, Math.min(999, Number(cfg.rounds) || 10));
      const durationMode = ["score", "rounds", "time"].indexOf(cfg.durationMode) !== -1 ? cfg.durationMode : null;
      if (!durationMode) throw new Error("Выберите способ определения продолжительности матча.");
      let initialTimeSec = 0;
      if (durationMode === "time") {
        const timeMode = cfg.timeLimitMode === "random" ? "random" : "fixed";
        const fixed = Number(cfg.timeLimitFixedSec);
        const min = Number(cfg.timeLimitMinSec);
        const max = Number(cfg.timeLimitMaxSec);
        const secondsPerPoint = Number(cfg.timeBankSecondsPerPoint);
        if (timeMode === "fixed" && (!Number.isInteger(fixed) || fixed < 1 || fixed > 3600)) {
          throw new Error("Начальный запас времени должен быть целым числом от 1 до 3600 секунд.");
        }
        if (timeMode === "random" && (!Number.isInteger(min) || !Number.isInteger(max) || min < 1 || max > 3600 || min > max)) {
          throw new Error("Проверьте диапазон случайного времени: от 1 до 3600 секунд.");
        }
        if (!Number.isInteger(secondsPerPoint) || secondsPerPoint < 1 || secondsPerPoint > 600) {
          throw new Error("Коэффициент перевода времени должен быть от 1 до 600 секунд за очко.");
        }
        initialTimeSec = timeMode === "random" ? randomIntInclusive(min, max, this.riskRandom) : fixed;
      }
      const targetScore = Number(cfg.targetScore);
      if (durationMode === "score" && !validTargetScore(targetScore)) {
        throw new Error("Укажите корректную цель матча: положительное число больше нуля.");
      }
      if (cfg.specialQuestionsEnabled) {
        if (cfg.specialFrequencyMode !== "fixed" && cfg.specialFrequencyMode !== "random") {
          throw new Error("Выберите режим частоты контрольных вопросов.");
        }
        if (cfg.specialTimeMode !== "fixed" && cfg.specialTimeMode !== "random") {
          throw new Error("Выберите режим времени на контрольный вопрос.");
        }
        const specialFrequencyValid = cfg.specialFrequencyMode === "fixed"
          ? Number.isInteger(Number(cfg.specialFixedInterval)) && Number(cfg.specialFixedInterval) >= 1 && Number(cfg.specialFixedInterval) <= 999
          : Number.isInteger(Number(cfg.specialRandomChanceMinPercent)) && Number.isInteger(Number(cfg.specialRandomChanceMaxPercent)) &&
            Number(cfg.specialRandomChanceMinPercent) >= 0 && Number(cfg.specialRandomChanceMaxPercent) <= 100 && Number(cfg.specialRandomChanceMinPercent) <= Number(cfg.specialRandomChanceMaxPercent);
        const specialTimeValid = cfg.specialTimeMode === "fixed"
          ? Number.isInteger(Number(cfg.specialFixedDurationSec)) && Number(cfg.specialFixedDurationSec) >= 1 && Number(cfg.specialFixedDurationSec) <= 180
          : Number.isInteger(Number(cfg.specialTimeMinSec)) && Number.isInteger(Number(cfg.specialTimeMaxSec)) &&
            Number(cfg.specialTimeMinSec) >= 1 && Number(cfg.specialTimeMaxSec) <= 180 && Number(cfg.specialTimeMinSec) <= Number(cfg.specialTimeMaxSec);
        if (!specialFrequencyValid || !specialTimeValid) throw new Error("Проверьте диапазоны частоты и времени контрольных вопросов.");
        const specialSourceCategories = cfg.specialCategoryMode === "custom" && Array.isArray(cfg.specialCategories)
          ? cfg.specialCategories : cfg.enabledCategories;
        if (!Array.isArray(specialSourceCategories) || !specialSourceCategories.length) {
          throw new Error("Для контрольных вопросов выберите хотя бы одну область знаний.");
        }
      }
      if (cfg.riskEnabled) {
        if (cfg.riskFrequencyMode !== "fixed" && cfg.riskFrequencyMode !== "random") {
          throw new Error("Выберите режим частоты механики «Право на риск».");
        }
        const riskFrequencyValid = cfg.riskFrequencyMode === "fixed"
          ? Number.isInteger(Number(cfg.riskFrequency)) && Number(cfg.riskFrequency) >= 1 && Number(cfg.riskFrequency) <= 999
          : cfg.riskFrequencyMode === "random" && Number.isInteger(Number(cfg.riskRandomChanceMinPercent)) && Number.isInteger(Number(cfg.riskRandomChanceMaxPercent)) &&
            Number(cfg.riskRandomChanceMinPercent) >= 0 && Number(cfg.riskRandomChanceMaxPercent) <= 100 &&
            Number(cfg.riskRandomChanceMinPercent) <= Number(cfg.riskRandomChanceMaxPercent);
        const choiceTimeMode = cfg.riskChoiceTimeMode === undefined ? "fixed" : cfg.riskChoiceTimeMode;
        const riskChoiceTimeValid = choiceTimeMode === "fixed"
          ? Number.isInteger(Number(cfg.riskChoiceDurationSec)) && Number(cfg.riskChoiceDurationSec) >= 1 && Number(cfg.riskChoiceDurationSec) <= 180
          : choiceTimeMode === "random" && Number.isInteger(Number(cfg.riskChoiceTimeMinSec)) && Number.isInteger(Number(cfg.riskChoiceTimeMaxSec)) &&
            Number(cfg.riskChoiceTimeMinSec) >= 1 && Number(cfg.riskChoiceTimeMaxSec) <= 180 &&
            Number(cfg.riskChoiceTimeMinSec) <= Number(cfg.riskChoiceTimeMaxSec);
        if (!riskFrequencyValid || !riskChoiceTimeValid) throw new Error("Проверьте частоту и время выбора уверенности для механики «Право на риск».");
      }
      if (cfg.answerOrRefusalEnabled) {
        if (cfg.answerOrRefusalFrequencyMode !== "fixed" && cfg.answerOrRefusalFrequencyMode !== "random") {
          throw new Error("Выберите фиксированную или случайную частоту механики «Ответ или отказ».");
        }
        const skipFrequencyValid = cfg.answerOrRefusalFrequencyMode === "fixed"
          ? Number.isInteger(Number(cfg.answerOrRefusalFixedInterval)) && Number(cfg.answerOrRefusalFixedInterval) >= 1 && Number(cfg.answerOrRefusalFixedInterval) <= 999
          : Number.isInteger(Number(cfg.answerOrRefusalRandomChanceMinPercent)) && Number.isInteger(Number(cfg.answerOrRefusalRandomChanceMaxPercent)) &&
            Number(cfg.answerOrRefusalRandomChanceMinPercent) >= 0 && Number(cfg.answerOrRefusalRandomChanceMaxPercent) <= 100 &&
            Number(cfg.answerOrRefusalRandomChanceMinPercent) <= Number(cfg.answerOrRefusalRandomChanceMaxPercent);
        if (!skipFrequencyValid) throw new Error("Проверьте частоту появления механики «Ответ или отказ»: диапазон должен быть от 1 до 999.");
      }
      if (cfg.topicSelectionEnabled) {
        const topicFrequencyMode = cfg.topicSelectionFrequencyMode === "random" ? "random" : "fixed";
        const topicFrequencyValid = topicFrequencyMode === "fixed"
          ? Number.isInteger(Number(cfg.topicSelectionFixedInterval)) && Number(cfg.topicSelectionFixedInterval) >= 1 && Number(cfg.topicSelectionFixedInterval) <= 999
          : Number.isInteger(Number(cfg.topicSelectionRandomChanceMinPercent)) && Number.isInteger(Number(cfg.topicSelectionRandomChanceMaxPercent)) &&
            Number(cfg.topicSelectionRandomChanceMinPercent) >= 0 && Number(cfg.topicSelectionRandomChanceMaxPercent) <= 100 &&
            Number(cfg.topicSelectionRandomChanceMinPercent) <= Number(cfg.topicSelectionRandomChanceMaxPercent);
        if (!topicFrequencyValid) throw new Error("Проверьте фиксированный интервал или диапазон частоты выбора области и сложности.");
      }
      if (!soloMode && cfg.hiddenPredictionEnabled) {
        const predictionMode = cfg.hiddenPredictionFrequencyMode === "random" ? "random" : "fixed";
        const predictionFrequencyValid = predictionMode === "fixed"
          ? Number.isInteger(Number(cfg.hiddenPredictionFixedInterval)) && Number(cfg.hiddenPredictionFixedInterval) >= 1 && Number(cfg.hiddenPredictionFixedInterval) <= 999
          : Number.isInteger(Number(cfg.hiddenPredictionRandomChanceMinPercent)) && Number.isInteger(Number(cfg.hiddenPredictionRandomChanceMaxPercent)) &&
            Number(cfg.hiddenPredictionRandomChanceMinPercent) >= 0 && Number(cfg.hiddenPredictionRandomChanceMaxPercent) <= 100 &&
            Number(cfg.hiddenPredictionRandomChanceMinPercent) <= Number(cfg.hiddenPredictionRandomChanceMaxPercent);
        const predictionTimeMode = cfg.hiddenPredictionTimeMode === "random" ? "random" : "fixed";
        const predictionTimeValid = predictionTimeMode === "fixed"
          ? Number.isInteger(Number(cfg.hiddenPredictionDurationSec == null ? 5 : cfg.hiddenPredictionDurationSec)) &&
            Number(cfg.hiddenPredictionDurationSec == null ? 5 : cfg.hiddenPredictionDurationSec) >= 1 &&
            Number(cfg.hiddenPredictionDurationSec == null ? 5 : cfg.hiddenPredictionDurationSec) <= 180
          : Number.isInteger(Number(cfg.hiddenPredictionTimeMinSec == null ? 3 : cfg.hiddenPredictionTimeMinSec)) &&
            Number.isInteger(Number(cfg.hiddenPredictionTimeMaxSec == null ? 7 : cfg.hiddenPredictionTimeMaxSec)) &&
            Number(cfg.hiddenPredictionTimeMinSec == null ? 3 : cfg.hiddenPredictionTimeMinSec) >= 1 &&
            Number(cfg.hiddenPredictionTimeMaxSec == null ? 7 : cfg.hiddenPredictionTimeMaxSec) <= 180 &&
            Number(cfg.hiddenPredictionTimeMinSec == null ? 3 : cfg.hiddenPredictionTimeMinSec) <= Number(cfg.hiddenPredictionTimeMaxSec == null ? 7 : cfg.hiddenPredictionTimeMaxSec);
        if (!predictionFrequencyValid || !predictionTimeValid) throw new Error("Проверьте частоту и время механики «Скрытый прогноз».");
      }
      if (cfg.secretAssignmentsEnabled) {
        const secretOptionsMode = cfg.secretAssignmentsOptionsMode === "random" ? "random" : "fixed";
        const secretOptionsValid = secretOptionsMode === "fixed"
          ? Number.isInteger(Number(cfg.secretAssignmentsOptionsCount == null ? 5 : cfg.secretAssignmentsOptionsCount)) &&
            Number(cfg.secretAssignmentsOptionsCount == null ? 5 : cfg.secretAssignmentsOptionsCount) >= 1 &&
            Number(cfg.secretAssignmentsOptionsCount == null ? 5 : cfg.secretAssignmentsOptionsCount) <= 5
          : Number.isInteger(Number(cfg.secretAssignmentsOptionsMin == null ? 3 : cfg.secretAssignmentsOptionsMin)) &&
            Number.isInteger(Number(cfg.secretAssignmentsOptionsMax == null ? 5 : cfg.secretAssignmentsOptionsMax)) &&
            Number(cfg.secretAssignmentsOptionsMin == null ? 3 : cfg.secretAssignmentsOptionsMin) >= 1 &&
            Number(cfg.secretAssignmentsOptionsMax == null ? 5 : cfg.secretAssignmentsOptionsMax) <= 5 &&
            Number(cfg.secretAssignmentsOptionsMin == null ? 3 : cfg.secretAssignmentsOptionsMin) <= Number(cfg.secretAssignmentsOptionsMax == null ? 5 : cfg.secretAssignmentsOptionsMax);
        const secretChanceValid = !cfg.secretAssignmentsRandomChanceEnabled || chanceRangeIsValid(
          cfg.secretAssignmentsRandomChanceMinPercent, cfg.secretAssignmentsRandomChanceMaxPercent);
        const secretTimeMode = cfg.secretAssignmentsTimeMode === "random" ? "random" : "fixed";
        const secretTimerValid = !cfg.secretAssignmentsTimerEnabled || (secretTimeMode === "fixed"
          ? Number.isInteger(Number(cfg.secretAssignmentsDurationSec == null ? 15 : cfg.secretAssignmentsDurationSec)) &&
            Number(cfg.secretAssignmentsDurationSec == null ? 15 : cfg.secretAssignmentsDurationSec) >= 1 &&
            Number(cfg.secretAssignmentsDurationSec == null ? 15 : cfg.secretAssignmentsDurationSec) <= 180
          : Number.isInteger(Number(cfg.secretAssignmentsTimeMinSec == null ? 10 : cfg.secretAssignmentsTimeMinSec)) &&
            Number.isInteger(Number(cfg.secretAssignmentsTimeMaxSec == null ? 20 : cfg.secretAssignmentsTimeMaxSec)) &&
            Number(cfg.secretAssignmentsTimeMinSec == null ? 10 : cfg.secretAssignmentsTimeMinSec) >= 1 &&
            Number(cfg.secretAssignmentsTimeMaxSec == null ? 20 : cfg.secretAssignmentsTimeMaxSec) <= 180 &&
            Number(cfg.secretAssignmentsTimeMinSec == null ? 10 : cfg.secretAssignmentsTimeMinSec) <= Number(cfg.secretAssignmentsTimeMaxSec == null ? 20 : cfg.secretAssignmentsTimeMaxSec));
        if (!secretOptionsValid) throw new Error("Проверьте количество доступных секретных заданий: фиксированное значение или диапазон должны быть от 1 до 5.");
        if (!secretChanceValid || !secretTimerValid) throw new Error("Проверьте настройки вероятности и времени выбора секретного задания.");
      }
      // Единый реестр относится к одному матчу. Очистка выполняется до
      // проверки пула, иначе вопросы прошлого матча ошибочно уменьшат доступность.
      this.questions.resetAllBags();
      let availableQuestions = this.questions.getAvailableCount(matchCategories, matchDifficulties, false, sequenceVariants);
      let requiredNormalQuestions = rounds;
      if (durationMode === "rounds" && (cfg.specialQuestionsEnabled || cfg.mathQuestionsEnabled)) {
        const specialSourceCategories = cfg.specialCategoryMode === "custom" && Array.isArray(cfg.specialCategories)
          ? cfg.specialCategories.slice() : matchCategories.slice();
        const specialPoolAvailable = cfg.specialQuestionsEnabled
          ? this.questions.getAvailableCount(specialSourceCategories, specialDifficultyPool, false, sequenceVariants) : 0;
        const hasRandomFrequency = (cfg.specialQuestionsEnabled && cfg.specialFrequencyMode === "random") ||
          (cfg.mathQuestionsEnabled && cfg.mathFrequencyMode === "random");
        let estimatedSpecialCount = 0;
        let estimatedMathCount = 0;
        if (hasRandomFrequency) {
          const averageChance = function (min, max) {
            const low = Math.max(0, Math.min(100, Number(min) || 0));
            const high = Math.max(low, Math.min(100, Number(max) || 0));
            return (low + high) / 200;
          };
          if (cfg.specialQuestionsEnabled && specialPoolAvailable > 0) {
            if (cfg.specialFrequencyMode === "random") {
              const chance = averageChance(cfg.specialRandomChanceMinPercent, cfg.specialRandomChanceMaxPercent);
              // Контрольный вопрос занимает отдельный слот после обычного:
              // S = N × p, а всего слотов T = N + S.
              estimatedSpecialCount = Math.floor(rounds * chance / (1 + chance));
            } else {
              const interval = Math.max(1, Math.floor(Number(cfg.specialFixedInterval) || 1));
              estimatedSpecialCount = Math.floor(rounds / (interval + 1));
            }
            estimatedSpecialCount = Math.min(specialPoolAvailable, estimatedSpecialCount);
          }
          const normalSlots = Math.max(0, rounds - estimatedSpecialCount);
          if (cfg.mathQuestionsEnabled) {
            if (cfg.mathFrequencyMode === "random") {
              estimatedMathCount = Math.floor(normalSlots * averageChance(cfg.mathRandomChanceMinPercent, cfg.mathRandomChanceMaxPercent));
            } else {
              const interval = Math.max(1, Math.floor(Number(cfg.mathFixedInterval) || 1));
              estimatedMathCount = Math.floor(normalSlots / (interval + 1));
            }
          }
        } else {
          const specialInterval = Math.max(1, Math.floor(Number(cfg.specialFixedInterval) || 1));
          const mathInterval = cfg.mathQuestionsEnabled ? Math.max(1, Math.floor(Number(cfg.mathFixedInterval) || 1)) : 1000000;
          let slotsLeft = rounds;
          let ordinarySinceSpecial = 0;
          let roundsSinceMath = 0;
          while (slotsLeft > 0) {
            if (cfg.specialQuestionsEnabled && ordinarySinceSpecial >= specialInterval && estimatedSpecialCount < specialPoolAvailable) {
              estimatedSpecialCount += 1;
              slotsLeft -= 1;
              ordinarySinceSpecial = 0;
              roundsSinceMath += 1;
            } else if (cfg.mathQuestionsEnabled && roundsSinceMath >= mathInterval) {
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
        }
        requiredNormalQuestions = Math.max(0, rounds - estimatedSpecialCount - estimatedMathCount);
      }
      const matchPoolWasRandomized = Boolean(cfg.randomizeCategoriesOnMatch || cfg.randomizeDifficultiesOnMatch);
      if (matchPoolWasRandomized && ((durationMode === "rounds" && availableQuestions < requiredNormalQuestions) ||
          ((durationMode === "score" || durationMode === "time") && availableQuestions < 1))) {
        // Если случайно выпавшая комбинация слишком мала для запрошенного матча,
        // используем весь заранее отмеченный пул. Это предотвращает случайный
        // отказ старта из-за малой выборки, не меняя пользовательские флажки.
        const fullPoolAvailable = this.questions.getAvailableCount(configuredCategories, difficultyPool, false, sequenceVariants);
        if (fullPoolAvailable > availableQuestions) {
          matchCategories = configuredCategories.slice();
          matchDifficulties = difficultyPool.slice();
          availableQuestions = fullPoolAvailable;
        }
      }
      if (durationMode === "rounds" && availableQuestions < requiredNormalQuestions) {
        throw new Error("В выбранных категориях недостаточно вопросов для заданного количества раундов с учётом контрольных вопросов.");
      }
      // Первый слот всегда остаётся обычным вопросом: математическая механика
      // появляется после заданного числа завершённых раундов, поэтому ей нельзя
      // подменять отсутствие стартового пула знаний.
      if ((durationMode === "score" || durationMode === "time") && availableQuestions < 1) {
        throw new Error("В выбранных категориях нет доступных вопросов для начала матча.");
      }
      this.matchState = {
        active: true,
        soloMode: soloMode,
        botMode: botMode,
        botName: botMode ? "Компьютер" : null,
        botConfig: botMode ? JSON.parse(JSON.stringify(botConfig || {})) : null,
        durationMode: durationMode,
        winStreakEnabled: false,
        lossStreakEnabled: false,
        winStreakAppearanceDecision: null,
        lossStreakAppearanceDecision: null,
        targetScore: durationMode === "score" ? targetScore : null,
        playerTimeBank: durationMode === "time" ? {
          enabled: true,
          initialMs: initialTimeSec * 1000,
          initialSeconds: initialTimeSec,
          secondsPerPoint: Math.max(1, Number(cfg.timeBankSecondsPerPoint) || 5),
          remainingMs: { p1: initialTimeSec * 1000, p2: soloMode ? 0 : initialTimeSec * 1000 },
          expired: { p1: false, p2: soloMode }
        } : { enabled: false },
        totalRounds: rounds,
        currentRoundNumber: 0,
        overtimeActive: false,
        overtimeStartRound: null,
        overtimeStartNormalRound: null,
        overtimeStartScores: null,
        overtimeRounds: 0,
        pendingMatchEnd: null,
        endReason: null,
        // Общий таймер раунда больше не используется: у каждого типа события
        // собственная длительность. cfg.roundDurationSec принимается только
        // настройками для совместимости со старыми профилями, но не попадает в матч.
        easyDurationSec: Math.max(1, Math.min(180, Math.floor(Number(cfg.easyDurationSec) || 15))),
        mediumDurationSec: Math.max(1, Math.min(180, Math.floor(Number(cfg.mediumDurationSec) || 15))),
        hardDurationSec: Math.max(1, Math.min(180, Math.floor(Number(cfg.hardDurationSec) || 15))),
        multipleDurationSec: Math.max(1, Math.min(180, Math.floor(Number(cfg.multipleDurationSec) || 15))),
        sequenceDurationSec: Math.max(1, Math.min(180, Math.floor(Number(cfg.sequenceDurationSec) || 15))),
        enabledCategories: matchCategories.slice(),
        difficulty: matchDifficulties.slice(),
        categoriesRandomizedForMatch: Boolean(cfg.randomizeCategoriesOnMatch),
        difficultiesRandomizedForMatch: Boolean(cfg.randomizeDifficultiesOnMatch),
        sequenceVariants: sequenceVariants.slice(),
        specialQuestionsEnabled: Boolean(cfg.specialQuestionsEnabled),
        specialDifficulty: specialDifficultyPool.slice(),
        specialCategoryMode: cfg.specialCategoryMode === "custom" ? "custom" : "match",
        specialCategories: Array.isArray(cfg.specialCategories) ? cfg.specialCategories.slice() : matchCategories.slice(),
        specialUseAllCategories: cfg.specialCategoryMode === "custom" && Array.isArray(cfg.specialCategories) && global.QuestionCategoryRegistry
          ? cfg.specialCategories.length === global.QuestionCategoryRegistry.getAll().length
          : Boolean(cfg.specialUseAllCategories),
        answerOrRefusalEnabled: Boolean(cfg.answerOrRefusalEnabled),
        answerOrRefusalFrequencyMode: cfg.answerOrRefusalFrequencyMode === "random" ? "random" : "fixed",
        answerOrRefusalFixedInterval: Math.max(1, Math.min(999, Math.floor(Number(cfg.answerOrRefusalFixedInterval) || 1))),
        answerOrRefusalIntervalMin: Math.max(1, Math.min(999, Math.floor(Number(cfg.answerOrRefusalIntervalMin) || 3))),
        answerOrRefusalIntervalMax: Math.max(1, Math.min(999, Math.floor(Number(cfg.answerOrRefusalIntervalMax) || 7))),
        answerOrRefusalRandomChanceMinPercent: Math.max(0, Math.min(100, Math.floor(Number.isFinite(Number(cfg.answerOrRefusalRandomChanceMinPercent)) ? Number(cfg.answerOrRefusalRandomChanceMinPercent) : 14))),
        answerOrRefusalRandomChanceMaxPercent: Math.max(0, Math.min(100, Math.floor(Number.isFinite(Number(cfg.answerOrRefusalRandomChanceMaxPercent)) ? Number(cfg.answerOrRefusalRandomChanceMaxPercent) : 34))),
        answerOrRefusalRoundDecisions: Object.create(null),
        answerOrRefusalRoundsSinceAppearance: 0,
        answerOrRefusalNextInterval: null,
        topicSelectionEnabled: Boolean(cfg.topicSelectionEnabled),
        topicSelectionCategoryMode: cfg.topicSelectionCategoryMode === "all" ? "all" : "selected",
        topicSelectionDifficultyMode: cfg.topicSelectionDifficultyMode === "all" ? "all" : "selected",
        topicSelectionSingleChooser: soloMode || Boolean(cfg.topicSelectionSingleChooser),
        topicSelectionOnlyCategory: Boolean(cfg.topicSelectionOnlyCategory),
        topicSelectionOnlyDifficulty: Boolean(cfg.topicSelectionOnlyDifficulty) && !Boolean(cfg.topicSelectionOnlyCategory),
        topicSelectionFrequencyMode: cfg.topicSelectionFrequencyMode === "random" ? "random" : "fixed",
        topicSelectionFixedInterval: Math.max(1, Math.min(999, Math.floor(Number(cfg.topicSelectionFixedInterval) || 1))),
        topicSelectionIntervalMin: Math.max(1, Math.min(999, Math.floor(Number(cfg.topicSelectionIntervalMin) || 2))),
        topicSelectionIntervalMax: Math.max(1, Math.min(999, Math.floor(Number(cfg.topicSelectionIntervalMax) || 7))),
        topicSelectionRandomChanceMinPercent: Math.max(0, Math.min(100, Math.floor(Number.isFinite(Number(cfg.topicSelectionRandomChanceMinPercent)) ? Number(cfg.topicSelectionRandomChanceMinPercent) : 20))),
        topicSelectionRandomChanceMaxPercent: Math.max(0, Math.min(100, Math.floor(Number.isFinite(Number(cfg.topicSelectionRandomChanceMaxPercent)) ? Number(cfg.topicSelectionRandomChanceMaxPercent) : 50))),
        topicSelectionRoundDecisions: Object.create(null),
        topicSelectionRoundsSinceAppearance: 0,
        topicSelectionNextInterval: null,
        topicSelectionNextCategoryPicker: cfg.topicSelectionEnabled && !soloMode ? randomIntInclusive(1, 2, this.riskRandom) : 1,
        topicSelectionAppearances: 0,
        secretAssignmentsEnabled: Boolean(cfg.secretAssignmentsEnabled),
        secretAssignmentsRandomizeCategories: Boolean(cfg.secretAssignmentsRandomizeCategories),
        secretAssignmentsRandomChanceEnabled: Boolean(cfg.secretAssignmentsRandomChanceEnabled),
        secretAssignmentsRandomChanceMinPercent: Math.max(0, Math.min(100, Math.floor(Number.isFinite(Number(cfg.secretAssignmentsRandomChanceMinPercent)) ? Number(cfg.secretAssignmentsRandomChanceMinPercent) : 20))),
        secretAssignmentsRandomChanceMaxPercent: Math.max(0, Math.min(100, Math.floor(Number.isFinite(Number(cfg.secretAssignmentsRandomChanceMaxPercent)) ? Number(cfg.secretAssignmentsRandomChanceMaxPercent) : 50))),
        secretAssignmentsTimeEnabled: Boolean(cfg.secretAssignmentsTimerEnabled),
        secretAssignmentsTimeMode: cfg.secretAssignmentsTimeMode === "random" ? "random" : "fixed",
        secretAssignmentsDurationSec: Math.max(1, Math.min(180, Math.floor(Number(cfg.secretAssignmentsDurationSec) || 15))),
        secretAssignmentsTimeMinSec: Math.max(1, Math.min(180, Math.floor(Number(cfg.secretAssignmentsTimeMinSec) || 10))),
        secretAssignmentsTimeMaxSec: Math.max(1, Math.min(180, Math.floor(Number(cfg.secretAssignmentsTimeMaxSec) || 20))),
        secretAssignmentsAppearanceDecision: null,
        // Настройки показа сопернику действуют только в дуэли между людьми/по сети.
        secretAssignmentsShowTasksToOpponent: !soloMode && !botMode && Boolean(cfg.secretAssignmentsShowTasksToOpponent),
        secretAssignmentsShowSelectionToOpponent: !soloMode && !botMode && Boolean(cfg.secretAssignmentsShowSelectionToOpponent && cfg.secretAssignmentsShowTasksToOpponent),
        secretAssignments: null,
        riskEnabled: Boolean(cfg.riskEnabled),
        riskFrequencyMode: cfg.riskFrequencyMode === "random" ? "random" : "fixed",
        riskFrequency: Math.max(1, Math.min(999, Math.floor(Number(cfg.riskFrequency) || 1))),
        riskRandomChanceMinPercent: Math.max(0, Math.min(100, Math.floor(Number.isFinite(Number(cfg.riskRandomChanceMinPercent)) ? Number(cfg.riskRandomChanceMinPercent) : 50))),
        riskRandomChanceMaxPercent: Math.max(0, Math.min(100, Math.floor(Number.isFinite(Number(cfg.riskRandomChanceMaxPercent)) ? Number(cfg.riskRandomChanceMaxPercent) : 50))),
        riskRandomChance: RISK_RANDOM_CHANCE,
        riskRoundDecisions: Object.create(null),
        riskChoiceTimeMode: cfg.riskChoiceTimeMode === "random" ? "random" : "fixed",
        riskChoiceDurationSec: Math.max(1, Math.min(180, Number(cfg.riskChoiceDurationSec) || RISK_SELECTION_DEFAULT_SEC)),
        riskChoiceTimeMinSec: Math.max(1, Math.min(180, Math.floor(Number(cfg.riskChoiceTimeMinSec) || 3))),
        riskChoiceTimeMaxSec: Math.max(1, Math.min(180, Math.floor(Number(cfg.riskChoiceTimeMaxSec) || 7))),
        // Эти значения — часть правил игры, а не пользовательские ставки.
        riskConfig: { confidentCorrectBonus: 0.5, cautiousWrongPenalty: 1, confidentWrongPenalty: 1.5 },
        hiddenPredictionEnabled: !soloMode && Boolean(cfg.hiddenPredictionEnabled),
        hiddenPredictionFrequencyMode: cfg.hiddenPredictionFrequencyMode === "random" ? "random" : "fixed",
        hiddenPredictionFixedInterval: Math.max(1, Math.min(999, Math.floor(Number(cfg.hiddenPredictionFixedInterval) || 3))),
        hiddenPredictionIntervalMin: Math.max(1, Math.min(999, Math.floor(Number(cfg.hiddenPredictionIntervalMin) || 2))),
        hiddenPredictionIntervalMax: Math.max(1, Math.min(999, Math.floor(Number(cfg.hiddenPredictionIntervalMax) || 5))),
        hiddenPredictionRandomChanceMinPercent: Math.max(0, Math.min(100, Math.floor(Number.isFinite(Number(cfg.hiddenPredictionRandomChanceMinPercent)) ? Number(cfg.hiddenPredictionRandomChanceMinPercent) : 20))),
        hiddenPredictionRandomChanceMaxPercent: Math.max(0, Math.min(100, Math.floor(Number.isFinite(Number(cfg.hiddenPredictionRandomChanceMaxPercent)) ? Number(cfg.hiddenPredictionRandomChanceMaxPercent) : 50))),
        hiddenPredictionRoundDecisions: Object.create(null),
        // Сетевой флаг приватности прогноза не применяется в локальной игре с ботом.
        hiddenPredictionHideFromOpponent: !soloMode && !botMode && cfg.hiddenPredictionHideFromOpponent !== false,
        hiddenPredictionTimeMode: cfg.hiddenPredictionTimeMode === "random" ? "random" : "fixed",
        hiddenPredictionDurationSec: Math.max(1, Math.min(180, Math.floor(Number(cfg.hiddenPredictionDurationSec) || 5))),
        hiddenPredictionTimeMinSec: Math.max(1, Math.min(180, Math.floor(Number(cfg.hiddenPredictionTimeMinSec) || 3))),
        hiddenPredictionTimeMaxSec: Math.max(1, Math.min(180, Math.floor(Number(cfg.hiddenPredictionTimeMaxSec) || 7))),
        hiddenPredictionRoundsSinceAppearance: 0,
        hiddenPredictionNextInterval: null,
        hiddenPredictionAppearances: 0,
        mathQuestionsEnabled: Boolean(cfg.mathQuestionsEnabled),
        mathFrequencyMode: cfg.mathFrequencyMode === "random" ? "random" : "fixed",
        mathFixedInterval: Math.max(1, Math.min(999, Math.floor(Number(cfg.mathFixedInterval) || 4))),
        mathIntervalMin: Math.max(1, Math.min(999, Math.floor(Number(cfg.mathIntervalMin) || 3))),
        mathIntervalMax: Math.max(1, Math.min(999, Math.floor(Number(cfg.mathIntervalMax) || 7))),
        mathRandomChanceMinPercent: Math.max(0, Math.min(100, Math.floor(Number.isFinite(Number(cfg.mathRandomChanceMinPercent)) ? Number(cfg.mathRandomChanceMinPercent) : 14))),
        mathRandomChanceMaxPercent: Math.max(0, Math.min(100, Math.floor(Number.isFinite(Number(cfg.mathRandomChanceMaxPercent)) ? Number(cfg.mathRandomChanceMaxPercent) : 34))),
        mathRoundDecisions: Object.create(null),
        mathTypes: Array.isArray(cfg.mathTypes) && cfg.mathTypes.length ? cfg.mathTypes.filter(function (type) { return type === "examples" || type === "equations"; }) : ["examples", "equations"],
        mathExampleDifficulty: ["easy", "medium", "hard"].indexOf(cfg.mathExampleDifficulty) !== -1 ? cfg.mathExampleDifficulty : "medium",
        mathEquationDifficulty: ["easy", "medium", "hard"].indexOf(cfg.mathEquationDifficulty) !== -1 ? cfg.mathEquationDifficulty : "medium",
        mathExampleDurationSec: Math.max(1, Math.min(180, Math.floor(Number(cfg.mathExampleDurationSec) || 20))),
        mathEquationDurationSec: Math.max(1, Math.min(180, Math.floor(Number(cfg.mathEquationDurationSec) || 30))),
        mathRoundsSinceAppearance: 0,
        mathNextInterval: null,
        mathRoundsPlayed: 0,
        completedNormalRoundsSinceSpecial: 0,
        nextSpecialRoundInterval: cfg.specialQuestionsEnabled ? this.getNextSpecialRoundInterval() : null,
        specialRandomChanceMinPercent: Math.max(0, Math.min(100, Math.floor(Number.isFinite(Number(cfg.specialRandomChanceMinPercent)) ? Number(cfg.specialRandomChanceMinPercent) : 14))),
        specialRandomChanceMaxPercent: Math.max(0, Math.min(100, Math.floor(Number.isFinite(Number(cfg.specialRandomChanceMaxPercent)) ? Number(cfg.specialRandomChanceMaxPercent) : 34))),
        specialRoundDecisions: Object.create(null),
        specialRoundsPlayed: 0,
        totalPlayedRounds: 0,
        matchId: "match_" + Date.now() + "_" + Math.random().toString(36).slice(2, 8),
        startedAt: new Date().toISOString(),
        startedPerfMs: global.performance && typeof global.performance.now === "function" ? global.performance.now() : Date.now()
      };
      this.matchState.winStreakAppearanceDecision = this._sampleMatchChance(cfg.winStreakEnabled !== false,
        cfg.winStreakRandomChanceMinPercent, cfg.winStreakRandomChanceMaxPercent);
      this.matchState.lossStreakAppearanceDecision = this._sampleMatchChance(cfg.lossStreakEnabled !== false,
        cfg.lossStreakRandomChanceMinPercent, cfg.lossStreakRandomChanceMaxPercent);
      this.matchState.winStreakEnabled = Boolean(this.matchState.winStreakAppearanceDecision.selected);
      this.matchState.lossStreakEnabled = Boolean(this.matchState.lossStreakAppearanceDecision.selected);
      this.matchState.secretAssignmentsAppearanceDecision = this._sampleMatchChance(
        Boolean(cfg.secretAssignmentsEnabled),
        cfg.secretAssignmentsRandomChanceEnabled ? cfg.secretAssignmentsRandomChanceMinPercent : 100,
        cfg.secretAssignmentsRandomChanceEnabled ? cfg.secretAssignmentsRandomChanceMaxPercent : 100);
      this._initializeAbilityInventory(cfg);
      this.matchState.answerOrRefusalNextInterval = this.matchState.answerOrRefusalEnabled
        ? this.getNextAnswerOrRefusalInterval()
        : null;
      this.matchState.topicSelectionNextInterval = this.matchState.topicSelectionEnabled
        ? this.getNextTopicSelectionInterval()
        : null;
      this.matchState.hiddenPredictionNextInterval = this.matchState.hiddenPredictionEnabled
        ? this.getNextHiddenPredictionInterval() : null;
      this.matchState.mathNextInterval = this.matchState.mathQuestionsEnabled ? this.getNextMathInterval() : null;
      this.pendingSpecialQuestion = null;
      this._completedRoundKeys.clear();
      this.stats.resetCurrentMatch();
      this.streaks = { p1: 0, p2: 0 };
      this.skipStreaks = { p1: 0, p2: 0 };
      this.wrongAnswerStreaks = { p1: 0, p2: 0 };
      if (this.audio && typeof this.audio.setMusicContext === "function") {
        this.audio.setMusicContext({ scene: "normal", mechanic: "normal" });
      } else if (this.audio && typeof this.audio.setMusicScene === "function") this.audio.setMusicScene("normal", { preserveSfx: true });
      else if (this.audio && typeof this.audio.startBackgroundMusic === "function") this.audio.startBackgroundMusic();
      if (this.matchState.secretAssignmentsEnabled && this.matchState.secretAssignmentsAppearanceDecision.selected && this._beginSecretAssignmentSelection()) return;
      this.startNextRound();
    }

    _createSecretAssignmentState(cfg, rounds, initialTimeSec) {
      const system = global.GeoSecretAssignments;
      if (!system || typeof system.generateOptions !== "function") return null;
      const sourceConfig = cfg || this.settings.state;
      const taskConfig = Object.assign({}, sourceConfig);
      // Задачи формируются по фактически выпавшим настройкам именно этой игры.
      // Иначе случайно отключённая серия побед могла бы попасть в секретную цель.
      taskConfig.winStreakEnabled = Boolean(this.matchState.winStreakEnabled);
      taskConfig.lossStreakEnabled = Boolean(this.matchState.lossStreakEnabled);
      const groupKeys = [
        ["categories", "secretAssignmentsIncludeCategories"],
        ["difficulties", "secretAssignmentsIncludeDifficulties"],
        ["mechanics", "secretAssignmentsIncludeMechanics"],
        ["universal", "secretAssignmentsIncludeUniversal"]
      ];
      const availableGroups = groupKeys.filter(function (entry) { return sourceConfig[entry[1]] !== false; }).map(function (entry) { return entry[0]; });
      const selectedGroups = this.matchState.secretAssignmentsRandomizeCategories
        ? this._chooseRandomNonEmptySubset(availableGroups) : availableGroups.slice();
      if (!selectedGroups.length) selectedGroups.push("universal");
      groupKeys.forEach(function (entry) { taskConfig[entry[1]] = selectedGroups.indexOf(entry[0]) !== -1; });
      this.matchState.secretAssignmentsSelectedCategories = selectedGroups.slice();
      const optionMode = sourceConfig.secretAssignmentsOptionsMode === "random" ? "random" : "fixed";
      const optionCount = optionMode === "random"
        ? randomIntInclusive(
          Math.max(1, Math.min(5, Math.floor(Number(sourceConfig.secretAssignmentsOptionsMin) || 3))),
          Math.max(1, Math.min(5, Math.floor(Number(sourceConfig.secretAssignmentsOptionsMax) || 5))),
          this.riskRandom)
        : Math.max(1, Math.min(5, Math.floor(Number(sourceConfig.secretAssignmentsOptionsCount) || 5)));
      taskConfig.secretAssignmentsOptionCount = optionCount;
      const estimatedRounds = system.estimateRoundCount(taskConfig, initialTimeSec);
      const expectedSpecial = system.expectedSpecialRounds(taskConfig, estimatedRounds);
      const supportedDifficulties = ["easy", "medium", "hard", "multiple", "sequence"];
      const rawDifficultyIds = Array.isArray(this.matchState.difficulty) ? this.matchState.difficulty.slice() : [this.matchState.difficulty];
      // Цели по сложности создаются только для сложностей, выбранных до матча.
      // Отдельный пул контрольных вопросов не должен неожиданно добавлять новые типы целей.
      const difficultyIds = rawDifficultyIds.indexOf("all") !== -1
        ? supportedDifficulties.slice()
        : Array.from(new Set(rawDifficultyIds.filter(function (id) { return supportedDifficulties.indexOf(id) !== -1; })));
      const specialDifficultyIds = this.matchState.specialQuestionsEnabled && Array.isArray(this.matchState.specialDifficulty)
        ? this.matchState.specialDifficulty.slice() : [];
      // Категориальные задания относятся только к областям, отмеченным в настройках
      // перед стартом, даже когда динамический выбор тем разрешает больше категорий.
      const categoryIds = Array.isArray(this.matchState.enabledCategories) ? this.matchState.enabledCategories.slice() : [];
      const availableCategories = categoryIds.map((id) => {
        const category = global.QuestionCategoryRegistry && global.QuestionCategoryRegistry.get(id);
        if (!category) return null;
        const normalAvailable = this.questions.getAvailableCount([id], difficultyIds, false, this.matchState.sequenceVariants);
        const specialAvailable = this.matchState.specialQuestionsEnabled
          ? this.questions.getAvailableCount([id], specialDifficultyIds, true, this.matchState.sequenceVariants) : 0;
        return normalAvailable + specialAvailable > 0 ? { id: id, name: category.name } : null;
      }).filter(Boolean);
      const availableDifficulties = difficultyIds.map((id) => {
        const normalAvailable = this.questions.getAvailableCount(this.matchState.enabledCategories, [id], false, this.matchState.sequenceVariants);
        const specialCategories = this.matchState.specialCategoryMode === "custom"
          ? this.matchState.specialCategories : this.matchState.enabledCategories;
        const specialAvailable = this.matchState.specialQuestionsEnabled && specialDifficultyIds.indexOf(id) !== -1
          ? this.questions.getAvailableCount(specialCategories, [id], true, this.matchState.sequenceVariants) : 0;
        return normalAvailable + specialAvailable > 0 ? { id: id } : null;
      }).filter(Boolean);
      const specialCategories = this.matchState.specialCategoryMode === "custom"
        ? this.matchState.specialCategories : this.matchState.enabledCategories;
      const specialPoolAvailable = this.matchState.specialQuestionsEnabled
        ? this.questions.getAvailableCount(specialCategories, specialDifficultyIds, true, this.matchState.sequenceVariants)
        : 0;
      const expectedSpecialCount = specialPoolAvailable > 0 ? Math.min(expectedSpecial, specialPoolAvailable) : 0;
      const expectedMath = typeof system.expectedMathRounds === "function"
        ? system.expectedMathRounds(taskConfig, estimatedRounds, specialPoolAvailable) : 0;
      const estimatedNormalRounds = Math.max(0, estimatedRounds - expectedSpecialCount - expectedMath);
      const options = system.generateOptions(taskConfig, {
        estimatedRounds: estimatedRounds,
        estimatedNormalRounds: estimatedNormalRounds,
        expectedSpecialRounds: expectedSpecialCount,
        expectedMathRounds: expectedMath,
        specialPoolAvailable: specialPoolAvailable,
        categories: availableCategories,
        difficulties: availableDifficulties,
        soloMode: Boolean(this.matchState.soloMode)
      }, this.riskRandom);
      if (!Array.isArray(options) || options.length !== optionCount) return null;
      return {
        enabled: true,
        optionCount: optionCount,
        soloMode: Boolean(this.matchState.soloMode),
        token: "mission_" + this.matchState.matchId,
        phase: "choosing",
        options: options,
        activePlayer: 1,
        cursorIndex: 0,
        selectedIds: { p1: null, p2: null },
        progress: { p1: 0, p2: 0 },
        completed: { p1: false, p2: false },
        correctStreak: { p1: 0, p2: 0 },
        scopedStreaks: { p1: {}, p2: {} },
        showTasksToOpponent: Boolean(this.matchState.secretAssignmentsShowTasksToOpponent),
        showSelectionToOpponent: Boolean(this.matchState.secretAssignmentsShowSelectionToOpponent && this.matchState.secretAssignmentsShowTasksToOpponent),
        optionsHidden: false,
        selectedCategories: selectedGroups.slice(),
        timerEnabled: Boolean(this.matchState.secretAssignmentsTimeEnabled),
        timeMode: this.matchState.secretAssignmentsTimeMode,
        fixedDurationSec: this.matchState.secretAssignmentsDurationSec,
        timeMinSec: this.matchState.secretAssignmentsTimeMinSec,
        timeMaxSec: this.matchState.secretAssignmentsTimeMaxSec,
        activeTurnDurationSec: 0,
        activeTurnDeadlineAt: null,
        autoSelected: { p1: false, p2: false }
      };
    }

    _beginSecretAssignmentSelection() {
      const assignments = this._createSecretAssignmentState(this.settings.state, this.matchState.totalRounds,
        this.matchState.playerTimeBank && this.matchState.playerTimeBank.initialSeconds);
      if (!assignments) return false;
      this.matchState.secretAssignments = assignments;
      this.timer.stop();
      if (this.controls && typeof this.controls.setRoundInputActive === "function") this.controls.setRoundInputActive(false);
      if (this.controls && typeof this.controls.setTopicSelectionActive === "function") this.controls.setTopicSelectionActive(false);
      if (this.controls && typeof this.controls.setSecretAssignmentActive === "function") this.controls.setSecretAssignmentActive(true, 1);
      if (this.audio && typeof this.audio.setMusicContext === "function") {
        this.audio.setMusicContext({ scene: "secret", mechanic: "secret" });
      }
      if (this.audio && typeof this.audio.playSecretAssignmentStart === "function") this.audio.playSecretAssignmentStart();
      this.roundState = {
        phase: "secret-assignment-selection",
        roundType: "normal",
        question: null,
        durationSec: 0,
        timerEnabled: false,
        evaluated: false,
        p1: this._createEmptyPlayerAnswer(),
        p2: this._createEmptyPlayerAnswer()
      };
      if (this.ui && typeof this.ui.onSecretAssignmentState === "function") {
        this.ui.onSecretAssignmentState(this.matchState, this.roundState);
      }
      this._startSecretAssignmentSelectionTimer();
      return true;
    }

    _getSecretAssignmentSelectionDuration() {
      const assignments = this.matchState.secretAssignments;
      if (!assignments || !assignments.timerEnabled) return 0;
      if (assignments.timeMode === "random") {
        return randomIntInclusive(assignments.timeMinSec, assignments.timeMaxSec, this.riskRandom);
      }
      return Math.max(1, Math.min(180, Math.floor(Number(assignments.fixedDurationSec) || 15)));
    }

    _startSecretAssignmentSelectionTimer() {
      const assignments = this.matchState.secretAssignments;
      if (!assignments || this.roundState.phase !== "secret-assignment-selection") return false;
      this.timer.stop();
      // Каждый игрок начинает свой отрезок выбора с нулевого музыкального давления.
      if (this.audio && typeof this.audio.setTimerPressure === "function") this.audio.setTimerPressure(0);
      if (!assignments.timerEnabled) {
        this.roundState.timerEnabled = false;
        this.roundState.durationSec = 0;
        assignments.activeTurnDurationSec = 0;
        assignments.activeTurnDeadlineAt = null;
        return true;
      }
      const duration = this._getSecretAssignmentSelectionDuration();
      assignments.activeTurnDurationSec = duration;
      assignments.activeTurnDeadlineAt = Date.now() + duration * 1000;
      assignments.activeTurnStartedAt = new Date().toISOString();
      this.roundState.timerEnabled = true;
      this.roundState.durationSec = duration;
      if (this.ui && typeof this.ui.onSecretAssignmentState === "function") this.ui.onSecretAssignmentState(this.matchState, this.roundState);
      const self = this;
      this.timer.start(duration, {
        onTick: function (remainingMs, ratio) {
          if (self.audio && typeof self.audio.setTimerPressure === "function") self.audio.setTimerPressure(1 - ratio);
          if (self.ui && typeof self.ui.onTimerTick === "function") self.ui.onTimerTick(remainingMs, ratio, self.roundState);
        },
        onWarnSecond: function (secLeft) { if (self.audio && self.audio.playTimerWarn) self.audio.playTimerWarn(secLeft); },
        onTimeout: function () { self._scheduleTimeoutWithNetworkGrace(function () { self._handleSecretAssignmentSelectionTimeout(); }); },
        onPauseStateChange: function (isPaused) {
          if (self.ui && typeof self.ui.onPauseStateChange === "function") self.ui.onPauseStateChange(isPaused);
        }
      });
      return true;
    }

    _handleSecretAssignmentSelectionTimeout() {
      const assignments = this.matchState.secretAssignments;
      if (!this.matchState.active || this.roundState.phase !== "secret-assignment-selection" || !assignments || assignments.phase !== "choosing") return;
      const player = assignments.activePlayer;
      this.confirmSecretAssignment(player, assignments.cursorIndex, true);
    }

    moveSecretAssignment(playerNum, delta) {
      if (!this.matchState.active || this.roundState.phase !== "secret-assignment-selection") return false;
      const assignments = this.matchState.secretAssignments;
      if (!assignments || assignments.phase !== "choosing" || Number(playerNum) !== assignments.activePlayer || !Number.isInteger(Number(delta))) return false;
      const next = Math.max(0, Math.min(assignments.options.length - 1, assignments.cursorIndex + Number(delta)));
      assignments.cursorIndex = next;
      if (this.audio && typeof this.audio.playMechanicMove === "function") this.audio.playMechanicMove("secret", playerNum, Number(delta));
      if (this.ui && typeof this.ui.onSecretAssignmentState === "function") this.ui.onSecretAssignmentState(this.matchState, this.roundState);
      return true;
    }

    confirmSecretAssignment(playerNum, optionIndex, autoSelected) {
      if (!this.matchState.active || this.roundState.phase !== "secret-assignment-selection") return false;
      const assignments = this.matchState.secretAssignments;
      if (!assignments || assignments.phase !== "choosing" || Number(playerNum) !== assignments.activePlayer || (this.matchState.soloMode && Number(playerNum) !== 1)) return false;
      const hasIndex = optionIndex !== null && optionIndex !== undefined && optionIndex !== "";
      const index = hasIndex && Number.isInteger(Number(optionIndex)) ? Number(optionIndex) : assignments.cursorIndex;
      if (index < 0 || index >= assignments.options.length) return false;
      const key = playerNum === 1 ? "p1" : "p2";
      this.timer.stop();
      assignments.selectedIds[key] = assignments.options[index].id;
      assignments.autoSelected[key] = Boolean(autoSelected);
      if (!autoSelected && this.audio && typeof this.audio.playMechanicConfirm === "function") this.audio.playMechanicConfirm("secret", playerNum);
      if (playerNum === 1 && !this.matchState.soloMode) {
        assignments.activePlayer = 2;
        assignments.cursorIndex = 0;
        if (this.controls && typeof this.controls.setSecretAssignmentActive === "function") this.controls.setSecretAssignmentActive(true, 2);
        if (this.ui && typeof this.ui.onSecretAssignmentState === "function") this.ui.onSecretAssignmentState(this.matchState, this.roundState);
        this._startSecretAssignmentSelectionTimer();
        return true;
      }
      assignments.phase = "active";
      assignments.activePlayer = null;
      assignments.cursorIndex = 0;
      if (this.controls && typeof this.controls.setSecretAssignmentActive === "function") this.controls.setSecretAssignmentActive(false);
      this.roundState = { phase: "idle", roundType: "normal", question: null, durationSec: 0, evaluated: false };
      this.startNextRound();
      return true;
    }

    startNextRound() {
      if (!this.matchState.active) return;
      this._clearAutoAdvance();
      this._clearSpecialIntro();
      this.timer.stop();

      if (this.hasReachedConfiguredRoundLimit()) {
        this.finishMatch("round-limit");
        return;
      }
      this.matchState.currentRoundNumber += 1;
      this._queueIncomingRound("normal");
    }

    _queueIncomingRound(roundType) {
      if (!this.matchState.active) return false;
      const remainingNormalRounds = roundType === "special" ? this._getRemainingNormalRoundReserve() : 0;
      // Контрольный раунд запускается отдельной веткой и имеет приоритет.
      // Математика появляется только на месте следующего обычного раунда и
      // не запускает выбор области/сложности, поскольку к ним не относится.
      if (roundType === "normal" && this.isMathDueForNextRound()) {
        const availableTypes = (this.matchState.mathTypes || ["examples", "equations"]).filter(function (type) { return type === "examples" || type === "equations"; });
        const mathType = availableTypes.length > 1 ? availableTypes[randomIntInclusive(0, availableTypes.length - 1, this.riskRandom)] : (availableTypes[0] || "examples");
        const difficulty = mathType === "equations" ? this.matchState.mathEquationDifficulty : this.matchState.mathExampleDifficulty;
        const duration = mathType === "equations" ? this.matchState.mathEquationDurationSec : this.matchState.mathExampleDurationSec;
        const mathQuestion = global.GeoMathQuestions.generate({ type: mathType, difficulty: difficulty }, this.riskRandom);
        this._prepareRound(mathQuestion, "math", duration, false);
        return true;
      }
      const due = this.isTopicSelectionDueForNextRound();
      if (due) {
        let options = this._getTopicSelectionOptions(roundType, remainingNormalRounds);
        // В режиме времени матч не ограничен длиной исходного пула. Если все
        // вопросы уже использованы, обновляем пул и до выбора области/сложности,
        // чтобы эта механика продолжала появляться и в последующих циклах.
        if ((!options.categories.length || !options.pairs.length) && this.isTimeMode()) {
          this.questions.resetAllBags();
          options = this._getTopicSelectionOptions(roundType, remainingNormalRounds);
        }
        if (options.categories.length && options.pairs.length) {
          this._beginTopicSelection(roundType, options);
          return true;
        }
        // Если специальный пул исчерпан, сохраняем штатную обработку пропуска.
        // Для обычного раунда продолжаем стандартным генератором, не зависая на пустом списке.
        if (this.matchState.topicSelectionEnabled && this.matchState.topicSelectionFrequencyMode !== "random") {
          const next = Math.max(1, Number(this.matchState.topicSelectionNextInterval) || 1);
          this.matchState.topicSelectionRoundsSinceAppearance = Math.max(0, next - 1);
        }
      } else {
        this._commitTopicSelectionSchedule(false);
      }

      let question = null;
      if (roundType === "special") {
        const specialCategories = this.matchState.specialCategoryMode === "custom"
          ? this.matchState.specialCategories : this.matchState.enabledCategories;
        question = this.questions.selectSpecialQuestion(
          this.matchState.enabledCategories,
          this.matchState.difficulty,
          remainingNormalRounds,
          this.matchState.specialDifficulty,
          specialCategories,
          this.matchState.sequenceVariants
        );
        if (!question && this.isTimeMode()) {
          this.questions.resetAllBags();
          question = this.questions.selectSpecialQuestion(
            this.matchState.enabledCategories, this.matchState.difficulty, remainingNormalRounds,
            this.matchState.specialDifficulty, specialCategories, this.matchState.sequenceVariants
          );
        }
        if (!question) {
          this._skipSpecialRound("Подходящие контрольные вопросы разрешённых сложностей закончились. Матч продолжается без повторов.", false);
          if (this.matchState.active) {
            if (this.hasReachedConfiguredRoundLimit()) this.finishMatch("round-limit");
            else this.startNextRound();
          }
          return false;
        }
        this._prepareRound(question, "special", this.getSpecialRoundDuration(), true);
        return true;
      }

      question = this.questions.generateQuestion(this.matchState.enabledCategories, this.matchState.difficulty, this.matchState.sequenceVariants);
      if (!question && this.isTimeMode()) {
        // В режиме времени раунды не ограничены размером пула: после полного
        // цикла вопросов перемешиваем его заново и продолжаем матч.
        this.questions.resetAllBags();
        question = this.questions.generateQuestion(this.matchState.enabledCategories, this.matchState.difficulty, this.matchState.sequenceVariants);
      }
      if (!question) {
        this.finishMatch("question-pool-exhausted");
        return false;
      }
      this._prepareRound(question, "normal", 15, false);
      return true;
    }

    getRiskSelectionDecision(normalRoundNumber) {
      const roundNumber = Number.isInteger(normalRoundNumber) ? normalRoundNumber : this.matchState.currentRoundNumber;
      const mode = this.matchState.riskFrequencyMode === "random" ? "random" : "fixed";
      const frequency = Math.max(1, Math.min(999, Math.floor(Number(this.matchState.riskFrequency) || 1)));
      const rawChanceMin = Number(this.matchState.riskRandomChanceMinPercent);
      const rawChanceMax = Number(this.matchState.riskRandomChanceMaxPercent);
      const chanceMin = Number.isFinite(rawChanceMin) ? Math.max(0, Math.min(100, Math.floor(rawChanceMin))) : 50;
      const chanceMax = Number.isFinite(rawChanceMax) ? Math.max(chanceMin, Math.min(100, Math.floor(rawChanceMax))) : chanceMin;
      const decision = {
        enabled: Boolean(this.matchState.riskEnabled),
        selected: false,
        mode: mode,
        normalRoundNumber: Number.isInteger(roundNumber) ? roundNumber : null,
        frequency: frequency,
        randomChance: mode === "random" ? chanceMin / 100 : null,
        randomChancePercent: mode === "random" ? chanceMin : null,
        randomChanceMinPercent: mode === "random" ? chanceMin : null,
        randomChanceMaxPercent: mode === "random" ? chanceMax : null,
        randomRoll: null
      };
      if (!decision.enabled || !Number.isInteger(roundNumber) || roundNumber <= 0) return decision;

      if (mode === "fixed") {
        // Фиксированное расписание: N, 2N, 3N... только среди обычных раундов.
        decision.selected = roundNumber % frequency === 0;
        return decision;
      }

      // В случайном режиме каждый обычный раунд получает новый шанс из диапазона,
      // затем выполняется отдельная проверка выпадения. Вся пара значений кешируется
      // по номеру раунда, чтобы повторная подготовка не делала новые броски.
      const cache = this.matchState.riskRoundDecisions || (this.matchState.riskRoundDecisions = Object.create(null));
      const cacheKey = String(roundNumber);
      if (cache[cacheKey]) return Object.assign({}, cache[cacheKey]);
      const selectedChance = chanceMin === chanceMax
        ? chanceMin
        : randomIntInclusive(chanceMin, chanceMax, this.riskRandom);
      let roll = Number(this.riskRandom());
      if (!Number.isFinite(roll)) roll = 1;
      roll = Math.max(0, Math.min(0.999999999999, roll));
      decision.randomChancePercent = selectedChance;
      decision.randomChance = selectedChance / 100;
      decision.randomRoll = roll;
      decision.selected = (roll * 100) < selectedChance;
      cache[cacheKey] = Object.assign({}, decision);
      return decision;
    }

    isRiskSelectionDue(normalRoundNumber) {
      return this.getRiskSelectionDecision(normalRoundNumber).selected;
    }

    getRiskSelectionDuration() {
      if (this.matchState.riskChoiceTimeMode === "random") {
        return randomIntInclusive(this.matchState.riskChoiceTimeMinSec, this.matchState.riskChoiceTimeMaxSec, this.riskRandom);
      }
      return Math.max(1, Math.min(180, Math.floor(Number(this.matchState.riskChoiceDurationSec) || RISK_SELECTION_DEFAULT_SEC)));
    }

    getHiddenPredictionDuration() {
      if (this.matchState.hiddenPredictionTimeMode === "random") {
        return randomIntInclusive(this.matchState.hiddenPredictionTimeMinSec, this.matchState.hiddenPredictionTimeMaxSec, this.riskRandom);
      }
      return Math.max(1, Math.min(180, Math.floor(Number(this.matchState.hiddenPredictionDurationSec) || 5)));
    }

    getNextHiddenPredictionInterval() {
      if (this.matchState.hiddenPredictionFrequencyMode === "random") return null;
      return Math.max(1, Math.min(999, Math.floor(Number(this.matchState.hiddenPredictionFixedInterval) || 3)));
    }

    isHiddenPredictionDueForNextRound() {
      if (!this.matchState.hiddenPredictionEnabled) return false;
      if (this.matchState.hiddenPredictionFrequencyMode === "random") {
        const key = this._getRoundDecisionKey();
        const decision = this._getRandomChanceDecision("hiddenPredictionRoundDecisions",
          this.matchState.hiddenPredictionRandomChanceMinPercent, this.matchState.hiddenPredictionRandomChanceMaxPercent, key);
        if (decision.selected && !decision.appearanceCounted) {
          decision.appearanceCounted = true;
          this.matchState.hiddenPredictionRoundDecisions[key] = Object.assign({}, decision);
          this.matchState.hiddenPredictionAppearances = Math.max(0, Number(this.matchState.hiddenPredictionAppearances) || 0) + 1;
        }
        return decision.selected;
      }
      const target = Math.max(1, Math.floor(Number(this.matchState.hiddenPredictionNextInterval) || this.getNextHiddenPredictionInterval()));
      this.matchState.hiddenPredictionRoundsSinceAppearance = Math.max(0, Number(this.matchState.hiddenPredictionRoundsSinceAppearance) || 0) + 1;
      if (this.matchState.hiddenPredictionRoundsSinceAppearance < target) return false;
      this.matchState.hiddenPredictionRoundsSinceAppearance = 0;
      this.matchState.hiddenPredictionAppearances = Math.max(0, Number(this.matchState.hiddenPredictionAppearances) || 0) + 1;
      this.matchState.hiddenPredictionNextInterval = this.getNextHiddenPredictionInterval();
      return true;
    }

    _startPreQuestionPhase() {
      if (!this.matchState.active || !this.roundState.question || this.roundState.evaluated) return;
      const prediction = this.roundState.hiddenPrediction;
      if (prediction && prediction.enabled) {
        this.roundState.phase = "prediction-selection";
        this._startHiddenPredictionSelection();
        return;
      }
      if (this.roundState.confidenceSelection && this.roundState.confidenceSelection.enabled) {
        this.roundState.phase = "risk-selection";
        this._startConfidenceSelection();
        return;
      }
      this._activatePreparedRound();
    }

    _prepareRound(question, roundType, durationSec, showIntro, topicSelectionResult) {
      // Для обычных раундов множественная и последовательная сложности имеют
      // отдельные таймеры. Контрольные и математические раунды сохраняют свои
      // независимые настройки продолжительности.
      if (roundType === "normal" && question) {
        if (question.difficulty === "easy") durationSec = this.matchState.easyDurationSec || durationSec;
        else if (question.difficulty === "medium") durationSec = this.matchState.mediumDurationSec || durationSec;
        else if (question.difficulty === "hard") durationSec = this.matchState.hardDurationSec || durationSec;
        else if (question.difficulty === "multiple") durationSec = this.matchState.multipleDurationSec || durationSec;
        else if (question.difficulty === "sequence") durationSec = this.matchState.sequenceDurationSec || durationSec;
              }
      const riskDecision = (roundType === "normal" || roundType === "math")
        ? this.getRiskSelectionDecision(this.matchState.currentRoundNumber)
        : null;
      const needsConfidence = Boolean(riskDecision && riskDecision.selected);
      const needsHiddenPrediction = this.isHiddenPredictionDueForNextRound();
      const riskChoiceDurationSec = needsConfidence ? this.getRiskSelectionDuration() : this.matchState.riskChoiceDurationSec;
      const answerOrRefusalAvailable = this.isAnswerOrRefusalAvailableForNextRound();
      if (riskDecision && needsConfidence) {
        riskDecision.choiceDurationMode = this.matchState.riskChoiceTimeMode;
        riskDecision.choiceDurationSec = riskChoiceDurationSec;
        riskDecision.choiceDurationMinSec = this.matchState.riskChoiceTimeMode === "random" ? this.matchState.riskChoiceTimeMinSec : null;
        riskDecision.choiceDurationMaxSec = this.matchState.riskChoiceTimeMode === "random" ? this.matchState.riskChoiceTimeMaxSec : null;
      }
      this.roundState = {
        phase: showIntro ? "intro" : (needsHiddenPrediction ? "prediction-selection" : (needsConfidence ? "risk-selection" : "playing")),
        roundType: roundType,
        question: question,
        durationSec: durationSec,
        evaluated: false,
        topicSelectionResult: topicSelectionResult ? Object.assign({}, topicSelectionResult) : null,
        isScoreOvertimeRound: Boolean(this.matchState.overtimeActive),
        answerOrRefusalAvailable: answerOrRefusalAvailable,
        answerOrRefusalInterval: answerOrRefusalAvailable && this.matchState.answerOrRefusalFrequencyMode !== "random" ? this.matchState.answerOrRefusalNextInterval : null,
        answerOrRefusalChancePercent: answerOrRefusalAvailable && this.matchState.answerOrRefusalFrequencyMode === "random" && this.matchState.answerOrRefusalLastChanceDecision
          ? this.matchState.answerOrRefusalLastChanceDecision.randomChancePercent : null,
        scoreOvertimeStarted: false,
        scoreMatchCheck: null,
        abilities: this._createRoundAbilityState(),
        hiddenPrediction: {
          enabled: needsHiddenPrediction,
          hideFromOpponent: Boolean(this.matchState.hiddenPredictionHideFromOpponent),
          token: needsHiddenPrediction ? "prediction_" + this.matchState.matchId + "_" + this.matchState.totalPlayedRounds + "_" + Math.random().toString(36).slice(2, 8) : null,
          choices: { p1: null, p2: null },
          cursorIndex: { p1: 0, p2: 0 },
          options: this._getHiddenPredictionOptions(question, answerOrRefusalAvailable),
          durationSec: needsHiddenPrediction ? this.getHiddenPredictionDuration() : 0,
          activePlayer: 1,
          startedAt: null,
          completedAt: null,
          autoSelected: { p1: false, p2: false },
          locked: !needsHiddenPrediction
        },
        confidenceSelection: {
          enabled: needsConfidence,
          schedule: riskDecision ? Object.assign({}, riskDecision) : null,
          durationSec: riskChoiceDurationSec || RISK_SELECTION_DEFAULT_SEC,
          choices: { p1: null, p2: null },
          autoSelected: { p1: false, p2: false },
          choiceTimesMs: { p1: null, p2: null },
          selectedAt: { p1: null, p2: null },
          startedAt: null,
          completedAt: null,
          locked: false
        },
        p1: this._createEmptyPlayerAnswer(),
        p2: this._createEmptyPlayerAnswer()
      };
      if (this.matchState.soloMode) {
        this.roundState.p2.status = "interrupted";
        this.roundState.p2.selectedLabel = "Не участвует в одиночной игре";
      }
      this.controls.setRoundInputActive(false);

      if (showIntro) {
        if (this.ui && typeof this.ui.onSpecialRoundIntro === "function") {
          this.ui.onSpecialRoundIntro(this.matchState, this.roundState, SPECIAL_INTRO_DURATION_MS);
        }
        const self = this;
        this.specialIntroTimeoutId = setTimeout(function () {
          self.specialIntroTimeoutId = null;
          self._startPreQuestionPhase();
        }, SPECIAL_INTRO_DURATION_MS);
      } else {
        this._startPreQuestionPhase();
      }
    }

    _getHiddenPredictionOptions(question, answerOrRefusalAvailable) {
      const options = [
        { id: "correct", label: "Ответит правильно" },
        { id: "wrong", label: "Ответит неправильно" }
      ];
      if (answerOrRefusalAvailable && this.matchState.answerOrRefusalEnabled) options.push({ id: "refuse", label: "Откажется" });
      options.push({ id: "timeout", label: "Не успеет" });
      if (question && (question.difficulty === "multiple" || question.difficulty === "sequence")) {
        options.push({ id: "partial", label: "Ответит не в полном объёме" });
      }
      return options;
    }

    _startHiddenPredictionSelection() {
      if (!this.matchState.active || this.roundState.phase !== "prediction-selection") return false;
      this.timer.stop();
      if (this.audio && typeof this.audio.setTimerPressure === "function") this.audio.setTimerPressure(0);
      const selection = this.roundState.hiddenPrediction;
      if (!selection || !selection.enabled || selection.locked) return false;
      selection.activePlayer = this.matchState.soloMode ? 1 : (selection.choices.p1 === null ? 1 : 2);
      selection.startedAt = selection.startedAt || new Date().toISOString();
      selection.turnStartedAt = new Date().toISOString();
      this.controls.setRoundInputActive(false);
      if (this.audio && typeof this.audio.setMusicContext === "function") {
        const question = this.roundState.question || {};
        this.audio.setMusicContext({ scene: "prediction", mechanic: "prediction", category: question.categoryId, difficulty: question.difficulty });
      }
      if (this.audio && typeof this.audio.playHiddenPredictionStart === "function") this.audio.playHiddenPredictionStart();
      if (this.ui && typeof this.ui.onHiddenPredictionSelection === "function") {
        this.ui.onHiddenPredictionSelection(this.matchState, this.roundState);
      }
      const self = this;
      if (Number(selection.durationSec) > 0) {
        this.timer.start(selection.durationSec, {
          onTick: function (remainingMs, ratio) {
            if (self.audio && typeof self.audio.setTimerPressure === "function") self.audio.setTimerPressure(1 - ratio);
            if (self.ui && typeof self.ui.onTimerTick === "function") self.ui.onTimerTick(remainingMs, ratio, self.roundState);
          },
          onWarnSecond: function (secLeft) { if (self.audio && self.audio.playTimerWarn) self.audio.playTimerWarn(secLeft); },
          onTimeout: function () { self._scheduleTimeoutWithNetworkGrace(function () { self._handleHiddenPredictionTimeout(); }); },
          onPauseStateChange: function (isPaused) {
            if (self.ui && typeof self.ui.onPauseStateChange === "function") self.ui.onPauseStateChange(isPaused);
          }
        });
      }
      return true;
    }

    moveHiddenPrediction(playerNum, delta) {
      if (!this.matchState.active || this.roundState.phase !== "prediction-selection" || this.roundState.evaluated) return false;
      if (playerNum !== 1 && playerNum !== 2) return false;
      const selection = this.roundState.hiddenPrediction;
      if (!selection || !selection.enabled || selection.locked || selection.activePlayer !== playerNum) return false;
      const key = playerNum === 1 ? "p1" : "p2";
      if (selection.choices[key] !== null || !Array.isArray(selection.options) || !selection.options.length) return false;
      const step = Number(delta);
      if (!Number.isFinite(step)) return false;
      const current = Math.max(0, Math.min(selection.options.length - 1, Number(selection.cursorIndex[key]) || 0));
      selection.cursorIndex[key] = (current + Math.trunc(step) + selection.options.length) % selection.options.length;
      if (this.audio && typeof this.audio.playMechanicMove === "function") this.audio.playMechanicMove("prediction", playerNum, step);
      if (this.ui && typeof this.ui.onHiddenPredictionUpdate === "function") this.ui.onHiddenPredictionUpdate(this.matchState, this.roundState);
      return true;
    }

    confirmHiddenPrediction(playerNum, optionIndex, autoSelected) {
      if (!this.matchState.active || this.roundState.phase !== "prediction-selection" || this.roundState.evaluated) return false;
      if (playerNum !== 1 && playerNum !== 2) return false;
      const selection = this.roundState.hiddenPrediction;
      if (!selection || !selection.enabled || selection.locked || selection.activePlayer !== playerNum) return false;
      const key = playerNum === 1 ? "p1" : "p2";
      if (selection.choices[key] !== null) return false;
      // null/undefined means "confirm the currently highlighted option".
      // Number(null) is 0, so test for an explicit value before coercing it;
      // this is especially important for keyboard confirmation sent by a guest.
      const hasExplicitOptionIndex = optionIndex !== null && optionIndex !== undefined && optionIndex !== "";
      const selectedIndex = hasExplicitOptionIndex && Number.isInteger(Number(optionIndex))
        ? Number(optionIndex) : Number(selection.cursorIndex[key]) || 0;
      if (selectedIndex < 0 || selectedIndex >= selection.options.length) return false;
      const option = selection.options[selectedIndex];
      if (!option || !option.id) return false;
      selection.cursorIndex[key] = selectedIndex;
      this.timer.stop();
      selection.choices[key] = option.id;
      selection.autoSelected[key] = Boolean(autoSelected);
      if (!autoSelected && this.audio && typeof this.audio.playMechanicConfirm === "function") this.audio.playMechanicConfirm("prediction", playerNum);
      selection[key + "SelectedAt"] = new Date().toISOString();
      if (playerNum === 1 && !this.matchState.soloMode) {
        selection.activePlayer = 2;
        selection.cursorIndex.p2 = Math.max(0, Math.min(selection.options.length - 1, Number(selection.cursorIndex.p2) || 0));
        if (this.ui && typeof this.ui.onHiddenPredictionUpdate === "function") this.ui.onHiddenPredictionUpdate(this.matchState, this.roundState);
        this._startHiddenPredictionSelection();
        return true;
      }
      selection.activePlayer = null;
      selection.locked = true;
      selection.completedAt = new Date().toISOString();
      if (this.ui && typeof this.ui.onHiddenPredictionComplete === "function") this.ui.onHiddenPredictionComplete(this.matchState, this.roundState);
      if (this.roundState.confidenceSelection && this.roundState.confidenceSelection.enabled) {
        this.roundState.phase = "risk-selection";
        this._startConfidenceSelection();
      } else {
        this._activatePreparedRound();
      }
      return true;
    }

    _handleHiddenPredictionTimeout() {
      if (!this.matchState.active || this.roundState.phase !== "prediction-selection" || this.roundState.evaluated) return;
      const selection = this.roundState.hiddenPrediction;
      if (!selection || selection.locked || !selection.activePlayer) return;
      const timeoutIndex = Array.isArray(selection.options) ? selection.options.findIndex(function (option) { return option && option.id === "timeout"; }) : -1;
      const fallbackIndex = timeoutIndex >= 0 ? timeoutIndex : Math.max(0, Number(selection.cursorIndex[selection.activePlayer === 1 ? "p1" : "p2"]) || 0);
      this.confirmHiddenPrediction(selection.activePlayer, fallbackIndex, true);
    }

    _startConfidenceSelection() {
      if (!this.matchState.active || this.roundState.phase !== "risk-selection") return;
      if (this.audio && typeof this.audio.setMusicContext === "function") {
        const question = this.roundState.question || {};
        this.audio.setMusicContext({ scene: "risk", mechanic: "risk", category: question.categoryId, difficulty: question.difficulty });
      } else if (this.audio && typeof this.audio.setMusicScene === "function") this.audio.setMusicScene("risk");
      if (this.audio && typeof this.audio.playRiskPrompt === "function") this.audio.playRiskPrompt();
      const selection = this.roundState.confidenceSelection;
      selection.startedAt = new Date().toISOString();
      selection.startedPerfMs = global.performance && typeof global.performance.now === "function" ? global.performance.now() : Date.now();
      if (this.ui && typeof this.ui.onConfidenceSelection === "function") {
        this.ui.onConfidenceSelection(this.matchState, this.roundState);
      }
      const self = this;
      this.timer.start(selection.durationSec, {
        onTick: function (remainingMs, ratio) {
          if (self.audio && typeof self.audio.setTimerPressure === "function") self.audio.setTimerPressure(1 - ratio);
          if (self.ui && typeof self.ui.onTimerTick === "function") self.ui.onTimerTick(remainingMs, ratio, self.roundState);
        },
        onWarnSecond: function (secLeft) { if (self.audio && self.audio.playTimerWarn) self.audio.playTimerWarn(secLeft); },
        onTimeout: function () { self._scheduleTimeoutWithNetworkGrace(function () { self._handleConfidenceSelectionTimeout(); }); },
        onPauseStateChange: function (isPaused) {
          if (self.ui && typeof self.ui.onPauseStateChange === "function") self.ui.onPauseStateChange(isPaused);
          if (self.ui && typeof self.ui.onConfidenceSelectionState === "function") self.ui.onConfidenceSelectionState(self.roundState, isPaused);
        }
      });
    }

    selectPlayerConfidence(playerNum, choice, perfTimestamp) {
      if (!this.matchState.active || this.roundState.phase !== "risk-selection" || this.roundState.evaluated) return false;
      if (!this._canAcceptTimerInput(perfTimestamp, playerNum)) return false;
      // В P2P допускаем пакет, пришедший после локального timeout, только
      // когда временная метка клика подтверждает действие до общего дедлайна.
      if ((playerNum !== 1 && playerNum !== 2) || (this.matchState.soloMode && playerNum !== 1) ||
          (choice !== "cautious" && choice !== "confident")) return false;
      const selection = this.roundState.confidenceSelection;
      if (!selection || !selection.enabled || selection.locked) return false;
      const key = playerNum === 1 ? "p1" : "p2";
      if (selection.choices[key] !== null) return false;
      selection.choices[key] = choice;
      selection.autoSelected[key] = false;
      selection.choiceTimesMs[key] = this.timer.getElapsedMs(perfTimestamp);
      selection.selectedAt[key] = new Date().toISOString();
      if (this.audio && typeof this.audio.playConfidenceChoice === "function") this.audio.playConfidenceChoice(playerNum, choice);
      if (this.ui && typeof this.ui.onConfidenceSelectionUpdate === "function") {
        this.ui.onConfidenceSelectionUpdate(this.roundState);
      }
      if (selection.choices.p1 !== null && (this.matchState.soloMode || selection.choices.p2 !== null)) this._completeConfidenceSelection();
      return true;
    }

    _handleConfidenceSelectionTimeout() {
      if (!this.matchState.active || this.roundState.phase !== "risk-selection" || this.roundState.evaluated) return;
      const selection = this.roundState.confidenceSelection;
      if (!selection || selection.locked) return;
      (this.matchState.soloMode ? ["p1"] : ["p1", "p2"]).forEach(function (key) {
        if (selection.choices[key] === null) {
          selection.choices[key] = "cautious";
          selection.autoSelected[key] = true;
          selection.choiceTimesMs[key] = selection.durationSec * 1000;
          selection.selectedAt[key] = new Date().toISOString();
        }
      });
      this._completeConfidenceSelection();
    }

    _completeConfidenceSelection() {
      if (!this.matchState.active || this.roundState.phase !== "risk-selection") return;
      const selection = this.roundState.confidenceSelection;
      if (!selection || selection.locked || selection.choices.p1 === null || (!this.matchState.soloMode && selection.choices.p2 === null)) return;
      selection.locked = true;
      this._clearNetworkTimeoutGrace();
      selection.completedAt = new Date().toISOString();
      selection.elapsedMs = this.timer.isRunning ? this.timer.getElapsedMs() : (selection.durationSec * 1000);
      this.timer.stop();
      if (this.ui && typeof this.ui.onConfidenceSelectionComplete === "function") {
        this.ui.onConfidenceSelectionComplete(this.roundState);
      }
      this._activatePreparedRound();
    }

    _activatePreparedRound() {
      if (!this.matchState.active || !this.roundState.question || this.roundState.evaluated) return;
      this._clearNetworkTimeoutGrace();
      this.roundState.phase = "playing";
      const firstDisplay = this.roundState.roundType === "math" || this.questions.registerUsed(this.roundState.question);
      if (!firstDisplay) {
        // Общий реестр защищает от повторного показа даже при ошибке вызывающей логики.
        this.roundState.phase = "idle";
        if (this.roundState.roundType === "special") {
          this._skipSpecialRound("Этот вопрос уже использовался в текущем матче.");
        } else {
          // Защитно заменяем коллизионный обычный вопрос, не расходуя ещё один раунд.
          const replacement = this.questions.generateQuestion(this.matchState.enabledCategories, this.matchState.difficulty, this.matchState.sequenceVariants);
          if (replacement) this._prepareRound(replacement, "normal", 15, false);
          else this.finishMatch("question-pool-exhausted");
        }
        return;
      }

      this.matchState.totalPlayedRounds += 1;
      this._processAbilityRecharges();
      this._commitAnswerOrRefusalRoundSchedule();
      if (this.roundState.roundType === "special") this.matchState.specialRoundsPlayed += 1;
      const questionForAudio = this.roundState.question || {};
      const isMathForAudio = this.roundState.roundType === "math";
      const difficultyForAudio = isMathForAudio ? (questionForAudio.difficulty || "medium") : (questionForAudio.difficulty || "medium");
      const mechanicForAudio = isMathForAudio ? "math" : (difficultyForAudio === "multiple" || difficultyForAudio === "sequence" ? difficultyForAudio : difficultyForAudio);
      const sceneForAudio = this.roundState.roundType === "special" ? "special" : (isMathForAudio ? "math" : (mechanicForAudio === "multiple" || mechanicForAudio === "sequence" ? mechanicForAudio : "normal"));
      const audioContext = { scene: sceneForAudio, mechanic: mechanicForAudio, category: questionForAudio.categoryId, difficulty: difficultyForAudio };
      if (this.audio && typeof this.audio.setMusicContext === "function") {
        this.audio.setMusicContext(audioContext);
      } else if (this.audio && typeof this.audio.setMusicScene === "function") {
        this.audio.setMusicScene(this.roundState.roundType === "special" ? "special" : (isMathForAudio ? "math" : "normal"), { preserveSfx: true });
      }
      if (this.audio && typeof this.audio.setTimerPressure === "function") this.audio.setTimerPressure(0);
      if (this.ui && typeof this.ui.onRoundStart === "function") {
        this.ui.onRoundStart(this.matchState, this.roundState, this.stats.currentMatch);
      }
      if (this.audio && typeof this.audio.playMechanicIntro === "function") {
        this.audio.playMechanicIntro(Object.assign({}, audioContext, { mechanic: this.roundState.roundType === "special" ? "special" : mechanicForAudio }));
      } else if (this.roundState.roundType === "special" && this.audio && typeof this.audio.playSpecialStart === "function") {
        this.audio.playSpecialStart();
      } else if (this.audio && typeof this.audio.playRoundStart === "function") {
        this.audio.playRoundStart();
      }
      this.controls.setRoundInputActive(true);
      const self = this;
      const timerCallbacks = {
        onTick: function (remainingMs, ratio) {
          if (self.audio && typeof self.audio.setTimerPressure === "function") self.audio.setTimerPressure(1 - ratio);
          if (self.ui && typeof self.ui.onTimerTick === "function") self.ui.onTimerTick(remainingMs, ratio, self.roundState);
        },
        onWarnSecond: function (secLeft) { if (self.audio && self.audio.playTimerWarn) self.audio.playTimerWarn(secLeft); },
        onTimeout: function () { self._scheduleTimeoutWithNetworkGrace(function () { self._handleRoundTimeout(); }); },
        onPauseStateChange: function (isPaused) {
          if (self.ui && typeof self.ui.onPauseStateChange === "function") self.ui.onPauseStateChange(isPaused);
        }
      };
      // В режиме запаса времени у каждого игрока отдельный банк: он начинает
      // расходоваться только после появления активного вопроса.
      if (this.isTimeMode()) {
        this.timer.stop();
        this._startPlayerTimeBankRound();
      } else {
        this.timer.start(this.roundState.durationSec, timerCallbacks);
      }
    }

    _startSpecialRound() {
      return this._queueIncomingRound("special");
    }

    _skipSpecialRound(message, autoContinue) {
      this.matchState.completedNormalRoundsSinceSpecial = 0;
      this.matchState.nextSpecialRoundInterval = this.getNextSpecialRoundInterval();
      this.pendingSpecialQuestion = null;
      if (this.ui && typeof this.ui.onSpecialRoundSkipped === "function") this.ui.onSpecialRoundSkipped(message);
      if (autoContinue !== false && this.matchState.active && this.roundState.roundType === "special" && this.roundState.phase !== "summary") {
        // Не начисляем очки/штраф и не меняем серии: пропуск — не игровой раунд.
        if (this.hasReachedConfiguredRoundLimit()) this.finishMatch("round-limit");
        else this.startNextRound();
      }
    }

    pauseRoundOnFocusLoss() {
      if (this.networkTiming && typeof this.networkTiming.isRemoteClient === "function" && this.networkTiming.isRemoteClient()) return;
      if (this.roundState.phase !== "playing" && this.roundState.phase !== "risk-selection") return;
      if (this.isTimeMode() && this.roundState.phase === "playing") {
        if (this._playerTimePaused || !this._pausePlayerTimeBank()) return;
        this.controls.setRoundInputActive(false);
        if (this.ui && typeof this.ui.onPauseStateChange === "function") this.ui.onPauseStateChange(true);
        return;
      }
      if (this.timer.isPaused) return;
      this.controls.setRoundInputActive(false);
      this.timer.pause();
    }

    pauseRoundManually() {
      if (!this.matchState.active || (this.roundState.phase !== "playing" && this.roundState.phase !== "risk-selection")) return false;
      if (this.isTimeMode() && this.roundState.phase === "playing") {
        if (this._playerTimePaused || !this._pausePlayerTimeBank()) return false;
        this.controls.setRoundInputActive(false);
        if (this.ui && typeof this.ui.onPauseStateChange === "function") this.ui.onPauseStateChange(true);
        return true;
      }
      if (this.timer.isPaused) return false;
      this.controls.setRoundInputActive(false);
      this.timer.pause();
      return true;
    }

    resumeRoundFromPause() {
      if (this.roundState.phase !== "playing" && this.roundState.phase !== "risk-selection") return false;
      if (this.isTimeMode() && this.roundState.phase === "playing") {
        if (!this._playerTimePaused || !this._resumePlayerTimeBank()) return false;
        this.controls.setRoundInputActive(true);
        if (this.ui && typeof this.ui.onPauseStateChange === "function") this.ui.onPauseStateChange(false);
        return true;
      }
      if (!this.timer.isPaused) return false;
      this.timer.resume();
      this.controls.setRoundInputActive(this.roundState.phase === "playing");
      return true;
    }

    handlePlayerInput(playerNum, optionIndex, perfTimestamp) {
      if (!this.matchState.active || this.roundState.phase !== "playing" || this.roundState.evaluated) return;
      if (!this._canAcceptTimerInput(perfTimestamp, playerNum)) return;
      if ((playerNum !== 1 && playerNum !== 2) || !Number.isInteger(optionIndex) || optionIndex < 0 || optionIndex > 3) return;

      const playerRecord = playerNum === 1 ? this.roundState.p1 : this.roundState.p2;
      if (playerRecord.status !== "pending") return false;

      const question = this.roundState.question;
      const abilityState = this.roundState.abilities && this.roundState.abilities.players && this.roundState.abilities.players[playerNum === 1 ? "p1" : "p2"];
      if (abilityState && abilityState.checkArmed) return this._resolveAbilityCheck(playerNum, optionIndex);
      if (question && question.difficulty === "sequence") {
        const selected = Array.isArray(playerRecord.selectedIndices) ? playerRecord.selectedIndices.slice() : [];
        const existingIndex = selected.indexOf(optionIndex);
        if (existingIndex === -1) selected.push(optionIndex);
        else selected.splice(existingIndex, 1);
        // Порядок кликов является ответом: не сортируем массив по индексам карточек.
        playerRecord.selectedIndices = selected;
        playerRecord.lastSelectedIndex = optionIndex;
        playerRecord.selectedIndex = selected.length ? selected[0] : null;
        playerRecord.selectedLabel = selected.map(function (index) { return question.options[index] ? question.options[index].text : ""; }).filter(Boolean).join(" → ");
        playerRecord.noCorrectGuess = false;
        playerRecord.sequenceAccuracy = null;
        playerRecord.sequenceCorrectPositions = null;
        playerRecord.sequenceLength = question.sequenceLength || null;
        if (this.audio && typeof this.audio.playSelect === "function") this.audio.playSelect(playerNum);
        if (this.ui && typeof this.ui.onSequenceSelectionChanged === "function") {
          this.ui.onSequenceSelectionChanged(playerNum, selected.slice(), playerRecord);
        }
        return true;
      }
      if (question && question.difficulty === "multiple") {
        const selected = Array.isArray(playerRecord.selectedIndices) ? playerRecord.selectedIndices.slice() : [];
        const existingIndex = selected.indexOf(optionIndex);
        if (existingIndex === -1) selected.push(optionIndex);
        else selected.splice(existingIndex, 1);
        selected.sort(function (a, b) { return a - b; });
        playerRecord.selectedIndices = selected;
        playerRecord.lastSelectedIndex = optionIndex;
        playerRecord.selectedIndex = selected.length ? selected[0] : null;
        playerRecord.selectedLabel = selected.map(function (index) { return question.options[index] ? question.options[index].text : ""; }).filter(Boolean).join(" · ");
        playerRecord.noCorrectGuess = false;
        if (this.audio && typeof this.audio.playSelect === "function") this.audio.playSelect(playerNum);
        if (this.ui && typeof this.ui.onMultipleSelectionChanged === "function") {
          this.ui.onMultipleSelectionChanged(playerNum, selected.slice(), playerRecord);
        }
        return true;
      }

      const elapsedMs = this._getPlayerResponseElapsedMs(playerNum, perfTimestamp);
      const chosenOption = question.options[optionIndex];
      const isCorrect = optionIndex === question.correctIndex;
      playerRecord.status = "answered";
      playerRecord.selectedIndex = optionIndex;
      playerRecord.selectedLabel = chosenOption ? chosenOption.text : "";
      playerRecord.isCorrect = isCorrect;
      playerRecord.responseTimeMs = elapsedMs;
      const playerKey = playerNum === 1 ? "p1" : "p2";
      if (this.isTimeMode()) this._freezePlayerTimeClock(playerKey, perfTimestamp);
      playerRecord.skipStreakBefore = this.skipStreaks[playerKey] || 0;
      playerRecord.skipStreakAfter = 0;
      playerRecord.skipResetReason = playerRecord.skipStreakBefore > 0 ? "answer" : null;
      this.skipStreaks[playerKey] = 0;
      this.audio.playSelect(playerNum);

      if (this.ui && typeof this.ui.onPlayerLocked === "function") this.ui.onPlayerLocked(playerNum, optionIndex, elapsedMs);
      // Один ответ фиксируется, но общий таймер продолжает идти для второго игрока.
      if (this.roundState.p1.status !== "pending" && this.roundState.p2.status !== "pending") this._finalizeRound();
      return true;
    }

    handlePlayerMathDigit(playerNum, digit, perfTimestamp) {
      if (!this.matchState.active || this.roundState.roundType !== "math" || this.roundState.phase !== "playing" ||
          this.roundState.evaluated || (playerNum !== 1 && playerNum !== 2) || !/^\d$/.test(String(digit)) ||
          !this._canAcceptTimerInput(perfTimestamp, playerNum)) return false;
      const key = playerNum === 1 ? "p1" : "p2";
      const record = this.roundState[key];
      if (!record || record.status !== "pending") return false;
      const draft = String(record.mathDraft || "");
      if (draft.length >= 4) return false;
      record.mathDraft = draft + String(digit);
      if (this.audio && typeof this.audio.playMathDigit === "function") this.audio.playMathDigit(digit, playerNum);
      if (this.ui && typeof this.ui.onMathDraftChanged === "function") this.ui.onMathDraftChanged(playerNum, record.mathDraft, record);
      return true;
    }

    handlePlayerMathClear(playerNum) {
      if (!this.matchState.active || this.roundState.roundType !== "math" || this.roundState.phase !== "playing" ||
          this.roundState.evaluated || (playerNum !== 1 && playerNum !== 2)) return false;
      const record = this.roundState[playerNum === 1 ? "p1" : "p2"];
      if (!record || record.status !== "pending") return false;
      record.mathDraft = "";
      if (this.audio && typeof this.audio.playMechanicCue === "function") this.audio.playMechanicCue("math", playerNum);
      if (this.ui && typeof this.ui.onMathDraftChanged === "function") this.ui.onMathDraftChanged(playerNum, "", record);
      return true;
    }

    handlePlayerMathBackspace(playerNum) {
      if (!this.matchState.active || this.roundState.roundType !== "math" || this.roundState.phase !== "playing" ||
          this.roundState.evaluated || (playerNum !== 1 && playerNum !== 2)) return false;
      const record = this.roundState[playerNum === 1 ? "p1" : "p2"];
      if (!record || record.status !== "pending") return false;
      const draft = String(record.mathDraft || "");
      if (!draft.length) return false;
      record.mathDraft = draft.slice(0, -1);
      if (this.audio && typeof this.audio.playMechanicCue === "function") this.audio.playMechanicCue("math", playerNum);
      if (this.ui && typeof this.ui.onMathDraftChanged === "function") {
        this.ui.onMathDraftChanged(playerNum, record.mathDraft, record);
      }
      return true;
    }

    handlePlayerMathConfirm(playerNum, perfTimestamp, submittedAnswer) {
      if (!this.matchState.active || this.roundState.roundType !== "math" || this.roundState.phase !== "playing" ||
          this.roundState.evaluated || (playerNum !== 1 && playerNum !== 2) || !this._canAcceptTimerInput(perfTimestamp, playerNum)) return false;
      const key = playerNum === 1 ? "p1" : "p2";
      const record = this.roundState[key];
      if (!record || record.status !== "pending") return false;
      const raw = submittedAnswer === undefined ? record.mathDraft : String(submittedAnswer);
      const evaluation = global.GeoMathQuestions.evaluate(this.roundState.question, raw);
      if (!evaluation.valid || String(raw).length > 4) return false;
      const abilityState = this.roundState.abilities && this.roundState.abilities.players && this.roundState.abilities.players[key];
      if (abilityState && abilityState.checkArmed) return this._resolveAbilityCheck(playerNum, null, raw);
      const elapsedMs = this._getPlayerResponseElapsedMs(playerNum, perfTimestamp);
      record.mathDraft = String(raw);
      record.mathAnswer = evaluation.value;
      record.mathDistance = evaluation.distance;
      record.status = "answered";
      record.selectedLabel = String(evaluation.value);
      record.isCorrect = evaluation.isCorrect;
      record.responseTimeMs = elapsedMs;
      record.selectedIndex = null;
      if (this.isTimeMode()) this._freezePlayerTimeClock(key, perfTimestamp);
      const before = Math.max(0, Number(this.skipStreaks[key]) || 0);
      record.skipStreakBefore = before;
      record.skipStreakAfter = 0;
      record.skipResetReason = before > 0 ? "answer" : null;
      this.skipStreaks[key] = 0;
      if (this.audio && typeof this.audio.playSelect === "function") this.audio.playSelect(playerNum);
      if (this.ui && typeof this.ui.onMathAnswerLocked === "function") this.ui.onMathAnswerLocked(playerNum, record);
      else if (this.ui && typeof this.ui.onPlayerLocked === "function") this.ui.onPlayerLocked(playerNum, null, elapsedMs);
      if (this.roundState.p1.status !== "pending" && this.roundState.p2.status !== "pending") this._finalizeRound();
      return true;
    }

    _lockMultipleAnswer(playerNum, perfTimestamp, chooseNone) {
      if (!this.matchState.active || this.roundState.phase !== "playing" || this.roundState.evaluated ||
          !this.roundState.question || this.roundState.question.difficulty !== "multiple") return false;
      if (!this._canAcceptTimerInput(perfTimestamp, playerNum) || (playerNum !== 1 && playerNum !== 2)) return false;
      const key = playerNum === 1 ? "p1" : "p2";
      const record = this.roundState[key];
      if (!record || record.status !== "pending") return false;
      let selected = Array.isArray(record.selectedIndices) ? record.selectedIndices.slice() : [];
      if (chooseNone) selected = [];
      else if (!selected.length) return false;
      selected = Array.from(new Set(selected.filter(function (index) { return Number.isInteger(index) && index >= 0 && index < 4; }))).sort(function (a, b) { return a - b; });
      const question = this.roundState.question;
      const correct = new Set(Array.isArray(question.correctIndices) ? question.correctIndices : []);
      const selectedSet = new Set(selected);
      let classifiedCorrect = 0;
      let selectedCorrect = 0;
      let selectedWrong = 0;
      for (let i = 0; i < 4; i++) {
        const chosen = selectedSet.has(i);
        const isCorrectOption = correct.has(i);
        if (chosen && isCorrectOption) selectedCorrect += 1;
        if (chosen && !isCorrectOption) selectedWrong += 1;
        if (chosen === isCorrectOption) classifiedCorrect += 1;
      }
      const accuracy = classifiedCorrect / 4;
      const netCorrect = selectedCorrect - selectedWrong;
      const isExact = selectedCorrect === correct.size && selectedWrong === 0;
      record.status = "answered";
      record.selectedIndices = selected;
      record.selectedIndex = selected.length ? selected[0] : null;
      record.noCorrectGuess = Boolean(chooseNone);
      record.selectedLabel = chooseNone ? "Правильных ответов нет" : selected.map(function (index) { return question.options[index] ? question.options[index].text : ""; }).filter(Boolean).join(" · ");
      record.isCorrect = isExact;
      record.multipleAccuracy = accuracy;
      record.multipleCorrectCount = correct.size;
      record.multipleClassifiedCorrect = classifiedCorrect;
      record.multipleSelectedCorrect = selectedCorrect;
      record.multipleSelectedWrong = selectedWrong;
      record.multipleNetCorrect = netCorrect;
      record.responseTimeMs = this._getPlayerResponseElapsedMs(playerNum, perfTimestamp);
      if (this.isTimeMode()) this._freezePlayerTimeClock(key, perfTimestamp);
      const before = Math.max(0, Number(this.skipStreaks[key]) || 0);
      record.skipStreakBefore = before;
      record.skipStreakAfter = 0;
      record.skipResetReason = before > 0 ? "answer" : null;
      this.skipStreaks[key] = 0;
      if (this.audio && typeof this.audio.playSelect === "function") this.audio.playSelect(playerNum);
      if (this.ui && typeof this.ui.onMultipleAnswerLocked === "function") this.ui.onMultipleAnswerLocked(playerNum, record);
      else if (this.ui && typeof this.ui.onPlayerLocked === "function") this.ui.onPlayerLocked(playerNum, record.selectedIndex, record.responseTimeMs);
      if (this.roundState.p1.status !== "pending" && this.roundState.p2.status !== "pending") this._finalizeRound();
      return true;
    }

    _lockSequenceAnswer(playerNum, perfTimestamp) {
      if (!this.matchState.active || this.roundState.phase !== "playing" || this.roundState.evaluated ||
          !this.roundState.question || this.roundState.question.difficulty !== "sequence") return false;
      if (!this._canAcceptTimerInput(perfTimestamp, playerNum) || (playerNum !== 1 && playerNum !== 2)) return false;
      const key = playerNum === 1 ? "p1" : "p2";
      const record = this.roundState[key];
      if (!record || record.status !== "pending") return false;
      const selected = Array.isArray(record.selectedIndices) ? record.selectedIndices.slice() : [];
      if (!selected.length) return false;
      const expected = Array.isArray(this.roundState.question.correctSequenceIndices)
        ? this.roundState.question.correctSequenceIndices : [];
      let correctPositions = 0;
      for (let i = 0; i < expected.length; i++) if (selected[i] === expected[i]) correctPositions += 1;
      const exact = selected.length === expected.length && correctPositions === expected.length;
      record.status = "answered";
      record.selectedIndices = selected;
      record.selectedIndex = selected.length ? selected[0] : null;
      record.selectedLabel = selected.map((index) => this.roundState.question.options[index] ? this.roundState.question.options[index].text : "").filter(Boolean).join(" → ");
      record.isCorrect = exact;
      record.sequenceCorrectPositions = correctPositions;
      record.sequenceLength = expected.length;
      record.sequenceAccuracy = correctPositions / Math.max(expected.length, selected.length);
      record.responseTimeMs = this._getPlayerResponseElapsedMs(playerNum, perfTimestamp);
      if (this.isTimeMode()) this._freezePlayerTimeClock(key, perfTimestamp);
      record.noCorrectGuess = false;
      const before = Math.max(0, Number(this.skipStreaks[key]) || 0);
      record.skipStreakBefore = before;
      record.skipStreakAfter = 0;
      record.skipResetReason = before > 0 ? "answer" : null;
      this.skipStreaks[key] = 0;
      if (this.audio && typeof this.audio.playSelect === "function") this.audio.playSelect(playerNum);
      if (this.ui && typeof this.ui.onSequenceAnswerLocked === "function") this.ui.onSequenceAnswerLocked(playerNum, record);
      else if (this.ui && typeof this.ui.onPlayerLocked === "function") this.ui.onPlayerLocked(playerNum, record.selectedIndex, record.responseTimeMs);
      if (this.roundState.p1.status !== "pending" && this.roundState.p2.status !== "pending") this._finalizeRound();
      return true;
    }

    handlePlayerSequenceReset(playerNum, perfTimestamp) {
      if (!this.matchState.active || this.roundState.phase !== "playing" || this.roundState.evaluated ||
          !this.roundState.question || this.roundState.question.difficulty !== "sequence" ||
          (playerNum !== 1 && playerNum !== 2) || !this._canAcceptTimerInput(perfTimestamp, playerNum)) return false;
      const record = this.roundState[playerNum === 1 ? "p1" : "p2"];
      if (!record || record.status !== "pending") return false;
      record.selectedIndices = [];
      record.selectedIndex = null;
      record.selectedLabel = "Нет ответа";
      record.sequenceAccuracy = null;
      record.sequenceCorrectPositions = null;
      record.sequenceLength = this.roundState.question.sequenceLength || null;
      record.noCorrectGuess = false;
      if (this.ui && typeof this.ui.onSequenceSelectionChanged === "function") this.ui.onSequenceSelectionChanged(playerNum, [], record);
      return true;
    }

    handlePlayerMultipleSubmit(playerNum, perfTimestamp) {
      if (this.roundState.question && this.roundState.question.difficulty === "sequence") return this._lockSequenceAnswer(playerNum, perfTimestamp);
      return this._lockMultipleAnswer(playerNum, perfTimestamp, false);
    }

    handlePlayerMultipleNone(playerNum, perfTimestamp) {
      if (this.roundState.question && this.roundState.question.difficulty === "sequence") return this.handlePlayerSequenceReset(playerNum, perfTimestamp);
      return this._lockMultipleAnswer(playerNum, perfTimestamp, true);
    }

    getPlayerSkipPenalty(playerNum) {
      const playerKey = playerNum === 1 ? "p1" : "p2";
      const input = this.roundState[playerKey];
      if (!this.matchState.answerOrRefusalEnabled ||
          (this.roundState && this.roundState.answerOrRefusalAvailable === false) ||
          !input || input.status !== "pending") return null;
      if (this.roundState.roundType === "special") return -3;
      const confidence = this.roundState.confidenceSelection;
      if (confidence && confidence.enabled && confidence.choices[playerKey] === "confident") return -1;
      return (this.skipStreaks[playerKey] || 0) === 0 ? 0 : -0.5;
    }

    handlePlayerSkip(playerNum, perfTimestamp) {
      if (!this.matchState.active || !this.matchState.answerOrRefusalEnabled ||
          this.roundState.answerOrRefusalAvailable === false ||
          this.roundState.phase !== "playing" || this.roundState.evaluated) return false;
      if (!this._canAcceptTimerInput(perfTimestamp, playerNum)) return false;
      if (playerNum !== 1 && playerNum !== 2) return false;
      const playerKey = playerNum === 1 ? "p1" : "p2";
      const playerRecord = this.roundState[playerKey];
      if (!playerRecord || playerRecord.status !== "pending") return false;

      const elapsedMs = this._getPlayerResponseElapsedMs(playerNum, perfTimestamp);
      if (this.isTimeMode()) this._freezePlayerTimeClock(playerKey, perfTimestamp);
      const before = Math.max(0, Number(this.skipStreaks[playerKey]) || 0);
      const penalty = this.getPlayerSkipPenalty(playerNum);
      const confidence = this.roundState.confidenceSelection;
      const confident = this.roundState.roundType !== "special" && confidence && confidence.enabled && confidence.choices[playerKey] === "confident";
      const penaltyType = this.roundState.roundType === "special" ? "special" : confident ? "confident" : before === 0 ? "free" : "repeat";

      playerRecord.status = "skipped";
      playerRecord.selectedIndex = null;
      if (this.roundState.question && this.roundState.question.difficulty === "sequence") playerRecord.selectedIndices = [];
      if (this.roundState.roundType === "math") playerRecord.mathDraft = "";
      playerRecord.selectedLabel = "Отказ от ответа";
      playerRecord.isCorrect = false;
      playerRecord.responseTimeMs = null;
      playerRecord.skipTimeMs = elapsedMs;
      playerRecord.skipPenalty = penalty;
      playerRecord.skipPenaltyType = penaltyType;
      playerRecord.skipStreakBefore = before;
      playerRecord.skipStreakAfter = before + 1;
      playerRecord.skipResetReason = null;
      playerRecord.skipSelectedAt = new Date().toISOString();
      playerRecord.skipFreeAllowanceConsumed = before === 0;
      this.skipStreaks[playerKey] = before + 1;
      if (this.audio && typeof this.audio.playSkip === "function") this.audio.playSkip(playerNum);

      if (this.ui && typeof this.ui.onPlayerSkipped === "function") {
        this.ui.onPlayerSkipped(playerNum, elapsedMs, playerRecord, penalty);
      }
      if (this.roundState.p1.status !== "pending" && this.roundState.p2.status !== "pending") this._finalizeRound();
      return true;
    }

    _handleRoundTimeout() {
      if (!this.matchState.active || this.roundState.phase !== "playing" || this.roundState.evaluated) return;
      this.controls.setRoundInputActive(false);
      [this.roundState.p1, this.roundState.p2].forEach(function (player) {
        if (player.status === "pending") {
          player.status = "timeout";
          player.selectedLabel = "Время вышло (нет ответа)";
          player.isCorrect = false;
          player.responseTimeMs = null;
          const playerKey = player === this.roundState.p1 ? "p1" : "p2";
          player.skipStreakBefore = Math.max(0, Number(this.skipStreaks[playerKey]) || 0);
          player.skipStreakAfter = 0;
          player.skipResetReason = player.skipStreakBefore > 0 ? "timeout" : null;
          this.skipStreaks[playerKey] = 0;
        }
      }, this);
      this._finalizeRound();
    }

    _createHistoryEntry(evalResult) {
      const q = this.roundState.question;
      const isSpecial = this.roundState.roundType === "special";
      const p1Input = this.roundState.p1;
      const p2Input = this.roundState.p2;
      const isMultipleQuestion = q.difficulty === "multiple";
      const isSequenceQuestion = q.difficulty === "sequence";
      const isMathQuestion = this.roundState.roundType === "math";
      const isIndividualQuestion = isMultipleQuestion || isSequenceQuestion || isMathQuestion;
      // Все типы теперь имеют общий таймер; для индивидуальных сложностей
      // сравнивается время двух ответов даже при частичном результате.
      const p1Answered = p1Input.status === "answered" && Number.isFinite(p1Input.responseTimeMs);
      const p2Answered = p2Input.status === "answered" && Number.isFinite(p2Input.responseTimeMs);
      const p1MultipleAccuracy = typeof p1Input.multipleAccuracy === "number" && Number.isFinite(p1Input.multipleAccuracy) ? p1Input.multipleAccuracy : (p1Input.isCorrect ? 1 : 0);
      const p2MultipleAccuracy = typeof p2Input.multipleAccuracy === "number" && Number.isFinite(p2Input.multipleAccuracy) ? p2Input.multipleAccuracy : (p2Input.isCorrect ? 1 : 0);
      const p1NetCorrect = typeof p1Input.multipleNetCorrect === "number" && Number.isFinite(p1Input.multipleNetCorrect) ? p1Input.multipleNetCorrect : null;
      const p2NetCorrect = typeof p2Input.multipleNetCorrect === "number" && Number.isFinite(p2Input.multipleNetCorrect) ? p2Input.multipleNetCorrect : null;
      const p1Correct = p1Answered && (isMultipleQuestion ? p1Input.isCorrect === true : p1Input.isCorrect === true);
      const p2Correct = p2Answered && (isMultipleQuestion ? p2Input.isCorrect === true : p2Input.isCorrect === true);
      const speedComparable = isMathQuestion
        ? Boolean(evalResult && evalResult.speedCompared)
        : isIndividualQuestion ? p1Answered && p2Answered : p1Correct && p2Correct;
      const abilityPriority = this.roundState.abilities && this.roundState.abilities.priorityPlayer;
      const p1EffectiveTime = p1Answered ? Math.max(0, Number(p1Input.responseTimeMs) - (abilityPriority === "p1" ? 1000 : 0)) : null;
      const p2EffectiveTime = p2Answered ? Math.max(0, Number(p2Input.responseTimeMs) - (abilityPriority === "p2" ? 1000 : 0)) : null;
      const timeDiff = isMathQuestion
        ? (speedComparable && Number.isFinite(evalResult.timeDiffMs) ? evalResult.timeDiffMs : null)
        : speedComparable ? Math.abs(p1EffectiveTime - p2EffectiveTime) : null;
      const threshold = Number.isFinite(Number(this.roundState.simultaneousThresholdMs))
        ? Number(this.roundState.simultaneousThresholdMs) : global.GeoScoring.SIMULTANEOUS_THRESHOLD_MS;
      const simultaneous = isMathQuestion
        ? Boolean(speedComparable && evalResult && evalResult.simultaneous)
        : timeDiff !== null && timeDiff <= threshold;
      const fasterPlayer = isMathQuestion
        ? (speedComparable && evalResult && (evalResult.fasterPlayer === "p1" || evalResult.fasterPlayer === "p2") ? evalResult.fasterPlayer : null)
        : speedComparable && !simultaneous
          ? (p1EffectiveTime < p2EffectiveTime ? "p1" : "p2")
          : null;
      function answerRecord(input) {
        return {
          status: input.status,
          selectedIndex: input.selectedIndex,
          selectedIndices: Array.isArray(input.selectedIndices) ? input.selectedIndices.slice() : [],
          selectedAnswer: input.selectedLabel,
          isCorrect: Boolean(input.isCorrect),
          multipleAccuracy: typeof input.multipleAccuracy === "number" && Number.isFinite(input.multipleAccuracy) ? input.multipleAccuracy : null,
          multipleCorrectCount: typeof input.multipleCorrectCount === "number" && Number.isFinite(input.multipleCorrectCount) ? input.multipleCorrectCount : null,
          multipleClassifiedCorrect: typeof input.multipleClassifiedCorrect === "number" && Number.isFinite(input.multipleClassifiedCorrect) ? input.multipleClassifiedCorrect : null,
          multipleSelectedCorrect: typeof input.multipleSelectedCorrect === "number" && Number.isFinite(input.multipleSelectedCorrect) ? input.multipleSelectedCorrect : null,
          multipleSelectedWrong: typeof input.multipleSelectedWrong === "number" && Number.isFinite(input.multipleSelectedWrong) ? input.multipleSelectedWrong : null,
          multipleNetCorrect: typeof input.multipleNetCorrect === "number" && Number.isFinite(input.multipleNetCorrect) ? input.multipleNetCorrect : null,
          sequenceAccuracy: typeof input.sequenceAccuracy === "number" && Number.isFinite(input.sequenceAccuracy) ? input.sequenceAccuracy : null,
          sequenceCorrectPositions: typeof input.sequenceCorrectPositions === "number" && Number.isFinite(input.sequenceCorrectPositions) ? input.sequenceCorrectPositions : null,
          sequenceLength: typeof input.sequenceLength === "number" && Number.isFinite(input.sequenceLength) ? input.sequenceLength : null,
          mathAnswer: typeof input.mathAnswer === "number" && Number.isFinite(input.mathAnswer) ? input.mathAnswer : null,
          mathDistance: typeof input.mathDistance === "number" && Number.isFinite(input.mathDistance) ? input.mathDistance : null,
          noCorrectGuess: Boolean(input.noCorrectGuess),
          responseTimeMs: input.responseTimeMs,
          skipTimeMs: Number.isFinite(input.skipTimeMs) ? input.skipTimeMs : null,
          skipPenalty: Number.isFinite(input.skipPenalty) ? input.skipPenalty : 0,
          skipPenaltyType: input.skipPenaltyType || null,
          skipStreakBefore: Number.isFinite(input.skipStreakBefore) ? input.skipStreakBefore : 0,
          skipStreakAfter: Number.isFinite(input.skipStreakAfter) ? input.skipStreakAfter : 0,
          skipResetReason: input.skipResetReason || null,
          skipSelectedAt: input.skipSelectedAt || null,
          skipFreeAllowanceConsumed: Boolean(input.skipFreeAllowanceConsumed),
          wrongAnswerStreakBefore: Number.isFinite(input.wrongAnswerStreakBefore) ? input.wrongAnswerStreakBefore : null,
          wrongAnswerStreakAfter: Number.isFinite(input.wrongAnswerStreakAfter) ? input.wrongAnswerStreakAfter : null
        };
      }
      function streakRecord(key) {
        if (isSpecial) return null;
        const before = evalResult.previousStreaks[key];
        const after = evalResult.streaks[key];
        const bonus = key === "p1" ? evalResult.p1StreakBonus : evalResult.p2StreakBonus;
        const compensated = key === "p1" ? evalResult.p1CompensatedPenalty : evalResult.p2CompensatedPenalty;
        return {
          before: before,
          after: after,
          bonus: bonus,
          reached: before < 3 && after >= 3,
          broken: key === "p1" ? Boolean(evalResult.p1StreakBroken) : Boolean(evalResult.p2StreakBroken),
          compensated: Boolean(compensated),
          compensationPoints: compensated ? 0.5 : 0
        };
      }
      const p1Delta = evalResult.p1Delta;
      const p2Delta = evalResult.p2Delta;
      const scoreAfter1 = this.stats.currentMatch.p1.score;
      const scoreAfter2 = this.stats.currentMatch.p2.score;
      let specialOutcome = null;
      if (isSpecial) {
        if (isMultipleQuestion || isSequenceQuestion) {
          // Эти типы контрольных вопросов учитывают индивидуальные результаты.
          specialOutcome = isSequenceQuestion ? "sequence_individual" : "multiple_individual";
        } else if (p1Correct && !p2Correct) specialOutcome = "p1_solo";
        else if (!p1Correct && p2Correct) specialOutcome = "p2_solo";
        else if (p1Correct && p2Correct && simultaneous) specialOutcome = "simultaneous";
        else if (p1Correct && p2Correct) specialOutcome = "both_correct";
        else specialOutcome = "no_correct";
      }
      const category = global.QuestionCategoryRegistry && global.QuestionCategoryRegistry.get(q.categoryId);
      const rightOption = q.correctOption || q.options[q.correctIndex];
      const multipleCorrectAnswers = q.difficulty === "multiple"
        ? (Array.isArray(q.correctIndices) ? q.correctIndices.map(function (index) { return q.options[index] ? q.options[index].text : ""; }).filter(Boolean) : [])
        : null;
      const sequenceCorrectAnswers = isSequenceQuestion
        ? (Array.isArray(q.correctSequenceIndices) ? q.correctSequenceIndices.map(function (index) { return q.options[index] ? q.options[index].text : ""; }).filter(Boolean) : [])
        : null;
      return {
        roundId: this.matchState.matchId + "_round_" + this.matchState.totalPlayedRounds,
        roundNumber: this.matchState.totalPlayedRounds,
        normalRoundNumber: isSpecial ? null : this.matchState.currentRoundNumber,
        questionId: q.id,
        roundType: this.roundState.roundType,
        durationMode: this.matchState.durationMode,
        targetScore: this.isScoreMode() ? this.matchState.targetScore : null,
        isScoreOvertimeRound: Boolean(this.roundState.isScoreOvertimeRound),
        scoreOvertimeStarted: Boolean(this.roundState.scoreOvertimeStarted),
        scoreTargetCheck: this.roundState.scoreMatchCheck ? Object.assign({}, this.roundState.scoreMatchCheck) : null,
        riskOpportunity: !isSpecial && this.matchState.riskEnabled && this.roundState.confidenceSelection && this.roundState.confidenceSelection.schedule
          ? Object.assign({}, this.roundState.confidenceSelection.schedule) : null,
        hiddenPrediction: evalResult.hiddenPrediction ? JSON.parse(JSON.stringify(evalResult.hiddenPrediction)) : null,
        p1PredictionDelta: Number(evalResult.p1PredictionDelta) || 0,
        p2PredictionDelta: Number(evalResult.p2PredictionDelta) || 0,
        topicSelection: this.roundState.topicSelectionResult ? Object.assign({}, this.roundState.topicSelectionResult) : null,
        answerOrRefusalOpportunity: {
          enabled: Boolean(this.matchState.answerOrRefusalEnabled),
          available: Boolean(this.roundState.answerOrRefusalAvailable),
          frequencyMode: this.matchState.answerOrRefusalFrequencyMode,
          interval: this.roundState.answerOrRefusalInterval
        },
        durationSec: this.roundState.durationSec,
        categoryId: isMathQuestion ? null : q.categoryId,
        categoryName: isMathQuestion ? null : (q.categoryName || (category && category.name) || q.categoryId),
        difficulty: isMathQuestion ? null : q.difficulty,
        questionText: q.question,
        options: q.options.map(function (option) { return option ? String(option.text || "") : ""; }),
        correctAnswer: isMathQuestion ? String(q.correctValue)
          : q.difficulty === "multiple"
            ? (multipleCorrectAnswers.length ? multipleCorrectAnswers.join(" · ") : "Правильных ответов нет")
            : isSequenceQuestion ? sequenceCorrectAnswers.join(" → ")
              : (rightOption ? rightOption.text : (q.options[q.correctIndex] ? q.options[q.correctIndex].text : "")),
        correctAnswers: multipleCorrectAnswers,
        correctSequenceAnswers: sequenceCorrectAnswers,
        mathType: isMathQuestion ? q.mathType : null,
        mathDifficulty: isMathQuestion ? q.mathDifficulty : null,
        mathCorrectValue: isMathQuestion ? q.correctValue : null,
        mathOperationCount: isMathQuestion ? q.mathOperationCount : null,
        mathWinner: isMathQuestion ? evalResult.mathWinner : null,
        sequenceLength: isSequenceQuestion ? sequenceCorrectAnswers.length : null,
        multipleCorrectCount: q.difficulty === "multiple" ? multipleCorrectAnswers.length : null,
        p1: answerRecord(p1Input),
        p2: answerRecord(p2Input),
        p1Delta: p1Delta,
        p2Delta: p2Delta,
        p1BaseDelta: isSpecial ? 0 : (Number.isFinite(evalResult.p1BaseDelta) ? evalResult.p1BaseDelta : p1Delta - evalResult.p1StreakBonus),
        p2BaseDelta: isSpecial ? 0 : (Number.isFinite(evalResult.p2BaseDelta) ? evalResult.p2BaseDelta : p2Delta - evalResult.p2StreakBonus),
        p1PreRiskDelta: isSpecial ? 0 : (Number.isFinite(evalResult.p1PreRiskDelta) ? evalResult.p1PreRiskDelta : p1Delta),
        p2PreRiskDelta: isSpecial ? 0 : (Number.isFinite(evalResult.p2PreRiskDelta) ? evalResult.p2PreRiskDelta : p2Delta),
        p1ConfidenceDelta: isSpecial ? 0 : (Number.isFinite(evalResult.p1ConfidenceDelta) ? evalResult.p1ConfidenceDelta : 0),
        p2ConfidenceDelta: isSpecial ? 0 : (Number.isFinite(evalResult.p2ConfidenceDelta) ? evalResult.p2ConfidenceDelta : 0),
        p1Confidence: isSpecial || !evalResult.confidence || !evalResult.confidence.enabled ? null : Object.assign({}, evalResult.confidence.p1),
        p2Confidence: isSpecial || !evalResult.confidence || !evalResult.confidence.enabled ? null : Object.assign({}, evalResult.confidence.p2),
        p1StreakBonus: isSpecial ? 0 : evalResult.p1StreakBonus,
        p2StreakBonus: isSpecial ? 0 : evalResult.p2StreakBonus,
        p1Streak: streakRecord("p1"),
        p2Streak: streakRecord("p2"),
        p1CompensatedPenalty: !isSpecial && Boolean(evalResult.p1CompensatedPenalty),
        p2CompensatedPenalty: !isSpecial && Boolean(evalResult.p2CompensatedPenalty),
        p1CompensationPoints: !isSpecial && evalResult.p1CompensatedPenalty ? 0.5 : 0,
        p2CompensationPoints: !isSpecial && evalResult.p2CompensatedPenalty ? 0.5 : 0,
        situationCode: evalResult.situationCode,
        explanation: evalResult.explanation,
        responseTimeDifferenceMs: timeDiff,
        speedCompared: speedComparable,
        roundOutcome: isMathQuestion ? evalResult.roundOutcome : null,
        simultaneous: simultaneous,
        fasterPlayer: fasterPlayer,
        specialOutcome: specialOutcome,
        p1ScoreBefore: scoreAfter1 - p1Delta,
        p2ScoreBefore: scoreAfter2 - p2Delta,
        p1ScoreAfter: scoreAfter1,
        p2ScoreAfter: scoreAfter2,
        recordedAt: new Date().toISOString()
      };
    }

    _getActualHiddenPredictionOutcome(playerRecord, difficulty) {
      if (!playerRecord) return "timeout";
      if (playerRecord.status === "skipped") return "refuse";
      if (playerRecord.status === "timeout" || playerRecord.status === "interrupted") return "timeout";
      if (playerRecord.status !== "answered") return "timeout";
      if (playerRecord.isCorrect === true) return "correct";
      if (difficulty === "multiple") {
        return Number(playerRecord.multipleSelectedCorrect) > 0 ? "partial" : "wrong";
      }
      if (difficulty === "sequence") {
        return Number(playerRecord.sequenceCorrectPositions) > 0 ? "partial" : "wrong";
      }
      return "wrong";
    }

    _applyHiddenPredictionResult(evalResult) {
      const selection = this.roundState.hiddenPrediction;
      if (!selection || !selection.enabled || !selection.locked) return;
      const difficulty = this.roundState.question && this.roundState.question.difficulty;
      const actual = {
        p1: this._getActualHiddenPredictionOutcome(this.roundState.p1, difficulty),
        p2: this._getActualHiddenPredictionOutcome(this.roundState.p2, difficulty)
      };
      const predictionDelta = { p1: 0, p2: 0 };
      const details = {};
      (this.matchState.soloMode ? ["p1"] : ["p1", "p2"]).forEach((predictorKey) => {
        const predictedTargetKey = this.matchState.soloMode ? "p1" : (predictorKey === "p1" ? "p2" : "p1");
        const predicted = selection.choices && selection.choices[predictorKey];
        if (!predicted) return;
        const matched = predicted === actual[predictedTargetKey];
        predictionDelta[predictorKey] = matched ? 1 : -1;
        details[predictorKey] = {
          predicted: predicted,
          targetPlayer: predictedTargetKey,
          actual: actual[predictedTargetKey],
          matched: matched,
          delta: predictionDelta[predictorKey]
        };
      });
      evalResult.p1PredictionDelta = predictionDelta.p1;
      evalResult.p2PredictionDelta = predictionDelta.p2;
      evalResult.p1Delta = Number(evalResult.p1Delta) + predictionDelta.p1;
      evalResult.p2Delta = Number(evalResult.p2Delta) + predictionDelta.p2;
      evalResult.hiddenPrediction = {
        enabled: true,
        choices: Object.assign({}, selection.choices),
        actual: actual,
        details: details,
        deltas: predictionDelta
      };
    }

    _applySoloEvaluationPresentation(evalResult) {
      if (!this.matchState.soloMode || !evalResult || !this.roundState || !this.roundState.p1) return;
      const answer = this.roundState.p1;
      const delta = Number(evalResult.p1Delta) || 0;
      const resultText = global.GeoScoring.formatScore(delta, true);
      let outcome = "Раунд завершён без зачтённого действия.";
      if (answer.status === "skipped") {
        outcome = "Вы отказались от ответа.";
      } else if (answer.status === "timeout") {
        outcome = "Время ответа истекло.";
      } else if (answer.status === "interrupted") {
        outcome = "Раунд прерван завершением личного запаса времени. Ответ не засчитан.";
      } else if (answer.status === "answered") {
        if (answer.isCorrect === true) {
          outcome = "Вы ответили правильно.";
        } else if (typeof answer.sequenceAccuracy === "number" && Number.isFinite(answer.sequenceAccuracy)) {
          outcome = "Верно указано позиций последовательности: " + (Number(answer.sequenceCorrectPositions) || 0) + " из " + (Number(answer.sequenceLength) || 0) + ".";
        } else if (typeof answer.multipleNetCorrect === "number" && Number.isFinite(answer.multipleNetCorrect)) {
          outcome = "Результат множественного выбора: " + global.GeoScoring.formatScore(answer.multipleNetCorrect, true) + " зачтённых ответов.";
        } else {
          outcome = "Вы ответили неправильно.";
        }
      }
      const notes = [outcome, "Итог раунда: " + resultText + " очков."];
      const confidence = evalResult.confidence && evalResult.confidence.p1;
      if (confidence && confidence.enabled) {
        notes.push("Право на риск: " + (confidence.choice === "confident" ? "уверенный" : "осторожный") + " выбор.");
      }
      if (Number(evalResult.p1StreakBonus) > 0) {
        notes.push("Бонус серии побед: +" + global.GeoScoring.formatScore(evalResult.p1StreakBonus) + ".");
      }
      if (Number(evalResult.p1PredictionDelta) !== 0 && Number.isFinite(Number(evalResult.p1PredictionDelta))) {
        notes.push("Скрытый прогноз: " + global.GeoScoring.formatScore(evalResult.p1PredictionDelta, true) + " очко.");
      }
      if (evalResult.p1Shielded) notes.push("Щит защитил результат от штрафа.");
      evalResult.explanation = notes.join(" ");
    }

    _finalizeRound() {
      if (this.roundState.evaluated) return;
      this._clearNetworkTimeoutGrace();
      this.roundState.evaluated = true;
      this.roundState.phase = "resolving";
      this.controls.setRoundInputActive(false);
      this.timer.stop();
      if (this.isTimeMode()) {
        // Если раунд завершился ответами до обработки сетевого grace-окна,
        // отложенное истечение отменяется и следующий вопрос начинает новый цикл.
        if (!this.matchState.pendingMatchEnd || this.matchState.pendingMatchEnd.reason !== "time-limit") {
          this._playerTimeMatchDeadlinePerf = null;
          this._playerTimeExpiryGraceScheduled = false;
        }
        this._stopAllPlayerTimeClocks();
      }
      if (this.audio && typeof this.audio.setTimerPressure === "function") this.audio.setTimerPressure(0);
      if (this.audio && typeof this.audio.stopTimerCues === "function") this.audio.stopTimerCues();

      let evalResult;
      const abilityPriority = this.roundState.abilities && this.roundState.abilities.priorityPlayer;
      const originalAbilityPriorityTime = abilityPriority && this.roundState[abilityPriority] ? this.roundState[abilityPriority].responseTimeMs : null;
      if (abilityPriority && this.roundState[abilityPriority] && this.roundState[abilityPriority].status === "answered" && Number.isFinite(Number(originalAbilityPriorityTime))) {
        this.roundState[abilityPriority].responseTimeMs = Math.max(0, Number(originalAbilityPriorityTime) - 1000);
      }
      const onlineThreshold = this.networkTiming && typeof this.networkTiming.getThresholdMs === "function"
        ? this.networkTiming.getThresholdMs() : undefined;
      const simultaneousThreshold = Number.isFinite(Number(onlineThreshold))
        ? Math.max(global.GeoScoring.SIMULTANEOUS_THRESHOLD_MS, Number(onlineThreshold))
        : global.GeoScoring.SIMULTANEOUS_THRESHOLD_MS;
      this.roundState.simultaneousThresholdMs = simultaneousThreshold;
      const questionDifficulty = this.roundState.question && this.roundState.question.difficulty;
      const isSequenceQuestion = questionDifficulty === "sequence";
      const isMultipleQuestion = questionDifficulty === "multiple";
      const isMathQuestion = this.roundState.roundType === "math";
      if (this.roundState.roundType === "special") {
        if (isSequenceQuestion) {
          evalResult = global.GeoScoring.evaluateSpecialSequenceRound(this.roundState.p1, this.roundState.p2, this.roundState.question, simultaneousThreshold);
        } else if (isMultipleQuestion) {
          evalResult = global.GeoScoring.evaluateSpecialMultipleRound(this.roundState.p1, this.roundState.p2, this.roundState.question, simultaneousThreshold);
        } else {
          evalResult = global.GeoScoring.evaluateSpecialRound(this.roundState.p1, this.roundState.p2, simultaneousThreshold);
        }
        ["p1", "p2"].forEach((key) => {
          if (this.roundState[key].status === "interrupted") evalResult[key + "Delta"] = 0;
        });
        if (!this.matchState.soloMode && (this.roundState.p1.status === "interrupted" || this.roundState.p2.status === "interrupted")) {
          evalResult.situationCode = (evalResult.situationCode || "") + "_MATCH_TIME_INTERRUPTED";
          evalResult.explanation = (evalResult.explanation || "") + " Незавершённый ответ прерван окончанием общего времени и не получил штрафа.";
        }
        if (abilityPriority && this.roundState[abilityPriority] && originalAbilityPriorityTime !== null) this.roundState[abilityPriority].responseTimeMs = originalAbilityPriorityTime;
        this._applyHiddenPredictionResult(evalResult);
        this._applyAbilityShields(evalResult);
        this.stats.recordSpecialRoundResult(this.roundState.p1, this.roundState.p2, evalResult);
        this.matchState.completedNormalRoundsSinceSpecial = 0;
        this.matchState.nextSpecialRoundInterval = this.getNextSpecialRoundInterval();
        this.pendingSpecialQuestion = null;
      } else {
        const confidenceSelection = this.roundState.confidenceSelection && this.roundState.confidenceSelection.enabled ? {
          enabled: true,
          choices: this.roundState.confidenceSelection.choices,
          autoSelected: this.roundState.confidenceSelection.autoSelected,
          choiceTimesMs: this.roundState.confidenceSelection.choiceTimesMs,
          selectedAt: this.roundState.confidenceSelection.selectedAt
        } : null;
        if (isMathQuestion) {
          evalResult = global.GeoScoring.evaluateMathRound(
            this.roundState.p1, this.roundState.p2, this.streaks, confidenceSelection,
            this.matchState.riskConfig, simultaneousThreshold,
            { winStreakEnabled: this.matchState.winStreakEnabled }
          );
        } else if (isSequenceQuestion) {
          evalResult = global.GeoScoring.evaluateSequenceRound(
            this.roundState.p1, this.roundState.p2, this.roundState.question,
            this.streaks, confidenceSelection, this.matchState.riskConfig,
            simultaneousThreshold,
            { winStreakEnabled: this.matchState.winStreakEnabled }
          );
        } else {
          const scoringFunction = isMultipleQuestion ? global.GeoScoring.evaluateMultipleRound : global.GeoScoring.evaluateRound;
          evalResult = scoringFunction(
            this.roundState.p1,
            this.roundState.p2,
            isMultipleQuestion ? this.roundState.question : this.roundState.question.difficulty,
            this.streaks,
            confidenceSelection,
            this.matchState.riskConfig,
            simultaneousThreshold,
            { winStreakEnabled: this.matchState.winStreakEnabled }
          );
        }
        // Если матч закончился по общему времени посреди раунда, незавершённый
        // ответ не считается ошибкой, тайм-аутом или отказом: начисление за него 0,
        // серия сохраняется. Ответ, подтверждённый до дедлайна, остаётся в силе.
        ["p1", "p2"].forEach((key) => {
          if (this.roundState[key].status !== "interrupted") return;
          const cap = key === "p1" ? "p1" : "p2";
          evalResult[cap + "Delta"] = 0;
          ["BaseDelta", "PreRiskDelta", "ConfidenceDelta", "StreakBonus"].forEach((suffix) => {
            if (Object.prototype.hasOwnProperty.call(evalResult, cap + suffix)) evalResult[cap + suffix] = 0;
          });
          evalResult[cap + "CompensatedPenalty"] = false;
          evalResult[cap + "StreakBroken"] = false;
          if (evalResult.streaks && evalResult.previousStreaks) evalResult.streaks[key] = evalResult.previousStreaks[key];
          if (evalResult.confidence && evalResult.confidence[key]) {
            evalResult.confidence[key].outcome = "interrupted";
            evalResult.confidence[key].modifier = 0;
          }
        });
        if (!this.matchState.soloMode && (this.roundState.p1.status === "interrupted" || this.roundState.p2.status === "interrupted")) {
          evalResult.situationCode = (evalResult.situationCode || "") + "_MATCH_TIME_INTERRUPTED";
          evalResult.explanation = (evalResult.explanation || "") + " Незавершённый ответ прерван окончанием общего времени и не получил штрафа.";
        }
        if (this.matchState.winStreakEnabled) {
          this.streaks = { p1: evalResult.streaks.p1, p2: evalResult.streaks.p2 };
        } else {
          this.streaks = { p1: 0, p2: 0 };
          evalResult.previousStreaks = { p1: 0, p2: 0 };
          evalResult.streaks = { p1: 0, p2: 0 };
          evalResult.p1StreakBonus = 0;
          evalResult.p2StreakBonus = 0;
          evalResult.p1CompensatedPenalty = false;
          evalResult.p2CompensatedPenalty = false;
          evalResult.p1StreakBroken = false;
          evalResult.p2StreakBroken = false;
        }
        if (abilityPriority && this.roundState[abilityPriority] && originalAbilityPriorityTime !== null) this.roundState[abilityPriority].responseTimeMs = originalAbilityPriorityTime;
        this._applyHiddenPredictionResult(evalResult);
        this._applyAbilityShields(evalResult);
        this.stats.recordRoundResult(this.roundState.p1, this.roundState.p2, evalResult);
        // Для множественных вопросов серии сохраняют прежнюю предсказуемую
        // модель: только полностью точный ответ сбрасывает серию поражений;
        // netCorrect < 1 увеличивает её; положительный частичный результат нейтрален.
        ["p1", "p2"].forEach((key) => {
          const input = this.roundState[key];
          if (this.matchState.lossStreakEnabled === false) {
            this.wrongAnswerStreaks[key] = 0;
            input.wrongAnswerStreakBefore = null;
            input.wrongAnswerStreakAfter = null;
            return;
          }
          const beforeWrong = this.wrongAnswerStreaks[key] || 0;
          input.wrongAnswerStreakBefore = beforeWrong;
          if (input.status === "answered") {
            if (this.roundState.question && this.roundState.question.difficulty === "sequence") {
              if (input.isCorrect === true) this.wrongAnswerStreaks[key] = 0;
              else if (Number(input.sequenceCorrectPositions) === 0) this.wrongAnswerStreaks[key] = beforeWrong + 1;
              // Любая частично правильная последовательность сохраняет серию поражений.
            } else if (this.roundState.question && this.roundState.question.difficulty === "multiple") {
              if (input.isCorrect === true) this.wrongAnswerStreaks[key] = 0;
              else if (Number(input.multipleNetCorrect) < 1) this.wrongAnswerStreaks[key] = beforeWrong + 1;
              // Частичный положительный ответ не сбрасывает и не увеличивает серию.
            } else {
              this.wrongAnswerStreaks[key] = input.isCorrect ? 0 : beforeWrong + 1;
            }
          } else if (input.status === "timeout") {
            this.wrongAnswerStreaks[key] = 0;
          } // Ручной отказ сохраняет последовательность неправильных ответов без изменений.
          input.wrongAnswerStreakAfter = this.wrongAnswerStreaks[key] || 0;
        });
        this.matchState.completedNormalRoundsSinceSpecial += 1;
      }
      this._applySoloEvaluationPresentation(evalResult);

      if (this.roundState.roundType === "math") this._commitMathRoundSchedule(true);
      else this._commitMathRoundSchedule(false);

      if (this.matchState.secretAssignments && global.GeoSecretAssignments && typeof global.GeoSecretAssignments.recordRound === "function") {
        global.GeoSecretAssignments.recordRound(this.matchState.secretAssignments, this.roundState, evalResult, simultaneousThreshold);
      }

      // Условие завершения матча проверяется только после окончательного
      // начисления обеим сторонам, включая специальные и дополнительные эффекты.
      this._evaluateScoreTargetAfterRound();

      const historyKey = this.roundState.roundType + ":" + this.roundState.question.id + ":" + this.matchState.totalPlayedRounds;
      if (!this._completedRoundKeys.has(historyKey)) {
        this._completedRoundKeys.add(historyKey);
        this.stats.recordRoundHistoryEntry(this._createHistoryEntry(evalResult));
      }

      const soundQuestion = this.roundState.question || {};
      const soundContext = {
        category: soundQuestion.categoryId,
        difficulty: soundQuestion.difficulty || "medium",
        mechanic: this.roundState.roundType === "math" ? "math" : (soundQuestion.difficulty || "standard")
      };
      const isMathForSound = this.roundState.roundType === "math";
      const isMathDrawForSound = isMathForSound && Boolean(evalResult && evalResult.roundOutcome === "draw");
      const isMultipleForSound = Boolean(this.roundState.question && (this.roundState.question.difficulty === "multiple" || this.roundState.question.difficulty === "sequence"));
      const p1AnsweredForSound = this.roundState.p1.status === "answered";
      const p2AnsweredForSound = this.roundState.p2.status === "answered";
      const p1CorrectForSound = p1AnsweredForSound && this.roundState.p1.isCorrect === true;
      const p2CorrectForSound = p2AnsweredForSound && this.roundState.p2.isCorrect === true;
      const hasSkipForSound = this.roundState.p1.status === "skipped" || this.roundState.p2.status === "skipped";
      const hasTimeoutForSound = this.roundState.p1.status === "timeout" || this.roundState.p2.status === "timeout";
      if (this.audio && typeof this.audio.playRoundOutcome === "function") {
        let outcome = "wrong";
        if (isMathDrawForSound) outcome = "draw";
        else if (p1CorrectForSound && p2CorrectForSound) outcome = evalResult && evalResult.simultaneous ? "simultaneous" : "bothCorrect";
        else if (p1AnsweredForSound && p2AnsweredForSound && isMultipleForSound) outcome = "partial";
        else if (p1CorrectForSound || p2CorrectForSound) outcome = "mixed";
        else if (hasSkipForSound) outcome = "skipped";
        else if (hasTimeoutForSound) outcome = "timeout";
        this.audio.playRoundOutcome(outcome, soundContext);
      } else if (p1CorrectForSound && p2CorrectForSound) {
        if (this.audio.playBothCorrect) this.audio.playBothCorrect(soundContext);
        else this.audio.playCorrect(soundContext);
      } else if (p1AnsweredForSound && p2AnsweredForSound && isMultipleForSound) {
        if (this.audio.playMixedOutcome) this.audio.playMixedOutcome(soundContext);
        else this.audio.playCorrect(soundContext);
      } else if (p1CorrectForSound || p2CorrectForSound) {
        if (this.audio.playMixedOutcome) this.audio.playMixedOutcome(soundContext);
        else this.audio.playCorrect(soundContext);
      } else if (hasSkipForSound && this.audio.playSkipOutcome) {
        this.audio.playSkipOutcome(soundContext);
      } else if (hasTimeoutForSound && this.audio.playTimeout) {
        this.audio.playTimeout(soundContext);
      } else if (this.audio.playWrong) {
        this.audio.playWrong(soundContext);
      }
      if (this.ui && typeof this.ui.onRoundRevealCards === "function") {
        const revealIndices = this.roundState.roundType === "math"
          ? { type: "math", correctValue: this.roundState.question.correctValue }
          : this.roundState.question.difficulty === "sequence"
            ? this.roundState.question.correctSequenceIndices.slice()
            : this.roundState.question.difficulty === "multiple"
              ? this.roundState.question.correctIndices.slice()
              : this.roundState.question.correctIndex;
        this.ui.onRoundRevealCards(revealIndices);
      }

      const self = this;
      setTimeout(function () {
        if (!self.matchState.active) return;
        self.roundState.phase = "summary";
        if (self.ui && typeof self.ui.onRoundSummary === "function") {
          self.ui.onRoundSummary(self.matchState, self.roundState, evalResult, self.stats.currentMatch);
        }
        if (self.settings.state.autoNextRound) {
          const delayMs = (Number(self.settings.state.autoNextDelaySec) || 4) * 1000;
          self.autoAdvanceTimeoutId = setTimeout(function () {
            if (self.matchState.active && self.roundState.phase === "summary") self.proceedAfterSummary();
          }, delayMs);
        }
      }, 550);
    }

    proceedAfterSummary() {
      if (!this.matchState.active || this.roundState.phase !== "summary") return;
      this._clearAutoAdvance();

      if (this.matchState.pendingMatchEnd) {
        const end = this.matchState.pendingMatchEnd;
        this.finishMatch(end.reason, end.winner);
        return;
      }

      if (this.roundState.roundType === "special") {
        if (this.hasReachedConfiguredRoundLimit()) this.finishMatch("round-limit");
        else this.startNextRound();
        return;
      }

      if (this.hasReachedConfiguredRoundLimit()) {
        this.finishMatch("round-limit");
        return;
      }
      if (this.shouldStartSpecialRound()) {
        this._startSpecialRound();
        return;
      }
      this.startNextRound();
    }

    finishMatch(reason, expectedWinner) {
      if (!this.matchState.active) return;
      this._clearAutoAdvance();
      this._clearSpecialIntro();
      this._clearNetworkTimeoutGrace();
      this.timer.stop();
      if (this.isTimeMode()) this._stopAllPlayerTimeClocks();
      this.controls.setRoundInputActive(false);
      if (this.controls && typeof this.controls.setTopicSelectionActive === "function") this.controls.setTopicSelectionActive(false);
      if (this.controls && typeof this.controls.setSecretAssignmentActive === "function") this.controls.setSecretAssignmentActive(false);
      this.matchState.active = false;
      this.roundState.phase = "finished";
      this.roundState.roundType = this.roundState.roundType || "normal";
      const completedAt = new Date().toISOString();
      const finishPerf = global.performance && typeof global.performance.now === "function" ? global.performance.now() : Date.now();
      const durationMs = Math.max(0, finishPerf - (this.matchState.startedPerfMs || finishPerf));
      const roundHistory = this.stats.currentMatch.roundHistory.slice();
      let timeBankResult = null;
      if (this.isTimeMode()) {
        const bankSnapshot = this.getPlayerTimeBankSnapshot(finishPerf);
        const secondsPerPoint = Math.max(1, Number(this.matchState.playerTimeBank.secondsPerPoint) || 5);
        const p1TimeBonus = bankSnapshot.remainingMs.p1 / 1000 / secondsPerPoint;
        const p2TimeBonus = bankSnapshot.remainingMs.p2 / 1000 / secondsPerPoint;
        const p1Effective = Number(this.stats.currentMatch.p1.score) + p1TimeBonus;
        const p2Effective = Number(this.stats.currentMatch.p2.score) + p2TimeBonus;
        const winner = this.matchState.soloMode ? "p1" :
          (p1Effective > p2Effective + 1e-9 ? "p1" : p2Effective > p1Effective + 1e-9 ? "p2" : "draw");
        timeBankResult = {
          initialSeconds: this.matchState.playerTimeBank.initialSeconds,
          secondsPerPoint: secondsPerPoint,
          remainingMs: bankSnapshot.remainingMs,
          p1TimeBonus: p1TimeBonus,
          p2TimeBonus: p2TimeBonus,
          p1EffectiveScore: p1Effective,
          p2EffectiveScore: p2Effective,
          winner: winner,
          expiredPlayer: this.matchState.soloMode
            ? (this.matchState.playerTimeBank.expired.p1 ? "p1" : null)
            : (this.matchState.playerTimeBank.expired.p1 ? "p1" : this.matchState.playerTimeBank.expired.p2 ? "p2" : null)
        };
      }
      const summary = this.stats.recordMatchCompletion(this.matchState.totalPlayedRounds, timeBankResult ? timeBankResult.winner : null);
      if (this.matchState.soloMode) summary.winner = "p1";
      summary.soloMode = Boolean(this.matchState.soloMode);
      summary.botMode = Boolean(this.matchState.botMode);
      summary.botName = this.matchState.botMode ? (this.matchState.botName || "Компьютер") : null;
      summary.botConfig = this.matchState.botMode ? JSON.parse(JSON.stringify(this.matchState.botConfig || {})) : null;
      if (timeBankResult) {
        summary.winner = timeBankResult.winner;
        summary.timeBankResult = timeBankResult;
      }
      summary.rounds = roundHistory.length;
      summary.normalRounds = roundHistory.filter(function (round) { return round.roundType === "normal"; }).length;
      summary.specialRounds = roundHistory.filter(function (round) { return round.roundType === "special"; }).length;
      summary.durationMs = durationMs;
      summary.scoreDifference = Math.abs(summary.p1Score - summary.p2Score);
      summary.durationMode = this.matchState.durationMode || "rounds";
      summary.targetScore = this.isScoreMode() ? this.matchState.targetScore : null;
      summary.timeBankResult = timeBankResult;
      summary.overtimeActive = Boolean(this.matchState.overtimeStartRound !== null);
      summary.overtimeStartRound = this.matchState.overtimeStartRound;
      summary.overtimeStartNormalRound = this.matchState.overtimeStartNormalRound;
      summary.overtimeStartScores = this.matchState.overtimeStartScores ? Object.assign({}, this.matchState.overtimeStartScores) : null;
      summary.overtimeRounds = this.matchState.overtimeRounds || 0;
      summary.secretAssignments = global.GeoSecretAssignments && typeof global.GeoSecretAssignments.buildFinalSummary === "function"
        ? global.GeoSecretAssignments.buildFinalSummary(this.matchState.secretAssignments) : null;
      summary.endReason = reason || this.matchState.endReason || (this.isScoreMode() ? "score-target-reached" : "round-limit");
      summary.targetReached = this.isScoreMode()
        ? { p1: summary.p1Score >= this.matchState.targetScore, p2: summary.p2Score >= this.matchState.targetScore }
        : null;
      if (expectedWinner && summary.winner !== expectedWinner) {
        // Окончательный счёт остаётся источником истины; расхождение фиксируем
        // диагностически, но не подменяем фактического лидера.
        summary.expectedWinnerMismatch = true;
      }
      this.matchState.endReason = summary.endReason;
      const computedMetrics = this.stats.getComputedMetrics("match");
      const analytics = global.GeoMatchAnalytics.build(roundHistory, {
        durationMs: durationMs,
        riskEnabled: Boolean(this.matchState.riskEnabled),
        riskFrequencyMode: this.matchState.riskFrequencyMode,
        riskFrequency: this.matchState.riskFrequency,
        riskRandomChance: this.matchState.riskRandomChance,
        riskRandomChanceMinPercent: this.matchState.riskRandomChanceMinPercent,
        riskRandomChanceMaxPercent: this.matchState.riskRandomChanceMaxPercent,
        skipEnabled: Boolean(this.matchState.answerOrRefusalEnabled)
      });
      const scoreAudit = {
        expected: { p1: computedMetrics.p1.currentMatchScore, p2: computedMetrics.p2.currentMatchScore },
        journal: analytics.finalJournalScore,
        recordedRounds: roundHistory.length,
        expectedRounds: this.matchState.totalPlayedRounds
      };
      scoreAudit.scoreConsistent = Math.abs(scoreAudit.expected.p1 - scoreAudit.journal.p1) < 1e-9 &&
        Math.abs(scoreAudit.expected.p2 - scoreAudit.journal.p2) < 1e-9;
      scoreAudit.historyComplete = scoreAudit.recordedRounds === scoreAudit.expectedRounds;
      const finalMetrics = { p1: computedMetrics.p1, p2: computedMetrics.p2 };
      const matchRecord = {
        schemaVersion: 2,
        id: this.matchState.matchId || ("match_" + Date.now()),
        startedAt: this.matchState.startedAt,
        completedAt: completedAt,
        durationMs: durationMs,
        config: {
          durationMode: this.matchState.durationMode || "rounds",
          soloMode: Boolean(this.matchState.soloMode),
          botMode: Boolean(this.matchState.botMode),
          botName: this.matchState.botMode ? (this.matchState.botName || "Компьютер") : null,
          botConfig: this.matchState.botMode ? JSON.parse(JSON.stringify(this.matchState.botConfig || {})) : null,
          winStreakEnabled: this.matchState.winStreakEnabled !== false,
          lossStreakEnabled: this.matchState.lossStreakEnabled !== false,
          targetScore: this.isScoreMode() ? this.matchState.targetScore : null,
          timeLimit: this.isTimeMode() ? { initialSeconds: this.matchState.playerTimeBank.initialSeconds, secondsPerPoint: this.matchState.playerTimeBank.secondsPerPoint } : null,
          totalRounds: this.matchState.totalRounds,
          totalNormalRounds: this.matchState.totalRounds,
          multipleDurationSec: this.matchState.multipleDurationSec,
          sequenceDurationSec: this.matchState.sequenceDurationSec,
          enabledCategories: this.matchState.enabledCategories.slice(),
          difficulty: this.matchState.difficulty,
          specialQuestionsEnabled: this.matchState.specialQuestionsEnabled,
          specialDifficulty: this.matchState.specialDifficulty.slice(),
          specialCategoryMode: this.matchState.specialCategoryMode,
          specialCategories: this.matchState.specialCategories.slice(),
          specialFrequencyMode: this.matchState.specialFrequencyMode,
          specialFixedInterval: this.matchState.specialFixedInterval,
          specialRandomChanceMinPercent: this.matchState.specialRandomChanceMinPercent,
          specialRandomChanceMaxPercent: this.matchState.specialRandomChanceMaxPercent,
          specialUseAllCategories: this.matchState.specialUseAllCategories,
          hiddenPredictionEnabled: Boolean(this.matchState.hiddenPredictionEnabled),
          hiddenPredictionFrequencyMode: this.matchState.hiddenPredictionFrequencyMode,
          hiddenPredictionFixedInterval: this.matchState.hiddenPredictionFixedInterval,
          hiddenPredictionIntervalMin: this.matchState.hiddenPredictionIntervalMin,
          hiddenPredictionIntervalMax: this.matchState.hiddenPredictionIntervalMax,
          hiddenPredictionRandomChanceMinPercent: this.matchState.hiddenPredictionRandomChanceMinPercent,
          hiddenPredictionRandomChanceMaxPercent: this.matchState.hiddenPredictionRandomChanceMaxPercent,
          hiddenPredictionHideFromOpponent: Boolean(this.matchState.hiddenPredictionHideFromOpponent),
          riskEnabled: this.matchState.riskEnabled,
          riskFrequencyMode: this.matchState.riskFrequencyMode,
          riskFrequency: this.matchState.riskFrequency,
          riskRandomChance: this.matchState.riskRandomChance,
          riskRandomChanceMinPercent: this.matchState.riskRandomChanceMinPercent,
          riskRandomChanceMaxPercent: this.matchState.riskRandomChanceMaxPercent,
          riskChoiceTimeMode: this.matchState.riskChoiceTimeMode,
          riskChoiceDurationSec: this.matchState.riskChoiceDurationSec,
          riskChoiceTimeMinSec: this.matchState.riskChoiceTimeMinSec,
          riskChoiceTimeMaxSec: this.matchState.riskChoiceTimeMaxSec,
          answerOrRefusalEnabled: Boolean(this.matchState.answerOrRefusalEnabled),
          answerOrRefusalFrequencyMode: this.matchState.answerOrRefusalFrequencyMode,
          answerOrRefusalFixedInterval: this.matchState.answerOrRefusalFixedInterval,
          answerOrRefusalIntervalMin: this.matchState.answerOrRefusalIntervalMin,
          answerOrRefusalIntervalMax: this.matchState.answerOrRefusalIntervalMax,
          answerOrRefusalRandomChanceMinPercent: this.matchState.answerOrRefusalRandomChanceMinPercent,
          answerOrRefusalRandomChanceMaxPercent: this.matchState.answerOrRefusalRandomChanceMaxPercent,
          topicSelectionEnabled: Boolean(this.matchState.topicSelectionEnabled),
          topicSelectionCategoryMode: this.matchState.topicSelectionCategoryMode,
          topicSelectionDifficultyMode: this.matchState.topicSelectionDifficultyMode,
          topicSelectionSingleChooser: Boolean(this.matchState.topicSelectionSingleChooser),
          topicSelectionOnlyCategory: Boolean(this.matchState.topicSelectionOnlyCategory),
          topicSelectionOnlyDifficulty: Boolean(this.matchState.topicSelectionOnlyDifficulty),
          topicSelectionFrequencyMode: this.matchState.topicSelectionFrequencyMode,
          topicSelectionFixedInterval: this.matchState.topicSelectionFixedInterval,
          topicSelectionIntervalMin: this.matchState.topicSelectionIntervalMin,
          topicSelectionIntervalMax: this.matchState.topicSelectionIntervalMax,
          topicSelectionRandomChanceMinPercent: this.matchState.topicSelectionRandomChanceMinPercent,
          topicSelectionRandomChanceMaxPercent: this.matchState.topicSelectionRandomChanceMaxPercent,
          secretAssignmentsEnabled: Boolean(this.matchState.secretAssignmentsEnabled),
          secretAssignmentsShowTasksToOpponent: Boolean(this.matchState.secretAssignmentsShowTasksToOpponent),
          secretAssignmentsShowSelectionToOpponent: Boolean(this.matchState.secretAssignmentsShowSelectionToOpponent),
          mathQuestionsEnabled: Boolean(this.matchState.mathQuestionsEnabled),
          mathFrequencyMode: this.matchState.mathFrequencyMode,
          mathFixedInterval: this.matchState.mathFixedInterval,
          mathRandomChanceMinPercent: this.matchState.mathRandomChanceMinPercent,
          mathRandomChanceMaxPercent: this.matchState.mathRandomChanceMaxPercent,
          abilitySelectionMode: this.matchState.abilitySelectionMode,
          selectedAbilities: this.matchState.selectedAbilities.slice(),
          riskConfig: Object.assign({}, this.matchState.riskConfig)
        },
        summary: Object.assign({}, summary),
        metrics: finalMetrics,
        analytics: analytics,
        scoreAudit: scoreAudit,
        matchDuration: {
          mode: this.matchState.durationMode || "rounds",
          timeBankResult: timeBankResult,
          targetScore: this.isScoreMode() ? this.matchState.targetScore : null,
          overtimeStarted: this.matchState.overtimeStartRound !== null,
          overtimeStartRound: this.matchState.overtimeStartRound,
          overtimeStartNormalRound: this.matchState.overtimeStartNormalRound,
          overtimeStartScores: this.matchState.overtimeStartScores ? Object.assign({}, this.matchState.overtimeStartScores) : null,
          overtimeRounds: this.matchState.overtimeRounds || 0,
          endReason: summary.endReason
        },
        roundHistory: roundHistory
      };
      if (this.audio && typeof this.audio.setMusicContext === "function") this.audio.setMusicContext({ scene: "result", mechanic: "result" });
      else if (this.audio && typeof this.audio.setMusicScene === "function") this.audio.setMusicScene("result");
      if (this.audio && typeof this.audio.playMatchFinish === "function") this.audio.playMatchFinish();
      if (this.ui && typeof this.ui.onMatchFinish === "function") {
        this.ui.onMatchFinish(summary, computedMetrics, matchRecord);
      }
    }

    abortMatch() {
      this._clearAutoAdvance();
      this._clearSpecialIntro();
      this._clearNetworkTimeoutGrace();
      this.timer.stop();
      this._stopAllPlayerTimeClocks();
      this._playerTimeMatchDeadlinePerf = null;
      this._playerTimeExpiryGraceScheduled = false;
      this.controls.setRoundInputActive(false);
      if (this.controls && typeof this.controls.setTopicSelectionActive === "function") this.controls.setTopicSelectionActive(false);
      this.matchState.active = false;
      this.roundState.phase = "idle";
      if (this.audio && typeof this.audio.stopAllTransientSounds === "function") this.audio.stopAllTransientSounds();
      if (this.audio && typeof this.audio.stopBackgroundMusic === "function") this.audio.stopBackgroundMusic();
    }
  }

  global.GeoGame = {
    GameEngine: GameEngine,
    randomIntInclusive: randomIntInclusive,
    RISK_RANDOM_CHANCE: RISK_RANDOM_CHANCE,
    SPECIAL_INTRO_DURATION_MS: SPECIAL_INTRO_DURATION_MS
  };
})(window);
