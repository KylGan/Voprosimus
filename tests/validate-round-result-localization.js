/* Проверка заголовка результата раунда и отсутствия переполняющего описания. */
"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const root = path.resolve(__dirname, "..");
const app = fs.readFileSync(path.join(root, "js/app.js"), "utf8");
const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
const css = fs.readFileSync(path.join(root, "css/style.css"), "utf8");

assert.match(app, /const englishUI = isEnglishUI\(\);[\s\S]{0,500}MATH ROUND COMPLETE/,
  "round result renderer should choose copy using the active locale");
assert.match(app, /Round " \+ matchState\.totalPlayedRounds \+ " of " \+ matchState\.totalRounds \+ " completed/,
  "English standard-round title should include current and total round numbers");
assert.match(app, /Раунд " \+ matchState\.totalPlayedRounds \+ " из " \+ matchState\.totalRounds \+ " завершён/,
  "Russian standard-round title should remain available");
assert.match(app, /CHALLENGE QUESTION COMPLETE/);
assert.match(app, /Overtime round " \+ matchState\.overtimeRounds \+ " complete/);
assert.doesNotMatch(app, /resHiddenPredictionDetail|predictionLines\.push|прогнозировали результат/,
  "the long hidden-prediction explanation must not be generated");
assert.ok(!html.includes('id="res-hidden-prediction-detail"'),
  "the overflowing explanation element must be removed from the markup");
assert.doesNotMatch(css, /hidden-prediction-result-detail/,
  "unused overflow-detail styling must be removed");
console.log("PASS: localized round result title and no overflowing explanation");
