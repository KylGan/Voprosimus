/* ==========================================================================
   ВОПРОСИМУС — МАТЕМАТИЧЕСКАЯ И СЕССИОННАЯ СТАТИСТИКА (js/statistics.js)
   Раздельный учёт статистики текущего матча и всей открытой сессии в памяти
   ========================================================================== */

(function (global) {
  "use strict";

  function createEmptyPlayerMetrics() {
    return {
      score: 0,
      roundsPlayed: 0,
      correctCount: 0,
      wrongCount: 0,
      multipleQuestions: 0,
      multipleExactCount: 0,
      multiplePartialCount: 0,
      multipleQualitySum: 0,
      multipleClassifiedCorrect: 0,
      sequenceQuestions: 0,
      sequenceExactCount: 0,
      sequencePartialCount: 0,
      sequenceQualitySum: 0,
      sequenceCorrectPositions: 0,
      mathQuestions: 0,
      mathCorrectCount: 0,
      mathWrongCount: 0,
      mathWins: 0,
      mathDistanceTotal: 0,
      mathAnsweredCount: 0,
      mathResponseTimeTotalMs: 0,
      refusalCount: 0,
      timeoutCount: 0,
      roundWins: 0,
      roundLosses: 0,
      roundDraws: 0,
      answeredCount: 0,
      totalResponseTimeMs: 0,
      bestCorrectTimeMs: null,
      currentStreak: 0,
      maxStreak: 0,
      streaksReached: 0,
      streakBonusPoints: 0,
      maxBonusAnswers: 0,
      compensatedPenalties: 0,
      mechanicsNetPoints: 0,
      specialQuestionsPlayed: 0,
      specialCorrectCount: 0,
      specialWrongCount: 0,
      specialMultipleQuestions: 0,
      specialMultipleExactCount: 0,
      specialMultiplePartialCount: 0,
      specialMultipleQualitySum: 0,
      specialSequenceQuestions: 0,
      specialSequenceExactCount: 0,
      specialSequencePartialCount: 0,
      specialSequenceQualitySum: 0,
      specialSequenceCorrectPositions: 0,
      specialRefusalCount: 0,
      specialTimeoutCount: 0,
      specialReward10Count: 0,
      specialReward7Count: 0,
      specialReward5Count: 0,
      specialReward3Count: 0,
      specialPenalty5Count: 0,
      specialPointsEarned: 0,
      specialPointsLost: 0,
      specialNetPoints: 0,
      specialTotalResponseTimeMs: 0,
      specialAnsweredCount: 0
    };
  }

  class StatisticsManager {
    constructor() {
      // Однократно очищаем данные старого отдельного архива: архивный экран и
      // сохранение завершённых матчей удалены из приложения.
      try {
        if (global.localStorage) global.localStorage.removeItem("voprosimus.matchArchive.v1");
      } catch (error) { /* ограничения file:// не должны мешать запуску */ }

      // Статистика всей сессии (сохраняется между матчами до перезагрузки страницы)
      this.session = {
        matchesCompleted: 0,
        p1MatchWins: 0,
        p2MatchWins: 0,
        matchDraws: 0,
        lastMatchSummary: null,
        p1: createEmptyPlayerMetrics(),
        p2: createEmptyPlayerMetrics()
      };

      // Статистика текущего матча (сбрасывается при старте новой игры)
      this.currentMatch = {
        p1: createEmptyPlayerMetrics(),
        p2: createEmptyPlayerMetrics(),
        roundHistory: [],
        roundHistoryIds: new Set()
      };
    }

    /**
     * Сброс статистики текущего матча при запуске новой игры.
     * Сессионная статистика при этом сохраняется!
     */
    resetCurrentMatch() {
      this.currentMatch = {
        p1: createEmptyPlayerMetrics(),
        p2: createEmptyPlayerMetrics(),
        roundHistory: [],
        roundHistoryIds: new Set()
      };
    }

    /**
     * Запись результатов одного завершённого раунда одновременно в статистику матча и сессии.
     * Вызывается строго один раз за раунд.
     */
    recordRoundResult(p1Input, p2Input, evalResult) {
      this._applyStreakMetrics(this.currentMatch.p1, evalResult, "p1", evalResult.p1Delta);
      this._applyStreakMetrics(this.currentMatch.p2, evalResult, "p2", evalResult.p2Delta);
      this._applyStreakMetrics(this.session.p1, evalResult, "p1", evalResult.p1Delta);
      this._applyStreakMetrics(this.session.p2, evalResult, "p2", evalResult.p2Delta);
      this._applyPlayerRound(
        this.currentMatch.p1,
        p1Input,
        evalResult.p1Delta,
        evalResult.roundOutcome === "p1_win",
        evalResult.roundOutcome === "p2_win",
        evalResult.roundOutcome === "draw"
      );
      this._applyPlayerRound(
        this.currentMatch.p2,
        p2Input,
        evalResult.p2Delta,
        evalResult.roundOutcome === "p2_win",
        evalResult.roundOutcome === "p1_win",
        evalResult.roundOutcome === "draw"
      );

      this._applyPlayerRound(
        this.session.p1,
        p1Input,
        evalResult.p1Delta,
        evalResult.roundOutcome === "p1_win",
        evalResult.roundOutcome === "p2_win",
        evalResult.roundOutcome === "draw"
      );
      this._applyPlayerRound(
        this.session.p2,
        p2Input,
        evalResult.p2Delta,
        evalResult.roundOutcome === "p2_win",
        evalResult.roundOutcome === "p1_win",
        evalResult.roundOutcome === "draw"
      );
      if (evalResult && evalResult.isMathRound) {
        [["p1", p1Input], ["p2", p2Input]].forEach((entry) => {
          const key = entry[0]; const input = entry[1] || {};
          [this.currentMatch[key], this.session[key]].forEach(function (metrics) {
            metrics.mathQuestions += 1;
            if (input.status === "answered") {
              metrics.mathAnsweredCount += 1;
              if (typeof input.responseTimeMs === "number" && Number.isFinite(input.responseTimeMs)) metrics.mathResponseTimeTotalMs += input.responseTimeMs;
              if (typeof input.mathDistance === "number" && Number.isFinite(input.mathDistance)) metrics.mathDistanceTotal += input.mathDistance;
              if (input.isCorrect === true) metrics.mathCorrectCount += 1;
              else metrics.mathWrongCount += 1;
            }
            if (evalResult.mathWinner === key) metrics.mathWins += 1;
          });
        });
      }
    }

    // Контрольные раунды учитываются в общем счёте и отдельной статистике,
    // но намеренно не проходят через _applyStreakMetrics или _applyPlayerRound.
    recordSpecialRoundResult(p1Input, p2Input, evalResult) {
      this._applySpecialPlayer(this.currentMatch.p1, p1Input, evalResult.p1Delta);
      this._applySpecialPlayer(this.currentMatch.p2, p2Input, evalResult.p2Delta);
      this._applySpecialPlayer(this.session.p1, p1Input, evalResult.p1Delta);
      this._applySpecialPlayer(this.session.p2, p2Input, evalResult.p2Delta);
    }

    _applySpecialPlayer(metrics, input, delta) {
      metrics.score += delta;
      metrics.specialQuestionsPlayed += 1;
      metrics.specialNetPoints += delta;
      if (delta > 0) metrics.specialPointsEarned += delta;
      if (delta < 0) metrics.specialPointsLost += Math.abs(delta);

      if (input && input.status === "answered" && typeof input.responseTimeMs === "number") {
        metrics.specialAnsweredCount += 1;
        metrics.specialTotalResponseTimeMs += input.responseTimeMs;
        if (typeof input.sequenceAccuracy === "number" && Number.isFinite(input.sequenceAccuracy)) {
          const quality = Math.max(0, Math.min(1, input.sequenceAccuracy));
          metrics.specialSequenceQuestions += 1;
          metrics.specialSequenceQualitySum += quality;
          metrics.specialSequenceCorrectPositions += Number(input.sequenceCorrectPositions) || 0;
          if (quality >= 1 && input.isCorrect === true) { metrics.specialCorrectCount += 1; metrics.specialSequenceExactCount += 1; }
          else {
            metrics.specialWrongCount += 1;
            if (quality > 0) metrics.specialSequencePartialCount += 1;
          }
        } else if (typeof input.multipleAccuracy === "number" && Number.isFinite(input.multipleAccuracy)) {
          const quality = Math.max(0, Math.min(1, input.multipleAccuracy));
          metrics.specialMultipleQuestions += 1;
          metrics.specialMultipleQualitySum += quality;
          if (quality >= 1) { metrics.specialCorrectCount += 1; metrics.specialMultipleExactCount += 1; }
          else {
            metrics.specialWrongCount += 1;
            if (quality > 0) metrics.specialMultiplePartialCount += 1;
          }
        } else if (input.isCorrect) metrics.specialCorrectCount += 1;
        else metrics.specialWrongCount += 1;
      } else if (input && input.status === "skipped") {
        metrics.specialRefusalCount += 1;
      } else if (!input || input.status !== "interrupted") {
        metrics.specialTimeoutCount += 1;
      }
      if (delta === 10) metrics.specialReward10Count += 1;
      else if (delta === 7) metrics.specialReward7Count += 1;
      else if (delta === 5) metrics.specialReward5Count += 1;
      else if (delta === 3) metrics.specialReward3Count += 1;
      else if (delta === -5) metrics.specialPenalty5Count += 1;
    }

    recordRoundHistoryEntry(entry) {
      if (!entry || !entry.questionId || !entry.roundType) return false;
      const id = String(entry.roundId || (entry.roundType + ":" + entry.questionId + ":" + (this.currentMatch.roundHistory.length + 1)));
      if (this.currentMatch.roundHistoryIds.has(id)) return false;
      const copy = Object.assign({}, entry, { roundId: id });
      this.currentMatch.roundHistoryIds.add(id);
      this.currentMatch.roundHistory.push(copy);
      return true;
    }

    _applyStreakMetrics(metrics, result, playerKey, delta) {
      const length = result.streaks[playerKey];
      const bonus = playerKey === "p1" ? result.p1StreakBonus : result.p2StreakBonus;
      const compensated = playerKey === "p1" ? result.p1CompensatedPenalty : result.p2CompensatedPenalty;
      const oldLength = result.previousStreaks[playerKey];
      metrics.currentStreak = length;
      metrics.maxStreak = Math.max(metrics.maxStreak, length);
      if (oldLength < 3 && length >= 3) metrics.streaksReached += 1;
      metrics.streakBonusPoints += bonus;
      if (bonus === 2) metrics.maxBonusAnswers += 1;
      if (compensated) metrics.compensatedPenalties += 1;
      metrics.mechanicsNetPoints += bonus + (compensated ? 0.5 : 0);
    }

    _applyPlayerRound(metrics, playerInput, deltaScore, isWin, isLoss, isDraw) {
      metrics.score += deltaScore;
      metrics.roundsPlayed += 1;

      if (playerInput.status === "answered" && typeof playerInput.responseTimeMs === "number") {
        metrics.answeredCount += 1;
        metrics.totalResponseTimeMs += playerInput.responseTimeMs;

        if (typeof playerInput.sequenceAccuracy === "number" && Number.isFinite(playerInput.sequenceAccuracy)) {
          const quality = Math.max(0, Math.min(1, playerInput.sequenceAccuracy));
          metrics.sequenceQuestions += 1;
          metrics.sequenceQualitySum += quality;
          metrics.sequenceCorrectPositions += Number(playerInput.sequenceCorrectPositions) || 0;
          if (quality >= 1 && playerInput.isCorrect === true) {
            metrics.correctCount += 1;
            metrics.sequenceExactCount += 1;
            if (metrics.bestCorrectTimeMs === null || playerInput.responseTimeMs < metrics.bestCorrectTimeMs) metrics.bestCorrectTimeMs = playerInput.responseTimeMs;
          } else {
            metrics.wrongCount += 1;
            if (quality > 0) metrics.sequencePartialCount += 1;
          }
        } else if (typeof playerInput.multipleAccuracy === "number" && Number.isFinite(playerInput.multipleAccuracy)) {
          const quality = Math.max(0, Math.min(1, playerInput.multipleAccuracy));
          metrics.multipleQuestions += 1;
          metrics.multipleQualitySum += quality;
          metrics.multipleClassifiedCorrect += Number(playerInput.multipleClassifiedCorrect) || 0;
          if (quality >= 1) {
            metrics.correctCount += 1;
            metrics.multipleExactCount += 1;
            if (metrics.bestCorrectTimeMs === null || playerInput.responseTimeMs < metrics.bestCorrectTimeMs) {
              metrics.bestCorrectTimeMs = playerInput.responseTimeMs;
            }
          } else {
            metrics.wrongCount += 1;
            if (quality > 0) metrics.multiplePartialCount += 1;
          }
        } else if (playerInput.isCorrect) {
          metrics.correctCount += 1;
          if (metrics.bestCorrectTimeMs === null || playerInput.responseTimeMs < metrics.bestCorrectTimeMs) {
            metrics.bestCorrectTimeMs = playerInput.responseTimeMs;
          }
        } else {
          metrics.wrongCount += 1;
        }
      } else if (playerInput.status === "skipped") {
        metrics.refusalCount += 1;
      } else if (playerInput.status !== "interrupted") {
        metrics.timeoutCount += 1;
      }

      if (isWin) metrics.roundWins += 1;
      else if (isLoss) metrics.roundLosses += 1;
      else if (isDraw) metrics.roundDraws += 1;
    }

    /**
     * Фиксация завершения матча
     */
    recordMatchCompletion(totalRounds, winnerOverride) {
      const p1Score = this.currentMatch.p1.score;
      const p2Score = this.currentMatch.p2.score;
      this.session.matchesCompleted += 1;

      let winner = winnerOverride === "p1" || winnerOverride === "p2" || winnerOverride === "draw" ? winnerOverride : "draw";
      if (winnerOverride === "p1" || (winnerOverride == null && p1Score > p2Score)) {
        winner = "p1";
        this.session.p1MatchWins += 1;
      } else if (winnerOverride === "p2" || (winnerOverride == null && p2Score > p1Score)) {
        winner = "p2";
        this.session.p2MatchWins += 1;
      } else {
        winner = "draw";
        this.session.matchDraws += 1;
      }

      this.session.lastMatchSummary = {
        rounds: totalRounds,
        p1Score: p1Score,
        p2Score: p2Score,
        winner: winner
      };

      return this.session.lastMatchSummary;
    }

    /**
     * Формирование вычисляемых показателей для отображения в интерфейсе
     */
    getComputedMetrics(scope) {
      const source = scope === "match" ? this.currentMatch : this.session;
      return {
        p1: this._computeDerived(source.p1, this.currentMatch.p1.score, this.session.p1.score),
        p2: this._computeDerived(source.p2, this.currentMatch.p2.score, this.session.p2.score),
        matchesCompleted: this.session.matchesCompleted,
        p1MatchWins: this.session.p1MatchWins,
        p2MatchWins: this.session.p2MatchWins,
        matchDraws: this.session.matchDraws,
        lastMatchSummary: this.session.lastMatchSummary,
        roundHistory: this.currentMatch.roundHistory.slice()
      };
    }

    _computeDerived(m, currentMatchScore, totalSessionScore) {
      const avgTimeMs = m.answeredCount > 0 ? m.totalResponseTimeMs / m.answeredCount : null;
      const weightedCorrect = m.correctCount + (m.multipleQualitySum - m.multipleExactCount) + (m.sequenceQualitySum - m.sequenceExactCount);
      const accuracyPct = m.roundsPlayed > 0 ? (weightedCorrect / m.roundsPlayed) * 100 : 0;

      return {
        currentMatchScore: currentMatchScore,
        totalSessionScore: totalSessionScore,
        score: m.score,
        roundsPlayed: m.roundsPlayed,
        correctCount: m.correctCount,
        wrongCount: m.wrongCount,
        multipleQuestions: m.multipleQuestions,
        multipleExactCount: m.multipleExactCount,
        multiplePartialCount: m.multiplePartialCount,
        multipleQualitySum: m.multipleQualitySum,
        multipleQualityPercent: m.multipleQuestions > 0 ? (m.multipleQualitySum / m.multipleQuestions) * 100 : null,
        multipleClassifiedCorrect: m.multipleClassifiedCorrect,
        sequenceQuestions: m.sequenceQuestions,
        sequenceExactCount: m.sequenceExactCount,
        sequencePartialCount: m.sequencePartialCount,
        sequenceQualitySum: m.sequenceQualitySum,
        sequenceQualityPercent: m.sequenceQuestions > 0 ? (m.sequenceQualitySum / m.sequenceQuestions) * 100 : null,
        sequenceCorrectPositions: m.sequenceCorrectPositions,
        refusalCount: m.refusalCount,
        timeoutCount: m.timeoutCount,
        roundWins: m.roundWins,
        roundLosses: m.roundLosses,
        roundDraws: m.roundDraws,
        averageTimeMs: avgTimeMs,
        bestCorrectTimeMs: m.bestCorrectTimeMs,
        accuracyPercent: accuracyPct,
        currentStreak: m.currentStreak,
        maxStreak: m.maxStreak,
        streaksReached: m.streaksReached,
        streakBonusPoints: m.streakBonusPoints,
        maxBonusAnswers: m.maxBonusAnswers,
        compensatedPenalties: m.compensatedPenalties,
        mechanicsNetPoints: m.mechanicsNetPoints,
        specialQuestionsPlayed: m.specialQuestionsPlayed,
        specialCorrectCount: m.specialCorrectCount,
        specialWrongCount: m.specialWrongCount,
        specialMultipleQuestions: m.specialMultipleQuestions,
        specialMultipleExactCount: m.specialMultipleExactCount,
        specialMultiplePartialCount: m.specialMultiplePartialCount,
        specialMultipleQualitySum: m.specialMultipleQualitySum,
        specialMultipleQualityPercent: m.specialMultipleQuestions > 0 ? (m.specialMultipleQualitySum / m.specialMultipleQuestions) * 100 : null,
        specialSequenceQuestions: m.specialSequenceQuestions,
        specialSequenceExactCount: m.specialSequenceExactCount,
        specialSequencePartialCount: m.specialSequencePartialCount,
        specialSequenceQualitySum: m.specialSequenceQualitySum,
        specialSequenceQualityPercent: m.specialSequenceQuestions > 0 ? (m.specialSequenceQualitySum / m.specialSequenceQuestions) * 100 : null,
        specialSequenceCorrectPositions: m.specialSequenceCorrectPositions,
        specialRefusalCount: m.specialRefusalCount,
        specialTimeoutCount: m.specialTimeoutCount,
        specialReward10Count: m.specialReward10Count,
        specialReward7Count: m.specialReward7Count,
        specialReward5Count: m.specialReward5Count,
        specialReward3Count: m.specialReward3Count,
        specialPenalty5Count: m.specialPenalty5Count,
        specialPointsEarned: m.specialPointsEarned,
        specialPointsLost: m.specialPointsLost,
        specialNetPoints: m.specialNetPoints,
        averageSpecialResponseTimeMs: m.specialAnsweredCount > 0 ? m.specialTotalResponseTimeMs / m.specialAnsweredCount : null
      };
    }
  }

  global.GeoStats = {
    StatisticsManager: StatisticsManager
  };
})(window);
