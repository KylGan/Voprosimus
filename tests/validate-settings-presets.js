/* Проверка пресетов настроек матча: охват, диапазоны и защита личных настроек. */
"use strict";
const assert = require("node:assert/strict");
global.window = global;
const stored = new Map();
global.localStorage = {
  getItem(key) { return stored.has(key) ? stored.get(key) : null; },
  setItem(key, value) { stored.set(key, String(value)); },
  removeItem(key) { stored.delete(key); }
};
global.document = { documentElement: { setAttribute() {} }, body: { classList: { add() {}, remove() {} } } };
global.addEventListener = function () {};
require("../js/settings.js");
require("../js/presets.js");

const defaults = GeoSettings.DEFAULT_SETTINGS;
const current = JSON.parse(JSON.stringify(defaults));
current.theme = "royal-violet";
current.musicVolume = 0.19;
current.sfxVolume = 0.42;
current.soundStyle = "arcade";
current.keybinds.p1[0] = "KeyZ";
current.networkPrivacy.hideAbilityUsage = true;
const categories = defaults.enabledCategories.slice();
const normal = GeoSettingsPresets.buildNormalPreset(defaults, current);
assert.equal(normal.settingsPreset, "normal");
assert.equal(normal.durationMode, "rounds");
assert.equal(normal.rounds, 10);
assert.deepEqual(normal.difficulty, ["easy", "medium", "hard"]);
assert.equal(normal.specialQuestionsEnabled, false);
assert.equal(normal.riskEnabled, false);
assert.equal(normal.mathQuestionsEnabled, false);
assert.equal(normal.hiddenPredictionEnabled, false);
assert.equal(normal.topicSelectionEnabled, false);
assert.equal(normal.secretAssignmentsEnabled, false);
assert.equal(normal.secretAssignmentsOptionsMode, "fixed");
assert.equal(normal.secretAssignmentsOptionsCount, 5);
assert.equal(normal.answerOrRefusalEnabled, false);
assert.equal(normal.theme, "royal-violet");
assert.equal(normal.musicVolume, 0.19);
assert.equal(normal.soundStyle, "arcade");
assert.equal(normal.keybinds.p1[0], "KeyZ");
assert.equal(normal.networkPrivacy.hideAbilityUsage, true);

// Пресеты проходят штатную нормализацию менеджера настроек без потери значений.
const manager = new GeoSettings.SettingsManager();
manager.update(normal);
assert.equal(manager.state.settingsPreset, "normal");
assert.equal(manager.state.durationMode, "rounds");
assert.equal(manager.state.specialQuestionsEnabled, false);
manager.update(GeoSettingsPresets.buildRandomPreset(defaults, categories, current, () => 0.62));
assert.equal(manager.state.settingsPreset, "random");
assert.ok(manager.state.enabledCategories.length > 0);
assert.ok(manager.state.difficulty.length > 0);
assert.equal(manager.state.specialFrequencyMode, "random");
assert.equal(manager.state.secretAssignmentsTimeMode, "random");
assert.equal(manager.state.secretAssignmentsOptionsMode, "random");
assert.ok(manager.state.secretAssignmentsOptionsMin >= 1 && manager.state.secretAssignmentsOptionsMin <= 5);
assert.ok(manager.state.secretAssignmentsOptionsMax >= manager.state.secretAssignmentsOptionsMin && manager.state.secretAssignmentsOptionsMax <= 5);

// Несколько последовательных seeded-подобных прогонов проверяют границы значений.
for (let seed = 1; seed <= 120; seed++) {
  let value = seed;
  const rng = () => {
    value = (value * 48271) % 2147483647;
    return value / 2147483647;
  };
  const random = GeoSettingsPresets.buildRandomPreset(defaults, categories, current, rng);
  assert.equal(random.settingsPreset, "random");
  assert.ok(["rounds", "score", "time"].includes(random.durationMode));
  assert.ok(random.rounds >= 8 && random.rounds <= 14);
  assert.ok(random.enabledCategories.length === categories.length);
  assert.ok(random.difficulty.length === 5);
  assert.equal(random.randomizeCategoriesOnMatch, true);
  assert.equal(random.randomizeDifficultiesOnMatch, true);
  assert.ok(random.easyDurationSec >= 1 && random.easyDurationSec <= 180);
  assert.ok(random.mediumDurationSec >= 1 && random.mediumDurationSec <= 180);
  assert.ok(random.hardDurationSec >= 1 && random.hardDurationSec <= 180);
  assert.ok(random.multipleDurationSec >= 1 && random.multipleDurationSec <= 180);
  assert.ok(random.sequenceDurationSec >= 1 && random.sequenceDurationSec <= 180);
  const enabled = [random.specialQuestionsEnabled, random.riskEnabled, random.mathQuestionsEnabled,
    random.hiddenPredictionEnabled, random.topicSelectionEnabled, random.secretAssignmentsEnabled,
    random.answerOrRefusalEnabled].filter(Boolean).length;
  assert.ok(enabled >= 3 && enabled <= 5, "случайный профиль включает от 3 до 5 дополнительных механик");
  ["specialFrequencyMode", "riskFrequencyMode", "mathFrequencyMode", "hiddenPredictionFrequencyMode",
    "topicSelectionFrequencyMode", "answerOrRefusalFrequencyMode"].forEach(key => assert.equal(random[key], "random"));
  assert.equal(random.specialTimeMode, "random");
  assert.equal(random.riskChoiceTimeMode, "random");
  assert.equal(random.hiddenPredictionTimeMode, "random");
  assert.equal(random.secretAssignmentsTimeMode, "random");
  assert.equal(random.secretAssignmentsOptionsMode, "random");
  assert.ok(random.secretAssignmentsOptionsMin >= 1 && random.secretAssignmentsOptionsMin <= random.secretAssignmentsOptionsMax);
  assert.ok(random.secretAssignmentsOptionsMax <= 5);
  assert.equal(random.secretAssignmentsRandomChanceEnabled, true);
  assert.equal(random.secretAssignmentsTimerEnabled, true);
  assert.equal(random.secretAssignmentsRandomizeCategories, true);
  assert.equal(random.abilitySelectionMode, "random");
  assert.ok(random.abilities.fiftyFifty.enabled || random.abilities.answerCheck.enabled || random.abilities.shield.enabled);
  assert.ok(random.specialRandomChanceMinPercent <= random.specialRandomChanceMaxPercent);
  assert.ok(random.riskRandomChanceMinPercent <= random.riskRandomChanceMaxPercent);
  assert.ok(random.mathRandomChanceMinPercent <= random.mathRandomChanceMaxPercent);
  assert.ok(random.hiddenPredictionRandomChanceMinPercent <= random.hiddenPredictionRandomChanceMaxPercent);
  assert.ok(random.topicSelectionRandomChanceMinPercent <= random.topicSelectionRandomChanceMaxPercent);
  assert.ok(random.answerOrRefusalRandomChanceMinPercent <= random.answerOrRefusalRandomChanceMaxPercent);
  assert.equal(random.theme, "royal-violet");
  assert.equal(random.musicVolume, 0.19);
  assert.equal(random.keybinds.p1[0], "KeyZ");
}

// Онлайн-профиль использует отдельный ключ localStorage и не перезаписывает офлайн-пресет.
const mainStorageKey = "voprosimus_settings_v1";
const onlineStorageKey = "voprosimus_online_settings_v1";
manager.setStorageContext(mainStorageKey, { forceSave: true });
manager.state = JSON.parse(JSON.stringify(defaults));
manager.update({ rounds: 13, networkPrivacy: { hideAbilityUsage: true, hideAbilityCount: false, hideRiskChoices: false, hideTopicSelections: false } });
const offlineStored = JSON.parse(stored.get(mainStorageKey));
assert.equal(offlineStored.rounds, 13);
manager.setStorageContext(onlineStorageKey, { forceSave: true, excludedKeys: ["theme", "reducedMotion", "musicEnabled", "musicVolume", "sfxEnabled", "sfxVolume", "soundStyle", "keybinds", "saveSettingsToStorage", "botSettings"] });
manager.state = JSON.parse(JSON.stringify(defaults));
manager.loadFromStorage();
assert.equal(manager.state.rounds, defaults.rounds, "онлайн профиль должен загружаться отдельно от офлайн настроек");
manager.update({ rounds: 22, networkPrivacy: { hideAbilityUsage: false, hideAbilityCount: true, hideRiskChoices: true, hideTopicSelections: true } });
const onlineStored = JSON.parse(stored.get(onlineStorageKey));
assert.equal(onlineStored.rounds, 22);
assert.equal(onlineStored.networkPrivacy.hideAbilityCount, true);
assert.equal(JSON.parse(stored.get(mainStorageKey)).rounds, 13, "изменения онлайна не должны перезаписывать офлайн профиль");
manager.setStorageContext(null);
manager.state = JSON.parse(JSON.stringify(defaults));
manager.loadFromStorage();
assert.equal(manager.state.rounds, 13, "возврат в обычную игру должен восстановить офлайн профиль");

const html = require("node:fs").readFileSync(require("node:path").join(__dirname, "..", "index.html"), "utf8");
const app = require("node:fs").readFileSync(require("node:path").join(__dirname, "..", "js", "app.js"), "utf8");
assert.match(html, /data-settings-preset="random"/);
assert.match(html, /data-settings-preset="normal"/);
assert.match(html, /data-settings-preset="custom"/);
assert.match(html, /data-settings-preset="online-custom"/);
assert.match(app, /ONLINE_SETTINGS_STORAGE_KEY/);
assert.match(app, /setStorageContext\(ONLINE_SETTINGS_STORAGE_KEY/);
assert.match(app, /setStorageContext\(null/);
assert.match(html, /js\/presets\.js/);
assert.match(app, /applySettingsPreset\(/);
assert.match(app, /markSettingsPresetCustom\(/);
console.log("Settings presets: normal/random/custom, match-wide randomization and preserved local preferences passed");
