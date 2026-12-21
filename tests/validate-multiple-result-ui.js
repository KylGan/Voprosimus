"use strict";
const fs = require("fs");
const path = require("path");
const root = path.resolve(__dirname, "..");
const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
const css = fs.readFileSync(path.join(root, "css/style.css"), "utf8");
const app = fs.readFileSync(path.join(root, "js/app.js"), "utf8");
const checks = [];
function check(name, fn) {
  try { fn(); checks.push({ name, ok: true }); }
  catch (error) { checks.push({ name, ok: false, error: error.message }); }
}
function assert(condition, message) { if (!condition) throw new Error(message); }

check("заголовок правильного ответа переключается для множественной сложности", () => {
  assert(/id="res-correct-answer-label"/.test(html), "нет отдельного заголовка блока правильного ответа");
  assert(/resCorrectAnswerLabel\.textContent\s*=\s*isMathQuestion\s*\?\s*\(q\.mathType === "equations" \? "Значение x" : "Правильный числовой ответ"\)\s*:\s*isMultipleQuestion\s*\?\s*"Правильные ответы"\s*:\s*isSequenceQuestion\s*\?\s*"Правильная последовательность"\s*:\s*"Правильный ответ"/.test(app), "заголовок не переключается между математическим, одиночным, множественным и последовательным ответами");
});
check("каждый правильный вариант создаётся отдельным элементом списка", () => {
  assert(/correctTexts\.forEach\(function\s*\(answerText\)/.test(app), "нет отдельной обработки каждого правильного варианта");
  assert(/item\.className\s*=\s*"multiple-correct-answer-item"/.test(app), "нет отдельного элемента для строки ответа");
  assert(/item\.textContent\s*=\s*answerText/.test(app), "вариант не вставляется через textContent");
  assert(/multiple-correct-answer-items/.test(app), "нет контейнера списка");
  assert(!/correctTexts\.join\(["']\s*·/.test(app), "варианты по-прежнему склеиваются в одну строку");
});
check("дублирующие объяснения скрываются для всех индивидуальных сложностей", () => {
  assert(/const showExplanation\s*=\s*!isMultipleQuestion\s*&&\s*!isSequenceQuestion\s*&&\s*Boolean\(q\.explanation\)/.test(app), "отдельное объяснение не скрывается для специальных сложностей");
  assert(/dom\.resSituationText\.hidden\s*=\s*Boolean\(isMultipleQuestion\s*\|\|\s*isSequenceQuestion\)/.test(app), "повторный блок начислений не скрывается для специальных сложностей");
  assert(/resSituationText\.textContent\s*=\s*\(isMultipleQuestion\s*\|\|\s*isSequenceQuestion\)\s*\?\s*""/.test(app), "повторный текст не очищается");
  assert(/\(isMultipleQuestion\s*\|\|\s*isSequenceQuestion\)\s*\?\s*null\s*:\s*\(evalResult\.confidence/.test(app), "детали уверенности должны быть скрыты для всех индивидуальных сложностей");
});
check("CSS размещает каждый правильный вариант отдельной строкой", () => {
  const list = css.match(/\.multiple-correct-answer-items\s*\{([^}]*)\}/s);
  const item = css.match(/\.multiple-correct-answer-item\s*\{([^}]*)\}/s);
  assert(list && /display:\s*flex/.test(list[1]) && /flex-direction:\s*column/.test(list[1]), "список не организован вертикально");
  assert(item && /display|position|padding-left/.test(item[1]), "не задан стиль отдельной строки ответа");
});

const failed = checks.filter(item => !item.ok);
for (const item of checks) console.log((item.ok ? "PASS " : "FAIL ") + item.name + (item.error ? " — " + item.error : ""));
console.log(`${checks.length - failed.length}/${checks.length} проверок пройдено`);
if (failed.length) process.exit(1);
