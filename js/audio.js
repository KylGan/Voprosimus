/* ==========================================================================
   ВОПРОСИМУС — ЕДИНАЯ ПРОЦЕДУРНАЯ АУДИОСИСТЕМА (Web Audio API)
   Одна музыкальная сцена за раз; раздельные шины музыки и эффектов;
   управляемые голоса и очистка всех временных звуков при смене экрана.
   ========================================================================== */

(function (global) {
  "use strict";

  const MUSIC_THEMES = {
    menu:    [523.25, 659.25, 783.99, 659.25, 587.33, 698.46, 880.00, 698.46],
    normal:  [392.00, 440.00, 523.25, 440.00, 349.23, 392.00, 466.16, 392.00],
    special: [293.66, 349.23, 440.00, 349.23, 261.63, 329.63, 392.00, 329.63],
    risk:    [220.00, 261.63, 293.66, 261.63, 196.00, 233.08, 293.66, 233.08],
    result:  [392.00, 493.88, 587.33, 659.25, 523.25, 587.33, 698.46, 587.33],
    prediction: [293.66, 349.23, 392.00, 349.23, 311.13, 369.99, 440.00, 369.99],
    topic:   [349.23, 392.00, 440.00, 523.25, 440.00, 392.00, 349.23, 392.00],
    secret:  [261.63, 329.63, 392.00, 329.63, 293.66, 349.23, 440.00, 349.23],
    math:    [311.13, 369.99, 415.30, 369.99, 277.18, 329.63, 415.30, 329.63],
    multiple: [392.00, 493.88, 587.33, 493.88, 440.00, 523.25, 659.25, 523.25],
    sequence: [293.66, 349.23, 392.00, 440.00, 392.00, 349.23, 293.66, 349.23],
  };

  // Мягкие трезвучия поддерживают мелодию и придают каждой игровой фазе
  // собственный характер без плотной ударной ритмики.
  const MUSIC_CHORDS = {
    menu:    [[261.63, 329.63, 392.00], [220.00, 261.63, 329.63], [174.61, 220.00, 261.63], [196.00, 246.94, 293.66]],
    normal:  [[196.00, 246.94, 293.66], [261.63, 329.63, 392.00], [174.61, 220.00, 261.63], [196.00, 246.94, 293.66]],
    special: [[146.83, 174.61, 220.00], [174.61, 220.00, 261.63], [130.81, 164.81, 196.00], [196.00, 246.94, 293.66]],
    risk:    [[110.00, 130.81, 164.81], [146.83, 174.61, 220.00], [98.00, 116.54, 146.83], [110.00, 130.81, 164.81]],
    result:  [[196.00, 246.94, 293.66], [146.83, 185.00, 220.00], [130.81, 164.81, 196.00], [196.00, 246.94, 293.66]],
    prediction: [[146.83, 185.00, 220.00], [164.81, 196.00, 246.94], [130.81, 164.81, 196.00], [146.83, 185.00, 220.00]],
    topic:   [[174.61, 220.00, 261.63], [196.00, 246.94, 293.66], [164.81, 196.00, 246.94], [174.61, 220.00, 261.63]],
    secret:  [[130.81, 164.81, 196.00], [146.83, 185.00, 220.00], [110.00, 146.83, 174.61], [130.81, 164.81, 196.00]],
    math:    [[155.56, 196.00, 233.08], [174.61, 220.00, 261.63], [146.83, 185.00, 220.00], [155.56, 196.00, 233.08]],
    multiple: [[196.00, 246.94, 293.66], [220.00, 261.63, 329.63], [174.61, 220.00, 261.63], [196.00, 246.94, 293.66]],
    sequence: [[146.83, 185.00, 220.00], [164.81, 196.00, 246.94], [130.81, 164.81, 196.00], [146.83, 185.00, 220.00]]
  };

  class SoundEngine {
    constructor() {
      this.ctx = null;
      this.masterBus = null;
      this.musicBus = null;
      this.sfxBus = null;

      this.musicEnabled = true;
      this.musicVolume = 0.35;
      this.sfxEnabled = true;
      this.sfxVolume = 0.7;

      this.musicScene = null;
      this.musicContext = { scene: "menu", category: "", difficulty: "", mechanic: "" };
      this.musicContextKey = "menu::::";
      this.soundStyle = "calm";
      this.musicInterval = null;
      this.musicStep = 0;
      this.musicPlaying = false;
      this.timerPressure = 0;
      this.activeMusicVoices = new Set();
      this.activeSfxVoices = new Set();
      this.sfxQueueUntil = 0;
      this.lastAppliedPressure = -1;
      this.lastHoverAt = 0;
      this.uiSoundsBound = false;
      this.firstGestureBound = false;
      this.visibilityHandlerBound = false;
    }

    _ensureContext() {
      if (!this.ctx) {
        const AudioContextClass = global.AudioContext || global.webkitAudioContext;
        if (!AudioContextClass) return null;
        try {
          this.ctx = new AudioContextClass();
          this.masterBus = this.ctx.createGain();
          this.musicBus = this.ctx.createGain();
          this.sfxBus = this.ctx.createGain();

          this.musicBus.connect(this.masterBus);
          this.sfxBus.connect(this.masterBus);
          this.masterBus.connect(this.ctx.destination);
          this.masterBus.gain.value = 0.9;
          this._refreshBusLevels();
        } catch (error) {
          this.ctx = null;
          return null;
        }
      }

      if (this.ctx && this.ctx.state === "suspended") {
        const resumed = this.ctx.resume();
        if (resumed && typeof resumed.catch === "function") resumed.catch(function () {});
      }
      return this.ctx;
    }

    _refreshBusLevels() {
      if (!this.ctx || !this.musicBus || !this.sfxBus) return;
      const now = this.ctx.currentTime;
      const musicStyleFactor = this.soundStyle === "minimal" ? 0.82 : (this.soundStyle === "arcade" ? 1.04 : 1);
      const musicTarget = this.musicEnabled
        ? this.musicVolume * musicStyleFactor * (1 + this.timerPressure * 0.08)
        : 0;
      const sfxTarget = this.sfxEnabled ? this.sfxVolume : 0;

      this.musicBus.gain.cancelScheduledValues(now);
      this.musicBus.gain.setTargetAtTime(musicTarget, now, 0.16);
      this.sfxBus.gain.cancelScheduledValues(now);
      this.sfxBus.gain.setTargetAtTime(sfxTarget, now, 0.035);
    }

    applySettings(settings) {
      if (!settings) return;
      if (typeof settings.musicEnabled === "boolean") this.musicEnabled = settings.musicEnabled;
      if (typeof settings.musicVolume === "number") this.musicVolume = Math.max(0, Math.min(1, settings.musicVolume));
      if (typeof settings.sfxEnabled === "boolean") this.sfxEnabled = settings.sfxEnabled;
      if (typeof settings.sfxVolume === "number") this.sfxVolume = Math.max(0, Math.min(1, settings.sfxVolume));
      if (["calm", "arcade", "minimal"].indexOf(settings.soundStyle) !== -1) this.soundStyle = settings.soundStyle;

      this._ensureContext();
      this._refreshBusLevels();

      if (!this.musicEnabled || this.musicVolume <= 0) {
        this._stopMusicLoop();
      } else if (this.musicScene) {
        this._startMusicLoop();
      }
    }

    _createVoice(frequency, durationSec, wave, peak, delaySec, slideTo, bus, voiceSet) {
      const ctx = this._ensureContext();
      if (!ctx || !bus || peak <= 0) return null;

      const duration = Math.max(0.035, Number(durationSec) || 0.12);
      const startAt = ctx.currentTime + Math.max(0, Number(delaySec) || 0);
      const oscillator = ctx.createOscillator();
      const envelope = ctx.createGain();
      const filter = ctx.createBiquadFilter();

      oscillator.type = wave || "sine";
      oscillator.frequency.setValueAtTime(Math.max(20, Number(frequency) || 440), startAt);
      if (Number.isFinite(slideTo) && slideTo > 0) {
        oscillator.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), startAt + duration);
      }

      filter.type = "lowpass";
      filter.frequency.setValueAtTime(4200, startAt);
      filter.Q.setValueAtTime(0.45, startAt);

      const safePeak = Math.max(0.0001, Math.min(0.65, peak));
      const attack = Math.min(0.035, duration * 0.24);
      const releaseAt = Math.max(startAt + attack + 0.01, startAt + duration);

      envelope.gain.setValueAtTime(0.0001, startAt);
      envelope.gain.linearRampToValueAtTime(safePeak, startAt + attack);
      envelope.gain.exponentialRampToValueAtTime(0.0001, releaseAt);

      oscillator.connect(filter);
      filter.connect(envelope);
      envelope.connect(bus);

      const voice = { oscillator: oscillator, filter: filter, envelope: envelope, stopped: false };
      voiceSet.add(voice);
      oscillator.onended = () => {
        voiceSet.delete(voice);
        try { oscillator.disconnect(); } catch (e) {}
        try { filter.disconnect(); } catch (e) {}
        try { envelope.disconnect(); } catch (e) {}
      };

      oscillator.start(startAt);
      oscillator.stop(releaseAt + 0.025);
      return voice;
    }

    _tone(freq, duration, wave, level, delay, slideTo, voiceSet) {
      return this._createVoice(
        freq, duration, wave || "sine", level, delay || 0, slideTo || null,
        this.sfxBus, voiceSet || this.activeSfxVoices
      );
    }

    _sequence(notes, voiceSet, options) {
      if (!this.sfxEnabled || this.sfxVolume <= 0 || !Array.isArray(notes) || !notes.length) return;
      const destination = voiceSet || this.activeSfxVoices;
      const ctx = this._ensureContext();
      if (!ctx) return;

      // Эффекты не накладываются хаотично: короткие события становятся в очередь.
      // Это особенно важно, когда оба игрока отвечают почти одновременно.
      const now = ctx.currentTime;
      const serial = !(options && options.allowOverlap === true) && destination === this.activeSfxVoices;
      const baseTime = serial ? Math.max(now, this.sfxQueueUntil) : now;
      const queueOffset = Math.max(0, baseTime - now);
      let sequenceEnd = 0;
      const styleFactor = this.soundStyle === "minimal" ? 0.58 : (this.soundStyle === "arcade" ? 1 : 0.82);
      notes.forEach((note) => {
        const noteDelay = Math.max(0, Number(note.t) || 0);
        const noteDuration = Math.max(0.035, Number(note.d) || 0.12);
        sequenceEnd = Math.max(sequenceEnd, noteDelay + noteDuration);
        this._tone(
          note.f,
          noteDuration,
          note.w || "sine",
          (note.v == null ? 0.18 : note.v) * styleFactor,
          queueOffset + noteDelay,
          note.to || null,
          destination
        );
      });
      if (serial) this.sfxQueueUntil = baseTime + sequenceEnd + 0.025;
    }

    _stopVoices(voiceSet, fadeSec) {
      const ctx = this.ctx;
      const fade = Math.max(0.015, Number(fadeSec) || 0.045);
      const now = ctx ? ctx.currentTime : 0;
      Array.from(voiceSet).forEach((voice) => {
        if (voice.stopped) return;
        voice.stopped = true;
        try {
          if (ctx && voice.envelope && voice.envelope.gain) {
            const gain = voice.envelope.gain;
            gain.cancelScheduledValues(now);
            gain.setValueAtTime(Math.max(0.0001, gain.value || 0.0001), now);
            gain.exponentialRampToValueAtTime(0.0001, now + fade);
          }
          voice.oscillator.stop(ctx ? now + fade + 0.02 : undefined);
        } catch (e) {}
      });
    }

    stopAllTransientSounds() {
      this._stopVoices(this.activeSfxVoices, 0.025);
      this.sfxQueueUntil = this.ctx ? this.ctx.currentTime : 0;
    }

    stopTimerCues() {
      this.timerPressure = 0;
      this.lastAppliedPressure = -1;
      this._refreshBusLevels();
    }

    setTimerPressure(pressure) {
      const value = Number(pressure);
      const next = Number.isFinite(value) ? Math.max(0, Math.min(1, value)) : 0;
      // Обновляем автоматизацию только при заметном изменении, а не на каждом кадре.
      if (Math.abs(next - this.lastAppliedPressure) < 0.035) return;
      this.timerPressure = next;
      this.lastAppliedPressure = next;
      this._refreshBusLevels();
    }

    _musicContextFingerprint(context) {
      const value = context || {};
      return [value.scene || "normal", value.category || "", value.difficulty || "", value.mechanic || ""].join("::");
    }

    setMusicContext(context) {
      const value = Object.assign({ scene: "normal", category: "", difficulty: "", mechanic: "" }, context || {});
      const allowedScenes = Object.keys(MUSIC_THEMES);
      if (allowedScenes.indexOf(value.scene) === -1) value.scene = "normal";
      value.category = String(value.category || "").toLowerCase();
      value.difficulty = String(value.difficulty || "").toLowerCase();
      value.mechanic = String(value.mechanic || "").toLowerCase();
      const fingerprint = this._musicContextFingerprint(value);
      if (fingerprint === this.musicContextKey && this.musicScene === value.scene && this.musicPlaying) return;
      this.musicContext = value;
      this.musicContextKey = fingerprint;
      this.setMusicScene(value.scene, { preserveSfx: true, force: true });
    }

    _getAdaptiveMusicNotes(scene) {
      const context = this.musicContext || {};
      const roots = {
        mathematics: 261.63, biology: 293.66, physics: 311.13, chemistry: 329.63,
        astronomy: 220.00, history: 246.94, literature: 349.23, informatics: 392.00,
        geography: 277.18, logic: 369.99
      };
      const root = roots[context.category] || (scene === "risk" ? 220 : scene === "result" ? 392 : 293.66);
      const scaleByDifficulty = {
        easy: [0, 2, 4, 5, 7, 9, 11, 12],
        medium: [0, 2, 3, 5, 7, 9, 10, 12],
        hard: [0, 2, 3, 5, 7, 8, 11, 12],
        multiple: [0, 2, 4, 7, 9, 12],
        sequence: [0, 2, 4, 5, 7, 9, 12],
      };
      const scale = scaleByDifficulty[context.difficulty] || scaleByDifficulty.medium;
      const patterns = {
        normal: [0, 2, 4, 2, 1, 3, 5, 3], special: [0, 3, 5, 3, 1, 4, 2, 5],
        risk: [0, 3, 4, 3, 0, 2, 5, 2], prediction: [0, 1, 3, 1, 2, 4, 3, 2],
        topic: [0, 2, 3, 5, 3, 2, 1, 2], secret: [0, 4, 2, 5, 3, 1, 4, 2],
        math: [0, 4, 3, 6, 2, 5, 1, 4], multiple: [0, 4, 2, 5, 3, 4, 1, 3],
        sequence: [0, 1, 2, 3, 2, 4, 3, 5],
        result: [0, 2, 4, 5, 3, 4, 6, 7], menu: [0, 2, 4, 2, 1, 3, 5, 3]
      };
      const mechanicScene = context.mechanic || scene;
      const pattern = patterns[mechanicScene] || patterns[scene] || patterns.normal;
      return pattern.map(function (degree) {
        const semitones = scale[degree % scale.length];
        return root * Math.pow(2, semitones / 12);
      });
    }

    _getAdaptiveChord(scene, step) {
      const notes = this._getAdaptiveMusicNotes(scene);
      const root = notes[0];
      const chordVariants = [[0, 4, 7], [0, 3, 7], [0, 5, 9], [0, 2, 7]];
      const variant = chordVariants[Math.floor(step / 4) % chordVariants.length];
      return [root / 2].concat(variant.map(function (semitone) { return root * Math.pow(2, semitone / 12); }));
    }

    setMusicScene(scene, options) {
      const requested = MUSIC_THEMES[scene] ? scene : "menu";
      if (this.musicScene === requested && this.musicPlaying && this.musicEnabled && this.musicVolume > 0 && !(options && options.force)) return;

      this.musicScene = requested;
      this.musicStep = 0;
      this._stopMusicLoop();
      if (!(options && options.preserveSfx)) this.stopAllTransientSounds();

      if (!this.musicEnabled || this.musicVolume <= 0) return;
      this._ensureContext();
      this._refreshBusLevels();
      this._startMusicLoop();
    }

    startBackgroundMusic(scene) {
      this.setMusicScene(scene || this.musicScene || "menu");
    }

    _startMusicLoop() {
      if (!this.musicScene || !this.musicEnabled || this.musicVolume <= 0 || this.musicPlaying) return;
      const ctx = this._ensureContext();
      if (!ctx || !this.musicBus) return;

      this.musicPlaying = true;
      const self = this;
      const theme = MUSIC_THEMES[this.musicScene] || MUSIC_THEMES.menu;

      function playStep() {
        if (!self.musicPlaying || !self.musicEnabled || !self.musicScene || document.hidden) return;
        const notes = self.musicContext && self.musicContext.scene === self.musicScene
          ? self._getAdaptiveMusicNotes(self.musicScene)
          : (MUSIC_THEMES[self.musicScene] || theme);
        const noteIndex = self.musicStep % notes.length;
        const frequency = notes[noteIndex];
        const pressure = self.timerPressure;
        const melodyLevel = 0.032 + pressure * 0.004;
        const noteDuration = 0.94 - pressure * 0.08;

        self._createVoice(
          frequency, noteDuration, "sine", melodyLevel, 0, null,
          self.musicBus, self.activeMusicVoices
        );

        const chords = MUSIC_CHORDS[self.musicScene] || MUSIC_CHORDS.menu;
        const chord = self.musicContext && self.musicContext.scene === self.musicScene
          ? self._getAdaptiveChord(self.musicScene, self.musicStep)
          : chords[Math.floor(self.musicStep / 4) % chords.length];

        // Тихая гармоническая подложка звучит реже мелодии и не заглушает речь/эффекты.
        if (self.musicStep % 2 === 0) {
          chord.forEach((chordFrequency, chordIndex) => {
            self._createVoice(
              chordFrequency, 2.15, chordIndex === 0 ? "triangle" : "sine", chordIndex === 0 ? 0.0065 : 0.0048, chordIndex * 0.012, null,
              self.musicBus, self.activeMusicVoices
            );
          });
        }
        if (self.musicStep % 4 === 0) {
          self._createVoice(
            chord[0] / 2, 1.65, "sine", 0.007, 0, null,
            self.musicBus, self.activeMusicVoices
          );
        }

        self.musicStep += 1;
        const styleInterval = self.soundStyle === "arcade" ? 920 : (self.soundStyle === "minimal" ? 1260 : 1120);
        const interval = Math.max(760, styleInterval - pressure * 130);
        self.musicInterval = global.setTimeout(playStep, interval);
      }

      playStep();
    }

    _stopMusicLoop() {
      this.musicPlaying = false;
      if (this.musicInterval !== null) {
        global.clearTimeout(this.musicInterval);
        this.musicInterval = null;
      }
      this._stopVoices(this.activeMusicVoices, 0.055);
    }

    stopBackgroundMusic() {
      this._stopMusicLoop();
    }

    bindUiSounds(rootNode) {
      if (this.uiSoundsBound || !rootNode || !rootNode.addEventListener) return;
      this.uiSoundsBound = true;
      const self = this;

      function findCheckbox(target) {
        if (!target || !target.closest) return null;
        const direct = target.closest('input[type="checkbox"]');
        if (direct) return direct;
        const label = target.closest("label");
        return label ? label.querySelector('input[type="checkbox"]') : null;
      }

      function enterFirstGesture() {
        if (!self.firstGestureBound) return;
        self.firstGestureBound = false;
        if (!self.musicScene) self.setMusicScene("menu");
        else if (self.musicEnabled) self._startMusicLoop();
        self._ensureContext();
        rootNode.removeEventListener("pointerdown", enterFirstGesture, true);
        rootNode.removeEventListener("keydown", enterFirstGesture, true);
      }

      this.firstGestureBound = true;
      rootNode.addEventListener("pointerdown", enterFirstGesture, true);
      rootNode.addEventListener("keydown", enterFirstGesture, true);

      if (!this.visibilityHandlerBound && global.document) {
        this.visibilityHandlerBound = true;
        global.document.addEventListener("visibilitychange", function () {
          if (global.document.hidden) {
            self._stopMusicLoop();
            self.stopAllTransientSounds();
          } else if (self.musicEnabled && self.musicScene) {
            self._startMusicLoop();
          }
        });
      }

      rootNode.addEventListener("pointerover", function (event) {
        const checkbox = findCheckbox(event.target);
        if (checkbox) {
          const label = checkbox.closest("label");
          const entered = label ? !(event.relatedTarget && label.contains(event.relatedTarget))
            : !(event.relatedTarget && checkbox.contains(event.relatedTarget));
          if (entered) self._playHoverRateLimited(true);
          return;
        }

        const button = event.target && event.target.closest
          ? event.target.closest("button:not(:disabled), [role='button']:not([aria-disabled='true']), [data-nav-screen]")
          : null;
        if (!button || (event.relatedTarget && button.contains(event.relatedTarget))) return;
        self._playHoverRateLimited(false);
      });

      rootNode.addEventListener("change", function (event) {
        const target = event.target;
        if (!target || !(target.matches && target.matches('input[type="checkbox"]'))) return;
        self.playCheckboxToggle(Boolean(target.checked));
      });

      rootNode.addEventListener("click", function (event) {
        const button = event.target && event.target.closest
          ? event.target.closest("button:not(:disabled), [role='button']:not([aria-disabled='true']), [data-nav-screen]")
          : null;
        if (!button) return;

        if (button.id === "btn-launch-match") {
          // Сигнал запуска вызывается после валидации в обработчике кнопки,
          // до старта игрового движка, чтобы он звучал первым.
        } else if (button.matches("[data-confidence-player][data-confidence-choice]")) {
          // Звук выбора уверенности запускает игровой движок после проверки действия.
        } else if (button.id === "btn-skip-p1" || button.id === "btn-skip-p2") {
          // Звук отказа запускает игровой движок только после принятия действия.
        } else if (button.matches("[data-nav-screen]")) {
          self.playNavigation(button.getAttribute("data-nav-screen"));
        } else if (button.matches("[data-setting-mode-group], [data-duration-mode], [data-answer-refusal-value]")) {
          self.playModeSelect();
        } else if (button.matches("[data-difficulty], [data-category], .category-card")) {
          self.playOptionSelect();
        } else if (button.matches("[data-step-input]")) {
          self.playStepper();
        } else if (button.id === "btn-next-round" || button.id === "btn-resume-pause") {
          self.playContinue();
        } else if (button.id === "btn-play-again") {
          self.playRestart();
        } else if (button.id === "btn-top-abort") {
          self.playAbort();
        } else if (button.id === "btn-reset-keybinds") {
          self.playReset();
        } else if (button.id === "btn-test-sound") {
          self.playTestTone();
        } else if (button.id === "btn-select-all-categories") {
          self.playBulkSelect();
        } else if (button.id === "btn-clear-all-categories") {
          self.playBulkClear();
        } else {
          self.playUiClick();
        }
      });
    }

    _playHoverRateLimited(isCheckbox) {
      const now = Date.now();
      if (now - this.lastHoverAt < 95) return;
      this.lastHoverAt = now;
      if (isCheckbox) this.playCheckboxHover();
      else this.playUiHover();
    }

    playNavigation(targetScreen) {
      if (targetScreen === "screen-menu") {
        this._sequence([{ f: 587.33, d: 0.065, v: 0.11 }, { f: 440, d: 0.085, v: 0.1, t: 0.045 }]);
      } else {
        this._sequence([{ f: 440, d: 0.06, v: 0.1 }, { f: 659.25, d: 0.08, v: 0.11, t: 0.045 }]);
      }
    }

    playModeSelect() {
      this._sequence([{ f: 493.88, d: 0.055, v: 0.105 }, { f: 622.25, d: 0.075, v: 0.11, t: 0.045 }]);
    }

    playOptionSelect() {
      this._sequence([{ f: 659.25, d: 0.055, v: 0.095 }, { f: 783.99, d: 0.075, v: 0.105, t: 0.04 }]);
    }

    playStepper() {
      this._sequence([{ f: 392, d: 0.045, v: 0.085 }]);
    }

    playContinue() {
      this._sequence([{ f: 440, d: 0.075, v: 0.12 }, { f: 587.33, d: 0.09, v: 0.13, t: 0.06 }]);
    }

    playRestart() {
      this._sequence([{ f: 392, d: 0.075, v: 0.12 }, { f: 493.88, d: 0.075, v: 0.12, t: 0.055 }, { f: 587.33, d: 0.1, v: 0.12, t: 0.11 }]);
    }

    playAbort() {
      this._sequence([{ f: 440, d: 0.08, v: 0.12 }, { f: 329.63, d: 0.12, v: 0.105, t: 0.07 }]);
    }

    playReset() {
      this._sequence([{ f: 587.33, d: 0.07, v: 0.11 }, { f: 440, d: 0.09, v: 0.11, t: 0.055 }, { f: 587.33, d: 0.1, v: 0.11, t: 0.12 }]);
    }

    playTestTone() {
      this._sequence([{ f: 523.25, d: 0.1, v: 0.13 }, { f: 659.25, d: 0.1, v: 0.13, t: 0.1 }, { f: 783.99, d: 0.15, v: 0.13, t: 0.2 }]);
    }

    playBulkSelect() {
      this._sequence([{ f: 523.25, d: 0.06, v: 0.1 }, { f: 659.25, d: 0.06, v: 0.1, t: 0.05 }, { f: 783.99, d: 0.08, v: 0.1, t: 0.1 }]);
    }

    playBulkClear() {
      this._sequence([{ f: 783.99, d: 0.06, v: 0.1 }, { f: 659.25, d: 0.06, v: 0.1, t: 0.05 }, { f: 523.25, d: 0.08, v: 0.1, t: 0.1 }]);
    }

    playUiHover() {
      this._sequence([{ f: 740, d: 0.045, v: 0.075 }]);
    }

    playUiClick() {
      this._sequence([
        { f: 440, d: 0.075, v: 0.14 },
        { f: 587.33, d: 0.09, v: 0.12, t: 0.035 }
      ]);
    }

    playCheckboxHover() {
      this._sequence([
        { f: 540, d: 0.04, v: 0.06 },
        { f: 620, d: 0.045, v: 0.05, t: 0.035 }
      ]);
    }

    playCheckboxToggle(checked) {
      if (checked) {
        this._sequence([
          { f: 494, d: 0.075, v: 0.14 },
          { f: 659.25, d: 0.11, v: 0.13, t: 0.055 }
        ]);
      } else {
        this._sequence([
          { f: 659.25, d: 0.075, v: 0.12 },
          { f: 493.88, d: 0.11, v: 0.11, t: 0.055 }
        ]);
      }
    }

    playLaunch() {
      this._sequence([
        { f: 392.00, d: 0.11, v: 0.17 },
        { f: 523.25, d: 0.13, v: 0.18, t: 0.085 },
        { f: 659.25, d: 0.2, v: 0.18, t: 0.17 }
      ]);
    }

    playSelect(playerNumber) {
      const categoryRoot = this._getCueRoot(this.musicContext);
      const base = categoryRoot * (playerNumber === 2 ? 1.12 : 1);
      const mechanic = this.musicContext && this.musicContext.mechanic;
      const interval = mechanic === "sequence" ? 1.2 : 1.25;
      this._sequence([
        { f: base, d: 0.055, v: 0.085 },
        { f: base * interval, d: 0.07, v: 0.075, t: 0.045 }
      ]);
    }

    playSkip(playerNumber) {
      const categoryRoot = this._getCueRoot(this.musicContext);
      const base = categoryRoot * (playerNumber === 2 ? 0.9 : 0.82);
      this._sequence([
        { f: base, d: 0.075, v: 0.085 },
        { f: base * 0.82, d: 0.1, v: 0.07, t: 0.055 }
      ]);
    }

    playConfidenceChoice(playerNumber, choice) {
      const categoryRoot = this._getCueRoot(this.musicContext);
      const playerShift = playerNumber === 2 ? 1.12 : 1;
      if (choice === "confident") {
        const base = categoryRoot * playerShift;
        this._sequence([
          { f: base, d: 0.065, v: 0.09 },
          { f: base * 1.5, d: 0.11, v: 0.095, t: 0.055 }
        ]);
      } else {
        const base = categoryRoot * 0.82 * playerShift;
        this._sequence([
          { f: base, d: 0.07, v: 0.08 },
          { f: base * 0.9, d: 0.09, v: 0.07, t: 0.055 }
        ]);
      }
    }

    _getCueRoot(context) {
      const roots = {
        mathematics: 261.63, biology: 293.66, physics: 311.13, chemistry: 329.63,
        astronomy: 220.00, history: 246.94, literature: 349.23, informatics: 392.00,
        geography: 277.18, logic: 369.99
      };
      return roots[String(context && context.category || "").toLowerCase()] || 440;
    }

    playMechanicIntro(context) {
      const value = context || {};
      const root = this._getCueRoot(value);
      const mechanic = value.mechanic || value.difficulty || "standard";
      const motifs = {
        standard: [1, 1.25], easy: [1, 1.25], medium: [1, 1.2, 1.5], hard: [1, 1.414, 1.26],
        multiple: [1, 1.5, 1.25], sequence: [1, 1.125, 1.25, 1.5],
        math: [1, 1.5, 1.414], special: [1, 1.333, 1.5]
      };
      const motif = motifs[mechanic] || motifs.standard;
      this._sequence(motif.map(function (ratio, index) {
        return { f: root * ratio, d: 0.075 + (index === motif.length - 1 ? 0.035 : 0), v: 0.075, t: index * 0.055 };
      }));
    }

    playMechanicCue(mechanic, playerNumber) {
      const cueMap = {
        ability: [1, 1.5, 2], prediction: [1, 1.125, 1.5], risk: [1, 1.5, 1.25],
        topic: [1, 1.25, 1.5], secret: [1, 1.333, 1.667], math: [1, 1.414, 2],
        multiple: [1, 1.25, 1.5], sequence: [1, 1.125, 1.25, 1.5]
      };
      const categoryRoot = this._getCueRoot(this.musicContext);
      const root = categoryRoot * (playerNumber === 2 ? 1.12 : 1);
      const ratios = cueMap[mechanic] || [1, 1.25];
      this._sequence(ratios.map(function (ratio, index) {
        return { f: root * ratio, d: 0.06, v: 0.065, t: index * 0.055 };
      }));
    }

    playHiddenPredictionStart() { this.playMechanicCue("prediction"); }
    playTopicSelectionStart() { this.playMechanicCue("topic"); }
    playSecretAssignmentStart() { this.playMechanicCue("secret"); }
    playMathInputStart() { this.playMechanicCue("math"); }

    playMechanicMove(mechanic, playerNumber, direction) {
      const base = this._getCueRoot(this.musicContext) * (playerNumber === 2 ? 1.06 : 1);
      const shift = direction < 0 ? 1.08 : 1;
      const kindOffset = mechanic === "secret" ? 0.9 : (mechanic === "prediction" ? 1.12 : 1);
      this._sequence([{ f: base * shift * kindOffset, d: 0.035, v: 0.04 }]);
    }

    playMechanicConfirm(mechanic, playerNumber) {
      const base = this._getCueRoot(this.musicContext) * (playerNumber === 2 ? 1.1 : 1);
      const multiplier = mechanic === "secret" ? 1.333 : (mechanic === "prediction" ? 1.5 : 1.25);
      this._sequence([{ f: base, d: 0.045, v: 0.055 }, { f: base * multiplier, d: 0.07, v: 0.06, t: 0.04 }]);
    }

    playMathDigit(digit, playerNumber) {
      const base = this._getCueRoot(this.musicContext) * (playerNumber === 2 ? 1.12 : 1);
      const value = Math.max(0, Math.min(9, Number(digit) || 0));
      const frequency = base * Math.pow(2, (value % 7) / 12);
      this._sequence([{ f: frequency, d: 0.035, v: 0.045 }]);
    }

    playAbilityUse(abilityName, playerNumber) {
      const root = playerNumber === 2 ? 523.25 : 440;
      const profiles = {
        fiftyFifty: [1, 1.5], answerCheck: [1, 1.2, 1.5], shield: [1, 0.75, 1.25]
      };
      const ratios = profiles[abilityName] || [1, 1.25];
      this._sequence(ratios.map(function (ratio, index) {
        return { f: root * ratio, d: 0.07, v: 0.085, t: index * 0.05 };
      }));
    }

    playRoundOutcome(outcome, context) {
      const value = context || {};
      const root = this._getCueRoot(value);
      const difficulty = value.difficulty || "medium";
      const mechanic = value.mechanic || "standard";
      const interval = difficulty === "hard" ? 0.072 : (difficulty === "easy" ? 0.105 : 0.088);
      const shapes = {
        bothCorrect: [[1, 1.25, 1.5], "sine"],
        correct: [[1, 1.25, 1.5], "triangle"],
        wrong: [[1, 0.84, 0.75], "sine"],
        mixed: [[1, 1.19], "triangle"],
        skipped: [[1, 0.9], "sine"],
        timeout: [[1, 0.75, 0.667], "sine"],
        simultaneous: [[1, 1.25, 1.5, 2], "triangle"],
        draw: [[1, 1.2, 1.5], "sine"],
        partial: [[1, 1.12, 1.33], "sine"]
      };
      const selected = shapes[outcome] || shapes.wrong;
      const difficultyIntervals = {
        easy: [1, 1.25, 1.5, 2],
        medium: [1, 1.2, 1.5, 1.8],
        hard: [1, 1.334, 1.414, 2]
      };
      const mechanicIntervals = {
        multiple: [1, 1.25, 1.667, 2], sequence: [1, 1.125, 1.25, 1.5],
        math: [1, 1.414, 1.5, 2], special: [1, 1.333, 1.667, 2]
      };
      const intervalProfile = mechanicIntervals[mechanic] || difficultyIntervals[difficulty] || difficultyIntervals.medium;
      const base = root * (mechanic === "math" ? 0.94 : 1);
      this._sequence(selected[0].map(function (ratio, index) {
        const profile = intervalProfile[Math.min(index, intervalProfile.length - 1)];
        const distinctRatio = index === 0 ? ratio : profile * (outcome === "wrong" || outcome === "timeout" ? ratio * 0.9 : 1);
        return { f: Math.max(110, base * distinctRatio), d: index === selected[0].length - 1 ? 0.15 : interval,
          w: selected[1], v: outcome === "wrong" || outcome === "timeout" ? 0.075 : 0.088, t: index * interval * 0.82 };
      }));
    }

    playRoundStart() {
      this._sequence([
        { f: 440, d: 0.075, v: 0.11 },
        { f: 554.37, d: 0.09, v: 0.12, t: 0.06 }
      ]);
    }

    playRiskPrompt() {
      const root = this._getCueRoot(this.musicContext) * 0.75;
      this._sequence([
        { f: root, d: 0.09, v: 0.075 },
        { f: root * 1.5, d: 0.1, v: 0.08, t: 0.07 },
        { f: root * 2, d: 0.12, v: 0.08, t: 0.14 }
      ]);
    }

    playSpecialStart() {
      this._sequence([
        { f: 293.66, d: 0.13, v: 0.14 },
        { f: 392.00, d: 0.15, v: 0.15, t: 0.09 },
        { f: 523.25, d: 0.2, v: 0.16, t: 0.19 }
      ]);
    }

    playCorrect(context) { this.playRoundOutcome("correct", context || {}); }

    playWrong(context) { this.playRoundOutcome("wrong", context || {}); }

    playBothCorrect(context) { this.playRoundOutcome("bothCorrect", context || {}); }

    playSimultaneous(context) { this.playRoundOutcome("simultaneous", context || {}); }

    playMixedOutcome(context) { this.playRoundOutcome("mixed", context || {}); }

    playSkipOutcome(context) { this.playRoundOutcome("skipped", context || {}); }

    playTimerWarn(secondsLeft) {
      const root = this._getCueRoot(this.musicContext);
      const offset = secondsLeft === 3 ? 0.75 : (secondsLeft === 2 ? 0.9 : 1.12);
      const notes = [{ f: root * offset, d: 0.055, v: secondsLeft === 1 ? 0.075 : 0.055 }];
      if (secondsLeft === 1 && this.soundStyle === "arcade") notes.push({ f: root * 1.5, d: 0.055, v: 0.055, t: 0.075 });
      this._sequence(notes);
    }

    playTimeout(context) { this.playRoundOutcome("timeout", context || {}); }

    playMatchFinish() {
      this._sequence([
        { f: 392.00, d: 0.13, v: 0.15 },
        { f: 493.88, d: 0.13, v: 0.15, t: 0.11 },
        { f: 587.33, d: 0.14, v: 0.15, t: 0.22 },
        { f: 783.99, d: 0.28, v: 0.16, t: 0.33 }
      ]);
    }
  }

  global.GeoAudio = { SoundEngine: SoundEngine };
})(window);
