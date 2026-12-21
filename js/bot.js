/* =====================================================================
   ВОПРОСИМУС — ЛОКАЛЬНЫЙ КОМПЬЮТЕРНЫЙ СОПЕРНИК (js/bot.js)
   Вероятностный профиль, тайминг и выполнение действий через GameEngine.
   Никаких серверов, внешних API и параллельной системы подсчёта очков.
   ===================================================================== */
(function (global) {
  "use strict";

  const DEFAULT_BOT_SETTINGS = Object.freeze({
    strength: "medium",
    speed: "medium",
    confidence: "balanced",
    hideAbilityUsage: false,
    hidePrediction: false,
    hideTopicSelection: false,
    hideSecretAssignment: false
  });

  function normalizeBotSettings(value) {
    const source = value && typeof value === "object" ? value : {};
    return {
      strength: ["easy", "medium", "high"].indexOf(source.strength) !== -1 ? source.strength : DEFAULT_BOT_SETTINGS.strength,
      speed: ["slow", "medium", "fast"].indexOf(source.speed) !== -1 ? source.speed : DEFAULT_BOT_SETTINGS.speed,
      confidence: ["low", "balanced", "high"].indexOf(source.confidence) !== -1 ? source.confidence : DEFAULT_BOT_SETTINGS.confidence,
      hideAbilityUsage: Boolean(source.hideAbilityUsage),
      hidePrediction: Boolean(source.hidePrediction),
      hideTopicSelection: Boolean(source.hideTopicSelection),
      hideSecretAssignment: Boolean(source.hideSecretAssignment)
    };
  }

  function clamp(value, min, max) { return Math.max(min, Math.min(max, value)); }

  class BotDecisionEngine {
    constructor(options) {
      const opts = options || {};
      this.random = typeof opts.random === "function" ? opts.random : Math.random;
      this.settings = normalizeBotSettings(opts.settings);
      this.expertise = Object.create(null);
      this.lastChosenCategory = null;
      this.lastChosenDifficulty = null;
      this.roundsSinceSpecialization = 99;
      this.recentCorrect = [];
      this.correctStreak = 0;
      this.wrongStreak = 0;
      this.previousPlan = null;
    }

    setSettings(settings) { this.settings = normalizeBotSettings(settings); }
    randomFloat() {
      const value = Number(this.random());
      return Number.isFinite(value) ? clamp(value, 0, 0.999999999) : Math.random();
    }
    randomInt(min, max) { return Math.floor(this.randomFloat() * (max - min + 1)) + min; }
    chance(probability) { return this.randomFloat() < clamp(Number(probability) || 0, 0, 1); }
    choose(items) { return items && items.length ? items[this.randomInt(0, items.length - 1)] : null; }

    _strengthBase() {
      return this.settings.strength === "easy" ? 0.50 : this.settings.strength === "high" ? 0.79 : 0.65;
    }

    _difficultyModifier(question, roundType) {
      const difficulty = question && question.difficulty;
      const modifiers = { easy: 0.08, medium: 0, hard: -0.13, multiple: -0.13, sequence: -0.16 };
      let value = Object.prototype.hasOwnProperty.call(modifiers, difficulty) ? modifiers[difficulty] : 0;
      if (roundType === "special") value -= 0.055;
      if (roundType === "math") {
        const mathLevel = question && question.mathDifficulty;
        value += mathLevel === "easy" ? 0.02 : mathLevel === "hard" ? -0.13 : -0.06;
      }
      return value;
    }

    estimateAccuracy(question, roundType) {
      const categoryId = question && question.categoryId;
      const base = this._strengthBase();
      let expertise = 0;
      if (categoryId && this.expertise[categoryId]) expertise = this.expertise[categoryId].value;
      if (categoryId && categoryId === this.lastChosenCategory && this.roundsSinceSpecialization <= 4) expertise += 0.045;
      if (question && question.difficulty === this.lastChosenDifficulty && this.roundsSinceSpecialization <= 3) expertise += 0.015;
      const streakModifier = clamp(this.correctStreak * 0.008 - this.wrongStreak * 0.009, -0.045, 0.04);
      const noise = (this.randomFloat() - 0.5) * 0.075;
      // Вероятность зависит от силы, вопроса и опыта в категории. Уверенность и
      // скорость намеренно не входят в формулу точности.
      return clamp(base + this._difficultyModifier(question, roundType) + expertise + streakModifier + noise, 0.30, 0.87);
    }

    estimateConfidence(accuracy) {
      const levelBias = this.settings.confidence === "low" ? -0.20 : this.settings.confidence === "high" ? 0.20 : 0;
      const fluctuation = (this.randomFloat() - 0.5) * 0.28;
      return clamp(0.42 + levelBias + (Number(accuracy) - 0.62) * 0.35 + fluctuation, 0.08, 0.94);
    }

    recordTopicChoice(categoryId, difficulty) {
      if (categoryId) {
        this.lastChosenCategory = categoryId;
        const current = this.expertise[categoryId] || { value: 0 };
        current.value = clamp(current.value + 0.07, 0, 0.12);
        this.expertise[categoryId] = current;
      }
      if (difficulty) this.lastChosenDifficulty = difficulty;
      this.roundsSinceSpecialization = 0;
    }

    recordOutcome(isCorrect) {
      this.roundsSinceSpecialization += 1;
      this.recentCorrect.push(Boolean(isCorrect));
      if (this.recentCorrect.length > 8) this.recentCorrect.shift();
      if (isCorrect) { this.correctStreak += 1; this.wrongStreak = 0; }
      else { this.wrongStreak += 1; this.correctStreak = 0; }
      Object.keys(this.expertise).forEach((key) => {
        this.expertise[key].value *= 0.78;
        if (this.expertise[key].value < 0.004) delete this.expertise[key];
      });
    }

    chooseCategory(options) {
      const list = Array.isArray(options) ? options : [];
      if (!list.length) return 0;
      const scored = list.map((item, index) => {
        const value = this.expertise[item.id] ? this.expertise[item.id].value : this.randomFloat() * 0.035;
        return { index: index, score: value + this.randomFloat() * 0.045 };
      }).sort((a, b) => b.score - a.score);
      return scored[0].index;
    }

    chooseDifficulty(options) {
      const list = Array.isArray(options) ? options : [];
      if (!list.length) return 0;
      const rank = { easy: 0, medium: 1, hard: 2, multiple: 2, sequence: 2 };
      const riskPreference = this.settings.confidence === "high" ? 0.62 : this.settings.confidence === "low" ? 0.24 : 0.43;
      const preferHard = this.chance(riskPreference);
      let targetRank = preferHard ? 2 : (this.settings.confidence === "low" ? 0 : 1);
      if (this.settings.strength === "easy" && this.chance(0.65)) targetRank = 0;
      if (this.settings.strength === "high" && this.chance(0.35)) targetRank = 2;
      let best = 0;
      let bestScore = -Infinity;
      list.forEach((item, index) => {
        const id = item.id || item;
        const score = -Math.abs((rank[id] == null ? 1 : rank[id]) - targetRank) + this.randomFloat() * 0.45;
        if (score > bestScore) { best = index; bestScore = score; }
      });
      return best;
    }

    makePlan(question, roundType) {
      const accuracy = this.estimateAccuracy(question, roundType);
      const confidence = this.estimateConfidence(accuracy);
      const difficulty = question && question.difficulty;
      const typePenalty = difficulty === "multiple" || difficulty === "sequence" ? 0.08 : 0;
      const confidenceLevel = this.settings.confidence;
      const refusalBase = confidenceLevel === "low" ? 0.22 : confidenceLevel === "high" ? 0.035 : 0.105;
      const uncertainty = 1 - confidence;
      const refusalChance = clamp(refusalBase + Math.max(0, uncertainty - 0.35) * 0.24 + (roundType === "special" ? -0.11 : 0), 0.005, 0.38);
      const timeoutChance = this.settings.speed === "slow" ? 0.065 : this.settings.speed === "fast" ? 0.012 : 0.032;
      const kind = roundType === "math" ? "math" : difficulty;
      const intendedAction = this.chance(refusalChance) ? "refuse" : (this.chance(timeoutChance + typePenalty * 0.28) ? "timeout" : "answer");
      const plan = {
        questionId: question && question.id || "unknown",
        accuracy: accuracy,
        confidence: confidence,
        intendedAction: intendedAction,
        kind: kind,
        roundType: roundType,
        answerCorrect: false,
        guessedIndex: null,
        selectedIndices: [],
        sequenceIndices: [],
        mathAnswer: null,
        mathDraft: "",
        thinkMs: 0,
        expectedOutcome: "wrong",
        useFiftyFifty: false,
        useAnswerCheck: false,
        useShield: false
      };
      plan.answerCorrect = this.chance(accuracy);
      if (intendedAction === "answer") {
        if (kind === "math") plan.mathAnswer = this._makeMathAnswer(question, plan.answerCorrect);
        else if (kind === "multiple") plan.selectedIndices = this._makeMultipleSelection(question, accuracy);
        else if (kind === "sequence") plan.sequenceIndices = this._makeSequence(question, accuracy);
        else plan.guessedIndex = this._makeSingleGuess(question, plan.answerCorrect);
        const mayUseFifty = kind !== "math" && ["multiple", "sequence"].indexOf(kind) === -1;
        plan.useFiftyFifty = mayUseFifty && uncertainty > 0.35 && this.chance(0.18 + uncertainty * 0.28);
        plan.useAnswerCheck = this.chance(0.10 + uncertainty * 0.20);
        plan.useShield = this.chance((1 - accuracy) * 0.38 + (roundType === "special" ? 0.08 : 0));
      }
      plan.expectedOutcome = intendedAction === "refuse" ? "refuse" : intendedAction === "timeout" ? "timeout" :
        (plan.answerCorrect ? "correct" : (typePenalty > 0 && this.chance(0.55) ? "partial" : "wrong"));
      return plan;
    }

    _answerText(value) {
      if (value && typeof value === "object") value = value.text || value.label || value.value || value.name || "";
      return String(value == null ? "" : value).toLowerCase().normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "").replace(/ё/g, "е")
        .replace(/[^a-zа-я0-9.,+\- ]/gi, " ").replace(/\s+/g, " ").trim();
    }

    _textSimilarity(first, second) {
      const a = this._answerText(first);
      const b = this._answerText(second);
      if (!a || !b) return 0;
      if (a === b) return 1;
      const tokensA = new Set(a.split(" ").filter((word) => word.length > 1));
      const tokensB = new Set(b.split(" ").filter((word) => word.length > 1));
      let intersection = 0;
      tokensA.forEach((word) => { if (tokensB.has(word)) intersection += 1; });
      const tokenUnion = new Set([...tokensA, ...tokensB]).size || 1;
      const tokenSimilarity = intersection / tokenUnion;
      const grams = (text) => {
        const compact = text.replace(/\s/g, " ");
        const result = new Set();
        for (let i = 0; i < compact.length - 1; i += 1) result.add(compact.slice(i, i + 2));
        return result;
      };
      const gramsA = grams(a); const gramsB = grams(b);
      let commonGrams = 0;
      gramsA.forEach((gram) => { if (gramsB.has(gram)) commonGrams += 1; });
      const gramSimilarity = commonGrams / (new Set([...gramsA, ...gramsB]).size || 1);
      const numbersA = a.match(/-?\d+(?:[.,]\d+)?/g) || [];
      const numbersB = b.match(/-?\d+(?:[.,]\d+)?/g) || [];
      let numberSimilarity = 0;
      if (numbersA.length && numbersB.length) {
        let best = 0;
        numbersA.forEach((left) => numbersB.forEach((right) => {
          const x = Number(left.replace(",", "."));
          const y = Number(right.replace(",", "."));
          if (!Number.isFinite(x) || !Number.isFinite(y)) return;
          best = Math.max(best, 1 - Math.min(1, Math.abs(x - y) / Math.max(1, Math.abs(x), Math.abs(y))));
        }));
        numberSimilarity = best;
      }
      return clamp(tokenSimilarity * 0.48 + gramSimilarity * 0.27 + numberSimilarity * 0.25, 0, 1);
    }

    _plausibility(optionIndex, options, referenceIndices, promptText) {
      const candidate = options && options[optionIndex];
      let referenceScore = 0;
      (referenceIndices || []).forEach((index) => {
        if (index >= 0 && index < (options || []).length && index !== optionIndex) {
          referenceScore = Math.max(referenceScore, this._textSimilarity(candidate, options[index]));
        }
      });
      const promptScore = promptText ? this._textSimilarity(candidate, promptText) : 0;
      return clamp(referenceScore * 0.72 + promptScore * 0.28, 0, 1);
    }

    _choosePlausibleWrong(options, correctIndex, promptText, excludedIndices) {
      const excluded = new Set([Number(correctIndex)].concat(Array.isArray(excludedIndices) ? excludedIndices : []));
      const candidates = (options || []).map((_, index) => index).filter((index) => !excluded.has(index));
      if (!candidates.length) return 0;
      const weights = candidates.map((index) => 0.35 + this._plausibility(index, options, [Number(correctIndex)], promptText) * 1.65);
      const total = weights.reduce((sum, weight) => sum + weight, 0);
      let cursor = this.randomFloat() * total;
      for (let i = 0; i < candidates.length; i += 1) {
        cursor -= weights[i];
        if (cursor <= 0) return candidates[i];
      }
      return candidates[candidates.length - 1];
    }

    _makeSingleGuess(question, answerCorrect) {
      if (!question || !Array.isArray(question.options) || !question.options.length) return 0;
      const correct = Number.isInteger(question.correctIndex) ? question.correctIndex : 0;
      if (answerCorrect) return correct;
      const selectedWrong = this._choosePlausibleWrong(question.options, correct, question.question || "");
      return selectedWrong == null ? 0 : selectedWrong;
    }

    _makeMultipleSelection(question, accuracy) {
      const correct = new Set(Array.isArray(question && question.correctIndices) ? question.correctIndices : []);
      const options = Array.isArray(question && question.options) ? question.options : [];
      const selected = [];
      for (let index = 0; index < 4; index++) {
        const isActuallyCorrect = correct.has(index);
        if (isActuallyCorrect) {
          // Слабая модель иногда не распознаёт действительно верный вариант.
          if (this.chance(accuracy)) selected.push(index);
        } else {
          // Похожие на верные формулировки чаще провоцируют ложное распознавание.
          const plausibility = this._plausibility(index, options, Array.from(correct), question && question.question || "");
          const falsePositiveChance = clamp((1 - accuracy) * (0.55 + plausibility * 0.9), 0.015, 0.65);
          if (this.chance(falsePositiveChance)) selected.push(index);
        }
      }
      return selected;
    }

    _makeSequence(question, accuracy) {
      const expected = Array.isArray(question && question.correctSequenceIndices) ? question.correctSequenceIndices : [];
      const options = Array.isArray(question && question.options) ? question.options : [];
      const selected = [];
      expected.forEach((correctIndex) => {
        let choice = correctIndex;
        if (!this.chance(accuracy)) {
          choice = this._choosePlausibleWrong(options, correctIndex, question && question.question || "", selected);
        }
        if (selected.indexOf(choice) !== -1) {
          const alternatives = options.map((_, index) => index).filter((index) => selected.indexOf(index) === -1);
          if (alternatives.length) choice = this.choose(alternatives);
        }
        selected.push(choice);
      });
      if (selected.length > 1 && this.chance(0.07)) {
        const first = selected[0]; selected[0] = selected[1]; selected[1] = first;
      }
      return selected;
    }

    _makeMathAnswer(question, answerCorrect) {
      const correct = Math.max(100, Math.min(9999, Number(question && question.correctValue) || 100));
      if (answerCorrect) return String(correct);
      let candidate = correct;
      const method = this.randomInt(0, 4);
      if (method === 0) candidate = correct + (this.chance(0.5) ? 1 : -1);
      else if (method === 1) candidate = correct + (this.chance(0.5) ? 10 : -10);
      else if (method === 2) {
        const chars = String(correct).split("");
        if (chars.length > 1) { const i = this.randomInt(0, chars.length - 2); const temp = chars[i]; chars[i] = chars[i + 1]; chars[i + 1] = temp; }
        candidate = Number(chars.join(""));
      } else if (method === 3) candidate = Math.round(correct * (this.chance(0.5) ? 0.9 : 1.1));
      else candidate = correct + this.randomInt(-35, 35);
      candidate = clamp(Math.round(candidate), 100, 9999);
      if (candidate === correct) candidate = correct === 9999 ? correct - 1 : correct + 1;
      return String(candidate);
    }

    predictOpponentOutcome(p1Record, question) {
      const previousAccuracy = this.recentCorrect.length
        ? this.recentCorrect.reduce((sum, item) => sum + (item ? 1 : 0), 0) / this.recentCorrect.length : 0.5;
      const p1Performance = p1Record && p1Record.status === "answered"
        ? (p1Record.isCorrect ? 0.68 : 0.32) : previousAccuracy;
      const chanceCorrect = clamp(0.45 + (p1Performance - 0.5) * 0.35, 0.30, 0.65);
      const values = ["correct", "wrong"];
      if (question && ["multiple", "sequence"].indexOf(question.difficulty) !== -1) values.push("partial");
      return this.chance(chanceCorrect) ? "correct" : this.choose(values.filter((value) => value !== "correct"));
    }
  }

  class BotTiming {
    constructor(random) { this.random = typeof random === "function" ? random : Math.random; }
    _unit() { const n = Number(this.random()); return Number.isFinite(n) ? clamp(n, 0, 0.999999) : Math.random(); }
    sampleThinkingMs(speed, kind) {
      const ranges = {
        slow: [3500, 8000],
        medium: [1800, 5500],
        fast: [700, 3500]
      };
      const range = ranges[speed] || ranges.medium;
      const complexity = kind === "sequence" ? 1.42 : kind === "multiple" ? 1.30 : kind === "math" ? 1.48 : 1;
      const value = range[0] + this._unit() * (range[1] - range[0]);
      return Math.round(value * complexity);
    }
    sampleStepMs(speed, remainingSteps) {
      const base = speed === "fast" ? 190 : speed === "slow" ? 520 : 330;
      const spread = speed === "fast" ? 310 : speed === "slow" ? 850 : 560;
      const count = Math.max(1, Number(remainingSteps) || 1);
      return Math.round((base + this._unit() * spread) * (count > 1 ? 1.0 : 0.75));
    }
  }

  class BotController {
    constructor(game, options) {
      const opts = options || {};
      this.game = game;
      this.settings = normalizeBotSettings(opts.settings);
      this.random = typeof opts.random === "function" ? opts.random : Math.random;
      this.decisions = new BotDecisionEngine({ settings: this.settings, random: this.random });
      this.timing = new BotTiming(this.random);
      this.pollId = null;
      this.timeouts = new Set(); // записи запланированных действий, а не только ID таймеров
      this.started = false;
      this.token = "";
      this.plan = null;
      this.planQuestionKey = "";
      this.completedKeys = new Set();
      this.destroyed = false;
      this._roundOutcomeRecorded = false;
    }

    setSettings(settings) {
      this.settings = normalizeBotSettings(settings);
      this.decisions.setSettings(this.settings);
    }

    start() {
      this.stop(false);
      this.destroyed = false;
      this.started = true;
      this.pollId = global.setInterval(() => this._poll(), 70);
      this._poll();
    }

    stop(markDestroyed) {
      this.started = false;
      if (this.pollId !== null) global.clearInterval(this.pollId);
      this.pollId = null;
      this.timeouts.forEach((task) => {
        if (task && task.id !== null) global.clearTimeout(task.id);
        if (task) task.id = null;
      });
      this.timeouts.clear();
      this.token = "";
      this.plan = null;
      this.planQuestionKey = "";
      if (markDestroyed !== false) this.destroyed = true;
    }

    _questionKey() {
      const state = this.game.roundState || {};
      const match = this.game.matchState || {};
      return [match.matchId || "match", match.totalPlayedRounds || 0, state.roundType || "", state.question && state.question.id || "none"].join("|");
    }

    _makePhaseToken() {
      const state = this.game.roundState || {};
      const selection = state.topicSelection || state.hiddenPrediction || null;
      const assignments = this.game.matchState && this.game.matchState.secretAssignments;
      const phaseBits = [state.phase, this._questionKey()];
      if (selection) {
        phaseBits.push(selection.activePlayer || "", selection.step || "", selection.choices && selection.choices.p2 !== undefined ? String(selection.choices.p2) : "");
      }
      if (assignments && state.phase === "secret-assignment-selection") phaseBits.push(assignments.activePlayer || "", assignments.phase || "");
      if (state.confidenceSelection) phaseBits.push(state.confidenceSelection.choices && state.confidenceSelection.choices.p2 || "pending");
      return phaseBits.join("#");
    }

    _isPaused() {
      return Boolean(this.game.timer && this.game.timer.isPaused || this.game._playerTimePaused);
    }

    _remainingMs() {
      const game = this.game;
      if (game.timer && game.timer.isRunning && !game.timer.isUntimed) return game.timer.getRemainingMs();
      if (game.matchState && game.matchState.playerTimeBank && game.matchState.playerTimeBank.enabled && typeof game.getPlayerTimeBankSnapshot === "function") {
        const snapshot = game.getPlayerTimeBankSnapshot();
        return Number(snapshot && snapshot.remainingMs && snapshot.remainingMs.p2) || 0;
      }
      if (game.timer && game.timer.isRunning && game.timer.isUntimed) return Infinity;
      return Math.max(0, Number(game.roundState && game.roundState.durationSec || 15) * 1000);
    }

    _schedule(delay, callback, token) {
      const expectedToken = token || this.token;
      const task = {
        id: null,
        remaining: Math.max(0, Number(delay) || 0),
        startedAt: 0,
        expectedToken: expectedToken,
        callback: callback,
        done: false
      };
      const now = () => global.performance && typeof global.performance.now === "function" ? global.performance.now() : Date.now();
      const run = () => {
        task.id = null;
        if (!this.started || this.destroyed || task.expectedToken !== this.token ||
            !this.game.matchState.active || !this.game.matchState.botMode) {
          task.done = true;
          this.timeouts.delete(task);
          return;
        }
        if (this._isPaused()) {
          task.remaining = 0;
          return;
        }
        task.done = true;
        this.timeouts.delete(task);
        try { task.callback(); } catch (error) { if (global.console && console.error) console.error("Bot action failed:", error); }
      };
      task.arm = () => {
        if (task.done || task.id !== null || !this.started || this.destroyed) return;
        if (task.expectedToken !== this.token) {
          task.done = true;
          this.timeouts.delete(task);
          return;
        }
        task.startedAt = now();
        task.id = global.setTimeout(run, task.remaining);
      };
      this.timeouts.add(task);
      if (!this._isPaused()) task.arm();
      return task;
    }

    _pauseScheduledActions() {
      const now = global.performance && typeof global.performance.now === "function" ? global.performance.now() : Date.now();
      this.timeouts.forEach((task) => {
        if (!task || task.done || task.id === null) return;
        task.remaining = Math.max(0, task.remaining - Math.max(0, now - task.startedAt));
        global.clearTimeout(task.id);
        task.id = null;
      });
    }

    _resumeScheduledActions() {
      this.timeouts.forEach((task) => {
        if (task && !task.done && task.id === null && typeof task.arm === "function") task.arm();
      });
    }

    _poll() {
      if (!this.started || this.destroyed) return;
      const game = this.game;
      if (!game || !game.matchState || !game.matchState.active || !game.matchState.botMode) {
        if (this.plan && this.planQuestionKey && game && game.roundState && game.roundState.phase === "summary") this._recordRoundOutcome();
        this.stop(false);
        return;
      }
      const nextToken = this._makePhaseToken();
      if (nextToken !== this.token) {
        this._clearScheduled();
        this.completedKeys.clear();
        this.token = nextToken;
      }
      if (this._isPaused()) {
        this._pauseScheduledActions();
        return;
      }
      this._resumeScheduledActions();
      if (game.roundState && game.roundState.p2 && game.roundState.p2.status !== "pending") this._recordRoundOutcome();
      const phase = game.roundState && game.roundState.phase;
      if (phase === "secret-assignment-selection") this._handleSecretSelection();
      else if (phase === "topic-selection") this._handleTopicSelection();
      else if (phase === "prediction-selection") this._handlePredictionSelection();
      else if (phase === "risk-selection") this._handleRiskSelection();
      else if (phase === "playing") this._handlePlaying();
    }

    _clearScheduled() {
      this.timeouts.forEach((task) => {
        if (task && task.id !== null) global.clearTimeout(task.id);
        if (task) { task.id = null; task.done = true; }
      });
      this.timeouts.clear();
    }

    _getPlan() {
      const key = this._questionKey();
      if (this.plan && this.planQuestionKey === key) return this.plan;
      const state = this.game.roundState;
      if (!state || !state.question) return null;
      this.plan = this.decisions.makePlan(state.question, state.roundType);
      this.planQuestionKey = key;
      this._roundOutcomeRecorded = false;
      return this.plan;
    }

    _schedulePlayerTwoAction(actionKey, delay, callback) {
      const key = this.token + "|" + actionKey;
      if (this.completedKeys.has(key)) return;
      this.completedKeys.add(key);
      this._schedule(delay, callback, this.token);
    }

    _animateCursorTo(methodName, targetIndex, currentIndex, isCurrent, onComplete) {
      const target = Math.max(0, Math.floor(Number(targetIndex) || 0));
      const current = Math.max(0, Math.floor(Number(currentIndex) || 0));
      let remaining = Math.abs(target - current);
      const direction = target === current ? 0 : (target > current ? 1 : -1);
      const moveNext = () => {
        if (typeof isCurrent === "function" && !isCurrent()) return;
        if (remaining <= 0) {
          this._schedule(this.decisions.randomInt(160, 420), () => {
            if (typeof isCurrent === "function" && !isCurrent()) return;
            if (typeof onComplete === "function") onComplete();
          });
          return;
        }
        if (typeof this.game[methodName] !== "function") return;
        const moved = this.game[methodName](2, direction);
        if (moved === false) return;
        remaining -= 1;
        this._schedule(this.timing.sampleStepMs(this.settings.speed, remaining + 1), moveNext);
      };
      moveNext();
    }

    _handleSecretSelection() {
      const assignment = this.game.matchState.secretAssignments;
      if (!assignment || assignment.phase !== "choosing" || Number(assignment.activePlayer) !== 2) return;
      const key = "secret:" + assignment.options.length + ":" + assignment.cursorIndex;
      this._schedulePlayerTwoAction(key, this.timing.sampleThinkingMs(this.settings.speed, "easy"), () => {
        if (this.game.roundState.phase !== "secret-assignment-selection" || assignment.activePlayer !== 2) return;
        const index = this._chooseSecretAssignment(assignment.options || []);
        this._animateCursorTo("moveSecretAssignment", index, Number(assignment.cursorIndex) || 0,
          () => this.game.roundState.phase === "secret-assignment-selection" && assignment.activePlayer === 2,
          () => this.game.confirmSecretAssignment(2, index, false));
      });
    }

    _chooseSecretAssignment(options) {
      if (!options.length) return 0;
      // Предпочтение достижимых целей: не выдаём выполнение автоматически,
      // а выбираем обычную цель из сформированного движком списка.
      const scored = options.map((item, index) => {
        const group = String(item.group || item.category || item.type || "");
        const text = String(item.title || item.description || item.name || "").toLowerCase();
        let score = this.random() * 0.5;
        if (group.indexOf("universal") !== -1 || /ответ|раунд|игр/.test(text)) score += 0.35;
        if (/математ|последователь|сравнен|серия/.test(text)) score += 0.08;
        return { index: index, score: score };
      }).sort((a, b) => b.score - a.score);
      return scored[0].index;
    }

    _handleTopicSelection() {
      const selection = this.game.roundState.topicSelection;
      if (!selection || Number(selection.activePlayer) !== 2) return;
      const options = selection.step === "category" ? selection.categories : selection.difficultyOptions;
      if (!Array.isArray(options) || !options.length) return;
      const key = "topic:" + selection.step + ":" + options.length;
      this._schedulePlayerTwoAction(key, this.timing.sampleThinkingMs(this.settings.speed, "easy"), () => {
        if (this.game.roundState.phase !== "topic-selection" || selection.activePlayer !== 2) return;
        const index = selection.step === "category"
          ? this.decisions.chooseCategory(options)
          : this.decisions.chooseDifficulty(options);
        this._animateCursorTo("moveTopicSelection", index, Number(selection.cursorIndex) || 0,
          () => this.game.roundState.phase === "topic-selection" && selection.activePlayer === 2,
          () => {
            const chosen = options[index];
            if (selection.step === "difficulty" && chosen) this.decisions.recordTopicChoice(selection.selectedCategoryId, chosen.id);
            else if (selection.step === "category" && chosen) this.decisions.recordTopicChoice(chosen.id, null);
            this.game.confirmTopicSelection(2, index);
          });
      });
    }

    _handlePredictionSelection() {
      const selection = this.game.roundState.hiddenPrediction;
      if (!selection || Number(selection.activePlayer) !== 2 || !Array.isArray(selection.options)) return;
      const key = "prediction:" + selection.options.length;
      this._schedulePlayerTwoAction(key, Math.min(this.timing.sampleThinkingMs(this.settings.speed, "easy"), Math.max(250, this._remainingMs() - 200)), () => {
        if (this.game.roundState.phase !== "prediction-selection" || selection.activePlayer !== 2) return;
        const plan = this._getPlan();
        const predicted = this.decisions.predictOpponentOutcome(this.game.roundState.p1, this.game.roundState.question);
        const desired = plan && plan.intendedAction === "refuse" ? "refuse" : plan && plan.intendedAction === "timeout" ? "timeout" : predicted;
        let index = selection.options.findIndex((option) => option && option.id === desired);
        if (index < 0) index = selection.options.findIndex((option) => option && option.id === "wrong");
        if (index < 0) index = 0;
        const currentIndex = Number(selection.cursorIndex && selection.cursorIndex.p2) || 0;
        this._animateCursorTo("moveHiddenPrediction", index, currentIndex,
          () => this.game.roundState.phase === "prediction-selection" && selection.activePlayer === 2,
          () => this.game.confirmHiddenPrediction(2, index, false));
      });
    }

    _handleRiskSelection() {
      const selection = this.game.roundState.confidenceSelection;
      if (!selection || !selection.enabled || selection.locked || selection.choices.p2 !== null) return;
      const key = "risk:" + String(selection.choices.p1);
      this._schedulePlayerTwoAction(key, this.timing.sampleThinkingMs(this.settings.speed, "easy"), () => {
        if (this.game.roundState.phase !== "risk-selection" || selection.choices.p2 !== null) return;
        const plan = this._getPlan();
        const accuracy = plan ? plan.accuracy : 0.55;
        const confidence = plan ? plan.confidence : 0.5;
        const cautiousThreshold = this.settings.confidence === "low" ? 0.66 : this.settings.confidence === "high" ? 0.42 : 0.54;
        const choice = accuracy > cautiousThreshold && (confidence > 0.48 || this.settings.confidence === "high") && this.decisions.chance(0.78)
          ? "confident" : (this.decisions.chance(this.settings.confidence === "high" ? 0.25 : 0.10) ? "confident" : "cautious");
        this.game.selectPlayerConfidence(2, choice, global.performance && performance.now ? performance.now() : Date.now());
      });
    }

    _handlePlaying() {
      const state = this.game.roundState;
      const record = state && state.p2;
      if (!record || record.status !== "pending") return;
      const key = "play:" + this._questionKey();
      this._schedulePlayerTwoAction(key, 0, () => this._beginRoundDecision());
    }

    _beginRoundDecision() {
      const state = this.game.roundState;
      if (!state || state.phase !== "playing" || !state.p2 || state.p2.status !== "pending") return;
      const plan = this._getPlan();
      if (!plan) return;
      const question = state.question || {};
      const thinkMs = this.timing.sampleThinkingMs(this.settings.speed, plan.kind);
      plan.thinkMs = thinkMs;
      const remaining = this._remainingMs();
      if (thinkMs >= remaining - 100) return; // Штатный таймер завершит раунд, если бот не успеет.

      this._schedule(thinkMs, () => {
        if (this.game.roundState.phase !== "playing" || this.game.roundState.p2.status !== "pending") return;
        if (plan.intendedAction === "timeout") return;
        if (this._shouldRefuse(plan, state)) {
          this.game.handlePlayerSkip(2, global.performance && performance.now ? performance.now() : Date.now());
          return;
        }
        this._considerShield(plan);
        if (plan.kind === "math") this._playMath(plan, question);
        else if (plan.kind === "multiple") this._playMultiple(plan);
        else if (plan.kind === "sequence") this._playSequence(plan);
        else this._playSingle(plan, question);
      });
    }

    _shouldRefuse(plan, state) {
      if (!plan || plan.intendedAction === "timeout") return false;
      if (!this.game.matchState.answerOrRefusalEnabled || state.answerOrRefusalAvailable === false) return false;
      if (plan.intendedAction === "refuse") return true;
      // Уверенность задаёт склонность отвечать, не повышая точность.
      const chance = this.settings.confidence === "low" ? 0.14 : this.settings.confidence === "high" ? 0.012 : 0.055;
      return this.decisions.chance(chance);
    }

    _inventoryAvailable(abilityName) {
      const match = this.game.matchState;
      const state = this.game.roundState;
      const inventory = match && match.abilityInventory && match.abilityInventory.p2 && match.abilityInventory.p2[abilityName];
      const ability = state && state.abilities && state.abilities.players && state.abilities.players.p2;
      return Boolean(inventory && Number(inventory.available) > 0 && ability && !ability.used[abilityName]);
    }

    _useAbility(name) {
      return this._inventoryAvailable(name) && this.game.useAbility(2, name, global.performance && performance.now ? performance.now() : Date.now());
    }

    _considerShield(plan) {
      if (!plan || !plan.useShield || !this._inventoryAvailable("shield")) return;
      this._useAbility("shield");
    }

    _playSingle(plan, question) {
      let guess = Number.isInteger(plan.guessedIndex) ? plan.guessedIndex : 0;
      const canFifty = question && Number.isInteger(question.correctIndex) && !question.hasNoCorrectOptions;
      if (plan.useFiftyFifty && canFifty && this._inventoryAvailable("fiftyFifty")) {
        this._useAbility("fiftyFifty");
        const roundAbility = this.game.roundState.abilities.players.p2;
        const options = Array.isArray(roundAbility.fiftyFiftyOptions) ? roundAbility.fiftyFiftyOptions : [];
        if (options.length === 2) {
          // Бот видит только два оставшихся варианта. Он не читает правильный
          // индекс из банка; выбор между ними делается вероятностно.
          if (options.indexOf(guess) === -1) guess = this.decisions.choose(options);
          else if (this.decisions.chance(clamp(0.82 + (plan.confidence - 0.5) * 0.18, 0.72, 0.94))) {
            // Сохраняет собственный предварительный выбор, если он остался среди
            // двух вариантов; иногда сомнение всё же заставляет сменить решение.
          } else guess = options.find((index) => index !== guess);
        }
      } else if (plan.useAnswerCheck && this._inventoryAvailable("answerCheck")) {
        this._useAbility("answerCheck");
        this.game.handlePlayerInput(2, guess, global.performance && performance.now ? performance.now() : Date.now());
        const feedback = this.game.roundState.abilities.players.p2.feedback;
        if (feedback && feedback.isCorrect === false) {
          const alternatives = [0, 1, 2, 3].filter((index) => index !== guess);
          // Проверка сообщает только «неверно». Бот пересматривает ответ,
          // но не получает готовый правильный вариант.
          guess = this.decisions.choose(alternatives);
        }
      }
      if (this.game.roundState.p2.status === "pending") this.game.handlePlayerInput(2, guess, global.performance && performance.now ? performance.now() : Date.now());
    }

    _playMultiple(plan) {
      let choices = Array.isArray(plan.selectedIndices) ? plan.selectedIndices.slice() : [];
      if (this._inventoryAvailable("answerCheck") && plan.useAnswerCheck) {
        const probeIndex = choices.length ? choices[0] : this.decisions.randomInt(0, 3);
        this._useAbility("answerCheck");
        this.game.handlePlayerInput(2, probeIndex, global.performance && performance.now ? performance.now() : Date.now());
        const feedback = this.game.roundState.abilities.players.p2.feedback;
        if (feedback && feedback.isCorrect === false) choices = choices.filter((index) => index !== probeIndex);
        else if (feedback && feedback.isCorrect === true && choices.indexOf(probeIndex) === -1) choices.unshift(probeIndex);
      }
      const total = Math.max(1, choices.length);
      let step = 0;
      let revised = false;
      const shouldRevise = choices.length > 0 && this.decisions.chance(0.13);
      const next = () => {
        if (this.game.roundState.phase !== "playing" || this.game.roundState.p2.status !== "pending") return;
        if (step >= choices.length) {
          if (choices.length) this.game.handlePlayerMultipleSubmit(2, global.performance && performance.now ? performance.now() : Date.now());
          else this.game.handlePlayerMultipleNone(2, global.performance && performance.now ? performance.now() : Date.now());
          return;
        }
        const currentChoice = choices[step];
        this.game.handlePlayerInput(2, currentChoice, global.performance && performance.now ? performance.now() : Date.now());
        step += 1;
        if (!revised && shouldRevise && step === Math.max(1, Math.ceil(choices.length / 2))) {
          revised = true;
          this._schedule(this.timing.sampleStepMs(this.settings.speed, total - step + 1), () => {
            if (this.game.roundState.phase !== "playing" || this.game.roundState.p2.status !== "pending") return;
            // Повторный выбор снимает отметку; бот иногда перепроверяет вариант,
            // прежде чем оставить его в итоговой комбинации.
            this.game.handlePlayerInput(2, currentChoice, global.performance && performance.now ? performance.now() : Date.now());
            this._schedule(this.timing.sampleStepMs(this.settings.speed, total - step + 1), () => {
              if (this.game.roundState.phase !== "playing" || this.game.roundState.p2.status !== "pending") return;
              this.game.handlePlayerInput(2, currentChoice, global.performance && performance.now ? performance.now() : Date.now());
              this._schedule(this.timing.sampleStepMs(this.settings.speed, total - step + 1), next);
            });
          });
          return;
        }
        this._schedule(this.timing.sampleStepMs(this.settings.speed, total - step + 1), next);
      };
      next();
    }

    _playSequence(plan) {
      const choices = Array.isArray(plan.sequenceIndices) ? plan.sequenceIndices.slice() : [];
      if (plan.useAnswerCheck && this._inventoryAvailable("answerCheck")) {
        this._useAbility("answerCheck");
        const probeIndex = choices.length ? choices[0] : 0;
        this.game.handlePlayerInput(2, probeIndex, global.performance && performance.now ? performance.now() : Date.now());
        const feedback = this.game.roundState.abilities.players.p2.feedback;
        if (feedback && feedback.isCorrect === false && choices.length) {
          const alternatives = [0, 1, 2, 3].filter((index) => choices.indexOf(index) === -1);
          if (alternatives.length) choices[0] = this.decisions.choose(alternatives);
        }
      }
      let step = 0;
      let revised = false;
      const shouldRevise = choices.length > 1 && this.decisions.chance(0.15);
      const next = () => {
        if (this.game.roundState.phase !== "playing" || this.game.roundState.p2.status !== "pending") return;
        if (step >= choices.length) {
          if (choices.length) this.game.handlePlayerMultipleSubmit(2, global.performance && performance.now ? performance.now() : Date.now());
          else this.game.handlePlayerMultipleNone(2, global.performance && performance.now ? performance.now() : Date.now());
          return;
        }
        const selected = choices[step];
        this.game.handlePlayerInput(2, selected, global.performance && performance.now ? performance.now() : Date.now());
        step += 1;
        if (!revised && shouldRevise && step === 1) {
          revised = true;
          this._schedule(this.timing.sampleStepMs(this.settings.speed, choices.length - step + 1), () => {
            if (this.game.roundState.phase !== "playing" || this.game.roundState.p2.status !== "pending") return;
            // В последовательности повторный клик отменяет последний элемент.
            this.game.handlePlayerInput(2, selected, global.performance && performance.now ? performance.now() : Date.now());
            this._schedule(this.timing.sampleStepMs(this.settings.speed, choices.length - step + 1), () => {
              if (this.game.roundState.phase !== "playing" || this.game.roundState.p2.status !== "pending") return;
              this.game.handlePlayerInput(2, selected, global.performance && performance.now ? performance.now() : Date.now());
              this._schedule(this.timing.sampleStepMs(this.settings.speed, choices.length - step + 1), next);
            });
          });
          return;
        }
        this._schedule(this.timing.sampleStepMs(this.settings.speed, choices.length - step + 1), next);
      };
      next();
    }

    _playMath(plan, question) {
      let answer = String(plan.mathAnswer == null ? question.correctValue : plan.mathAnswer).slice(0, 4);
      if (!/^\d{1,4}$/.test(answer)) answer = String(question.correctValue || 100);
      const hasRevision = this.decisions.chance(this.settings.confidence === "low" ? 0.20 : 0.09);
      const hasBackspace = answer.length > 1 && this.decisions.chance(this.settings.confidence === "low" ? 0.24 : 0.14);
      const build = (text, onComplete) => {
        let index = 0;
        const typeNext = () => {
          if (this.game.roundState.phase !== "playing" || this.game.roundState.p2.status !== "pending") return;
          if (index >= text.length) { onComplete(); return; }
          this.game.handlePlayerMathDigit(2, text[index], global.performance && performance.now ? performance.now() : Date.now());
          index += 1;
          this._schedule(this.timing.sampleStepMs(this.settings.speed, text.length - index + 1) * 0.62, typeNext);
        };
        typeNext();
      };
      const confirm = () => {
        if (this.game.roundState.phase !== "playing" || this.game.roundState.p2.status !== "pending") return;
        if (plan.useAnswerCheck && this._inventoryAvailable("answerCheck")) {
          this._useAbility("answerCheck");
          const feedback = this.game.roundState.abilities.players.p2.feedback;
          if (feedback && feedback.isCorrect === false && this.decisions.chance(0.45)) {
            this.game.handlePlayerMathClear(2);
            const numeric = clamp(Number(answer) + (this.decisions.chance(0.5) ? 1 : -1), 100, 9999);
            build(String(numeric), () => this.game.handlePlayerMathConfirm(2, global.performance && performance.now ? performance.now() : Date.now()));
            return;
          }
        }
        this.game.handlePlayerMathConfirm(2, global.performance && performance.now ? performance.now() : Date.now());
      };
      const typeFinalAnswer = () => build(answer, () => {
        if (!hasBackspace || typeof this.game.handlePlayerMathBackspace !== "function") { confirm(); return; }
        this._schedule(this.timing.sampleStepMs(this.settings.speed, 2), () => {
          if (this.game.roundState.phase !== "playing" || this.game.roundState.p2.status !== "pending") return;
          this.game.handlePlayerMathBackspace(2);
          this._schedule(this.timing.sampleStepMs(this.settings.speed, 2), () => {
            if (this.game.roundState.phase !== "playing" || this.game.roundState.p2.status !== "pending") return;
            this.game.handlePlayerMathDigit(2, answer[answer.length - 1], global.performance && performance.now ? performance.now() : Date.now());
            confirm();
          });
        });
      });
      if (hasRevision && answer.length > 1) {
        const firstDraft = answer.slice(0, Math.max(1, answer.length - 1));
        build(firstDraft, () => this._schedule(this.timing.sampleStepMs(this.settings.speed, 2), () => {
          this.game.handlePlayerMathClear(2);
          typeFinalAnswer();
        }));
      } else typeFinalAnswer();
    }

    _recordRoundOutcome() {
      if (this._roundOutcomeRecorded) return;
      const record = this.game.roundState && this.game.roundState.p2;
      if (!record || record.status === "pending") return;
      this._roundOutcomeRecorded = true;
      this.decisions.recordOutcome(record.status === "answered" && record.isCorrect === true);
      this.plan = null;
      this.planQuestionKey = "";
    }
  }

  global.GeoBot = Object.freeze({
    DEFAULT_BOT_SETTINGS: DEFAULT_BOT_SETTINGS,
    normalizeBotSettings: normalizeBotSettings,
    BotDecisionEngine: BotDecisionEngine,
    BotTiming: BotTiming,
    BotController: BotController
  });
})(window);
