/* Проверяет переход со старых случайных интервалов на процентную вероятность. */
"use strict";
const assert = require("node:assert/strict");
const storage = new Map();
global.window = global;
global.localStorage = {
  getItem(key) { return storage.has(key) ? storage.get(key) : null; },
  setItem(key, value) { storage.set(key, String(value)); },
  removeItem(key) { storage.delete(key); }
};
global.document = {
  documentElement: { setAttribute() {} },
  body: { classList: { add() {}, remove() {} } }
};
require("../js/settings.js");

const legacy = {
  setupUiVersion: 4, durationMode: "rounds", rounds: 20,
  specialQuestionsEnabled: true, specialFrequencyMode: "random", specialIntervalMin: 3, specialIntervalMax: 7,
  mathQuestionsEnabled: true, mathFrequencyMode: "random", mathIntervalMin: 4, mathIntervalMax: 8,
  answerOrRefusalEnabled: true, answerOrRefusalFrequencyMode: "random", answerOrRefusalIntervalMin: 2, answerOrRefusalIntervalMax: 6,
  topicSelectionEnabled: true, topicSelectionFrequencyMode: "random", topicSelectionIntervalMin: 3, topicSelectionIntervalMax: 5,
  hiddenPredictionEnabled: true, hiddenPredictionFrequencyMode: "random", hiddenPredictionIntervalMin: 4, hiddenPredictionIntervalMax: 8
};
storage.set("voprosimus_settings_v1", JSON.stringify(legacy));
const migrated = new GeoSettings.SettingsManager().state;
assert.deepEqual([migrated.specialRandomChanceMinPercent, migrated.specialRandomChanceMaxPercent], [14, 34]);
assert.deepEqual([migrated.mathRandomChanceMinPercent, migrated.mathRandomChanceMaxPercent], [12, 25]);
assert.deepEqual([migrated.answerOrRefusalRandomChanceMinPercent, migrated.answerOrRefusalRandomChanceMaxPercent], [16, 50]);
assert.deepEqual([migrated.topicSelectionRandomChanceMinPercent, migrated.topicSelectionRandomChanceMaxPercent], [20, 34]);
assert.deepEqual([migrated.hiddenPredictionRandomChanceMinPercent, migrated.hiddenPredictionRandomChanceMaxPercent], [12, 25]);

storage.set("voprosimus_settings_v1", JSON.stringify({
  setupUiVersion: 4, durationMode: "rounds",
  specialFrequencyMode: "random", specialIntervalMin: 2, specialIntervalMax: 10,
  specialRandomChanceMinPercent: 7, specialRandomChanceMaxPercent: 63
}));
const current = new GeoSettings.SettingsManager().state;
assert.deepEqual([current.specialRandomChanceMinPercent, current.specialRandomChanceMaxPercent], [7, 63],
  "современные проценты имеют приоритет над сохранёнными старыми интервалами");

console.log("Миграция случайной частоты: 6/6 проверок пройдены.");
