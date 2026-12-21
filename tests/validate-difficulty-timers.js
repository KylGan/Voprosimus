/* Проверяет отдельные таймеры для множественной и последовательной сложности.
 * Запуск: node tests/validate-difficulty-timers.js
 */
"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const root = path.resolve(__dirname, "..");

const storage = new Map();
global.window = global;
global.localStorage = {
  getItem(key) { return storage.has(key) ? storage.get(key) : null; },
  setItem(key, value) { storage.set(key, String(value)); },
  removeItem(key) { storage.delete(key); }
};
global.addEventListener = function () {};
global.removeEventListener = function () {};
global.document = {
  addEventListener() {},
  removeEventListener() {},
  documentElement: { setAttribute() {} },
  body: { classList: { add() {}, remove() {} } }
};
require(path.join(root, "js/settings.js"));
require(path.join(root, "js/game.js"));

const checks = [];
function check(name, fn) { fn(); checks.push(name); }

check("таймеры пяти типов вопросов по умолчанию равны 15 секундам", () => {
  const settings = new GeoSettings.SettingsManager();
  ["easyDurationSec", "mediumDurationSec", "hardDurationSec", "multipleDurationSec", "sequenceDurationSec"]
    .forEach(key => assert.equal(settings.state[key], 15, key));
});

check("старый общий таймер переносится в три отдельные обычные сложности", () => {
  storage.set("voprosimus_settings_v1", JSON.stringify({ setupUiVersion: 4, roundDurationSec: 28 }));
  const migrated = new GeoSettings.SettingsManager();
  assert.deepEqual([migrated.state.easyDurationSec, migrated.state.mediumDurationSec, migrated.state.hardDurationSec], [28, 28, 28]);
  storage.delete("voprosimus_settings_v1");
});

check("движок не хранит единое время раунда в состоянии матча", () => {
  const game = new GeoGame.GameEngine({ settings: { state: {} }, stats: {}, questions: {}, timer: {},
    controls: { setRoundInputActive() {} }, audio: null, ui: {} });
  assert.equal(Object.prototype.hasOwnProperty.call(game.matchState, "roundDurationSec"), false);
});

check("время каждого типа сохраняется независимо и восстанавливается после перезапуска", () => {
  const settings = new GeoSettings.SettingsManager();
  settings.update({ easyDurationSec: 19, mediumDurationSec: 27, hardDurationSec: 31,
    multipleDurationSec: 37, sequenceDurationSec: 58 });
  const restored = new GeoSettings.SettingsManager();
  assert.deepEqual([restored.state.easyDurationSec, restored.state.mediumDurationSec, restored.state.hardDurationSec,
    restored.state.multipleDurationSec, restored.state.sequenceDurationSec], [19, 27, 31, 37, 58]);
});

check("все отдельные таймеры ограничиваются диапазоном 1–180 секунд", () => {
  const settings = new GeoSettings.SettingsManager();
  settings.update({ easyDurationSec: 0, mediumDurationSec: 999, hardDurationSec: 0,
    multipleDurationSec: 0, sequenceDurationSec: 999 });
  assert.deepEqual([settings.state.easyDurationSec, settings.state.mediumDurationSec, settings.state.hardDurationSec,
    settings.state.multipleDurationSec, settings.state.sequenceDurationSec], [1, 180, 1, 1, 180]);
});


check("процентные диапазоны серий побед и поражений сохраняются после перезапуска", () => {
  const settings = new GeoSettings.SettingsManager();
  settings.update({ winStreakRandomChanceMinPercent: 23, winStreakRandomChanceMaxPercent: 67,
    lossStreakRandomChanceMinPercent: 11, lossStreakRandomChanceMaxPercent: 42 });
  const restored = new GeoSettings.SettingsManager();
  assert.deepEqual([restored.state.winStreakRandomChanceMinPercent, restored.state.winStreakRandomChanceMaxPercent,
    restored.state.lossStreakRandomChanceMinPercent, restored.state.lossStreakRandomChanceMaxPercent], [23, 67, 11, 42]);
});

check("поле настроек существует для каждой сложности и имеет допустимый диапазон", () => {
  const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
  const app = fs.readFileSync(path.join(root, "js/app.js"), "utf8");
  assert.match(html, /id="input-easy-duration"[^>]*data-setting-number="easyDurationSec"/);
  assert.match(html, /id="input-medium-duration"[^>]*data-setting-number="mediumDurationSec"/);
  assert.match(html, /id="input-hard-duration"[^>]*data-setting-number="hardDurationSec"/);
  assert.match(html, /id="input-multiple-duration"[^>]*data-setting-number="multipleDurationSec"/);
  assert.match(html, /id="input-sequence-duration"[^>]*data-setting-number="sequenceDurationSec"/);
  assert.match(app, /easyDurationSec:\s*\{\s*min:\s*1,\s*max:\s*180\s*\}/);
  assert.match(app, /mediumDurationSec:\s*\{\s*min:\s*1,\s*max:\s*180\s*\}/);
  assert.match(app, /hardDurationSec:\s*\{\s*min:\s*1,\s*max:\s*180\s*\}/);
  assert.match(app, /multipleDurationSec:\s*\{\s*min:\s*1,\s*max:\s*180\s*\}/);
  assert.match(app, /sequenceDurationSec:\s*\{\s*min:\s*1,\s*max:\s*180\s*\}/);
  assert.doesNotMatch(html, /id="input-custom-timer"|Время одного раунда/);
});

function createGame() {
  const game = new GeoGame.GameEngine({
    settings: { state: {} },
    stats: {},
    questions: {},
    timer: {},
    controls: { setRoundInputActive() {} },
    audio: null,
    ui: {}
  });
  game.matchState = Object.assign({}, game.matchState, {
    active: true,
    easyDurationSec: 19,
    mediumDurationSec: 27,
    hardDurationSec: 31,
    multipleDurationSec: 37,
    sequenceDurationSec: 58,
    riskEnabled: false,
    hiddenPredictionEnabled: false,
    answerOrRefusalEnabled: false,
    hiddenPredictionHideFromOpponent: true,
    matchId: "test-match",
    totalPlayedRounds: 0
  });
  game.getRiskSelectionDecision = () => null;
  game.isHiddenPredictionDueForNextRound = () => false;
  game.isAnswerOrRefusalAvailableForNextRound = () => false;
  game._startPreQuestionPhase = () => {};
  return game;
}

check("обычные лёгкие, средние и сложные вопросы используют независимые таймеры", () => {
  const easy = createGame();
  easy._prepareRound({ difficulty: "easy", options: [] }, "normal", 15, false);
  assert.equal(easy.roundState.durationSec, 19);
  const medium = createGame();
  medium._prepareRound({ difficulty: "medium", options: [] }, "normal", 15, false);
  assert.equal(medium.roundState.durationSec, 27);
  const hard = createGame();
  hard._prepareRound({ difficulty: "hard", options: [] }, "normal", 15, false);
  assert.equal(hard.roundState.durationSec, 31);
});

check("обычный множественный вопрос получает собственный таймер", () => {
  const game = createGame();
  game._prepareRound({ difficulty: "multiple", options: [] }, "normal", 15, false);
  assert.equal(game.roundState.durationSec, 37);
});

check("обычный последовательный вопрос получает собственный таймер", () => {
  const game = createGame();
  game._prepareRound({ difficulty: "sequence", options: [] }, "normal", 15, false);
  assert.equal(game.roundState.durationSec, 58);
});


check("неизвестный тип вопроса сохраняет совместимый резервный таймер", () => {
  const game = createGame();
  game._prepareRound({ difficulty: "unlisted", options: [] }, "normal", 23, false);
  assert.equal(game.roundState.durationSec, 23);
});

check("контрольные и математические раунды сохраняют переданную длительность", () => {
  const specialGame = createGame();
  specialGame._prepareRound({ difficulty: "multiple", options: [] }, "special", 29, true);
  assert.equal(specialGame.roundState.durationSec, 29);
  const mathGame = createGame();
  mathGame._prepareRound({ difficulty: "sequence", options: [] }, "math", 41, false);
  assert.equal(mathGame.roundState.durationSec, 41);
});

console.log(`Проверки независимых таймеров сложности: ${checks.length}/${checks.length} пройдено.`);
