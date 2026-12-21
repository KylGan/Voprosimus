/* Проверка независимых постоянных кастомных профилей для соло и игры с ботом. */
"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

global.window = global;
const storage = new Map();
global.localStorage = {
  getItem(key) { return storage.has(key) ? storage.get(key) : null; },
  setItem(key, value) { storage.set(key, String(value)); },
  removeItem(key) { storage.delete(key); }
};
global.document = {
  documentElement: { setAttribute() {} },
  body: { classList: { add() {}, remove() {} } }
};
global.addEventListener = function () {};
require("../js/settings.js");

const PERSONAL_KEYS = ["theme", "reducedMotion", "musicEnabled", "musicVolume", "sfxEnabled", "sfxVolume", "soundStyle", "keybinds", "saveSettingsToStorage"];
const KEYS = {
  duo: "voprosimus_settings_v1",
  solo: "voprosimus_solo_settings_v1",
  bot: "voprosimus_bot_settings_v1"
};
function openProfile(key) {
  const manager = new GeoSettings.SettingsManager();
  manager.state = JSON.parse(JSON.stringify(GeoSettings.DEFAULT_SETTINGS));
  manager.setStorageContext(key, { forceSave: true, excludedKeys: PERSONAL_KEYS });
  manager.loadFromStorage(key);
  return manager;
}

// Заполняем три независимых профиля. Force-save должен работать и при выключенном
// общем переключателе сохранения настроек.
const duo = new GeoSettings.SettingsManager();
duo.update({ rounds: 17, saveSettingsToStorage: true });

const solo = openProfile(KEYS.solo);
solo.update({ rounds: 23, targetScore: 31, saveSettingsToStorage: false });
assert.ok(storage.has(KEYS.solo), "профиль соло должен записываться в localStorage");

const bot = openProfile(KEYS.bot);
bot.update({ rounds: 8, targetScore: 19, botSettings: Object.assign({}, bot.state.botSettings, { strength: "high", speed: "fast" }), saveSettingsToStorage: false });
assert.ok(storage.has(KEYS.bot), "профиль бота должен записываться в localStorage");

// Имитируем новый экземпляр приложения после перезапуска браузера.
const soloAfterRestart = openProfile(KEYS.solo);
assert.equal(soloAfterRestart.state.rounds, 23);
assert.equal(soloAfterRestart.state.targetScore, 31);

const botAfterRestart = openProfile(KEYS.bot);
assert.equal(botAfterRestart.state.rounds, 8);
assert.equal(botAfterRestart.state.targetScore, 19);
assert.equal(botAfterRestart.state.botSettings.strength, "high");
assert.equal(botAfterRestart.state.botSettings.speed, "fast");

const duoAfterRestart = new GeoSettings.SettingsManager();
assert.equal(duoAfterRestart.state.rounds, 17, "соло и бот не должны перезаписывать настройки обычной дуэли");
assert.notEqual(soloAfterRestart.state.rounds, botAfterRestart.state.rounds, "соло и бот должны храниться раздельно");

const root = path.join(__dirname, "..");
const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
const app = fs.readFileSync(path.join(root, "js", "app.js"), "utf8");
const i18n = fs.readFileSync(path.join(root, "js", "i18n.js"), "utf8");
assert.match(app, /voprosimus_solo_settings_v1/);
assert.match(app, /voprosimus_bot_settings_v1/);
assert.match(app, /function switchLocalSettingsProfile\(mode\)/);
assert.match(app, /switchLocalSettingsProfile\(mode\)/, "профиль должен переключаться вместе с игровым режимом");
assert.match(app, /forceSave:\s*true/);
assert.match(html, /data-settings-preset="solo-custom"/);
assert.match(html, /data-settings-preset="bot-custom"/);
assert.match(html, /id="btn-open-network" class="btn btn-primary btn-lg menu-action-button"/);
assert.match(html, /data-game-mode="bot"/);
assert.match(html, /class="btn btn-primary btn-lg menu-action-button" data-nav-screen="screen-setup" data-game-mode="solo"/);
assert.match(i18n, /\["Свой \(соло\)", "Solo Custom"\]/);
assert.match(i18n, /\["Свой \(с ботом\)", "CPU Custom"\]/);
console.log("Пройдена: независимое локальное сохранение профилей соло/бота, восстановление после перезапуска, раздельность с дуэлью и UI.");
