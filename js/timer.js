/* ==========================================================================
   ВОПРОСИМУС — ВЫСОКОТОЧНЫЙ ТАЙМЕР РАУНДА (js/timer.js)
   Использует performance.now(), абсолютную временную шкалу и защиту от потери фокуса
   ========================================================================== */

(function (global) {
  "use strict";

  const MIN_DURATION_SECONDS = 1;
  const MAX_DURATION_SECONDS = 180;
  const DEFAULT_DURATION_SECONDS = 15;

  class PrecisionRoundTimer {
    constructor() {
      this.durationMs = 15000;
      this.startTimePerf = 0;
      this.pausedAtPerf = 0;
      this.accumulatedPauseMs = 0;
      this.isRunning = false;
      this.isPaused = false;
      this.isUntimed = false;
      this.rafId = null;
      this.intervalBackupId = null;
      this.lastWarnSecond = null;

      this.onTick = null;       // (remainingMs, progressRatio) => void
      this.onWarnSecond = null; // (secondsLeftInt) => void
      this.onTimeout = null;    // () => void
      this.onPauseStateChange = null; // (isPaused) => void
    }

    /**
     * Запуск нового отсчёта раунда
     * @param {number} durationSeconds - Длительность раунда в секундах
     * @param {Object} callbacks - Обработчики событий таймера
     */
    start(durationSeconds, callbacks) {
      this.stop();

      const parsedDuration = Number(durationSeconds);
      const requestedDuration = Number.isFinite(parsedDuration) && parsedDuration !== 0
        ? parsedDuration
        : DEFAULT_DURATION_SECONDS;
      const sec = Math.max(MIN_DURATION_SECONDS, Math.min(MAX_DURATION_SECONDS, requestedDuration));
      this.durationMs = sec * 1000;
      this.isUntimed = false;
      this.startTimePerf = performance.now();
      this.pausedAtPerf = 0;
      this.accumulatedPauseMs = 0;
      this.isRunning = true;
      this.isPaused = false;
      this.lastWarnSecond = null;

      this.onTick = callbacks && callbacks.onTick ? callbacks.onTick : null;
      this.onWarnSecond = callbacks && callbacks.onWarnSecond ? callbacks.onWarnSecond : null;
      this.onTimeout = callbacks && callbacks.onTimeout ? callbacks.onTimeout : null;
      this.onPauseStateChange = callbacks && callbacks.onPauseStateChange ? callbacks.onPauseStateChange : null;

      this._scheduleNextFrame();
    }

    /** Запуск раунда без ограничения времени. Таймер остаётся паузируемым,
     * но не создаёт RAF/interval и не вызывает timeout. */
    startUntimed(callbacks) {
      this.stop();
      this.durationMs = Infinity;
      this.isUntimed = true;
      this.startTimePerf = performance.now();
      this.pausedAtPerf = 0;
      this.accumulatedPauseMs = 0;
      this.isRunning = true;
      this.isPaused = false;
      this.lastWarnSecond = null;
      this.onTick = callbacks && callbacks.onTick ? callbacks.onTick : null;
      this.onWarnSecond = null;
      this.onTimeout = null;
      this.onPauseStateChange = callbacks && callbacks.onPauseStateChange ? callbacks.onPauseStateChange : null;
      if (typeof this.onTick === "function") this.onTick(Infinity, 1);
    }

    /**
     * Возвращает точное прошедшее активное время раунда в миллисекундах (без округления)
     * Используется для фиксации момента ответа игрока.
     */
    getElapsedMs(eventPerfTimestamp) {
      // В сетевом режиме пакет может прийти уже после локального timeout,
      // хотя сам игрок нажал кнопку до дедлайна. Сохраняем точный расчёт
      // по переданной временной метке и после остановки таймера.
      if (!this.isRunning && typeof eventPerfTimestamp !== "number" && !this.isUntimed) return this.durationMs;
      const now = typeof eventPerfTimestamp === "number" ? eventPerfTimestamp : performance.now();
      const effectiveNow = this.isPaused && this.isRunning ? this.pausedAtPerf : now;
      const elapsed = effectiveNow - this.startTimePerf - this.accumulatedPauseMs;
      return Math.max(0, this.isUntimed ? elapsed : Math.min(this.durationMs, elapsed));
    }

    /**
     * Возвращает оставшееся время раунда в миллисекундах
     */
    getRemainingMs() {
      if (!this.isRunning) return 0;
      if (this.isUntimed) return Infinity;
      const elapsed = this.getElapsedMs();
      return Math.max(0, this.durationMs - elapsed);
    }

    /**
     * Проверяет, можно ли ещё принимать ответы в текущем раунде
     */
    canAcceptAnswer(eventPerfTimestamp) {
      if (!this.isRunning || this.isPaused) return false;
      if (this.isUntimed) return true;
      const elapsed = this.getElapsedMs(eventPerfTimestamp);
      return elapsed <= this.durationMs;
    }

    /**
     * Постановка таймера на паузу (например, при сворачивании вкладки браузера)
     */
    pause() {
      if (!this.isRunning || this.isPaused) return;
      this.isPaused = true;
      this.pausedAtPerf = performance.now();
      this._cancelTimers();
      if (typeof this.onPauseStateChange === "function") {
        this.onPauseStateChange(true);
      }
    }

    /**
     * Возобновление таймера после паузы
     */
    resume() {
      if (!this.isRunning || !this.isPaused) return;
      const now = performance.now();
      this.accumulatedPauseMs += (now - this.pausedAtPerf);
      this.pausedAtPerf = 0;
      this.isPaused = false;
      if (typeof this.onPauseStateChange === "function") {
        this.onPauseStateChange(false);
      }
      if (!this.isUntimed) this._scheduleNextFrame();
    }

    /**
     * Полная остановка таймера
     */
    stop() {
      this.isRunning = false;
      this.isPaused = false;
      this._cancelTimers();
    }

    _cancelTimers() {
      if (this.rafId !== null) {
        cancelAnimationFrame(this.rafId);
        this.rafId = null;
      }
      if (this.intervalBackupId !== null) {
        clearInterval(this.intervalBackupId);
        this.intervalBackupId = null;
      }
    }

    _scheduleNextFrame() {
      this._cancelTimers();
      const self = this;

      function step() {
        if (!self.isRunning || self.isPaused) return;
        const remainingMs = self.getRemainingMs();
        const ratio = self.durationMs > 0 ? remainingMs / self.durationMs : 0;

        if (typeof self.onTick === "function") {
          self.onTick(remainingMs, ratio);
        }

        // Предупреждающий сигнал на последних 3 секундах (3, 2, 1)
        const ceilSec = Math.ceil(remainingMs / 1000);
        if (ceilSec <= 3 && ceilSec >= 1 && self.lastWarnSecond !== ceilSec) {
          self.lastWarnSecond = ceilSec;
          if (typeof self.onWarnSecond === "function") {
            self.onWarnSecond(ceilSec);
          }
        }

        if (remainingMs <= 0) {
          self.stop();
          if (typeof self.onTimeout === "function") {
            self.onTimeout();
          }
          return;
        }

        self.rafId = requestAnimationFrame(step);
      }

      this.rafId = requestAnimationFrame(step);
      // Резервный интервал для гарантии срабатывания
      this.intervalBackupId = setInterval(function () {
        if (self.isRunning && !self.isPaused && self.getRemainingMs() <= 0) {
          self.stop();
          if (typeof self.onTimeout === "function") {
            self.onTimeout();
          }
        }
      }, 50);
    }
  }

  /**
   * Форматирование времени ответа с точностью до тысячных секунды (например: "2,384 с")
   */
  function formatResponseTime(ms, decimals) {
    if (typeof ms !== "number" || Number.isNaN(ms)) return "—";
    const dec = typeof decimals === "number" ? decimals : 3;
    const seconds = ms / 1000;
    return seconds.toFixed(dec).replace(".", ",") + " с";
  }

  global.GeoTimer = {
    PrecisionRoundTimer: PrecisionRoundTimer,
    formatResponseTime: formatResponseTime,
    MIN_DURATION_SECONDS: MIN_DURATION_SECONDS,
    MAX_DURATION_SECONDS: MAX_DURATION_SECONDS,
    DEFAULT_DURATION_SECONDS: DEFAULT_DURATION_SECONDS
  };
})(window);
