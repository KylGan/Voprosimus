/* Проверяет, что общий таймер соблюдает пользовательский диапазон 1–180 секунд.
 * Запуск: node tests/validate-timer-range.js
 */
"use strict";
const assert = require("node:assert/strict");

global.window = global;
global.performance = { now: () => 1000 };
let timerId = 0;
global.requestAnimationFrame = () => ++timerId;
global.cancelAnimationFrame = () => {};
global.setInterval = () => ++timerId;
global.clearInterval = () => {};
require("../js/timer.js");

const timer = new GeoTimer.PrecisionRoundTimer();
const checks = [];
function check(name, fn) { fn(); checks.push(name); }

check("официальный диапазон таймера совпадает с диапазоном настроек 1–180 секунд", () => {
  assert.equal(GeoTimer.MIN_DURATION_SECONDS, 1);
  assert.equal(GeoTimer.MAX_DURATION_SECONDS, 180);
});

for (const seconds of [1, 2, 3, 15, 120, 121, 180]) {
  check(`таймер принимает значение ${seconds} секунд без скрытого ограничения`, () => {
    timer.start(seconds, {});
    assert.equal(timer.durationMs, seconds * 1000);
    timer.stop();
  });
}

check("значения ниже минимума ограничиваются одной секундой", () => {
  timer.start(-5, {});
  assert.equal(timer.durationMs, 1000);
  timer.stop();
});

check("значения выше максимума ограничиваются 180 секундами", () => {
  timer.start(999, {});
  assert.equal(timer.durationMs, 180000);
  timer.stop();
});

check("нулевое и некорректное значения используют безопасное значение по умолчанию", () => {
  timer.start(0, {});
  assert.equal(timer.durationMs, GeoTimer.DEFAULT_DURATION_SECONDS * 1000);
  timer.stop();
  timer.start("not-a-number", {});
  assert.equal(timer.durationMs, GeoTimer.DEFAULT_DURATION_SECONDS * 1000);
  timer.stop();
});

console.log(`Проверки диапазона таймера: ${checks.length}/${checks.length} пройдено.`);
