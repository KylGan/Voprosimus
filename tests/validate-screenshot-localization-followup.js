/* Regression tests for the three remaining mixed-language areas shown in the latest screenshots. */
"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const root = path.resolve(__dirname, "..");
const app = fs.readFileSync(path.join(root, "js/app.js"), "utf8");
const i18nContext = {
  console, Map, Set, Array, Object, String, Number, Boolean, Math, RegExp, Date, JSON, WeakMap,
  NodeFilter: { SHOW_TEXT: 4 }, CustomEvent: function () {}, dispatchEvent: function () {},
  localStorage: { getItem: () => "en", setItem: () => {} }
};
i18nContext.window = i18nContext;
vm.createContext(i18nContext);
vm.runInContext(fs.readFileSync(path.join(root, "js/i18n.js"), "utf8"), i18nContext, { filename: "i18n.js" });
for (const name of fs.readdirSync(path.join(root, "js")).filter(name => /^i18n.*\.js$/i.test(name) && name !== "i18n.js").sort()) {
  vm.runInContext(fs.readFileSync(path.join(root, "js", name), "utf8"), i18nContext, { filename: name });
}
i18nContext.GameI18n.setLanguage("en");

// The active round HUD must compose every segment in the chosen language.
assert.match(app, /const englishRoundUi = isEnglishUI\(\);[\s\S]{0,600}Challenge Question · Round /,
  "challenge-round HUD must have a directly composed English label");
assert.match(app, /englishRoundUi \? "Game " : "Игра "/,
  "series prefix must respect the selected language");
assert.match(app, /englishRoundUi \? " of " : " из "/,
  "round counter separator must respect the selected language");
assert.match(app, /englishRoundUi \? "Standard Round " : "Обычный раунд "/,
  "standard-round HUD must have an English branch");
assert.match(app, /englishRoundUi \? "Timed Duel · Round " : "Временная дуэль · раунд "/,
  "timed-duel HUD must have an English branch");

// Analytics values must not be built from Russian fragments and left to text replacement.
assert.match(app, /const lines = isEnglishUI\(\) \? \[[\s\S]*?\["Fast-answer wins", player\.fastWins\.total \+ " \(standard: " \+ player\.fastWins\.normal \+ ", challenge: " \+ player\.fastWins\.special \+ ", maths: "/,
  "fast-answer analytics must be composed directly in English");
assert.match(app, /\["Simultaneous answers", player\.simultaneous\.total \+ " \(standard: " \+ player\.simultaneous\.normal \+ ", challenge: " \+ player\.simultaneous\.special \+ ", maths: "/,
  "simultaneous-answer analytics must be composed directly in English");

// Match-history titles need direct localization because they contain dynamic round/category values.
assert.match(app, /const englishHistoryUi = isEnglishUI\(\);[\s\S]*?"Round " \+ roundNumber \+ " · Mathematics · " \+ mathTypeLabel/,
  "math match-history titles must be composed in English");
assert.match(app, /"Round " \+ roundNumber \+ " · " \+ kind \+ " · " \+ categoryLabel/,
  "standard and challenge match-history titles must be composed in English");
assert.match(app, /englishHistoryUi \? "Challenge" : "Контрольный"/,
  "challenge round history label must respect the selected language");
assert.match(app, /englishHistoryUi \? "Standard" : "Обычный"/,
  "standard round history label must respect the selected language");
assert.match(app, /englishHistoryUi \? "Equation" : "Уравнение"/,
  "math equation history label must respect the selected language");
assert.match(app, /englishHistoryUi \? "Calculation" : "Пример"/,
  "math calculation history label must respect the selected language");
assert.equal(i18nContext.GameI18n.t("Информатика"), "Computer Science",
  "match-history category names must be localized");
assert.equal(i18nContext.GameI18n.t("Математика"), "Mathematics",
  "math category names must be localized");

console.log("PASS: latest screenshot regressions (round HUD, analytics breakdowns, and match-history titles)");
