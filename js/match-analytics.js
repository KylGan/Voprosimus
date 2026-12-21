/* ============================================================================
   ВОПРОСИМУС — ПОСЛЕМАТЧЕВАЯ АНАЛИТИКА
   Чистые вычисления по журналу завершённых раундов. Модуль не меняет игровой счёт.
   ============================================================================ */
(function (global) {
  "use strict";

  function finite(value) {
    return typeof value === "number" && Number.isFinite(value);
  }

  function percentage(correct, total) {
    return total > 0 ? (correct / total) * 100 : null;
  }

  function emptyAggregate() {
    return {
      questions: 0, correct: 0, partial: 0, wrong: 0, skipped: 0, refused: 0, timeouts: 0,
      answered: 0, totalResponseTimeMs: 0,
      correctResponseTimeMs: 0, correctAnswered: 0,
      wrongResponseTimeMs: 0, wrongAnswered: 0,
      multipleQuestions: 0, multipleAccuracyTotal: 0,
      sequenceQuestions: 0, sequenceAccuracyTotal: 0, sequenceCorrectPositions: 0,
      qualityPoints: 0
    };
  }

  function addAnswer(aggregate, answer) {
    aggregate.questions += 1;
    if (answer && answer.status === "answered" && finite(answer.responseTimeMs)) {
      aggregate.answered += 1;
      aggregate.totalResponseTimeMs += answer.responseTimeMs;
      if (finite(answer.sequenceAccuracy)) {
        const quality = Math.max(0, Math.min(1, answer.sequenceAccuracy));
        aggregate.sequenceQuestions += 1;
        aggregate.sequenceAccuracyTotal += quality;
        aggregate.sequenceCorrectPositions += finite(answer.sequenceCorrectPositions) ? answer.sequenceCorrectPositions : 0;
        aggregate.qualityPoints += quality;
        if (quality >= 1 && answer.isCorrect === true) {
          aggregate.correct += 1;
          aggregate.correctAnswered += 1;
          aggregate.correctResponseTimeMs += answer.responseTimeMs;
        } else if (quality > 0) {
          aggregate.partial += 1;
        } else {
          aggregate.wrong += 1;
          aggregate.wrongAnswered += 1;
          aggregate.wrongResponseTimeMs += answer.responseTimeMs;
        }
      } else if (finite(answer.multipleAccuracy)) {
        const quality = Math.max(0, Math.min(1, Number(answer.multipleAccuracy)));
        aggregate.multipleQuestions += 1;
        aggregate.multipleAccuracyTotal += quality;
        aggregate.qualityPoints += quality;
        if (quality >= 1) {
          aggregate.correct += 1;
          aggregate.correctAnswered += 1;
          aggregate.correctResponseTimeMs += answer.responseTimeMs;
        } else if (quality > 0) {
          aggregate.partial += 1;
        } else {
          aggregate.wrong += 1;
          aggregate.wrongAnswered += 1;
          aggregate.wrongResponseTimeMs += answer.responseTimeMs;
        }
      } else if (answer.isCorrect) {
        aggregate.correct += 1;
        aggregate.qualityPoints += 1;
        aggregate.correctAnswered += 1;
        aggregate.correctResponseTimeMs += answer.responseTimeMs;
      } else {
        aggregate.wrong += 1;
        aggregate.wrongAnswered += 1;
        aggregate.wrongResponseTimeMs += answer.responseTimeMs;
      }
    } else {
      aggregate.skipped += 1;
      if (answer && answer.status === "skipped") aggregate.refused += 1;
      else aggregate.timeouts += 1;
    }
    return aggregate;
  }

  function finishAggregate(aggregate) {
    return Object.assign({}, aggregate, {
      accuracyPercent: percentage(aggregate.qualityPoints, aggregate.questions),
      exactAccuracyPercent: percentage(aggregate.correct, aggregate.questions),
      multipleAccuracyPercent: percentage(aggregate.multipleAccuracyTotal, aggregate.multipleQuestions),
      sequenceAccuracyPercent: percentage(aggregate.sequenceAccuracyTotal, aggregate.sequenceQuestions),
      averageTimeMs: aggregate.answered ? aggregate.totalResponseTimeMs / aggregate.answered : null,
      averageCorrectTimeMs: aggregate.correctAnswered ? aggregate.correctResponseTimeMs / aggregate.correctAnswered : null,
      averageWrongTimeMs: aggregate.wrongAnswered ? aggregate.wrongResponseTimeMs / aggregate.wrongAnswered : null
    });
  }

  function emptyPlayer() {
    return {
      overall: emptyAggregate(),
      categories: Object.create(null),
      difficulties: { easy: emptyAggregate(), medium: emptyAggregate(), hard: emptyAggregate(), multiple: emptyAggregate(), sequence: emptyAggregate(),  },
      math: {
        played: 0, answered: 0, correct: 0, wrong: 0, skipped: 0, refusals: 0, timeouts: 0,
        wins: 0, draws: 0, examples: 0, equations: 0, points: 0,
        totalResponseTimeMs: 0, responseTimeSamples: 0, averageResponseTimeMs: null,
        distanceTotal: 0, distanceSamples: 0, averageDistance: null
      },
      streaks: {
        max: 0, reached: 0, bonusAwards: 0, bonusPoints: 0,
        compensatedPenalties: 0, compensatedPointsSaved: 0
      },
      special: {
        played: 0, correct: 0, partial: 0, wrong: 0, skipped: 0, refused: 0, timeouts: 0,
        multipleQuestions: 0, multipleAccuracyTotal: 0,
        sequenceQuestions: 0, sequenceAccuracyTotal: 0, sequenceCorrectPositions: 0,
        reward10: 0, reward7: 0, reward5: 0, reward3: 0, penalty5: 0,
        soloWins: 0, pointsEarned: 0, pointsLost: 0, netPoints: 0,
        totalResponseTimeMs: 0, answered: 0,
        bothCorrect: 0, simultaneous: 0
      },
      fastWins: { normal: 0, special: 0, math: 0, total: 0 },
      simultaneous: { normal: 0, special: 0, math: 0, total: 0 },
      risk: emptyRiskPlayer(),
      skip: emptySkipPlayer()
    };
  }

  function emptyRiskChoice() {
    return { choices: 0, correct: 0, wrong: 0, timeouts: 0, refusals: 0, answered: 0, totalResponseTimeMs: 0 };
  }

  function finishRiskChoice(value) {
    return Object.assign({}, value, {
      accuracyPercent: percentage(value.correct, value.choices),
      averageTimeMs: value.answered ? value.totalResponseTimeMs / value.answered : null
    });
  }

  function emptyRiskPlayer() {
    return {
      cautious: emptyRiskChoice(), confident: emptyRiskChoice(),
      successfulConfident: 0, failedConfident: 0,
      bonusPoints: 0, additionalLossPoints: 0, netImpact: 0,
      byCategory: Object.create(null), byDifficulty: { easy: null, medium: null, hard: null, multiple: null, sequence: null }
    };
  }

  function emptySkipPlayer() {
    return {
      total: 0, free: 0, repeated: 0, confident: 0, cautious: 0, withoutRisk: 0, special: 0,
      penaltyPoints: 0, resetsAfterAnswer: 0, resetsAfterTimeout: 0,
      byCategory: Object.create(null), byDifficulty: { easy: 0, medium: 0, hard: 0, multiple: 0, sequence: 0 }
    };
  }

  function addSkipResult(target, answer, categoryId, difficulty, roundType, confidence) {
    if (!target || !answer) return;
    if (answer.status === "skipped") {
      target.total += 1;
      const type = answer.skipPenaltyType || (roundType === "special" ? "special" : "repeat");
      if (type === "free") target.free += 1;
      else if (type === "confident") target.confident += 1;
      else if (type === "special") target.special += 1;
      else target.repeated += 1;
      if (roundType !== "special") {
        if (confidence && confidence.enabled === true) {
          if (confidence.choice === "cautious") target.cautious += 1;
          else if (confidence.choice === "confident" && type !== "confident") target.confident += 1;
        } else target.withoutRisk += 1;
      }
      const penalty = finite(answer.skipPenalty) ? answer.skipPenalty : 0;
      target.penaltyPoints += Math.abs(penalty);
      if (categoryId) target.byCategory[categoryId] = (target.byCategory[categoryId] || 0) + 1;
      if (difficulty && Object.prototype.hasOwnProperty.call(target.byDifficulty, difficulty)) target.byDifficulty[difficulty] += 1;
    }
    if (answer.status !== "skipped" && Number(answer.skipStreakBefore) > 0) {
      if (answer.skipResetReason === "answer") target.resetsAfterAnswer += 1;
      else if (answer.skipResetReason === "timeout") target.resetsAfterTimeout += 1;
    }
  }

  function isRiskAnswerSuccessful(answer) {
    if (!answer || answer.status !== "answered") return false;
    if (finite(answer.sequenceCorrectPositions) && finite(answer.sequenceLength)) {
      return answer.sequenceLength > 0 && answer.sequenceCorrectPositions >= Math.max(0, answer.sequenceLength - 1);
    }
    if (finite(answer.multipleSelectedCorrect) && finite(answer.multipleCorrectCount)) {
      // В вопросе без правильных вариантов успехом считается только пустой точный набор.
      if (answer.multipleCorrectCount === 0) return answer.isCorrect === true;
      return answer.multipleSelectedCorrect >= Math.max(0, answer.multipleCorrectCount - 1);
    }
    return answer.isCorrect === true;
  }

  function addRiskChoice(target, choice, answer, confidence) {
    if (!target || !confidence || confidence.enabled !== true) return false;
    const key = confidence.choice === "confident" ? "confident" : confidence.choice === "cautious" ? "cautious" : null;
    if (!key) return false;
    const aggregate = target[key];
    aggregate.choices += 1;
    const answered = answer && answer.status === "answered" && finite(answer.responseTimeMs);
    if (answered) {
      aggregate.answered += 1;
      aggregate.totalResponseTimeMs += answer.responseTimeMs;
      if (isRiskAnswerSuccessful(answer)) aggregate.correct += 1;
      else aggregate.wrong += 1;
    } else if (answer && answer.status === "skipped") aggregate.refusals += 1;
    else aggregate.timeouts += 1;

    const modifier = finite(confidence.modifier) ? confidence.modifier : 0;
    target.netImpact += modifier;
    if (modifier > 0) target.bonusPoints += modifier;
    if (modifier < 0) target.additionalLossPoints += Math.abs(modifier);
    if (key === "confident" && answered && isRiskAnswerSuccessful(answer)) target.successfulConfident += 1;
    if (key === "confident" && answered && !isRiskAnswerSuccessful(answer)) target.failedConfident += 1;
    return key;
  }

  function addRiskBreakdown(map, id, choice, answer, confidence) {
    if (!id || !choice) return;
    if (!map[id]) map[id] = { cautious: emptyRiskChoice(), confident: emptyRiskChoice() };
    const aggregate = map[id][choice];
    aggregate.choices += 1;
    if (answer && answer.status === "answered" && finite(answer.responseTimeMs)) {
      aggregate.answered += 1;
      aggregate.totalResponseTimeMs += answer.responseTimeMs;
      if (isRiskAnswerSuccessful(answer)) aggregate.correct += 1;
      else aggregate.wrong += 1;
    } else if (answer && answer.status === "skipped") aggregate.refusals += 1;
    else aggregate.timeouts += 1;
  }

  function finishRiskBreakdown(map) {
    const output = Object.create(null);
    Object.keys(map).forEach(function (id) {
      output[id] = { cautious: finishRiskChoice(map[id].cautious), confident: finishRiskChoice(map[id].confident) };
    });
    return output;
  }

  function safeCloneRound(round) {
    return round && typeof round === "object" ? round : {};
  }

  function build(roundHistory, meta) {
    const history = Array.isArray(roundHistory) ? roundHistory : [];
    const players = { p1: emptyPlayer(), p2: emptyPlayer() };
    const categoryMeta = Object.create(null);
    const difficultyBreakdown = {};
    ["easy", "medium", "hard", "multiple", "sequence"].forEach(function (level) {
      difficultyBreakdown[level] = {
        normal: { p1: emptyAggregate(), p2: emptyAggregate() },
        special: { p1: emptyAggregate(), p2: emptyAggregate() }
      };
    });
    const scoreTimeline = [{
      roundNumber: 0, roundType: "start", categoryId: null, categoryName: "Начало матча",
      difficulty: null, question: "Матч ещё не начался", p1Score: 0, p2Score: 0,
      p1Delta: 0, p2Delta: 0, isSpecial: false
    }];
    const special = { played: 0, soloWins: { p1: 0, p2: 0 }, bothCorrect: 0, simultaneous: 0 };
    const math = {
      played: 0, examples: 0, equations: 0,
      difficulties: { easy: 0, medium: 0, hard: 0 },
      players: { p1: players.p1.math, p2: players.p2.math }
    };
    const configuredRiskFrequency = meta && Number.isFinite(Number(meta.riskFrequency))
      ? Math.max(1, Math.min(999, Math.floor(Number(meta.riskFrequency))))
      : 1;
    const configuredRiskMode = meta && meta.riskFrequencyMode === "random" ? "random" : "fixed";
    const configuredRandomChance = meta && finite(meta.riskRandomChance)
      ? Math.max(0, Math.min(1, meta.riskRandomChance)) : 0.5;
    const configuredChanceMin = meta && finite(meta.riskRandomChanceMinPercent)
      ? Math.max(0, Math.min(100, Math.floor(meta.riskRandomChanceMinPercent))) : configuredRandomChance * 100;
    const configuredChanceMax = meta && finite(meta.riskRandomChanceMaxPercent)
      ? Math.max(configuredChanceMin, Math.min(100, Math.floor(meta.riskRandomChanceMaxPercent))) : configuredChanceMin;
    const risk = {
      enabled: Boolean(meta && meta.riskEnabled),
      frequencyMode: configuredRiskMode,
      frequency: configuredRiskFrequency,
      randomChancePercent: configuredRiskMode === "random" ? (configuredChanceMin + configuredChanceMax) / 2 : null,
      randomChanceMinPercent: configuredRiskMode === "random" ? configuredChanceMin : null,
      randomChanceMaxPercent: configuredRiskMode === "random" ? configuredChanceMax : null,
      randomChanceAveragePercent: null,
      randomActualMinPercent: null,
      randomActualMaxPercent: null,
      randomEligibleRounds: 0,
      randomSelectedRounds: 0,
      randomSkippedRounds: 0,
      rounds: 0,
      players: { p1: players.p1.risk, p2: players.p2.risk }
    };
    const skip = {
      enabled: Boolean(meta && meta.skipEnabled),
      players: { p1: players.p1.skip, p2: players.p2.skip }
    };
    let normalRounds = 0;
    let specialRounds = 0;
    let simultaneousNormalRounds = 0;
    let simultaneousSpecialRounds = 0;
    let simultaneousMathRounds = 0;

    history.forEach(function (rawRound, index) {
      const round = safeCloneRound(rawRound);
      const type = round.roundType === "special" ? "special" : round.roundType === "math" ? "math" : "normal";
      const diff = type !== "math" && ["easy", "medium", "hard", "multiple", "sequence"].includes(round.difficulty) ? round.difficulty : null;
      // Математика является отдельной механикой, а не категорией знаний или сложностью.
      const categoryId = type === "math" ? null : String(round.categoryId || "unknown");
      const categoryName = type === "math" ? null : String(round.categoryName || categoryId);
      if (categoryId && !categoryMeta[categoryId]) categoryMeta[categoryId] = { id: categoryId, name: categoryName };
      if (type === "special") { specialRounds += 1; special.played += 1; }
      else if (type === "math") {
        math.played += 1;
        if (round.mathType === "equations") math.equations += 1;
        else math.examples += 1;
        if (Object.prototype.hasOwnProperty.call(math.difficulties, round.mathDifficulty)) math.difficulties[round.mathDifficulty] += 1;
      } else normalRounds += 1;

      ["p1", "p2"].forEach(function (key) {
        const player = players[key];
        const answer = round[key] || {};
        addAnswer(player.overall, answer);
        addSkipResult(player.skip, answer, categoryId, diff, type, type !== "special" ? round[key + "Confidence"] : null);
        if (type !== "math") {
          if (!player.categories[categoryId]) player.categories[categoryId] = emptyAggregate();
          addAnswer(player.categories[categoryId], answer);
        }
        if (diff) {
          addAnswer(player.difficulties[diff], answer);
          addAnswer(difficultyBreakdown[diff][type][key], answer);
        }

        if (type === "normal" || type === "math") {
          const confidence = round[key + "Confidence"];
          if (addRiskChoice(player.risk, null, answer, confidence)) {
            const choice = confidence.choice;
            if (type !== "math") {
              addRiskBreakdown(player.risk.byCategory, categoryId, choice, answer, confidence);
              if (diff) {
                if (!player.risk.byDifficulty[diff]) player.risk.byDifficulty[diff] = { cautious: emptyRiskChoice(), confident: emptyRiskChoice() };
                addRiskBreakdown(player.risk.byDifficulty, diff, choice, answer, confidence);
              }
            }
          }
        }

        if (type === "math") {
          const m = player.math;
          m.played += 1;
          if (round.mathType === "equations") m.equations += 1;
          else m.examples += 1;
          const delta = finite(round[key + "Delta"]) ? round[key + "Delta"] : 0;
          m.points += delta;
          if (round.mathWinner === key) m.wins += 1;
          if (round.roundOutcome === "draw") m.draws += 1;
          if (answer.status === "answered") {
            m.answered += 1;
            if (answer.isCorrect === true) m.correct += 1;
            else m.wrong += 1;
            if (finite(answer.responseTimeMs)) {
              m.totalResponseTimeMs += answer.responseTimeMs;
              m.responseTimeSamples += 1;
            }
            if (finite(answer.mathDistance)) {
              m.distanceTotal += answer.mathDistance;
              m.distanceSamples += 1;
            }
          } else {
            m.skipped += 1;
            if (answer.status === "skipped") m.refusals += 1;
            else m.timeouts += 1;
          }
        } else if (type === "special") {
          const s = player.special;
          s.played += 1;
          const answered = answer.status === "answered" && finite(answer.responseTimeMs);
          if (answered) {
            s.answered += 1;
            s.totalResponseTimeMs += answer.responseTimeMs;
            if (finite(answer.sequenceAccuracy)) {
              const quality = Math.max(0, Math.min(1, answer.sequenceAccuracy));
              s.sequenceQuestions += 1;
              s.sequenceAccuracyTotal += quality;
              s.sequenceCorrectPositions += finite(answer.sequenceCorrectPositions) ? answer.sequenceCorrectPositions : 0;
              if (quality >= 1 && answer.isCorrect === true) s.correct += 1;
              else if (quality > 0) s.partial += 1;
              else s.wrong += 1;
            } else if (finite(answer.multipleAccuracy)) {
              const quality = Math.max(0, Math.min(1, Number(answer.multipleAccuracy)));
              s.multipleQuestions += 1;
              s.multipleAccuracyTotal += quality;
              if (quality >= 1) s.correct += 1;
              else if (quality > 0) s.partial += 1;
              else s.wrong += 1;
            } else if (answer.isCorrect) s.correct += 1;
            else s.wrong += 1;
          } else {
            s.skipped += 1;
            if (answer.status === "skipped") s.refused += 1;
            else s.timeouts += 1;
          }
          const delta = finite(round[key + "Delta"]) ? round[key + "Delta"] : 0;
          s.netPoints += delta;
          if (delta > 0) s.pointsEarned += delta;
          if (delta < 0) s.pointsLost += Math.abs(delta);
          if (delta === 10) s.reward10 += 1;
          else if (delta === 7) s.reward7 += 1;
          else if (delta === 5) s.reward5 += 1;
          else if (delta === 3) s.reward3 += 1;
          else if (delta === -5) s.penalty5 += 1;
          
        } else {
          const streak = round[key + "Streak"] || {};
          const before = finite(streak.before) ? streak.before : 0;
          const after = finite(streak.after) ? streak.after : 0;
          const bonus = finite(streak.bonus) ? streak.bonus : 0;
          player.streaks.max = Math.max(player.streaks.max, after);
          if (streak.reached === true || (before < 3 && after >= 3)) player.streaks.reached += 1;
          if (bonus > 0) player.streaks.bonusAwards += 1;
          player.streaks.bonusPoints += bonus;
          if (streak.compensated === true) {
            player.streaks.compensatedPenalties += 1;
            player.streaks.compensatedPointsSaved += finite(streak.compensationPoints) ? streak.compensationPoints : 0.5;
          }
        }
      });

      const p1 = round.p1 || {};
      const p2 = round.p2 || {};
      const bothAnswered = p1.status === "answered" && p2.status === "answered";
      const multipleRound = round.difficulty === "multiple";
      const sequenceRound = round.difficulty === "sequence";
      const mathRound = type === "math";
      const individualAnswerRound = multipleRound || sequenceRound || mathRound;
      const bothExactlyCorrect = bothAnswered && p1.isCorrect === true && p2.isCorrect === true;
      // Для множественных и последовательных вопросов сравнение времени
      // работает при двух подтверждённых ответах, включая частичные результаты.
      const bothHaveReactionTimes = bothAnswered && finite(p1.responseTimeMs) && finite(p2.responseTimeMs);
      const speedComparable = mathRound ? round.speedCompared === true
        : individualAnswerRound ? bothHaveReactionTimes : bothExactlyCorrect;
      const inferredTimeDiff = finite(p1.responseTimeMs) && finite(p2.responseTimeMs)
        ? Math.abs(p1.responseTimeMs - p2.responseTimeMs) : null;
      const simultaneous = mathRound
        ? speedComparable && round.simultaneous === true
        : speedComparable && (round.simultaneous === true ||
          (typeof round.simultaneous === "undefined" && inferredTimeDiff !== null && inferredTimeDiff <= 10));
      if (simultaneous) {
        if (type === "special") simultaneousSpecialRounds += 1;
        else if (mathRound) simultaneousMathRounds += 1;
        else simultaneousNormalRounds += 1;
      }
      if (type === "special" && bothExactlyCorrect) {
        special.bothCorrect += 1;
        players.p1.special.bothCorrect += 1;
        players.p2.special.bothCorrect += 1;
      }
      if (type === "special" && simultaneous && bothExactlyCorrect) {
        special.simultaneous += 1;
        players.p1.special.simultaneous += 1;
        players.p2.special.simultaneous += 1;
      }
      if (speedComparable) {
        if (simultaneous) {
          players.p1.simultaneous[type] += 1;
          players.p2.simultaneous[type] += 1;
          players.p1.simultaneous.total += 1;
          players.p2.simultaneous.total += 1;
        } else {
          const faster = mathRound
            ? (round.fasterPlayer === "p1" || round.fasterPlayer === "p2" ? round.fasterPlayer : null)
            : (round.fasterPlayer === "p1" || round.fasterPlayer === "p2"
              ? round.fasterPlayer
              : (finite(p1.responseTimeMs) && finite(p2.responseTimeMs) ? (p1.responseTimeMs < p2.responseTimeMs ? "p1" : "p2") : null));
          if (faster) {
            // В множественных/последовательных вопросах скорость сама по себе
            // не гарантирует выигрыш: учитываем фактически начисленные очки.
            const roundP1Delta = finite(round.p1Delta) ? round.p1Delta : 0;
            const roundP2Delta = finite(round.p2Delta) ? round.p2Delta : 0;
            const fasterDelta = faster === "p1" ? roundP1Delta : roundP2Delta;
            const slowerDelta = faster === "p1" ? roundP2Delta : roundP1Delta;
            if (!individualAnswerRound || fasterDelta > slowerDelta) {
              players[faster].fastWins[type] += 1;
              players[faster].fastWins.total += 1;
            }
          }
        }
      }

      if (type === "special") {
        if (round.specialOutcome === "p1_solo") { special.soloWins.p1 += 1; players.p1.special.soloWins += 1; }
        if (round.specialOutcome === "p2_solo") { special.soloWins.p2 += 1; players.p2.special.soloWins += 1; }
      }

      const p1Delta = finite(round.p1Delta) ? round.p1Delta : 0;
      const p2Delta = finite(round.p2Delta) ? round.p2Delta : 0;
      const p1After = finite(round.p1ScoreAfter) ? round.p1ScoreAfter : (scoreTimeline[scoreTimeline.length - 1].p1Score + p1Delta);
      const p2After = finite(round.p2ScoreAfter) ? round.p2ScoreAfter : (scoreTimeline[scoreTimeline.length - 1].p2Score + p2Delta);
      scoreTimeline.push({
        roundId: round.roundId || null,
        roundNumber: finite(round.roundNumber) ? round.roundNumber : index + 1,
        roundType: type,
        categoryId: categoryId,
        categoryName: mathRound ? "Математическое задание" : categoryName,
        difficulty: diff,
        question: String(round.questionText || ""),
        p1Status: p1.status || "timeout",
        p2Status: p2.status || "timeout",
        p1SkipPenalty: finite(p1.skipPenalty) ? p1.skipPenalty : 0,
        p2SkipPenalty: finite(p2.skipPenalty) ? p2.skipPenalty : 0,
        p1SkipPenaltyType: p1.skipPenaltyType || null,
        p2SkipPenaltyType: p2.skipPenaltyType || null,
        p1SkipStreakBefore: finite(p1.skipStreakBefore) ? p1.skipStreakBefore : 0,
        p2SkipStreakBefore: finite(p2.skipStreakBefore) ? p2.skipStreakBefore : 0,
        p1Score: p1After,
        p2Score: p2After,
        p1Delta: p1Delta,
        p2Delta: p2Delta,
        isScoreOvertimeRound: Boolean(round.isScoreOvertimeRound),
        isOvertimeStart: Boolean(round.scoreOvertimeStarted),
        scoreTargetCheck: round.scoreTargetCheck ? Object.assign({}, round.scoreTargetCheck) : null,
        // Даже повреждённая/чужая запись не может приписать «Право на риск» контрольному раунду.
        p1Confidence: (type === "normal" || type === "math") && round.p1Confidence && round.p1Confidence.enabled ? Object.assign({}, round.p1Confidence) : null,
        p2Confidence: (type === "normal" || type === "math") && round.p2Confidence && round.p2Confidence.enabled ? Object.assign({}, round.p2Confidence) : null,
        isSpecial: type === "special"
      });
    });

    ["p1", "p2"].forEach(function (key) {
      const player = players[key];
      player.overall = finishAggregate(player.overall);
      Object.keys(player.categories).forEach(function (id) { player.categories[id] = finishAggregate(player.categories[id]); });
      ["easy", "medium", "hard", "multiple", "sequence"].forEach(function (level) { player.difficulties[level] = finishAggregate(player.difficulties[level]); });
      player.math.averageResponseTimeMs = player.math.responseTimeSamples ? player.math.totalResponseTimeMs / player.math.responseTimeSamples : null;
      player.math.averageDistance = player.math.distanceSamples ? player.math.distanceTotal / player.math.distanceSamples : null;
      player.special.averageTimeMs = player.special.answered ? player.special.totalResponseTimeMs / player.special.answered : null;
      player.special.multipleAccuracyPercent = percentage(player.special.multipleAccuracyTotal, player.special.multipleQuestions);
      player.special.sequenceAccuracyPercent = percentage(player.special.sequenceAccuracyTotal, player.special.sequenceQuestions);
      player.risk.cautious = finishRiskChoice(player.risk.cautious);
      player.risk.confident = finishRiskChoice(player.risk.confident);
      const totalRiskChoices = player.risk.cautious.choices + player.risk.confident.choices;
      player.risk.cautious.choicePercent = percentage(player.risk.cautious.choices, totalRiskChoices);
      player.risk.confident.choicePercent = percentage(player.risk.confident.choices, totalRiskChoices);
      player.risk.byCategory = finishRiskBreakdown(player.risk.byCategory);
      player.skip.byCategory = Object.assign({}, player.skip.byCategory);
      const riskDifficulty = {};
      ["easy", "medium", "hard", "multiple", "sequence"].forEach(function (level) {
        const item = player.risk.byDifficulty[level];
        riskDifficulty[level] = item
          ? { cautious: finishRiskChoice(item.cautious), confident: finishRiskChoice(item.confident) }
          : { cautious: finishRiskChoice(emptyRiskChoice()), confident: finishRiskChoice(emptyRiskChoice()) };
      });
      player.risk.byDifficulty = riskDifficulty;
      player.categories = Object.keys(player.categories).map(function (id) {
        return Object.assign({}, categoryMeta[id], player.categories[id]);
      }).sort(function (a, b) { return a.name.localeCompare(b.name, "ru"); });
    });
    ["easy", "medium", "hard", "multiple", "sequence"].forEach(function (level) {
      ["normal", "special"].forEach(function (type) {
        difficultyBreakdown[level][type].p1 = finishAggregate(difficultyBreakdown[level][type].p1);
        difficultyBreakdown[level][type].p2 = finishAggregate(difficultyBreakdown[level][type].p2);
      });
    });

    risk.enabled = risk.enabled || risk.players.p1.cautious.choices > 0 || risk.players.p1.confident.choices > 0 ||
      risk.players.p2.cautious.choices > 0 || risk.players.p2.confident.choices > 0;
    skip.enabled = skip.enabled || skip.players.p1.total > 0 || skip.players.p2.total > 0 ||
      skip.players.p1.resetsAfterAnswer > 0 || skip.players.p2.resetsAfterAnswer > 0 ||
      skip.players.p1.resetsAfterTimeout > 0 || skip.players.p2.resetsAfterTimeout > 0;
    // Один обычный раунд учитывается ровно один раз, даже если оба выбора записаны.
    const normalRiskRounds = history.filter(function (round) { return round && round.roundType !== "special"; });
    risk.rounds = normalRiskRounds.filter(function (round) {
      return (round.riskOpportunity && round.riskOpportunity.selected === true) ||
        (round.p1Confidence && round.p1Confidence.enabled) || (round.p2Confidence && round.p2Confidence.enabled);
    }).length;
    if (configuredRiskMode === "random") {
      const randomDecisions = normalRiskRounds.filter(function (round) {
        return round.riskOpportunity && round.riskOpportunity.mode === "random" && round.riskOpportunity.enabled === true;
      });
      risk.randomEligibleRounds = randomDecisions.length;
      risk.randomSelectedRounds = randomDecisions.filter(function (round) { return round.riskOpportunity.selected === true; }).length;
      risk.randomSkippedRounds = randomDecisions.filter(function (round) { return round.riskOpportunity.selected === false; }).length;
      const sampledChances = randomDecisions.map(function (round) {
        return round.riskOpportunity && finite(round.riskOpportunity.randomChancePercent)
          ? Number(round.riskOpportunity.randomChancePercent) : null;
      }).filter(function (value) { return value !== null; });
      if (sampledChances.length) {
        risk.randomActualMinPercent = Math.min.apply(null, sampledChances);
        risk.randomActualMaxPercent = Math.max.apply(null, sampledChances);
        risk.randomChanceAveragePercent = sampledChances.reduce(function (sum, value) { return sum + value; }, 0) / sampledChances.length;
      }
    }
    const finalPoint = scoreTimeline[scoreTimeline.length - 1];
    const durationMs = meta && finite(meta.durationMs) ? meta.durationMs : null;
    return {
      schemaVersion: 1,
      roundCount: history.length,
      normalRounds: normalRounds,
      specialRounds: specialRounds,
      mathRounds: math.played,
      durationMs: durationMs,
      players: players,
      math: math,
      categories: categoryMeta,
      difficultyBreakdown: difficultyBreakdown,
      speed: {
        simultaneous: {
          normal: simultaneousNormalRounds,
          special: simultaneousSpecialRounds,
          math: simultaneousMathRounds,
          total: simultaneousNormalRounds + simultaneousSpecialRounds + simultaneousMathRounds
        },
        fastWins: {
          p1: players.p1.fastWins.total,
          p2: players.p2.fastWins.total
        }
      },
      special: special,
      risk: risk,
      skip: skip,
      scoreTimeline: scoreTimeline,
      finalJournalScore: { p1: finalPoint.p1Score, p2: finalPoint.p2Score }
    };
  }

  global.GeoMatchAnalytics = { build: build, percentage: percentage, finishAggregate: finishAggregate };
})(window);
