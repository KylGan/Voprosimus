/* ==========================================================================
   ВОПРОСИМУС — ЦЕНТРАЛИЗОВАННАЯ СИСТЕМА НАЧИСЛЕНИЯ ОЧКОВ И СЕРИЙ
   ========================================================================== */
(function (global) {
  "use strict";
  const SIMULTANEOUS_THRESHOLD_MS = 10.0;
  const REWARD_BY_DIFFICULTY = Object.freeze({ easy: 1, medium: 1.5, hard: 2, multiple: 2 });

  function formatScore(value, withPlusSign) {
    const num = Number(value);
    if (!Number.isFinite(num)) return "0";
    const abs = Math.abs(num);
    const formatted = Number.isInteger(abs) ? String(abs) : abs.toFixed(2).replace(/0+$/, "").replace(/,$/, "").replace(".", ",");
    if (num < 0) return "−" + formatted;
    if (withPlusSign && num > 0) return "+" + formatted;
    return formatted;
  }
  function getStreakBonus(length) {
    if (length === 3) return 1;
    if (length === 4) return 1.5;
    return length >= 5 ? 2 : 0;
  }


  function normalizeSimultaneousThreshold(value) {
    const number = Number(value);
    return Number.isFinite(number) && number >= SIMULTANEOUS_THRESHOLD_MS
      ? number : SIMULTANEOUS_THRESHOLD_MS;
  }

  function outcomeFromDeltas(p1Delta, p2Delta) {
    if (p1Delta > p2Delta + 1e-9) return "p1_win";
    if (p2Delta > p1Delta + 1e-9) return "p2_win";
    return "draw";
  }

  // Единое правило для множественных и последовательных вопросов.
  // При сравнении учитываются только два подтверждённых ответа с валидными
  // временными метками; отказ и тайм-аут сохраняют свои отдельные правила.
  function allocateTimedIndividualScores(options) {
    const cfg = options || {};
    const p1 = cfg.p1 || {};
    const p2 = cfg.p2 || {};
    const base1 = Number(cfg.base1) || 0;
    const base2 = Number(cfg.base2) || 0;
    const bonus1 = Number(cfg.bonus1) || 0;
    const bonus2 = Number(cfg.bonus2) || 0;
    const threshold = normalizeSimultaneousThreshold(cfg.simultaneousThresholdMs);
    const prefix = String(cfg.prefix || "INDIVIDUAL");
    const metric1 = Number.isFinite(cfg.metric1) ? cfg.metric1 : 0;
    const metric2 = Number.isFinite(cfg.metric2) ? cfg.metric2 : 0;
    const comparable = p1.status === "answered" && p2.status === "answered" &&
      typeof p1.responseTimeMs === "number" && Number.isFinite(p1.responseTimeMs) && p1.responseTimeMs >= 0 &&
      typeof p2.responseTimeMs === "number" && Number.isFinite(p2.responseTimeMs) && p2.responseTimeMs >= 0;

    let ratio1 = 1;
    let ratio2 = 1;
    let override1 = null;
    let override2 = null;
    let fasterPlayer = null;
    let timeDiffMs = null;
    let simultaneous = false;
    let situationCode = prefix + "_PERSONAL_SCORE";
    let comparisonText = "Время не удалось сравнить; применён личный расчёт каждого игрока.";

    if (comparable) {
      timeDiffMs = Math.abs(p1.responseTimeMs - p2.responseTimeMs);
      simultaneous = timeDiffMs <= threshold;
      if (simultaneous) {
        ratio1 = 0.5;
        ratio2 = 0.5;
        situationCode = prefix + "_SIMULTANEOUS_HALF";
        comparisonText = "Время практически одинаковое (разница не более " + threshold.toFixed(1).replace(".", ",") + " мс): оба получают по половине личной награды.";
      } else {
        fasterPlayer = p1.responseTimeMs < p2.responseTimeMs ? "p1" : "p2";
        const fastMetric = fasterPlayer === "p1" ? metric1 : metric2;
        const slowMetric = fasterPlayer === "p1" ? metric2 : metric1;
        const fastIsOneBehind = fastMetric === slowMetric - 1;
        const fastHasMore = fastMetric > slowMetric;

        if (fastMetric === slowMetric) {
          if (fasterPlayer === "p1") { ratio1 = 1; ratio2 = 0; }
          else { ratio1 = 0; ratio2 = 1; }
          situationCode = prefix + "_SAME_COUNT_FASTER_" + fasterPlayer.toUpperCase();
          comparisonText = (fasterPlayer === "p1" ? "Левый" : "Правый") + " игрок быстрее при одинаковом количестве правильных элементов и получает свою полную награду; соперник получает 0.";
        } else if (fastIsOneBehind) {
          ratio1 = 0.5;
          ratio2 = 0.5;
          situationCode = prefix + "_FASTER_ONE_LESS_" + fasterPlayer.toUpperCase();
          comparisonText = (fasterPlayer === "p1" ? "Левый" : "Правый") + " игрок быстрее, но имеет на одну правильную позицию/ответ меньше: оба получают половину своей личной награды.";
        } else if (fastHasMore) {
          if (fasterPlayer === "p1") { ratio1 = 1; ratio2 = 0; override2 = -1; }
          else { ratio2 = 1; ratio1 = 0; override1 = -1; }
          situationCode = prefix + "_FASTER_MORE_CORRECT_" + fasterPlayer.toUpperCase();
          comparisonText = (fasterPlayer === "p1" ? "Левый" : "Правый") + " игрок быстрее и дал больше правильных ответов: он получает свою полную награду, соперник — −1.";
        } else {
          // Если более точным оказался медленный игрок, он получает свою
          // полную награду, а быстрый — штраф −1. Взаимное сравнение двух
          // подтверждённых ответов имеет приоритет над компенсацией серии.
          if (fasterPlayer === "p1") { ratio2 = 1; ratio1 = 0; override1 = -1; }
          else { ratio1 = 1; ratio2 = 0; override2 = -1; }
          situationCode = prefix + "_SLOWER_MORE_CORRECT_" + (fasterPlayer === "p1" ? "P2" : "P1");
          comparisonText = (fasterPlayer === "p1" ? "Правый" : "Левый") + " игрок дал больше правильных ответов, несмотря на меньшую скорость: он получает свою полную награду, более быстрый соперник — −1.";
        }
      }
    }

    const allocatedBase1 = override1 !== null ? override1 : base1 * ratio1;
    const allocatedBase2 = override2 !== null ? override2 : base2 * ratio2;
    const allocatedBonus1 = override1 !== null ? 0 : bonus1 * ratio1;
    const allocatedBonus2 = override2 !== null ? 0 : bonus2 * ratio2;
    return {
      comparable,
      threshold,
      timeDiffMs,
      simultaneous,
      fasterPlayer,
      situationCode,
      explanation: comparisonText,
      p1Ratio: ratio1,
      p2Ratio: ratio2,
      p1BaseDelta: allocatedBase1,
      p2BaseDelta: allocatedBase2,
      p1StreakBonus: allocatedBonus1,
      p2StreakBonus: allocatedBonus2,
      p1CompensationApplied: Boolean(cfg.compensated1 && override1 === null && ratio1 > 0),
      p2CompensationApplied: Boolean(cfg.compensated2 && override2 === null && ratio2 > 0),
      p1PreRiskDelta: allocatedBase1 + allocatedBonus1,
      p2PreRiskDelta: allocatedBase2 + allocatedBonus2
    };
  }

  // Отдельная модель начисления контрольных вопросов. Намеренно не принимает
  // состояние серий и не возвращает новых серий: специальный раунд не должен
  // иметь возможности изменить обычную механику серий даже косвенно.
  function evaluateSpecialRound(p1, p2, simultaneousThresholdMs) {
    const threshold = Number.isFinite(Number(simultaneousThresholdMs)) && Number(simultaneousThresholdMs) >= SIMULTANEOUS_THRESHOLD_MS
      ? Number(simultaneousThresholdMs) : SIMULTANEOUS_THRESHOLD_MS;
    const p1Answered = Boolean(p1 && p1.status === "answered" && typeof p1.responseTimeMs === "number");
    const p2Answered = Boolean(p2 && p2.status === "answered" && typeof p2.responseTimeMs === "number");
    const p1Correct = p1Answered && Boolean(p1.isCorrect);
    const p2Correct = p2Answered && Boolean(p2.isCorrect);
    let p1Delta = -5, p2Delta = -5;
    let roundOutcome = "draw", situationCode = "", explanation = "", timeDiffMs = null;

    if (p1Correct && !p2Correct) {
      p1Delta = 10; p2Delta = -5; roundOutcome = "p1_win";
      situationCode = p2Answered ? "SPECIAL_P1_ONLY_CORRECT" : "SPECIAL_P1_CORRECT_P2_TIMEOUT";
      explanation = "Только Левый игрок ответил правильно: +10 очков. Правый игрок " +
        (p2Answered ? "ошибся" : "не успел ответить") + " и теряет 5 очков.";
    } else if (!p1Correct && p2Correct) {
      p1Delta = -5; p2Delta = 10; roundOutcome = "p2_win";
      situationCode = p1Answered ? "SPECIAL_P2_ONLY_CORRECT" : "SPECIAL_P2_CORRECT_P1_TIMEOUT";
      explanation = "Только Правый игрок ответил правильно: +10 очков. Левый игрок " +
        (p1Answered ? "ошибся" : "не успел ответить") + " и теряет 5 очков.";
    } else if (p1Correct && p2Correct) {
      timeDiffMs = Math.abs(p1.responseTimeMs - p2.responseTimeMs);
      if (timeDiffMs <= threshold) {
        p1Delta = 5; p2Delta = 5;
        situationCode = "SPECIAL_BOTH_CORRECT_SIMULTANEOUS";
        explanation = "Одновременный правильный ответ (разница не более " + threshold.toFixed(1).replace(".", ",") + " мс): каждому начислено +5 очков.";
      } else if (p1.responseTimeMs < p2.responseTimeMs) {
        p1Delta = 7; p2Delta = 3; roundOutcome = "p1_win";
        situationCode = "SPECIAL_BOTH_CORRECT_P1_FASTER";
        explanation = "Оба ответили правильно. Левый игрок был быстрее и получает +7 очков, Правый игрок получает +3 очка.";
      } else {
        p1Delta = 3; p2Delta = 7; roundOutcome = "p2_win";
        situationCode = "SPECIAL_BOTH_CORRECT_P2_FASTER";
        explanation = "Оба ответили правильно. Правый игрок был быстрее и получает +7 очков, Левый игрок получает +3 очка.";
      }
    } else if (!p1Answered && !p2Answered) {
      situationCode = "SPECIAL_BOTH_TIMEOUT";
      explanation = "Время истекло: оба игрока не ответили и теряют по 5 очков.";
    } else if (!p1Correct && !p2Correct && p1Answered && p2Answered) {
      situationCode = "SPECIAL_BOTH_WRONG";
      explanation = "Оба игрока ответили неправильно и теряют по 5 очков.";
    } else {
      situationCode = "SPECIAL_WRONG_AND_TIMEOUT";
      explanation = "Один игрок ответил неправильно, второй не успел ответить. Каждый теряет по 5 очков.";
    }

    const p1Skipped = Boolean(p1 && p1.status === "skipped");
    const p2Skipped = Boolean(p2 && p2.status === "skipped");
    if (p1Skipped) p1Delta = -3;
    if (p2Skipped) p2Delta = -3;
    if (p1Skipped || p2Skipped) {
      const describeSpecialAction = function (input, delta) {
        if (input && input.status === "skipped") return "отказался от контрольного вопроса (−3)";
        if (input && input.status === "timeout") return "не успел ответить (" + formatScore(delta, true) + ")";
        if (input && input.status === "answered" && input.isCorrect) return "ответил правильно (" + formatScore(delta, true) + ")";
        return "ответил неправильно (" + formatScore(delta, true) + ")";
      };
      situationCode = p1Skipped && p2Skipped ? "SPECIAL_BOTH_SKIPPED" :
        p1Skipped ? (p2Correct ? "SPECIAL_P1_SKIPPED_P2_CORRECT" : p2Answered ? "SPECIAL_P1_SKIPPED_P2_WRONG" : "SPECIAL_P1_SKIPPED_P2_TIMEOUT") :
        (p1Correct ? "SPECIAL_P1_CORRECT_P2_SKIPPED" : p1Answered ? "SPECIAL_P1_WRONG_P2_SKIPPED" : "SPECIAL_P1_TIMEOUT_P2_SKIPPED");
      explanation = "Контрольный вопрос: Левый игрок " + describeSpecialAction(p1, p1Delta) + "; Правый игрок " + describeSpecialAction(p2, p2Delta) +
        ". За ручной отказ начисляется только фиксированный штраф −3; дополнительный штраф −5 за этот же отказ не применяется.";
      // Если в раунде был ручной отказ, его итоговая дельта может отличаться
      // от штрафа второго игрока. Отражаем реальное сравнение результата раунда.
      roundOutcome = p1Delta > p2Delta ? "p1_win" : p2Delta > p1Delta ? "p2_win" : "draw";
    }

    return {
      roundType: "special", p1Delta, p2Delta, roundOutcome, situationCode,
      explanation, timeDiffMs, simultaneousThresholdMs: threshold,
      p1Correct, p2Correct, p1Skipped, p2Skipped,
      // Явные нулевые значения упрощают аудит: серия/компенсация в спецраунде отсутствуют.
      p1StreakBonus: 0, p2StreakBonus: 0,
      p1CompensatedPenalty: false, p2CompensatedPenalty: false
    };
  }

  function evaluateRound(p1, p2, questionDifficulty, previousStreaks, confidenceSelection, riskConfig, simultaneousThresholdMs, streakOptions) {
    const winStreakEnabled = !streakOptions || streakOptions.winStreakEnabled !== false;
    const threshold = Number.isFinite(Number(simultaneousThresholdMs)) && Number(simultaneousThresholdMs) >= SIMULTANEOUS_THRESHOLD_MS
      ? Number(simultaneousThresholdMs) : SIMULTANEOUS_THRESHOLD_MS;
    if (!Object.prototype.hasOwnProperty.call(REWARD_BY_DIFFICULTY, questionDifficulty)) {
      throw new RangeError("Неизвестная сложность вопроса: " + String(questionDifficulty));
    }
    const reward = REWARD_BY_DIFFICULTY[questionDifficulty];
    const p1Answered = Boolean(p1 && p1.status === "answered" && typeof p1.responseTimeMs === "number");
    const p2Answered = Boolean(p2 && p2.status === "answered" && typeof p2.responseTimeMs === "number");
    const p1Correct = p1Answered && Boolean(p1.isCorrect);
    const p2Correct = p2Answered && Boolean(p2.isCorrect);
    const old = winStreakEnabled
      ? { p1: Math.max(0, Number(previousStreaks && previousStreaks.p1) || 0),
          p2: Math.max(0, Number(previousStreaks && previousStreaks.p2) || 0) }
      : { p1: 0, p2: 0 };
    let p1Delta = 0, p2Delta = 0, roundOutcome = "draw", situationCode = "", explanation = "", timeDiffMs = null;
    let p1Streak = old.p1, p2Streak = old.p2, p1Bonus = 0, p2Bonus = 0, p1Comp = false, p2Comp = false;

    if (p1Correct && p2Correct) {
      timeDiffMs = Math.abs(p1.responseTimeMs - p2.responseTimeMs);
      if (timeDiffMs <= threshold) {
        p1Delta = 0.5; p2Delta = 0.5;
        situationCode = "BOTH_CORRECT_SIMULTANEOUS";
        explanation = "Оба игрока ответили правильно практически одновременно. Каждому начислено +0,5 очка; серии сохранены.";
      } else if (p1.responseTimeMs < p2.responseTimeMs) {
        p1Streak += 1; p1Bonus = getStreakBonus(p1Streak);
        p1Delta = reward + p1Bonus; roundOutcome = "p1_win";
        situationCode = "BOTH_CORRECT_P1_FASTER";
        explanation = "Оба ответили правильно, но Левый игрок был быстрее: " + formatScore(reward, true) + " обычных очков" +
          (p1Bonus ? " и " + formatScore(p1Bonus, true) + " за серию" : "") + ". Серия Правого игрока сохранена.";
      } else {
        p2Streak += 1; p2Bonus = getStreakBonus(p2Streak);
        p2Delta = reward + p2Bonus; roundOutcome = "p2_win";
        situationCode = "BOTH_CORRECT_P2_FASTER";
        explanation = "Оба ответили правильно, но Правый игрок был быстрее: " + formatScore(reward, true) + " обычных очков" +
          (p2Bonus ? " и " + formatScore(p2Bonus, true) + " за серию" : "") + ". Серия Левого игрока сохранена.";
      }
    } else if (p1Correct && !p2Correct) {
      p1Streak += 1; p1Bonus = getStreakBonus(p1Streak);
      p1Delta = reward + p1Bonus; p2Comp = old.p1 >= 3;
      p2Delta = p2Comp ? -0.5 : -1; p2Streak = 0; roundOutcome = "p1_win";
      situationCode = p2Answered ? "P1_CORRECT_P2_WRONG" : "P1_CORRECT_P2_TIMEOUT";
      explanation = "Левый игрок ответил правильно (" + formatScore(reward + p1Bonus, true) + "), Правый игрок " +
        (p2Answered ? "дал неверный ответ" : "не успел ответить") + " (" + (p2Comp ? "−0,5: компенсация за активную серию соперника" : "−1") + ").";
    } else if (!p1Correct && p2Correct) {
      p2Streak += 1; p2Bonus = getStreakBonus(p2Streak);
      p2Delta = reward + p2Bonus; p1Comp = old.p2 >= 3;
      p1Delta = p1Comp ? -0.5 : -1; p1Streak = 0; roundOutcome = "p2_win";
      situationCode = p1Answered ? "P2_CORRECT_P1_WRONG" : "P2_CORRECT_P1_TIMEOUT";
      explanation = "Правый игрок ответил правильно (" + formatScore(reward + p2Bonus, true) + "), Левый игрок " +
        (p1Answered ? "дал неверный ответ" : "не успел ответить") + " (" + (p1Comp ? "−0,5: компенсация за активную серию соперника" : "−1") + ").";
    } else {
      p1Delta = -1; p2Delta = -1; p1Streak = 0; p2Streak = 0;
      if (p1Answered && p2Answered) {
        situationCode = "BOTH_WRONG"; explanation = "Оба игрока выбрали неправильный вариант (по −1 очку каждому); обе серии сброшены.";
      } else if (!p1Answered && !p2Answered) {
        situationCode = "BOTH_TIMEOUT"; explanation = "Время вышло: оба игрока не успели ответить (по −1 очку каждому); обе серии сброшены.";
      } else {
        situationCode = "ONE_WRONG_ONE_TIMEOUT"; explanation = "Один игрок ошибся, второй не успел ответить (по −1 очку каждому); обе серии сброшены.";
      }
    }
    const p1Skipped = Boolean(p1 && p1.status === "skipped");
    const p2Skipped = Boolean(p2 && p2.status === "skipped");
    // Ручной отказ не считается ошибкой/тайм-аутом и не получает компенсацию
    // за серию соперника. Его точный штраф заранее вычисляет GameEngine.
    if (p1Skipped) {
      p1Delta = Number.isFinite(p1.skipPenalty) ? p1.skipPenalty : 0;
      p1Streak = 0; p1Bonus = 0; p1Comp = false;
    }
    if (p2Skipped) {
      p2Delta = Number.isFinite(p2.skipPenalty) ? p2.skipPenalty : 0;
      p2Streak = 0; p2Bonus = 0; p2Comp = false;
    }
    if (p1Skipped || p2Skipped) {
      const describeAction = function (input, delta) {
        if (input && input.status === "skipped") return "отказался от ответа (" + formatScore(delta, true) + ")";
        if (input && input.status === "timeout") return "не успел ответить (" + formatScore(delta, true) + ")";
        if (input && input.status === "answered" && input.isCorrect) return "ответил правильно (" + formatScore(delta, true) + ")";
        return "ответил неправильно (" + formatScore(delta, true) + ")";
      };
      situationCode = p1Skipped && p2Skipped ? "BOTH_SKIPPED" :
        p1Skipped ? (p2Correct ? "P1_SKIPPED_P2_CORRECT" : p2Answered ? "P1_SKIPPED_P2_WRONG" : "P1_SKIPPED_P2_TIMEOUT") :
        (p1Correct ? "P1_CORRECT_P2_SKIPPED" : p1Answered ? "P1_WRONG_P2_SKIPPED" : "P1_TIMEOUT_P2_SKIPPED");
      explanation = "Левый игрок " + describeAction(p1, p1Delta) + "; Правый игрок " + describeAction(p2, p2Delta) +
        ". Ручной отказ не считается ошибкой или тайм-аутом; он сбрасывает положительную серию отказавшегося игрока, но не запускает компенсацию штрафа соперника.";
    }

    // «Право на риск» применяется ПОСЛЕ штатного начисления. Поэтому выбор
    // уверенности не влияет на скорость, исход раунда, серии или само право
    // на компенсацию; он изменяет только итоговую дельту конкретного игрока.
    const riskEnabled = Boolean(confidenceSelection && confidenceSelection.enabled);
    const riskChoices = confidenceSelection && confidenceSelection.choices ? confidenceSelection.choices : {};
    const riskAutoSelected = confidenceSelection && confidenceSelection.autoSelected ? confidenceSelection.autoSelected : {};
    const riskChoiceTimes = confidenceSelection && confidenceSelection.choiceTimesMs ? confidenceSelection.choiceTimesMs : {};
    const riskSelectedAt = confidenceSelection && confidenceSelection.selectedAt ? confidenceSelection.selectedAt : {};
    const confidentCorrectBonus = riskConfig && Number.isFinite(Number(riskConfig.confidentCorrectBonus))
      ? Math.max(0, Number(riskConfig.confidentCorrectBonus)) : 0.5;
    const cautiousWrongPenalty = riskConfig && Number.isFinite(Number(riskConfig.cautiousWrongPenalty))
      ? Math.max(0, Number(riskConfig.cautiousWrongPenalty)) : 1;
    const confidentWrongPenalty = riskConfig && Number.isFinite(Number(riskConfig.confidentWrongPenalty))
      ? Math.max(cautiousWrongPenalty, Number(riskConfig.confidentWrongPenalty)) : 1.5;
    const p1PreRiskDelta = p1Delta;
    const p2PreRiskDelta = p2Delta;

    function confidenceResult(input, playerKey) {
      if (!riskEnabled) return null;
      const choice = riskChoices[playerKey] === "confident" ? "confident" : "cautious";
      const answered = Boolean(input && input.status === "answered" && typeof input.responseTimeMs === "number");
      const correct = answered && Boolean(input.isCorrect);
      const outcome = input && input.status === "skipped" ? "skipped" : answered ? (correct ? "correct" : "wrong") : "timeout";
      let modifier = 0;
      if (choice === "confident" && correct) modifier = confidentCorrectBonus;
      else if (choice === "confident" && answered && !correct) modifier = -(confidentWrongPenalty - cautiousWrongPenalty);
      return {
        enabled: true,
        choice: choice,
        autoSelected: Boolean(riskAutoSelected[playerKey]),
        choiceTimeMs: Number.isFinite(riskChoiceTimes[playerKey]) ? riskChoiceTimes[playerKey] : null,
        selectedAt: typeof riskSelectedAt[playerKey] === "string" ? riskSelectedAt[playerKey] : null,
        outcome: outcome,
        modifier: modifier
      };
    }

    const p1Confidence = confidenceResult(p1, "p1");
    const p2Confidence = confidenceResult(p2, "p2");
    const p1ConfidenceDelta = p1Confidence ? p1Confidence.modifier : 0;
    const p2ConfidenceDelta = p2Confidence ? p2Confidence.modifier : 0;
    p1Delta += p1ConfidenceDelta;
    p2Delta += p2ConfidenceDelta;
    if (p1Skipped || p2Skipped) {
      // При отказе сравниваем конечные дельты после всех применимых правил:
      // бесплатный отказ может оказаться лучше ошибки/тайм-аута, а уверенная
      // ошибка соперника может изменить итог раунда.
      roundOutcome = p1Delta > p2Delta ? "p1_win" : p2Delta > p1Delta ? "p2_win" : "draw";
    }

    if (riskEnabled) {
      const notes = [];
      [["Левый игрок", p1Confidence], ["Правый игрок", p2Confidence]].forEach(function (item) {
        const label = item[0], risk = item[1];
        if (!risk) return;
        if (risk.outcome === "timeout") {
          notes.push(label + ": тайм-аут — стандартный штраф −1 независимо от уверенности.");
        } else if (risk.outcome === "skipped") {
          notes.push(label + ": отказ обработан отдельным правилом, без дополнительного модификатора уверенности.");
        } else if (risk.choice === "confident" && risk.outcome === "correct") {
          notes.push(label + ": уверенный правильный ответ, дополнительно " + formatScore(risk.modifier, true) + ".");
        } else if (risk.choice === "confident" && risk.outcome === "wrong") {
          notes.push(label + ": уверенная ошибка, дополнительное снижение " + formatScore(risk.modifier) + ".");
        } else {
          notes.push(label + ": выбран вариант «Осторожно», стандартный результат.");
        }
      });
      if (notes.length) explanation += " " + notes.join(" ");
    }

    return {
      p1Delta, p2Delta, roundOutcome, situationCode, explanation, timeDiffMs,
      questionDifficulty, correctReward: reward,
      p1PreRiskDelta: p1PreRiskDelta, p2PreRiskDelta: p2PreRiskDelta,
      p1BaseDelta: p1PreRiskDelta - p1Bonus, p2BaseDelta: p2PreRiskDelta - p2Bonus,
      p1ConfidenceDelta: p1ConfidenceDelta, p2ConfidenceDelta: p2ConfidenceDelta,
      confidenceEnabled: riskEnabled,
      confidence: { enabled: riskEnabled, p1: p1Confidence, p2: p2Confidence },
      previousStreaks: old, streaks: { p1: p1Streak, p2: p2Streak },
      p1StreakBonus: p1Bonus, p2StreakBonus: p2Bonus,
      p1CompensatedPenalty: p1Comp, p2CompensatedPenalty: p2Comp,
      p1StreakBroken: old.p1 > 0 && p1Streak === 0,
      p2StreakBroken: old.p2 > 0 && p2Streak === 0
    };
  }


  // Новая модель множественного вопроса.
  // Число зачтённых ответов = выбранные правильные − выбранные неправильные.
  // Частичный положительный результат даёт очки, но не меняет серии.
  function evaluateMultipleRound(p1, p2, question, previousStreaks, confidenceSelection, riskConfig, simultaneousThresholdMs, streakOptions) {
    const correctIndices = Array.isArray(question && question.correctIndices) ? question.correctIndices.slice() : [];
    const correctSet = new Set(correctIndices);
    const correctCount = correctSet.size;
    const winStreakEnabled = !streakOptions || streakOptions.winStreakEnabled !== false;
    const old = winStreakEnabled
      ? { p1: Math.max(0, Number(previousStreaks && previousStreaks.p1) || 0), p2: Math.max(0, Number(previousStreaks && previousStreaks.p2) || 0) }
      : { p1: 0, p2: 0 };
    const inputs = { p1: p1 || {}, p2: p2 || {} };

    function rewardForNet(netCorrect, exact) {
      if (exact && correctCount === 0) return 1.5;
      if (netCorrect >= 1) return 1.5 + (netCorrect - 1) * 0.5;
      return -1;
    }

    function scorePlayer(input, key) {
      const answered = input.status === "answered";
      const selected = new Set((Array.isArray(input.selectedIndices) ? input.selectedIndices : []).filter(function (index) {
        return Number.isInteger(index) && index >= 0 && index < 4;
      }));
      let selectedCorrect = 0;
      let selectedWrong = 0;
      let classifiedCorrect = 0;
      for (let i = 0; i < 4; i++) {
        const chosen = selected.has(i);
        const isCorrectOption = correctSet.has(i);
        if (chosen && isCorrectOption) selectedCorrect += 1;
        if (chosen && !isCorrectOption) selectedWrong += 1;
        if (chosen === isCorrectOption) classifiedCorrect += 1;
      }
      const netCorrect = answered ? selectedCorrect - selectedWrong : null;
      const accuracy = answered ? classifiedCorrect / 4 : null;
      const exact = Boolean(answered && selectedCorrect === correctCount && selectedWrong === 0);
      const base = input.status === "skipped"
        ? (Number.isFinite(Number(input.skipPenalty)) ? Number(input.skipPenalty) : 0)
        : input.status === "timeout" ? -1
          : answered ? rewardForNet(netCorrect, exact) : 0;
      const riskSuccess = answered && (correctCount === 0 ? exact : selectedCorrect >= Math.max(0, correctCount - 1));

      const streakBefore = old[key];
      let streakAfter = streakBefore;
      let streakBonus = 0;
      if (winStreakEnabled) {
        if (input.status === "answered") {
          if (exact) {
            streakAfter += 1;
            streakBonus = getStreakBonus(streakAfter);
          } else if (netCorrect !== null && netCorrect < 1) {
            streakAfter = 0;
          }
        } else if (input.status === "skipped" || input.status === "timeout") {
          streakAfter = 0;
        }
      } else {
        streakAfter = 0;
      }

      return {
        answered, accuracy, exact, riskSuccess, base, netCorrect,
        selectedCorrect, selectedWrong,
        failed: input.status === "timeout" || (answered && !exact && netCorrect < 1),
        skipped: input.status === "skipped",
        streakBefore, streakAfter, streakBonus
      };
    }

    const a = scorePlayer(inputs.p1, "p1");
    const b = scorePlayer(inputs.p2, "p2");
    const result = {
      roundType: "normal", multiple: true, correctCount,
      p1Delta: 0, p2Delta: 0, p1BaseDelta: 0, p2BaseDelta: 0,
      p1PreRiskDelta: 0, p2PreRiskDelta: 0, p1ConfidenceDelta: 0, p2ConfidenceDelta: 0,
      p1StreakBonus: 0, p2StreakBonus: 0, p1SpeedBonus: 0, p2SpeedBonus: 0,
      p1CompensatedPenalty: false, p2CompensatedPenalty: false,
      p1StreakBroken: false, p2StreakBroken: false,
      previousStreaks: old, streaks: { p1: a.streakAfter, p2: b.streakAfter },
      p1Accuracy: a.accuracy, p2Accuracy: b.accuracy,
      p1Exact: a.exact, p2Exact: b.exact,
      p1NetCorrect: a.netCorrect, p2NetCorrect: b.netCorrect,
      p1SelectedCorrect: a.selectedCorrect, p2SelectedCorrect: b.selectedCorrect,
      p1SelectedWrong: a.selectedWrong, p2SelectedWrong: b.selectedWrong,
      roundOutcome: "draw", situationCode: "MULTIPLE_PERSONAL_SCORE",
      explanation: "",
      simultaneousThresholdMs: normalizeSimultaneousThreshold(simultaneousThresholdMs), timeDiffMs: null,
      confidence: { enabled: Boolean(confidenceSelection && confidenceSelection.enabled), p1: null, p2: null }
    };

    // Сохраняем исходную компенсацию и индивидуальные штрафы до сравнения.
    let base1 = a.base, base2 = b.base;
    let bonus1 = a.streakBonus, bonus2 = b.streakBonus;
    if (a.exact && b.failed && !b.skipped && a.streakBefore >= 3) {
      base2 = -0.5; bonus2 = 0; result.p2CompensatedPenalty = true;
    }
    if (b.exact && a.failed && !a.skipped && b.streakBefore >= 3) {
      base1 = -0.5; bonus1 = 0; result.p1CompensatedPenalty = true;
    }
    if (a.skipped) { base1 = Number.isFinite(Number(inputs.p1.skipPenalty)) ? Number(inputs.p1.skipPenalty) : 0; bonus1 = 0; }
    if (b.skipped) { base2 = Number.isFinite(Number(inputs.p2.skipPenalty)) ? Number(inputs.p2.skipPenalty) : 0; bonus2 = 0; }

    const allocation = allocateTimedIndividualScores({
      p1: inputs.p1, p2: inputs.p2,
      metric1: a.selectedCorrect, metric2: b.selectedCorrect,
      base1, base2, bonus1, bonus2,
      compensated1: result.p1CompensatedPenalty, compensated2: result.p2CompensatedPenalty,
      simultaneousThresholdMs, prefix: "MULTIPLE"
    });

    const riskEnabled = Boolean(confidenceSelection && confidenceSelection.enabled);
    const choices = confidenceSelection && confidenceSelection.choices ? confidenceSelection.choices : {};
    const autoSelected = confidenceSelection && confidenceSelection.autoSelected ? confidenceSelection.autoSelected : {};
    const choiceTimes = confidenceSelection && confidenceSelection.choiceTimesMs ? confidenceSelection.choiceTimesMs : {};
    const selectedAt = confidenceSelection && confidenceSelection.selectedAt ? confidenceSelection.selectedAt : {};
    const cautiousPenalty = riskConfig && Number.isFinite(Number(riskConfig.cautiousWrongPenalty)) ? Math.max(0, Number(riskConfig.cautiousWrongPenalty)) : 1;
    const confidentWrongPenalty = riskConfig && Number.isFinite(Number(riskConfig.confidentWrongPenalty)) ? Math.max(cautiousPenalty, Number(riskConfig.confidentWrongPenalty)) : 1.5;
    const confidentCorrectBonus = riskConfig && Number.isFinite(Number(riskConfig.confidentCorrectBonus)) ? Math.max(0, Number(riskConfig.confidentCorrectBonus)) : 0.5;

    function applyConfidence(input, key, playerResult) {
      if (!riskEnabled) return null;
      const choice = choices[key] === "confident" ? "confident" : "cautious";
      const outcomeLabel = input.status === "skipped" ? "skipped"
        : playerResult.answered ? (playerResult.riskSuccess ? "correct" : "wrong") : "timeout";
      const modifier = input.status === "skipped" || input.status === "timeout" ? 0
        : choice === "confident" && playerResult.riskSuccess ? confidentCorrectBonus
          : choice === "confident" && playerResult.answered ? -(confidentWrongPenalty - cautiousPenalty) : 0;
      return {
        enabled: true, choice, autoSelected: Boolean(autoSelected[key]),
        choiceTimeMs: Number.isFinite(choiceTimes[key]) ? choiceTimes[key] : null,
        selectedAt: typeof selectedAt[key] === "string" ? selectedAt[key] : null,
        outcome: outcomeLabel, modifier
      };
    }

    const p1Confidence = applyConfidence(inputs.p1, "p1", a);
    const p2Confidence = applyConfidence(inputs.p2, "p2", b);
    const confidence1 = p1Confidence ? p1Confidence.modifier : 0;
    const confidence2 = p2Confidence ? p2Confidence.modifier : 0;

    result.p1BaseDelta = allocation.p1BaseDelta;
    result.p2BaseDelta = allocation.p2BaseDelta;
    result.p1CompensatedPenalty = allocation.p1CompensationApplied;
    result.p2CompensatedPenalty = allocation.p2CompensationApplied;
    result.p1StreakBonus = allocation.p1StreakBonus;
    result.p2StreakBonus = allocation.p2StreakBonus;
    result.p1PreRiskDelta = allocation.p1PreRiskDelta;
    result.p2PreRiskDelta = allocation.p2PreRiskDelta;
    result.p1ConfidenceDelta = confidence1;
    result.p2ConfidenceDelta = confidence2;
    result.p1Delta = allocation.p1PreRiskDelta + confidence1;
    result.p2Delta = allocation.p2PreRiskDelta + confidence2;
    result.p1SpeedRatio = allocation.p1Ratio;
    result.p2SpeedRatio = allocation.p2Ratio;
    result.speedCompared = allocation.comparable;
    result.fasterPlayer = allocation.fasterPlayer;
    result.timeDiffMs = allocation.timeDiffMs;
    result.simultaneous = allocation.simultaneous;
    result.simultaneousThresholdMs = allocation.threshold;
    result.roundOutcome = outcomeFromDeltas(result.p1Delta, result.p2Delta);
    result.situationCode = allocation.situationCode;
    result.confidence = { enabled: riskEnabled, p1: p1Confidence, p2: p2Confidence };
    result.confidenceEnabled = riskEnabled;
    result.p1StreakBroken = a.streakBefore > 0 && a.streakAfter === 0;
    result.p2StreakBroken = b.streakBefore > 0 && b.streakAfter === 0;
    result.correctReward = correctCount === 0 ? 1.5 : 1.5 + Math.max(0, correctCount - 1) * 0.5;
    result.explanation = allocation.explanation + " Итог: Левый игрок — " + (a.answered ? "" + a.selectedCorrect + " верных, " + a.selectedWrong + " неверных" : a.skipped ? "отказ" : "тайм-аут") +
      " (" + formatScore(result.p1Delta, true) + "); Правый игрок — " + (b.answered ? "" + b.selectedCorrect + " верных, " + b.selectedWrong + " неверных" : b.skipped ? "отказ" : "тайм-аут") + " (" + formatScore(result.p2Delta, true) + ").";
    if (riskEnabled) {
      [["Левый игрок", p1Confidence], ["Правый игрок", p2Confidence]].forEach(function (entry) {
        const risk = entry[1];
        if (!risk) return;
        if (risk.outcome === "skipped") result.explanation += " " + entry[0] + ": отказ обработан отдельно, без модификатора уверенности.";
        else if (risk.choice === "confident" && risk.outcome === "correct") result.explanation += " " + entry[0] + ": уверенность засчитана (максимум или на один правильный ответ меньше), бонус " + formatScore(risk.modifier, true) + ".";
        else if (risk.choice === "confident" && risk.outcome === "wrong") result.explanation += " " + entry[0] + ": выбранная уверенность не подтвердилась, дополнительный модификатор " + formatScore(risk.modifier, true) + ".";
      });
    }
    return result;
  }

  // Контрольный множественный вопрос использует ту же шкалу ответа (1,5–3),
  // но сохраняет специальные штрафы контрольного раунда и не меняет серии.
  function evaluateSpecialMultipleRound(p1, p2, question, simultaneousThresholdMs) {
    const correctSet = new Set(Array.isArray(question && question.correctIndices) ? question.correctIndices : []);
    const correctCount = correctSet.size;
    function score(input) {
      if (!input || input.status === "timeout" || input.status === "pending") {
        return { answered: false, skipped: false, exact: false, net: null, accuracy: null, selectedCorrect: 0, selectedWrong: 0, base: -5 };
      }
      if (input.status === "skipped") {
        return { answered: false, skipped: true, exact: false, net: null, accuracy: null, selectedCorrect: 0, selectedWrong: 0,
          base: Number.isFinite(Number(input.skipPenalty)) ? Number(input.skipPenalty) : -3 };
      }
      const answered = input.status === "answered";
      const selected = new Set((Array.isArray(input.selectedIndices) ? input.selectedIndices : []).filter(function (index) {
        return Number.isInteger(index) && index >= 0 && index < 4;
      }));
      let selectedCorrect = 0, selectedWrong = 0, classifiedCorrect = 0;
      for (let i = 0; i < 4; i++) {
        const chosen = selected.has(i), correct = correctSet.has(i);
        if (chosen && correct) selectedCorrect++;
        if (chosen && !correct) selectedWrong++;
        if (chosen === correct) classifiedCorrect++;
      }
      const net = answered ? selectedCorrect - selectedWrong : null;
      const exact = Boolean(answered && selectedCorrect === correctCount && selectedWrong === 0);
      const base = !answered ? -5 : (exact && correctCount === 0 ? 1.5 : net >= 1 ? 1.5 + (net - 1) * 0.5 : -5);
      return { answered, skipped: false, exact, net, accuracy: answered ? classifiedCorrect / 4 : null,
        selectedCorrect, selectedWrong, base };
    }
    const a = score(p1 || {}), b = score(p2 || {});
    const allocation = allocateTimedIndividualScores({
      p1: p1 || {}, p2: p2 || {}, metric1: a.selectedCorrect, metric2: b.selectedCorrect,
      base1: a.base, base2: b.base, simultaneousThresholdMs, prefix: "SPECIAL_MULTIPLE"
    });
    const d1 = allocation.p1PreRiskDelta, d2 = allocation.p2PreRiskDelta;
    function summary(label, player, delta) {
      const status = player.skipped ? "отказ" : !player.answered ? "тайм-аут/нет ответа" : player.selectedCorrect + " верных, " + player.selectedWrong + " неверных";
      return label + " — " + status + " (" + formatScore(delta, true) + ")";
    }
    return {
      roundType: "special", multiple: true, correctCount,
      p1Delta: d1, p2Delta: d2, p1BaseDelta: d1, p2BaseDelta: d2,
      roundOutcome: outcomeFromDeltas(d1, d2), situationCode: allocation.situationCode,
      explanation: "Контрольный множественный вопрос: " + allocation.explanation + " " + summary("Левый игрок", a, d1) + ". " + summary("Правый игрок", b, d2) + ".",
      timeDiffMs: allocation.timeDiffMs, simultaneousThresholdMs: allocation.threshold,
      speedCompared: allocation.comparable, fasterPlayer: allocation.fasterPlayer, simultaneous: allocation.simultaneous,
      p1Correct: a.exact, p2Correct: b.exact,
      p1Accuracy: a.accuracy, p2Accuracy: b.accuracy,
      p1NetCorrect: a.net, p2NetCorrect: b.net,
      p1SelectedCorrect: a.selectedCorrect, p2SelectedCorrect: b.selectedCorrect,
      p1SelectedWrong: a.selectedWrong, p2SelectedWrong: b.selectedWrong,
      p1Skipped: a.skipped, p2Skipped: b.skipped,
      p1StreakBonus: 0, p2StreakBonus: 0,
      p1CompensatedPenalty: false, p2CompensatedPenalty: false
    };
  }

  // Последовательность оценивается по совпадениям на тех же позициях.
  // После подсчёта точности время реакции распределяет личную награду
  // по тем же правилам, что и для множественных вопросов.
  function evaluateSequenceRound(p1, p2, question, previousStreaks, confidenceSelection, riskConfig, simultaneousThresholdMs, streakOptions) {
    const expected = Array.isArray(question && question.correctSequenceIndices)
      ? question.correctSequenceIndices.slice() : [];
    if (expected.length < 2 || expected.length > 4) throw new RangeError("Последовательность должна содержать от двух до четырёх позиций.");
    const winStreakEnabled = !streakOptions || streakOptions.winStreakEnabled !== false;
    const old = winStreakEnabled
      ? { p1: Math.max(0, Number(previousStreaks && previousStreaks.p1) || 0), p2: Math.max(0, Number(previousStreaks && previousStreaks.p2) || 0) }
      : { p1: 0, p2: 0 };
    const inputs = { p1: p1 || {}, p2: p2 || {} };

    function rewardForPositions(count) {
      return count >= 1 ? 1.5 + (Math.min(4, count) - 1) * 0.5 : -1;
    }
    function scorePlayer(input, key) {
      const answered = input.status === "answered";
      const selected = (Array.isArray(input.selectedIndices) ? input.selectedIndices : []).filter(function (index) {
        return Number.isInteger(index) && index >= 0 && index < 4;
      });
      let correctPositions = 0;
      for (let i = 0; i < expected.length; i++) if (selected[i] === expected[i]) correctPositions += 1;
      const exact = Boolean(answered && selected.length === expected.length && correctPositions === expected.length);
      const accuracy = answered ? correctPositions / Math.max(expected.length, selected.length) : null;
      const base = input.status === "skipped"
        ? (Number.isFinite(Number(input.skipPenalty)) ? Number(input.skipPenalty) : 0)
        : input.status === "timeout" ? -1
          : answered ? rewardForPositions(correctPositions) : 0;
      const riskSuccess = answered && correctPositions >= Math.max(0, expected.length - 1);
      const streakBefore = old[key];
      let streakAfter = streakBefore;
      let streakBonus = 0;
      if (winStreakEnabled && exact) {
        streakAfter += 1;
        streakBonus = getStreakBonus(streakAfter);
      } else if (input.status === "skipped" || input.status === "timeout" || !winStreakEnabled) {
        streakAfter = 0;
      }
      return {
        answered, selected, correctPositions, accuracy, exact, riskSuccess, base,
        failed: input.status === "timeout" || (answered && correctPositions === 0),
        skipped: input.status === "skipped", streakBefore, streakAfter, streakBonus
      };
    }

    const a = scorePlayer(inputs.p1, "p1"), b = scorePlayer(inputs.p2, "p2");
    const result = {
      roundType: "normal", sequence: true, sequenceLength: expected.length,
      p1Delta: 0, p2Delta: 0, p1BaseDelta: 0, p2BaseDelta: 0,
      p1PreRiskDelta: 0, p2PreRiskDelta: 0, p1ConfidenceDelta: 0, p2ConfidenceDelta: 0,
      p1StreakBonus: 0, p2StreakBonus: 0, p1SpeedBonus: 0, p2SpeedBonus: 0,
      p1CompensatedPenalty: false, p2CompensatedPenalty: false,
      p1StreakBroken: false, p2StreakBroken: false,
      previousStreaks: old, streaks: { p1: a.streakAfter, p2: b.streakAfter },
      p1Accuracy: a.accuracy, p2Accuracy: b.accuracy,
      p1Exact: a.exact, p2Exact: b.exact,
      p1CorrectPositions: a.correctPositions, p2CorrectPositions: b.correctPositions,
      p1SequenceLength: expected.length, p2SequenceLength: expected.length,
      roundOutcome: "draw", situationCode: "SEQUENCE_PERSONAL_SCORE",
      explanation: "",
      simultaneousThresholdMs: normalizeSimultaneousThreshold(simultaneousThresholdMs), timeDiffMs: null,
      confidence: { enabled: Boolean(confidenceSelection && confidenceSelection.enabled), p1: null, p2: null }
    };

    let base1 = a.base, base2 = b.base;
    let bonus1 = a.streakBonus, bonus2 = b.streakBonus;
    if (a.exact && b.failed && !b.skipped && a.streakBefore >= 3) { base2 = -0.5; bonus2 = 0; result.p2CompensatedPenalty = true; }
    if (b.exact && a.failed && !a.skipped && b.streakBefore >= 3) { base1 = -0.5; bonus1 = 0; result.p1CompensatedPenalty = true; }
    if (a.skipped) { base1 = Number.isFinite(Number(inputs.p1.skipPenalty)) ? Number(inputs.p1.skipPenalty) : 0; bonus1 = 0; }
    if (b.skipped) { base2 = Number.isFinite(Number(inputs.p2.skipPenalty)) ? Number(inputs.p2.skipPenalty) : 0; bonus2 = 0; }

    const allocation = allocateTimedIndividualScores({
      p1: inputs.p1, p2: inputs.p2,
      metric1: a.correctPositions, metric2: b.correctPositions,
      base1, base2, bonus1, bonus2,
      compensated1: result.p1CompensatedPenalty, compensated2: result.p2CompensatedPenalty,
      simultaneousThresholdMs, prefix: "SEQUENCE"
    });

    const riskEnabled = Boolean(confidenceSelection && confidenceSelection.enabled);
    const choices = confidenceSelection && confidenceSelection.choices ? confidenceSelection.choices : {};
    const autoSelected = confidenceSelection && confidenceSelection.autoSelected ? confidenceSelection.autoSelected : {};
    const choiceTimes = confidenceSelection && confidenceSelection.choiceTimesMs ? confidenceSelection.choiceTimesMs : {};
    const selectedAt = confidenceSelection && confidenceSelection.selectedAt ? confidenceSelection.selectedAt : {};
    const cautiousPenalty = riskConfig && Number.isFinite(Number(riskConfig.cautiousWrongPenalty)) ? Math.max(0, Number(riskConfig.cautiousWrongPenalty)) : 1;
    const confidentWrongPenalty = riskConfig && Number.isFinite(Number(riskConfig.confidentWrongPenalty)) ? Math.max(cautiousPenalty, Number(riskConfig.confidentWrongPenalty)) : 1.5;
    const confidentCorrectBonus = riskConfig && Number.isFinite(Number(riskConfig.confidentCorrectBonus)) ? Math.max(0, Number(riskConfig.confidentCorrectBonus)) : 0.5;
    function applyConfidence(input, key, player) {
      if (!riskEnabled) return null;
      const choice = choices[key] === "confident" ? "confident" : "cautious";
      const outcome = input.status === "skipped" ? "skipped" : player.answered ? (player.riskSuccess ? "correct" : "wrong") : "timeout";
      const modifier = input.status === "skipped" || input.status === "timeout" ? 0
        : choice === "confident" && player.riskSuccess ? confidentCorrectBonus
          : choice === "confident" && player.answered ? -(confidentWrongPenalty - cautiousPenalty) : 0;
      return {
        enabled: true, choice, autoSelected: Boolean(autoSelected[key]),
        choiceTimeMs: Number.isFinite(choiceTimes[key]) ? choiceTimes[key] : null,
        selectedAt: typeof selectedAt[key] === "string" ? selectedAt[key] : null,
        outcome, modifier
      };
    }
    const c1 = applyConfidence(inputs.p1, "p1", a), c2 = applyConfidence(inputs.p2, "p2", b);
    const risk1 = c1 ? c1.modifier : 0, risk2 = c2 ? c2.modifier : 0;
    result.p1BaseDelta = allocation.p1BaseDelta;
    result.p2BaseDelta = allocation.p2BaseDelta;
    result.p1CompensatedPenalty = allocation.p1CompensationApplied;
    result.p2CompensatedPenalty = allocation.p2CompensationApplied;
    result.p1StreakBonus = allocation.p1StreakBonus;
    result.p2StreakBonus = allocation.p2StreakBonus;
    result.p1PreRiskDelta = allocation.p1PreRiskDelta;
    result.p2PreRiskDelta = allocation.p2PreRiskDelta;
    result.p1ConfidenceDelta = risk1;
    result.p2ConfidenceDelta = risk2;
    result.p1Delta = allocation.p1PreRiskDelta + risk1;
    result.p2Delta = allocation.p2PreRiskDelta + risk2;
    result.p1SpeedRatio = allocation.p1Ratio;
    result.p2SpeedRatio = allocation.p2Ratio;
    result.speedCompared = allocation.comparable;
    result.fasterPlayer = allocation.fasterPlayer;
    result.timeDiffMs = allocation.timeDiffMs;
    result.simultaneous = allocation.simultaneous;
    result.simultaneousThresholdMs = allocation.threshold;
    result.roundOutcome = outcomeFromDeltas(result.p1Delta, result.p2Delta);
    result.situationCode = allocation.situationCode;
    result.confidence = { enabled: riskEnabled, p1: c1, p2: c2 };
    result.confidenceEnabled = riskEnabled;
    result.p1StreakBroken = a.streakBefore > 0 && a.streakAfter === 0;
    result.p2StreakBroken = b.streakBefore > 0 && b.streakAfter === 0;
    result.correctReward = 3;
    function outcomeText(label, player, delta) {
      const state = player.skipped ? "отказ" : !player.answered ? "не отвечал" : player.exact ? "точная последовательность" : "совпадений на позициях: " + player.correctPositions + "/" + expected.length;
      return label + " — " + state + " (" + formatScore(delta, true) + ")";
    }
    result.explanation = allocation.explanation + " " + outcomeText("Левый игрок", a, result.p1Delta) + "; " + outcomeText("Правый игрок", b, result.p2Delta) + ".";
    if (riskEnabled) {
      [["Левый игрок", c1], ["Правый игрок", c2]].forEach(function (entry) {
        const risk = entry[1]; if (!risk) return;
        if (risk.outcome === "skipped") result.explanation += " " + entry[0] + ": отказ обработан отдельно, без модификатора уверенности.";
        else if (risk.choice === "confident" && risk.outcome === "correct") result.explanation += " " + entry[0] + ": уверенность засчитана (максимум или на одну правильную позицию меньше), бонус " + formatScore(risk.modifier, true) + ".";
        else if (risk.choice === "confident" && risk.outcome === "wrong") result.explanation += " " + entry[0] + ": неполная или неверная уверенная последовательность, дополнительный модификатор " + formatScore(risk.modifier, true) + ".";
      });
    }
    return result;
  }

  // Контрольный последовательный вопрос сохраняет специальную базовую шкалу:
  // +1,5…+3 за совпавшие позиции, −5 за ноль/тайм-аут, −3 за отказ.
  // Если оба игрока подтвердили ответ, базовые награды распределяются по времени и точности.
  function evaluateSpecialSequenceRound(p1, p2, question, simultaneousThresholdMs) {
    const expected = Array.isArray(question && question.correctSequenceIndices) ? question.correctSequenceIndices.slice() : [];
    if (expected.length < 2 || expected.length > 4) throw new RangeError("Контрольная последовательность должна содержать от двух до четырёх позиций.");
    function score(input) {
      if (!input || input.status === "timeout" || input.status === "pending") {
        return { answered: false, skipped: false, exact: false, accuracy: null, correctPositions: 0, base: -5 };
      }
      if (input.status === "skipped") {
        return { answered: false, skipped: true, exact: false, accuracy: null, correctPositions: 0,
          base: Number.isFinite(Number(input.skipPenalty)) ? Number(input.skipPenalty) : -3 };
      }
      const selected = Array.isArray(input.selectedIndices) ? input.selectedIndices : [];
      let correctPositions = 0;
      for (let i = 0; i < expected.length; i++) if (selected[i] === expected[i]) correctPositions += 1;
      const exact = input.status === "answered" && selected.length === expected.length && correctPositions === expected.length;
      const base = correctPositions > 0 ? 1.5 + (Math.min(4, correctPositions) - 1) * 0.5 : -5;
      return { answered: input.status === "answered", skipped: false, exact, accuracy: correctPositions / Math.max(expected.length, selected.length), correctPositions, base };
    }
    const a = score(p1 || {}), b = score(p2 || {});
    const allocation = allocateTimedIndividualScores({
      p1: p1 || {}, p2: p2 || {}, metric1: a.correctPositions, metric2: b.correctPositions,
      base1: a.base, base2: b.base, simultaneousThresholdMs, prefix: "SPECIAL_SEQUENCE"
    });
    const d1 = allocation.p1PreRiskDelta, d2 = allocation.p2PreRiskDelta;
    function summary(label, player, delta) {
      const state = player.skipped ? "отказ" : !player.answered ? "тайм-аут" : player.exact ? "точная последовательность" : "верных позиций " + player.correctPositions + "/" + expected.length;
      return label + " — " + state + " (" + formatScore(delta, true) + ")";
    }
    return {
      roundType: "special", sequence: true, sequenceLength: expected.length,
      p1Delta: d1, p2Delta: d2, p1BaseDelta: d1, p2BaseDelta: d2,
      roundOutcome: outcomeFromDeltas(d1, d2), situationCode: allocation.situationCode,
      explanation: "Контрольный последовательный вопрос: " + allocation.explanation + " " + summary("Левый игрок", a, d1) + ". " + summary("Правый игрок", b, d2) + ".",
      timeDiffMs: allocation.timeDiffMs, simultaneousThresholdMs: allocation.threshold,
      speedCompared: allocation.comparable, fasterPlayer: allocation.fasterPlayer, simultaneous: allocation.simultaneous,
      p1Correct: a.exact, p2Correct: b.exact,
      p1Accuracy: a.accuracy, p2Accuracy: b.accuracy,
      p1CorrectPositions: a.correctPositions, p2CorrectPositions: b.correctPositions,
      p1SequenceLength: expected.length, p2SequenceLength: expected.length,
      p1Skipped: a.skipped, p2Skipped: b.skipped,
      p1StreakBonus: 0, p2StreakBonus: 0,
      p1CompensatedPenalty: false, p2CompensatedPenalty: false
    };
  }

  function evaluateMathRound(p1, p2, previousStreaks, confidenceSelection, riskConfig, simultaneousThresholdMs, streakOptions) {
    const inputs = { p1: p1 || {}, p2: p2 || {} };
    const threshold = normalizeSimultaneousThreshold(simultaneousThresholdMs);
    const winStreakEnabled = !streakOptions || streakOptions.winStreakEnabled !== false;
    const old = winStreakEnabled
      ? { p1: Math.max(0, Number(previousStreaks && previousStreaks.p1) || 0), p2: Math.max(0, Number(previousStreaks && previousStreaks.p2) || 0) }
      : { p1: 0, p2: 0 };
    function player(input, key) {
      const answered = input.status === "answered";
      const distance = answered && Number.isFinite(Number(input.mathDistance)) ? Math.max(0, Number(input.mathDistance)) : null;
      const correct = answered && input.isCorrect === true;
      const streakBefore = old[key];
      return {
        answered: answered,
        skipped: input.status === "skipped",
        timeout: input.status === "timeout",
        interrupted: input.status === "interrupted",
        correct: correct,
        distance: distance,
        riskSuccess: correct,
        streakBefore: streakBefore,
        responseTime: answered && Number.isFinite(Number(input.responseTimeMs)) ? Math.max(0, Number(input.responseTimeMs)) : null
      };
    }
    const a = player(inputs.p1, "p1"), b = player(inputs.p2, "p2");
    let winner = null;
    let simultaneous = false;
    let fasterPlayer = null;
    let timeDiffMs = null;
    let situationCode = "MATH_NO_VALID_ANSWERS";
    let comparisonText = "Ни один игрок не подтвердил числовой ответ.";

    if (a.answered && b.answered) {
      if (a.correct !== b.correct) {
        winner = a.correct ? "p1" : "p2";
        situationCode = "MATH_CORRECTNESS_DECIDES";
        comparisonText = "Сначала учитывается правильность: верный ответ побеждает неверный независимо от скорости.";
      } else if (!a.correct && !b.correct && a.distance !== b.distance) {
        winner = a.distance < b.distance ? "p1" : "p2";
        situationCode = "MATH_CLOSEST_ANSWER_WINS";
        comparisonText = "Оба ответа неверны: победил игрок, чей ответ ближе к правильному числу.";
      } else if (a.responseTime !== null && b.responseTime !== null) {
        timeDiffMs = Math.abs(a.responseTime - b.responseTime);
        simultaneous = timeDiffMs <= threshold;
        if (!simultaneous) {
          winner = a.responseTime < b.responseTime ? "p1" : "p2";
          fasterPlayer = winner;
          situationCode = "MATH_FASTER_ANSWER_WINS";
          comparisonText = "Результат по точности одинаковый: победил более быстрый ответ.";
        } else {
          situationCode = "MATH_SIMULTANEOUS_DRAW";
          comparisonText = "Результаты равны, а разница во времени не превышает " + threshold.toFixed(1).replace(".", ",") + " мс.";
        }
      } else {
        // Временных меток может не быть у восстановленного состояния.
        // В таком случае не выдумываем преимущество по скорости.
        situationCode = "MATH_EQUAL_WITHOUT_TIMES";
        comparisonText = "Результаты равны; временные метки отсутствуют, поэтому зафиксирована ничья.";
      }
    } else if (a.answered || b.answered) {
      winner = a.answered ? "p1" : "p2";
      situationCode = "MATH_ONLY_ONE_ANSWERED";
      comparisonText = "Только один игрок подтвердил ответ до окончания времени.";
    }

    const base = { p1: 0, p2: 0 };
    if (a.answered && b.answered) {
      if (winner === "p1") { base.p1 = 2; base.p2 = 1; }
      else if (winner === "p2") { base.p1 = 1; base.p2 = 2; }
      else { base.p1 = 1.5; base.p2 = 1.5; }
    } else {
      [a, b].forEach(function (player, index) {
        const key = index === 0 ? "p1" : "p2";
        if (player.answered) base[key] = 2;
        else if (player.skipped) base[key] = Number.isFinite(Number(inputs[key].skipPenalty)) ? Number(inputs[key].skipPenalty) : 0;
        else if (player.timeout) base[key] = -1;
        else base[key] = 0;
      });
    }

    const nextStreaks = { p1: old.p1, p2: old.p2 };
    const streakBonus = { p1: 0, p2: 0 };
    if (!winStreakEnabled) {
      nextStreaks.p1 = 0; nextStreaks.p2 = 0;
    } else if (winner) {
      const losing = winner === "p1" ? "p2" : "p1";
      nextStreaks[winner] = old[winner] + 1;
      nextStreaks[losing] = 0;
      streakBonus[winner] = getStreakBonus(nextStreaks[winner]);
    } else {
      ["p1", "p2"].forEach(function (key) {
        if (inputs[key].status === "skipped" || inputs[key].status === "timeout") nextStreaks[key] = 0;
      });
    }

    const riskEnabled = Boolean(confidenceSelection && confidenceSelection.enabled);
    const choices = confidenceSelection && confidenceSelection.choices ? confidenceSelection.choices : {};
    const autoSelected = confidenceSelection && confidenceSelection.autoSelected ? confidenceSelection.autoSelected : {};
    const choiceTimes = confidenceSelection && confidenceSelection.choiceTimesMs ? confidenceSelection.choiceTimesMs : {};
    const selectedAt = confidenceSelection && confidenceSelection.selectedAt ? confidenceSelection.selectedAt : {};
    const cautiousPenalty = riskConfig && Number.isFinite(Number(riskConfig.cautiousWrongPenalty)) ? Math.max(0, Number(riskConfig.cautiousWrongPenalty)) : 1;
    const confidentWrongPenalty = riskConfig && Number.isFinite(Number(riskConfig.confidentWrongPenalty)) ? Math.max(cautiousPenalty, Number(riskConfig.confidentWrongPenalty)) : 1.5;
    const confidentCorrectBonus = riskConfig && Number.isFinite(Number(riskConfig.confidentCorrectBonus)) ? Math.max(0, Number(riskConfig.confidentCorrectBonus)) : 0.5;
    function confidence(input, key, evaluated) {
      if (!riskEnabled) return null;
      const choice = choices[key] === "confident" ? "confident" : "cautious";
      const outcome = input.status === "skipped" ? "skipped" : input.status === "timeout" ? "timeout" :
        input.status === "interrupted" ? "interrupted" : evaluated.answered ? (evaluated.correct ? "correct" : "wrong") : "timeout";
      const modifier = outcome === "skipped" || outcome === "timeout" || outcome === "interrupted" ? 0
        : choice === "confident" && outcome === "correct" ? confidentCorrectBonus
          : choice === "confident" && outcome === "wrong" ? -(confidentWrongPenalty - cautiousPenalty) : 0;
      return {
        enabled: true, choice: choice, autoSelected: Boolean(autoSelected[key]),
        choiceTimeMs: Number.isFinite(choiceTimes[key]) ? choiceTimes[key] : null,
        selectedAt: typeof selectedAt[key] === "string" ? selectedAt[key] : null,
        outcome: outcome, modifier: modifier
      };
    }
    const c1 = confidence(inputs.p1, "p1", a), c2 = confidence(inputs.p2, "p2", b);
    const risk = { p1: c1 ? c1.modifier : 0, p2: c2 ? c2.modifier : 0 };
    const total = {
      p1: (inputs.p1.status === "interrupted" ? 0 : base.p1 + streakBonus.p1 + risk.p1),
      p2: (inputs.p2.status === "interrupted" ? 0 : base.p2 + streakBonus.p2 + risk.p2)
    };
    const outcome = winner === "p1" ? "p1_win" : winner === "p2" ? "p2_win" : "draw";
    const explanation = comparisonText + " Базовые очки: " + formatScore(base.p1, true) + " / " + formatScore(base.p2, true) +
      ". Ответы: " + (a.answered ? String(inputs.p1.mathAnswer) + (a.correct ? " (верно)" : " (ошибка, разница " + a.distance + ")") : (a.skipped ? "отказ" : a.timeout ? "тайм-аут" : "нет ответа")) +
      "; " + (b.answered ? String(inputs.p2.mathAnswer) + (b.correct ? " (верно)" : " (ошибка, разница " + b.distance + ")") : (b.skipped ? "отказ" : b.timeout ? "тайм-аут" : "нет ответа")) + ".";
    return {
      roundType: "math", math: true, isMathRound: true,
      p1Delta: total.p1, p2Delta: total.p2,
      p1BaseDelta: base.p1, p2BaseDelta: base.p2,
      p1PreRiskDelta: base.p1 + streakBonus.p1, p2PreRiskDelta: base.p2 + streakBonus.p2,
      p1ConfidenceDelta: risk.p1, p2ConfidenceDelta: risk.p2,
      p1StreakBonus: streakBonus.p1, p2StreakBonus: streakBonus.p2,
      p1StreakBroken: old.p1 > 0 && nextStreaks.p1 === 0,
      p2StreakBroken: old.p2 > 0 && nextStreaks.p2 === 0,
      p1CompensatedPenalty: false, p2CompensatedPenalty: false,
      previousStreaks: old, streaks: nextStreaks,
      p1Correct: a.correct, p2Correct: b.correct,
      p1Distance: a.distance, p2Distance: b.distance,
      p1MathAnswered: a.answered, p2MathAnswered: b.answered,
      mathWinner: winner,
      roundOutcome: outcome,
      situationCode: situationCode,
      explanation: explanation,
      timeDiffMs: timeDiffMs,
      simultaneousThresholdMs: threshold,
      simultaneous: simultaneous,
      speedCompared: a.answered && b.answered && timeDiffMs !== null,
      fasterPlayer: fasterPlayer,
      confidence: { enabled: riskEnabled, p1: c1, p2: c2 },
      p1Skipped: a.skipped, p2Skipped: b.skipped
    };
  }

  function runScoringSelfTests() {
    const failures = []; let totalTests = 0;
    function check(name, condition) { totalTests++; if (!condition) failures.push(name); }
    const c = { status: "answered", isCorrect: true, responseTimeMs: 100 };
    const slow = { status: "answered", isCorrect: true, responseTimeMs: 200 };
    const w = { status: "answered", isCorrect: false, responseTimeMs: 300 };
    const t = { status: "timeout", isCorrect: false, responseTimeMs: null };
    Object.keys(REWARD_BY_DIFFICULTY).forEach(level => {
      const r = REWARD_BY_DIFFICULTY[level];
      check(level+" reward", evaluateRound(c, slow, level).p1Delta === r);
      check(level+" wrong", evaluateRound(c, w, level).p2Delta === -1);
    });
    [0,0,1,1.5,2,2,2,2].forEach((v,i) => check("streak bonus "+i, getStreakBonus(i+1) === v));
    let x = evaluateRound(c, slow, "hard", {p1:2,p2:4});
    check("faster increments only", x.streaks.p1===3 && x.streaks.p2===4 && x.p1StreakBonus===1);
    x = evaluateRound(c, {...c,responseTimeMs:110}, "hard", {p1:3,p2:4});
    check("10ms simultaneous neutral", x.streaks.p1===3 && x.streaks.p2===4 && x.p1Delta===0.5);
    x = evaluateRound(c, {...c,responseTimeMs:110.1}, "hard", {p1:2,p2:0});
    check("10.1ms not simultaneous", x.streaks.p1===3 && x.p1Delta===3);
    x = evaluateRound(c, w, "hard", {p1:3,p2:5});
    check("compensation on opponent active streak", x.p2Delta===-0.5 && x.streaks.p2===0);
    x = evaluateRound(w, t, "hard", {p1:5,p2:2});
    check("both fail standard penalty", x.p1Delta===-1 && x.p2Delta===-1 && x.streaks.p1===0 && x.streaks.p2===0);
    x = evaluateRound(c, slow, "hard", {p1:2,p2:0});
    check("streak resumes after neutral", x.streaks.p1===3);
    const sw = { status: "answered", isCorrect: false, responseTimeMs: 300 };
    const st = { status: "timeout", isCorrect: false, responseTimeMs: null };
    const specialChecks = [
      ["special only p1 correct/wrong", evaluateSpecialRound(c, sw), 10, -5],
      ["special only p2 correct/timeout", evaluateSpecialRound(st, c), -5, 10],
      ["special p1 faster", evaluateSpecialRound(c, slow), 7, 3],
      ["special p2 faster", evaluateSpecialRound(slow, c), 3, 7],
      ["special simultaneous 10ms", evaluateSpecialRound(c, {...c, responseTimeMs: 110}), 5, 5],
      ["special 9.9ms simultaneous", evaluateSpecialRound(c, {...c, responseTimeMs: 109.9}), 5, 5],
      ["special 10.1ms not simultaneous", evaluateSpecialRound(c, {...c, responseTimeMs: 110.1}), 7, 3],
      ["special both wrong", evaluateSpecialRound(sw, {...sw, responseTimeMs: 400}), -5, -5],
      ["special both timeout", evaluateSpecialRound(st, {...st}), -5, -5],
      ["special wrong and timeout", evaluateSpecialRound(sw, st), -5, -5]
    ];
    specialChecks.forEach(function (entry) {
      check(entry[0], entry[1].p1Delta === entry[2] && entry[1].p2Delta === entry[3]);
    });
    check("special result does not expose or alter streak state", !Object.prototype.hasOwnProperty.call(evaluateSpecialRound(c, sw), "streaks"));
    check("format decimal", formatScore(1.5,true)==="+1,5");
    check("format quarter point", formatScore(1.25,true)==="+1,25");
    const full4q = { correctIndices: [0, 1, 2, 3] };
    const exact4 = { status: "answered", selectedIndices: [0, 1, 2, 3], responseTimeMs: 100 };
    const partial4 = { status: "answered", selectedIndices: [0, 1, 2], responseTimeMs: 120 };
    x = evaluateMultipleRound(exact4, partial4, full4q, {p1:0,p2:2});
    check("multiple exact four earns three points and increments streak by exactly one", x.p1BaseDelta===3 && x.streaks.p1===1);
    check("multiple partial positive result retains its streak state under timed scoring", x.p2BaseDelta===-1 && x.streaks.p2===2);
    const q3 = { correctIndices: [0,1,2] };
    x = evaluateMultipleRound({status:"answered",selectedIndices:[0,1,3],responseTimeMs:100}, {status:"answered",selectedIndices:[0,1],responseTimeMs:400}, q3, {p1:2,p2:1});
    check("multiple net subtracts selected wrong options: 2 correct minus 1 wrong equals 1", x.p1NetCorrect===1 && x.p1BaseDelta===1.5 && x.p1Delta===1.5);
    x = evaluateMultipleRound({status:"answered",selectedIndices:[0,1],responseTimeMs:400}, {status:"timeout"}, q3, {p1:0,p2:0});
    check("two correct selections without a wrong option score two points when no comparison is possible", x.p1BaseDelta===2);
    x = evaluateMultipleRound({status:"answered",selectedIndices:[0,1],responseTimeMs:100}, {status:"answered",selectedIndices:[0,1],responseTimeMs:500}, q3, {p1:0,p2:0});
    check("equal multiple correct counts award full personal points to faster player and zero to slower", x.p1Delta===2 && x.p2Delta===0 && x.roundOutcome==="p1_win" && x.timeDiffMs===400);
    x = evaluateMultipleRound({status:"answered",selectedIndices:[0],responseTimeMs:100}, {status:"answered",selectedIndices:[0,1],responseTimeMs:500}, q3, {p1:0,p2:0});
    check("faster multiple answer with one fewer correct receives half of both personal awards", x.p1Delta===0.75 && x.p2Delta===1 && x.situationCode.indexOf("FASTER_ONE_LESS")!==-1);
    x = evaluateMultipleRound({status:"answered",selectedIndices:[0,1,2],responseTimeMs:100}, {status:"answered",selectedIndices:[0],responseTimeMs:500}, q3, {p1:0,p2:0});
    check("faster multiple answer with more correct earns full award and opponent receives minus one", x.p1Delta===2.5 && x.p2Delta===-1);
    x = evaluateMultipleRound({status:"answered",selectedIndices:[0,1,2],responseTimeMs:100}, {status:"answered",selectedIndices:[3],responseTimeMs:500}, q3, {p1:3,p2:0});
    check("speed comparison penalty of minus one takes precedence over series compensation when both multiple answers are confirmed", x.p2Delta===-1 && x.p2CompensatedPenalty===false);
    x = evaluateMultipleRound({status:"answered",selectedIndices:[0],responseTimeMs:100}, {status:"answered",selectedIndices:[0,1,2],responseTimeMs:500}, q3, {p1:0,p2:0});
    check("slower multiple answer with substantially more correct earns full award and faster player receives minus one", x.p1Delta===-1 && x.p2Delta===2.5);
    x = evaluateMultipleRound({status:"answered",selectedIndices:[0,1],responseTimeMs:100}, {status:"answered",selectedIndices:[0,1],responseTimeMs:109}, q3, {p1:0,p2:0});
    check("multiple answers within ten milliseconds are treated as simultaneous and split each personal award in half", x.p1Delta===1 && x.p2Delta===1 && x.simultaneous===true);
    x = evaluateMultipleRound({status:"answered",selectedIndices:[3],responseTimeMs:100}, {status:"timeout"}, q3, {p1:3,p2:0});
    check("net below one resets win streak and applies the ordinary multiple penalty", x.streaks.p1===0 && x.p1BaseDelta===-1);
    x = evaluateMultipleRound({status:"answered",selectedIndices:[0],responseTimeMs:100}, {status:"timeout"}, q3, {p1:3,p2:0});
    check("positive net partial answer leaves win streak unchanged", x.streaks.p1===3 && x.p1BaseDelta===1.5);
    const q2 = { correctIndices: [0,1] };
    x = evaluateMultipleRound({status:"answered",selectedIndices:[0,1],responseTimeMs:100}, {status:"answered",selectedIndices:[0,1],responseTimeMs:500}, q2, {p1:0,p2:0});
    check("exact two-correct answer increments streak by one, not two", x.streaks.p1===1 && x.streaks.p2===1);
    const q1 = { correctIndices: [0] };
    x = evaluateMultipleRound({status:"answered",selectedIndices:[0],responseTimeMs:100}, {status:"answered",selectedIndices:[0],responseTimeMs:900}, q1, {p1:0,p2:0});
    check("same one-correct count uses speed to award the full 1.5 only to faster player", x.p1Delta===1.5 && x.p2Delta===0 && x.timeDiffMs===800);
    const noneQuestion = { correctIndices: [] };
    const noneAnswer = {status:"answered",selectedIndices:[],responseTimeMs:100};
    x = evaluateMultipleRound(noneAnswer, {status:"answered",selectedIndices:[],responseTimeMs:900}, noneQuestion, {p1:0,p2:0});
    check("exact empty set on zero-correct question uses timed allocation", x.p1Accuracy===1 && x.p1BaseDelta===1.5 && x.p2BaseDelta===0 && x.timeDiffMs===800);
    x = evaluateMultipleRound({status:"answered",selectedIndices:[0],responseTimeMs:100}, {status:"timeout"}, noneQuestion, {p1:0,p2:0});
    check("selecting any option on zero-correct question is a failure", x.p1NetCorrect===-1 && x.p1BaseDelta===-1);
    x = evaluateMultipleRound({status:"answered",selectedIndices:[],responseTimeMs:100}, {status:"timeout"}, noneQuestion, {p1:2,p2:0});
    check("exact zero-correct answer is not marked as a failed answer for compensation", x.p1Exact===true && x.p1BaseDelta===1.5 && x.p2CompensatedPenalty===false);
    x = evaluateMultipleRound({status:"answered",selectedIndices:[0,1],responseTimeMs:100}, {status:"timeout"}, q3, {p1:0,p2:0}, {enabled:true,choices:{p1:"confident"}}, {confidentWrongPenalty:1.5,cautiousWrongPenalty:1});
    check("right to risk accepts maximum or one fewer correct multiple answer", x.p1ConfidenceDelta===0.5 && x.confidence.p1.outcome==="correct");
    x = evaluateSpecialMultipleRound({status:"answered",selectedIndices:[0,1],responseTimeMs:100}, {status:"answered",selectedIndices:[0,1],responseTimeMs:900}, q2, 10);
    check("special multiple uses timed allocation while preserving control-round scale", x.p1Delta===2 && x.p2Delta===0 && x.timeDiffMs===800);
    x = evaluateSpecialMultipleRound({status:"answered",selectedIndices:[3],responseTimeMs:100}, {status:"timeout"}, q3, 10);
    check("special multiple timeout and low-result penalty remain minus five", x.p1Delta===-5 && x.p2Delta===-5);
    const sequenceQ = { correctSequenceIndices: [0, 1, 2], sequenceLength: 3 };
    x = evaluateSequenceRound({status:"answered",selectedIndices:[0,1,2],responseTimeMs:9999}, {status:"answered",selectedIndices:[0,3,2],responseTimeMs:1}, sequenceQ, {p1:2,p2:4});
    check("sequence slower exact and faster one-position-short both receive half of personal award and streak bonus", x.p1Delta===1.75 && x.p2Delta===1 && x.streaks.p1===3 && x.streaks.p2===4);
    check("sequence positional matches are still counted before timed allocation", x.p1CorrectPositions===3 && x.p2CorrectPositions===2 && x.speedCompared===true);
    x = evaluateSequenceRound({status:"answered",selectedIndices:[1,0,2]}, {status:"answered",selectedIndices:[0,1]}, sequenceQ, {p1:3,p2:1});
    check("sequence order swap earns only correctly placed item points and partial leaves win streak unchanged", x.p1CorrectPositions===1 && x.p1BaseDelta===1.5 && x.streaks.p1===3);
    x = evaluateSequenceRound({status:"answered",selectedIndices:[0,1,2],responseTimeMs:100}, {status:"answered",selectedIndices:[3,2,1],responseTimeMs:500}, sequenceQ, {p1:3,p2:0});
    check("speed comparison penalty of minus one takes precedence over series compensation when both sequences are confirmed", x.p2Delta===-1 && x.p2CompensatedPenalty===false);
    x = evaluateSequenceRound({status:"answered",selectedIndices:[3,2,1]}, {status:"timeout"}, sequenceQ, {p1:4,p2:2});
    check("zero-position sequence gives minus one but does not change win streak", x.p1BaseDelta===-1 && x.streaks.p1===4);
    x = evaluateSequenceRound({status:"skipped",skipPenalty:0}, {status:"timeout"}, sequenceQ, {p1:4,p2:2});
    check("refusal and timeout reset win streak under standard skip/timeout rules", x.streaks.p1===0 && x.streaks.p2===0);
    x = evaluateSequenceRound({status:"answered",selectedIndices:[0,1,2],responseTimeMs:100}, {status:"answered",selectedIndices:[0,1,2],responseTimeMs:500}, sequenceQ, {p1:0,p2:0}, {enabled:true,choices:{p1:"confident"}}, {confidentWrongPenalty:1.5,cautiousWrongPenalty:1});
    check("sequence exact answer with risk and a faster response receives standard half-point bonus", x.p1ConfidenceDelta===0.5 && x.p1Delta===3);
    x = evaluateSequenceRound({status:"answered",selectedIndices:[0,3,2],responseTimeMs:100}, {status:"timeout"}, sequenceQ, {p1:0,p2:0}, {enabled:true,choices:{p1:"confident"}}, {confidentWrongPenalty:1.5,cautiousWrongPenalty:1});
    check("sequence risk treats one missing positional match as confident success", x.p1ConfidenceDelta===0.5 && x.confidence.p1.outcome==="correct");
    x = evaluateSpecialSequenceRound({status:"answered",selectedIndices:[0,3,2],responseTimeMs:100}, {status:"answered",selectedIndices:[0,1,2],responseTimeMs:500}, sequenceQ, 10);
    check("special sequence applies half-allocation when faster player is one position behind", x.p1Delta===1 && x.p2Delta===1.25 && x.timeDiffMs===400);
    x = evaluateSpecialSequenceRound({status:"answered",selectedIndices:[1,0,2]}, {status:"skipped",skipPenalty:-3}, sequenceQ, 10);
    check("special sequence counts positional matches and preserves refusal penalty", x.p1Delta===1.5 && x.p2Delta===-3);
    return { passed: failures.length===0, totalTests, failures };
  }
  global.GeoScoring = { SIMULTANEOUS_THRESHOLD_MS, REWARD_BY_DIFFICULTY, evaluateRound, evaluateMultipleRound, evaluateSequenceRound, evaluateMathRound, evaluateSpecialRound, evaluateSpecialMultipleRound, evaluateSpecialSequenceRound, getStreakBonus, formatScore, allocateTimedIndividualScores, runScoringSelfTests };
})(window);
