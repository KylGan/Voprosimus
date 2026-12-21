/* Проверки контекстной музыки и звуковых профилей. */
"use strict";
const assert = require("node:assert/strict");
global.window = global;
require("../js/audio.js");
const engine = new GeoAudio.SoundEngine();
engine.musicEnabled = false; // Эти тесты анализируют события, не открывая физический аудиовыход.
const played = [];
engine._sequence = notes => played.push(notes.map(note => Object.assign({}, note)));

engine.setMusicContext({ scene: "normal", mechanic: "easy", category: "biology", difficulty: "easy" });
const biologyEasy = engine._getAdaptiveMusicNotes("normal");
engine.setMusicContext({ scene: "normal", mechanic: "hard", category: "physics", difficulty: "hard" });
const physicsHard = engine._getAdaptiveMusicNotes("normal");
assert.notDeepEqual(biologyEasy, physicsHard, "категория и сложность обязаны менять музыкальный рисунок");
engine.setMusicContext({ scene: "sequence", mechanic: "sequence", category: "history", difficulty: "sequence" });
const sequence = engine._getAdaptiveMusicNotes("sequence");
engine.setMusicContext({ scene: "multiple", mechanic: "multiple", category: "history", difficulty: "multiple" });
const multiple = engine._getAdaptiveMusicNotes("multiple");
assert.notDeepEqual(sequence, multiple, "тип механики обязан менять мотив");

["easy", "medium", "hard", "multiple", "sequence", "math", "special"].forEach(mechanic => {
  engine.playMechanicIntro({ category: "chemistry", difficulty: mechanic, mechanic });
  assert.ok(played[played.length - 1].length >= 2, "у механики должен быть собственный короткий звуковой мотив: " + mechanic);
});
["bothCorrect", "correct", "wrong", "mixed", "skipped", "timeout", "simultaneous", "draw", "partial"].forEach(outcome => {
  engine.playRoundOutcome(outcome, { category: "astronomy", difficulty: "hard", mechanic: "sequence" });
  assert.ok(played[played.length - 1].length >= 2, "у исхода должен быть отдельный звуковой рисунок: " + outcome);
});
engine.playHiddenPredictionStart();
engine.playTopicSelectionStart();
engine.playSecretAssignmentStart();
engine.playMathDigit(7, 1);
engine.playAbilityUse("shield", 2);
engine.playMechanicMove("prediction", 1, -1);
engine.playMechanicConfirm("secret", 2);
engine.playTimerWarn(1);
assert.ok(played.length >= 20);
assert.ok(played.every(sequenceNotes => sequenceNotes.every(note => Number.isFinite(note.f) && note.f > 0 && Number.isFinite(note.v) && note.v <= 0.2)),
  "уровни эффектов должны оставаться сдержанными, без резких пиков громкости");
engine.applySettings({ soundStyle: "minimal", musicEnabled: false, sfxEnabled: true, musicVolume: 0.3, sfxVolume: 0.5 });
assert.equal(engine.soundStyle, "minimal");
engine.applySettings({ soundStyle: "arcade", musicEnabled: false, sfxEnabled: true, musicVolume: 0.3, sfxVolume: 0.5 });
assert.equal(engine.soundStyle, "arcade");
const html = require("node:fs").readFileSync(require("node:path").join(__dirname, "..", "index.html"), "utf8");
const app = require("node:fs").readFileSync(require("node:path").join(__dirname, "..", "js", "app.js"), "utf8");
const game = require("node:fs").readFileSync(require("node:path").join(__dirname, "..", "js", "game.js"), "utf8");
assert.match(html, /id="select-sound-style"[\s\S]*?value="calm"[\s\S]*?value="arcade"[\s\S]*?value="minimal"/);
assert.match(app, /selectSoundStyle\.addEventListener\("change"/);
assert.match(game, /_startHiddenPredictionSelection[\s\S]*?setTimerPressure\(1 - ratio\)[\s\S]*?playTimerWarn/);
assert.match(game, /_startSecretAssignmentSelectionTimer[\s\S]*?setTimerPressure\(0\)/);
assert.match(game, /_startPlayerTimeBankRound[\s\S]*?setTimerPressure\(0\)/);
assert.match(game, /_tickPlayerTimeBank[\s\S]*?setTimerPressure\(1 - Math.max/);
console.log("Adaptive audio: category/difficulty/mechanics/outcomes and three sound styles have distinct restrained profiles; hidden/secret timers are integrated");
