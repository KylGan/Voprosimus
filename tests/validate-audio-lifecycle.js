/* Проверка очереди эффектов и остановки фонового звука. Запуск: node tests/validate-audio-lifecycle.js */
"use strict";
const assert = require("node:assert/strict");

global.window = global;
global.document = {
  hidden: false,
  listeners: Object.create(null),
  addEventListener(type, callback) { this.listeners[type] = callback; },
  removeEventListener() {}
};

const scheduled = new Map();
let nextTimerId = 0;
global.setTimeout = function (callback, delay) {
  const id = ++nextTimerId;
  scheduled.set(id, { callback, delay });
  return id;
};
global.clearTimeout = function (id) { scheduled.delete(id); };

class FakeParam {
  constructor(value) { this.value = value || 0; this.targetValue = this.value; }
  setValueAtTime(value) { this.value = value; }
  linearRampToValueAtTime(value) { this.value = value; }
  exponentialRampToValueAtTime(value) { this.value = value; }
  setTargetAtTime(value) { this.targetValue = value; this.value = value; }
  cancelScheduledValues() {}
}
class FakeNode {
  constructor() { this.connections = []; this.disconnected = false; }
  connect(node) { this.connections.push(node); }
  disconnect() { this.disconnected = true; }
}
const oscillators = [];
class FakeOscillator extends FakeNode {
  constructor() {
    super();
    this.frequency = new FakeParam(440);
    this.type = "sine";
    this.startAt = null;
    this.stopAt = null;
    this.onended = null;
    oscillators.push(this);
  }
  start(time) { this.startAt = time; }
  stop(time) { this.stopAt = time; }
}
class FakeFilter extends FakeNode {
  constructor() { super(); this.frequency = new FakeParam(4200); this.Q = new FakeParam(0.45); this.type = "lowpass"; }
}
class FakeGain extends FakeNode { constructor() { super(); this.gain = new FakeParam(1); } }
class FakeAudioContext {
  constructor() { this.currentTime = 10; this.state = "running"; this.destination = {}; this.oscillators = oscillators; }
  createGain() { return new FakeGain(); }
  createBiquadFilter() { return new FakeFilter(); }
  createOscillator() { return new FakeOscillator(); }
  resume() { this.state = "running"; return Promise.resolve(); }
}
global.AudioContext = FakeAudioContext;
require("../js/audio.js");

const checks = [];
function check(name, fn) { fn(); checks.push(name); }
const audio = new GeoAudio.SoundEngine();
audio.applySettings({ musicEnabled: true, musicVolume: 0.35, sfxEnabled: true, sfxVolume: 0.7 });
audio.bindUiSounds(document);

audio.setMusicScene("menu");
check("сцена меню запускает один управляемый музыкальный цикл", () => {
  assert.equal(audio.musicScene, "menu");
  assert.equal(audio.musicPlaying, true);
  assert.equal(scheduled.size, 1);
});

const startOfEffects = oscillators.length;
audio.playUiClick();
const firstEffectVoices = Array.from(audio.activeSfxVoices);
audio.playSkip(1);
const allEffectVoices = Array.from(audio.activeSfxVoices);
check("быстрые эффекты ставятся последовательно и не стартуют одновременно", () => {
  assert.ok(firstEffectVoices.length >= 2);
  assert.ok(allEffectVoices.length > firstEffectVoices.length);
  const firstEnd = Math.max(...firstEffectVoices.map(v => v.oscillator.startAt + (v.oscillator.frequency.value ? 0.09 : 0.09)));
  const secondStart = Math.min(...allEffectVoices.filter(v => !firstEffectVoices.includes(v)).map(v => v.oscillator.startAt));
  assert.ok(secondStart >= firstEnd, "второй эффект должен начаться после первого");
});

check("таймерная нагрузка мягко повышает музыкальный уровень", () => {
  audio.setTimerPressure(1);
  assert.ok(audio.musicBus.gain.targetValue > audio.musicVolume);
});

const sfxCountBeforeSceneChange = audio.activeSfxVoices.size;
audio.setMusicScene("risk", { preserveSfx: true });
check("смена фоновой сцены не обрывает текущую очередь эффектов", () => {
  assert.equal(audio.musicScene, "risk");
  assert.equal(audio.activeSfxVoices.size, sfxCountBeforeSceneChange);
  assert.equal(audio.musicPlaying, true);
});

const musicTimer = audio.musicInterval;
audio.stopBackgroundMusic();
check("остановка фоновой музыки удаляет её таймер и выключает цикл", () => {
  assert.equal(audio.musicPlaying, false);
  assert.equal(audio.musicInterval, null);
  assert.equal(scheduled.has(musicTimer), false);
});

check("очистка переходных звуков сбрасывает очередь и планирует плавную остановку голосов", () => {
  audio.stopAllTransientSounds();
  assert.equal(audio.sfxQueueUntil, audio.ctx.currentTime);
  assert.ok(allEffectVoices.every(v => v.stopped));
  assert.ok(allEffectVoices.every(v => Number.isFinite(v.oscillator.stopAt)));
});

audio.setMusicScene("normal");
const visibilityHandler = document.listeners.visibilitychange;
check("при скрытии вкладки цикл останавливается, при возвращении восстанавливается", () => {
  document.hidden = true;
  visibilityHandler();
  assert.equal(audio.musicPlaying, false);
  document.hidden = false;
  visibilityHandler();
  assert.equal(audio.musicPlaying, true);
});

audio.stopBackgroundMusic();
console.log("Вопросимус — проверки аудиосистемы");
console.log(JSON.stringify({ passed: true, totalChecks: checks.length, checks, voicesCreated: oscillators.length }, null, 2));
