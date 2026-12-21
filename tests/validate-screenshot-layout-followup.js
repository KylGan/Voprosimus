/* Regression tests for compact difficulty choices and viewport-fitted prediction UI. */
"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const root = path.resolve(__dirname, "..");
const app = fs.readFileSync(path.join(root, "js/app.js"), "utf8");
const css = fs.readFileSync(path.join(root, "css/style.css"), "utf8");

// Difficulty rows are sized from the actual option count and centered in the
// available list area. A single option therefore remains a compact card.
assert.match(app, /const topicOptionCount = Math\.max\(1, Array\.isArray\(options\) \? options\.length : 0\);/,
  "topic selection must calculate the number of available options");
assert.match(app, /setProperty\("--topic-selection-option-count", String\(topicOptionCount\)\)/,
  "topic selection must expose the option count to the responsive grid");
assert.match(css, /#screen-topic-selection \.topic-selection-list\.is-difficulty-step\s*\{[^}]*grid-template-rows:[^}]*var\(--topic-selection-option-count, 1\)[^}]*align-content:\s*center/s,
  "difficulty cards must use count-aware rows and remain centered");
assert.match(css, /#screen-topic-selection \.topic-selection-list\.is-difficulty-step \.topic-selection-option\s*\{[^}]*min-height:\s*clamp\(44px,[^}]*88px\)/s,
  "difficulty cards must have a bounded minimum height");

// The pre-question prediction phase must fit the viewport; overflow belongs
// to the panel itself so the confirmation control remains reachable.
assert.match(css, /body:has\(#screen-round\.active\.is-hidden-prediction-selection\)\s*\{[^}]*height:\s*100dvh[^}]*overflow:\s*hidden/s,
  "prediction phase must use the dynamic viewport height");
assert.match(css, /#screen-round\.active\.is-hidden-prediction-selection\s*\{[^}]*flex:\s*1 1 0[^}]*min-height:\s*0[^}]*overflow:\s*hidden/s,
  "round screen must be constrained to the remaining viewport space");
assert.match(css, /#screen-round\.is-hidden-prediction-selection \.hidden-prediction-panel\s*\{[^}]*flex:\s*1 1 auto[^}]*min-height:\s*0[^}]*overflow-y:\s*auto/s,
  "prediction panel must fit and scroll internally when the viewport is short");
assert.match(css, /#screen-round\.is-hidden-prediction-selection \.hidden-prediction-footer \.hidden-prediction-confirm\s*\{[^}]*min-height:\s*40px/s,
  "prediction confirmation control must remain a full-size, visible control");

// English prediction choices are composed from stable option IDs instead of
// relying on a MutationObserver to translate Russian source labels later.
assert.match(app, /label\.textContent = englishUI\s*\?\s*optionLabel\(option\.id\)/,
  "duel prediction labels must be written directly in English mode");
assert.match(app, /partial: game\.matchState\.soloMode \? "I will submit a partial answer" : "Will submit a partial answer"/,
  "partial-answer prediction must have an explicit English label");

// Check the labels used in the visible screenshot against the actual locale map.
const context = {
  console, Map, Set, Array, Object, String, Number, Boolean, Math, RegExp, Date, JSON, WeakMap,
  NodeFilter: { SHOW_TEXT: 4 }, CustomEvent: function () {}, dispatchEvent: function () {},
  localStorage: { getItem: () => "en", setItem: () => {} }
};
context.window = context;
vm.createContext(context);
vm.runInContext(fs.readFileSync(path.join(root, "js/i18n.js"), "utf8"), context, { filename: "i18n.js" });
for (const name of fs.readdirSync(path.join(root, "js")).filter((name) => /^i18n.*\.js$/i.test(name) && name !== "i18n.js").sort()) {
  vm.runInContext(fs.readFileSync(path.join(root, "js", name), "utf8"), context, { filename: name });
}
context.GameI18n.setLanguage("en");
for (const source of [
  "Тактическое предсказание",
  "ПРЕДСКАЖИ ИСХОД ОТВЕТА СОПЕРНИКА",
  "Скрытый прогноз · до права на риск и вопроса",
  "Подтвердить прогноз",
  "Сейчас выбирает Левый игрок",
  "Прогноз соперника",
  "Ответит правильно",
  "Ответит неправильно",
  "Не успеет"
]) {
  const translated = context.GameI18n.t(source);
  assert.doesNotMatch(translated, /[А-Яа-яЁё]/, `English prediction UI still contains Cyrillic: ${source}`);
}

console.log("PASS: difficulty option sizing, prediction viewport fit, and English prediction labels");
