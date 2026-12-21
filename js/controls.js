/* ==========================================================================
   ВОПРОСИМУС — УПРАВЛЕНИЕ КЛАВИАТУРОЙ И МЫШЬЮ (js/controls.js)
   Использует KeyboardEvent.code (не зависит от русской/английской раскладки ОС)
   ========================================================================== */

(function (global) {
  "use strict";

  // Запрещённые системные клавиши, которые могут нарушить работу браузера или навигации
  const FORBIDDEN_CODES = new Set([
    "Escape", "Tab", "CapsLock", "ShiftLeft", "ShiftRight",
    "ControlLeft", "ControlRight", "AltLeft", "AltRight",
    "MetaLeft", "MetaRight", "ContextMenu", "PrintScreen", "ScrollLock", "Pause",
    "F1", "F2", "F3", "F4", "F5", "F6", "F7", "F8", "F9", "F10", "F11", "F12"
  ]);

  /**
   * Преобразует KeyboardEvent.code в наглядное обозначение для клавиши на экране
   */
  function formatKeyCodeLabel(code) {
    if (!code || typeof code !== "string") return "?";
    if (code.startsWith("Key")) {
      return code.slice(3).toUpperCase();
    }
    if (code.startsWith("Digit")) {
      return code.slice(5);
    }
    if (code.startsWith("Numpad")) {
      const sub = code.slice(6);
      const numMap = {
        Add: "Num+", Subtract: "Num-", Multiply: "Num*", Divide: "Num/", Decimal: "Num."
      };
      return numMap[sub] || ("Num" + sub);
    }
    const specialMap = {
      Space: global.GameI18n && global.GameI18n.getLanguage() === "en" ? "Space" : "Пробел",
      Enter: "Enter",
      NumpadEnter: "Num Enter",
      Backspace: "Backspace",
      Delete: "Delete",
      Insert: "Insert",
      Home: "Home",
      End: "End",
      PageUp: "Page Up",
      PageDown: "Page Down",
      ArrowUp: "↑",
      ArrowDown: "↓",
      ArrowLeft: "←",
      ArrowRight: "→",
      Semicolon: ";",
      Equal: "=",
      Comma: ",",
      Minus: "-",
      Period: ".",
      Slash: "/",
      Backquote: global.GameI18n && global.GameI18n.getLanguage() === "en" ? "Backquote / ~" : "Ё / ~",
      BracketLeft: "[",
      Backslash: "\\",
      IntlBackslash: "Intl Backslash",
      BracketRight: "]",
      Quote: "'"
    };
    return specialMap[code] || code;
  }

  class ControlsManager {
    constructor(settingsManager) {
      this.settingsManager = settingsManager;
      this.soloMode = false;
      this.botMode = false;
      this.onPlayerAnswer = null; // (playerNum: 1|2, optionIndex: 0..3, perfTime: number) => void
      this.onPlayerSkip = null; // (playerNum: 1|2, perfTime: number) => void
      this.onAbilityUse = null; // (playerNum: 1|2, abilityName: string, perfTime: number) => void
      this.onPlayerMultipleSubmit = null;
      this.onPlayerMultipleNone = null;
      this.mathInputMode = false;
      this.onPlayerMathDigit = null;
      this.onPlayerMathConfirm = null;
      this.onPlayerMathClear = null;
      this.onPlayerMathBackspace = null;
      this.networkLocalSide = null;
      this.onPauseRequest = null;
      this.onResumeRequest = null;
      this.multipleChoiceMode = false;
      this.isRoundInputActive = false;
      this.topicSelectionMode = false;
      this.topicSelectionPlayer = null;
      this.onTopicSelectionMove = null;
      this.onTopicSelectionConfirm = null;
      this.secretAssignmentMode = false;
      this.secretAssignmentPlayer = null;
      this.onSecretAssignmentMove = null;
      this.onSecretAssignmentConfirm = null;
      this.confidenceSelectionMode = false;
      this.confidenceSelectionPlayer = null;
      this.onPlayerConfidenceChoice = null;
      this.hiddenPredictionMode = false;
      this.hiddenPredictionPlayer = null;
      this.onHiddenPredictionMove = null;
      this.onHiddenPredictionConfirm = null;

      // Состояние ожидания переназначения клавиши
      this.remapState = {
        active: false,
        player: null, // "p1" | "p2"
        optionIndex: null, // 0..3 или null для действия отказа
        action: "answer",
        onSuccess: null,
        onError: null,
        onCancel: null
      };

      this._boundKeyDown = this._handleKeyDown.bind(this);
      window.addEventListener("keydown", this._boundKeyDown);
    }

    setRoundInputActive(active) {
      this.isRoundInputActive = Boolean(active);
    }

    setSoloMode(active) {
      this.soloMode = Boolean(active);
    }

    setBotMode(active) {
      this.botMode = Boolean(active);
    }

    setNetworkLocalSide(side) {
      this.networkLocalSide = side === 1 || side === 2 ? side : null;
    }

    _profileForPlayer(playerNum) {
      return this.soloMode && Number(playerNum) === 1 ? "solo" : (Number(playerNum) === 1 ? "p1" : "p2");
    }

    _activePlayerNumbers() {
      return this.soloMode || this.botMode ? [1] : [1, 2];
    }

    setTopicSelectionActive(active, playerNum) {
      this.topicSelectionMode = Boolean(active);
      this.topicSelectionPlayer = playerNum === 1 || playerNum === 2 ? playerNum : null;
      if (this.topicSelectionMode) {
        this.setConfidenceSelectionActive(false);
        this.setSecretAssignmentActive(false);
        this.setHiddenPredictionActive(false);
      }
    }

    setSecretAssignmentActive(active, playerNum) {
      this.secretAssignmentMode = Boolean(active);
      this.secretAssignmentPlayer = playerNum === 1 || playerNum === 2 ? playerNum : null;
      if (this.secretAssignmentMode) {
        this.setTopicSelectionActive(false);
        this.setConfidenceSelectionActive(false);
        this.setHiddenPredictionActive(false);
      }
    }

    setHiddenPredictionActive(active, playerNum) {
      this.hiddenPredictionMode = Boolean(active);
      this.hiddenPredictionPlayer = playerNum === 1 || playerNum === 2 ? playerNum : null;
      if (this.hiddenPredictionMode) {
        this.setTopicSelectionActive(false);
        this.setSecretAssignmentActive(false);
        this.setConfidenceSelectionActive(false);
      }
    }

    setConfidenceSelectionActive(active, playerNum) {
      this.confidenceSelectionMode = Boolean(active);
      this.confidenceSelectionPlayer = playerNum === 1 || playerNum === 2 ? playerNum : null;
      if (this.confidenceSelectionMode) {
        this.setTopicSelectionActive(false);
        this.setSecretAssignmentActive(false);
        this.setHiddenPredictionActive(false);
      }
    }

    /**
     * Запуск режима ожидания нажатия новой клавиши для переназначения
     */
    startRemap(playerKey, optionIndex, callbacks, action) {
      this.remapState = {
        active: true,
        player: playerKey,
        optionIndex: optionIndex,
        action: ["skip", "ability", "mechanic", "global", "network"].indexOf(action) !== -1 ? action : "answer",
        onSuccess: callbacks && callbacks.onSuccess ? callbacks.onSuccess : null,
        onError: callbacks && callbacks.onError ? callbacks.onError : null,
        onCancel: callbacks && callbacks.onCancel ? callbacks.onCancel : null
      };
    }

    cancelRemap() {
      if (!this.remapState.active) return;
      const cancelCb = this.remapState.onCancel;
      this.remapState.active = false;
      if (typeof cancelCb === "function") {
        cancelCb();
      }
    }

    /** Возвращает полный список назначений для строгой проверки конфликтов. */
    _getAllBindingEntries() {
      const keybinds = this.settingsManager.state.keybinds || {};
      const entries = [];
      ["p1", "p2", "solo"].forEach((player) => {
        const context = player === "solo" ? "solo" : "duo";
        (Array.isArray(keybinds[player]) ? keybinds[player] : []).forEach((code, index) => {
          entries.push({ code: code, player: player, context: context, action: "answer", optionIndex: index });
        });
        entries.push({ code: keybinds.skip && keybinds.skip[player], player: player, context: context, action: "skip", optionIndex: null });
        ["fiftyFifty", "answerCheck", "shield"].forEach((name) => {
          entries.push({ code: keybinds.abilities && keybinds.abilities[player] && keybinds.abilities[player][name], player: player, context: context, action: "ability", optionIndex: name });
        });
        const mechanics = keybinds.mechanics && keybinds.mechanics[player] || {};
        Object.keys(mechanics).forEach((name) => {
          const value = mechanics[name];
          if (Array.isArray(value)) value.forEach((code, index) => entries.push({
            code: code, player: player, context: context, action: "mechanic", optionIndex: name + "." + index
          }));
          else entries.push({ code: value, player: player, context: context, action: "mechanic", optionIndex: name });
        });
      });
      ["pause", "resume"].forEach((name) => entries.push({
        code: keybinds.global && keybinds.global[name], player: "global", context: "shared", action: "global", optionIndex: name
      }));
      entries.push({
        code: keybinds.network && keybinds.network.mathBackspace,
        player: "network", context: "network", action: "network", optionIndex: "mathBackspace"
      });
      return entries.filter(function (entry) { return typeof entry.code === "string" && entry.code; });
    }

    _isSameBinding(entry, playerKey, optionIndex, action) {
      return entry.player === playerKey && entry.action === action && entry.optionIndex === optionIndex;
    }

    /**
     * Проверка допустимости назначения клавиши и отсутствия конфликтов.
     * В отличие от прежней версии проверяются абсолютно все механики и оба игрока.
     */
    validateAndAssignKey(playerKey, optionIndex, newCode, action) {
      const bindingAction = ["skip", "ability", "mechanic", "global", "network"].indexOf(action) !== -1 ? action : "answer";
      const isGlobalFunctionKey = bindingAction === "global" && (newCode === "F9" || newCode === "F10");
      if (!newCode || (FORBIDDEN_CODES.has(newCode) && !isGlobalFunctionKey) || /^(Shift|Control|Alt|Meta)/.test(newCode)) {
        return {
          ok: false,
          reason: "Системная клавиша «" + formatKeyCodeLabel(newCode) + "» запрещена для назначения."
        };
      }

      const keybinds = this.settingsManager.state.keybinds;
      if (bindingAction === "ability" && ["fiftyFifty", "answerCheck", "shield"].indexOf(optionIndex) === -1) {
        return { ok: false, reason: "Неизвестная способность." };
      }
      if (bindingAction === "mechanic") {
        const mechanicName = String(optionIndex || "");
        const match = mechanicName.match(/^mathDigits\.(\d)$/);
        const validScalar = [
          "topicUp", "topicDown", "topicConfirm", "secretUp", "secretDown", "secretConfirm",
          "hiddenUp", "hiddenDown", "hiddenConfirm", "riskCautious", "riskConfident",
          "multipleSubmit", "multipleNone", "mathConfirm", "mathClear", "mathBackspace"
        ].indexOf(mechanicName) !== -1;
        if (!validScalar && !match) return { ok: false, reason: "Неизвестное действие механики." };
        if (match && Number(match[1]) > 9) return { ok: false, reason: "Допустимы только цифры от 0 до 9." };
      }
      if (bindingAction === "global" && ["pause", "resume"].indexOf(optionIndex) === -1) {
        return { ok: false, reason: "Неизвестное системное действие." };
      }
      if (bindingAction === "network" && optionIndex !== "mathBackspace") {
        return { ok: false, reason: "Неизвестное сетевое действие." };
      }
      if (playerKey !== "p1" && playerKey !== "p2" && playerKey !== "solo" &&
          !(bindingAction === "global" && playerKey === "global") && !(bindingAction === "network" && playerKey === "network")) {
        return { ok: false, reason: "Неизвестный игрок или область назначения." };
      }

      const requestedContext = playerKey === "global" ? "shared" :
        (playerKey === "network" ? "network" : (playerKey === "solo" ? "solo" : "duo"));
      const conflict = this._getAllBindingEntries().find((entry) => {
        if (entry.code !== newCode || this._isSameBinding(entry, playerKey, optionIndex, bindingAction)) return false;
        return entry.context === "shared" || requestedContext === "shared" || entry.context === requestedContext;
      });
      if (conflict) {
        const who = conflict.player === "global" ? "системному действию" :
          (conflict.player === "solo" ? "профилю одиночной игры" : (conflict.player === "p1" ? "Левому игроку" : "Правому игроку"));
        return { ok: false, reason: "Клавиша «" + formatKeyCodeLabel(newCode) + "» уже назначена " + who + ". Сначала измените существующее назначение." };
      }

      if (bindingAction === "skip") keybinds.skip[playerKey] = newCode;
      else if (bindingAction === "ability") keybinds.abilities[playerKey][optionIndex] = newCode;
      else if (bindingAction === "global") keybinds.global[optionIndex] = newCode;
      else if (bindingAction === "network") keybinds.network[optionIndex] = newCode;
      else if (bindingAction === "mechanic") {
        const digitMatch = String(optionIndex).match(/^mathDigits\.(\d)$/);
        if (digitMatch) keybinds.mechanics[playerKey].mathDigits[Number(digitMatch[1])] = newCode;
        else keybinds.mechanics[playerKey][optionIndex] = newCode;
      } else keybinds[playerKey][optionIndex] = newCode;
      this.settingsManager.saveToStorage();
      return { ok: true, code: newCode, label: formatKeyCodeLabel(newCode) };
    }

    _handleKeyDown(event) {
      // Игнорируем автоповтор при зажатой клавише
      if (event.repeat) return;

      const perfNow = performance.now();
      const code = event.code;

      // 1. Если активен режим переназначения клавиши
      if (this.remapState.active) {
        event.preventDefault();
        event.stopPropagation();

        if (code === "Escape") {
          this.cancelRemap();
          return;
        }

        const result = this.validateAndAssignKey(
          this.remapState.player,
          this.remapState.optionIndex,
          code,
          this.remapState.action
        );

        if (result.ok) {
          const cb = this.remapState.onSuccess;
          this.remapState.active = false;
          if (typeof cb === "function") cb(result);
        } else {
          const errCb = this.remapState.onError;
          if (typeof errCb === "function") errCb(result.reason);
        }
        return;
      }

      // Клавиши паузы доступны во время активной игры независимо от того,
      // ожидается ли сейчас ответ или уже открыт выбор уверенности.
      const defaultKeybinds = global.GeoSettings && global.GeoSettings.DEFAULT_KEYBINDS || {};
      const currentKeybinds = this.settingsManager && this.settingsManager.state && this.settingsManager.state.keybinds || {};
      const globalBindings = currentKeybinds.global || defaultKeybinds.global || { pause: "F9", resume: "F10" };
      if (code === globalBindings.pause) {
        event.preventDefault();
        if (typeof this.onPauseRequest === "function") this.onPauseRequest(perfNow);
        return;
      }
      if (code === globalBindings.resume) {
        event.preventDefault();
        if (typeof this.onResumeRequest === "function") this.onResumeRequest(perfNow);
        return;
      }

      // Способности доступны только в фазе ответа. Назначения уникальны, поэтому
      // одно нажатие не может одновременно выбрать ответ и активировать способность.
      if (this.isRoundInputActive && !this.topicSelectionMode && !this.secretAssignmentMode &&
          !this.hiddenPredictionMode && !this.confidenceSelectionMode) {
        const keybinds = this.settingsManager.state.keybinds || {};
        const abilities = keybinds.abilities || {};
        const activeProfiles = this.soloMode ? ["solo"] : (this.botMode ? ["p1"] : ["p1", "p2"]);
        for (const player of activeProfiles) {
          const playerNum = player === "p2" ? 2 : 1;
          const mapped = abilities[player] || {};
          const abilityName = ["fiftyFifty", "answerCheck", "shield"].find(function (name) { return mapped[name] === code; });
          if (abilityName) {
            event.preventDefault();
            if (typeof this.onAbilityUse === "function") this.onAbilityUse(playerNum, abilityName, perfNow);
            return;
          }
        }
      }

      const allKeybinds = this.settingsManager && this.settingsManager.state && this.settingsManager.state.keybinds || {};
      const mechanicsByPlayer = allKeybinds.mechanics || (defaultKeybinds.mechanics || {});
      const mechanicKeys = (playerNum) => mechanicsByPlayer[this._profileForPlayer(playerNum)] || {};
      const matchPlayerAction = (playerNum, actionName) => code === mechanicKeys(playerNum)[actionName];

      // Временные меню поочерёдного выбора имеют собственные независимые назначения.
      if (this.secretAssignmentMode && this.secretAssignmentPlayer) {
        const player = this.secretAssignmentPlayer;
        if (matchPlayerAction(player, "secretUp") || matchPlayerAction(player, "secretDown")) {
          event.preventDefault();
          if (typeof this.onSecretAssignmentMove === "function") {
            this.onSecretAssignmentMove(player, matchPlayerAction(player, "secretUp") ? -1 : 1);
          }
          return;
        }
        if (matchPlayerAction(player, "secretConfirm")) {
          event.preventDefault();
          if (typeof this.onSecretAssignmentConfirm === "function") this.onSecretAssignmentConfirm(player);
          return;
        }
        return;
      }

      if (this.topicSelectionMode && this.topicSelectionPlayer) {
        const player = this.topicSelectionPlayer;
        if (matchPlayerAction(player, "topicUp") || matchPlayerAction(player, "topicDown")) {
          event.preventDefault();
          if (typeof this.onTopicSelectionMove === "function") {
            this.onTopicSelectionMove(player, matchPlayerAction(player, "topicUp") ? -1 : 1);
          }
          return;
        }
        if (matchPlayerAction(player, "topicConfirm")) {
          event.preventDefault();
          if (typeof this.onTopicSelectionConfirm === "function") this.onTopicSelectionConfirm(player);
          return;
        }
        return;
      }

      if (this.hiddenPredictionMode && this.hiddenPredictionPlayer) {
        const player = this.hiddenPredictionPlayer;
        if (matchPlayerAction(player, "hiddenUp") || matchPlayerAction(player, "hiddenDown")) {
          event.preventDefault();
          if (typeof this.onHiddenPredictionMove === "function") {
            this.onHiddenPredictionMove(player, matchPlayerAction(player, "hiddenUp") ? -1 : 1);
          }
          return;
        }
        if (matchPlayerAction(player, "hiddenConfirm")) {
          event.preventDefault();
          if (typeof this.onHiddenPredictionConfirm === "function") this.onHiddenPredictionConfirm(player);
          return;
        }
        return;
      }

      // «Право на риск»: отдельные клавиши осторожного и уверенного выбора.
      if (this.confidenceSelectionMode) {
        for (const playerNum of this._activePlayerNumbers()) {
          if (this.confidenceSelectionPlayer && this.confidenceSelectionPlayer !== playerNum) continue;
          const keys = mechanicKeys(playerNum);
          const choice = code === keys.riskCautious ? "cautious" : (code === keys.riskConfident ? "confident" : null);
          if (!choice) continue;
          event.preventDefault();
          if (typeof this.onPlayerConfidenceChoice === "function") this.onPlayerConfidenceChoice(playerNum, choice, perfNow);
          return;
        }
        return;
      }

      // 2. Если идёт активный раунд — проверяем действия обоих игроков.
      if (!this.isRoundInputActive) return;

      if (this.mathInputMode) {
        // Отказ остаётся доступен и в математическом раунде. Проверяем его
        // до буквенных цифровых дублей, чтобы пользовательские клавиши отказа
        // не перехватывались как цифры.
        const mathKeybinds = this.settingsManager && this.settingsManager.state && this.settingsManager.state.keybinds;
        if (mathKeybinds && mathKeybinds.skip) {
          const skipProfile = this._profileForPlayer(1);
          if (mathKeybinds.skip[skipProfile] === code && typeof this.onPlayerSkip === "function") {
            event.preventDefault();
            this.onPlayerSkip(1, perfNow);
            return;
          }
          if (!this.soloMode && mathKeybinds.skip.p2 === code && !this.botMode && typeof this.onPlayerSkip === "function") {
            event.preventDefault();
            this.onPlayerSkip(2, perfNow);
            return;
          }
        }
        const networkMathBackspace = mathKeybinds && mathKeybinds.network && mathKeybinds.network.mathBackspace;
        if (this.networkLocalSide && code === networkMathBackspace) {
          event.preventDefault();
          if (typeof this.onPlayerMathBackspace === "function") this.onPlayerMathBackspace(this.networkLocalSide);
          return;
        }
        for (const playerNum of this._activePlayerNumbers()) {
          const mathKeys = mechanicKeys(playerNum);
          if (!this.networkLocalSide && code === mathKeys.mathBackspace) {
            event.preventDefault();
            if (typeof this.onPlayerMathBackspace === "function") this.onPlayerMathBackspace(playerNum);
            return;
          }
          if (code === mathKeys.mathConfirm) {
            event.preventDefault();
            if (typeof this.onPlayerMathConfirm === "function") this.onPlayerMathConfirm(playerNum, perfNow);
            return;
          }
          if (code === mathKeys.mathClear) {
            event.preventDefault();
            if (typeof this.onPlayerMathClear === "function") this.onPlayerMathClear(playerNum);
            return;
          }
          const digits = Array.isArray(mathKeys.mathDigits) ? mathKeys.mathDigits : [];
          const digitIndex = digits.indexOf(code);
          if (digitIndex !== -1) {
            event.preventDefault();
            if (typeof this.onPlayerMathDigit === "function") this.onPlayerMathDigit(playerNum, String(digitIndex), perfNow);
            return;
          }
        }
        return;
      }

      if (this.multipleChoiceMode) {
        for (const playerNum of this._activePlayerNumbers()) {
          const keys = mechanicKeys(playerNum);
          if (code === keys.multipleSubmit || code === keys.multipleNone) {
            event.preventDefault();
            if (code === keys.multipleSubmit && typeof this.onPlayerMultipleSubmit === "function") this.onPlayerMultipleSubmit(playerNum, perfNow);
            else if (code === keys.multipleNone && typeof this.onPlayerMultipleNone === "function") this.onPlayerMultipleNone(playerNum, perfNow);
            return;
          }
        }
      }
      if (typeof this.onPlayerAnswer !== "function") return;

      const keybinds = this.settingsManager.state.keybinds;
      const profile = this._profileForPlayer(1);
      if (keybinds.skip) {
        if (keybinds.skip[profile] === code && typeof this.onPlayerSkip === "function") {
          event.preventDefault();
          this.onPlayerSkip(1, perfNow);
          return;
        }
        if (!this.soloMode && keybinds.skip.p2 === code && !this.botMode && typeof this.onPlayerSkip === "function") {
          event.preventDefault();
          this.onPlayerSkip(2, perfNow);
          return;
        }
      }
      const p1Keys = Array.isArray(keybinds[profile]) ? keybinds[profile] : [];
      const p1Index = p1Keys.indexOf(code);
      if (p1Index !== -1) {
        event.preventDefault();
        this.onPlayerAnswer(1, p1Index, perfNow);
        return;
      }

      if (!this.soloMode && !this.botMode) {
        const p2Index = (Array.isArray(keybinds.p2) ? keybinds.p2 : []).indexOf(code);
        if (p2Index !== -1) {
          event.preventDefault();
          this.onPlayerAnswer(2, p2Index, perfNow);
        }
      }
    }

    /**
     * Обработка клика мышью по половине карточки ответа
     * @param {number} playerNum - 1 (левая половина) или 2 (правая половина)
     * @param {number} optionIndex - Индекс варианта ответа (0..3)
     */
    triggerMouseAnswer(playerNum, optionIndex) {
      const perfNow = performance.now();
      if (!this.isRoundInputActive || ((this.soloMode || this.botMode) && Number(playerNum) !== 1) || typeof this.onPlayerAnswer !== "function") {
        return;
      }
      this.onPlayerAnswer(playerNum, optionIndex, perfNow);
    }

    triggerMouseSkip(playerNum) {
      const perfNow = performance.now();
      if (!this.isRoundInputActive || ((this.soloMode || this.botMode) && Number(playerNum) !== 1) || typeof this.onPlayerSkip !== "function") return;
      this.onPlayerSkip(playerNum, perfNow);
    }
  }

  global.GeoControls = {
    FORBIDDEN_CODES: FORBIDDEN_CODES,
    formatKeyCodeLabel: formatKeyCodeLabel,
    ControlsManager: ControlsManager
  };
})(window);
