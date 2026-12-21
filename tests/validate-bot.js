/*
 * Проверки локального компьютерного соперника.
 * Запуск: node tests/validate-bot.js
 */
"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const htmlSource = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");
const cssSource = fs.readFileSync(path.join(__dirname, "..", "css", "style.css"), "utf8");
const gameSource = fs.readFileSync(path.join(__dirname, "..", "js", "game.js"), "utf8");
const nativeSetTimeout = global.setTimeout;
const nativeClearTimeout = global.clearTimeout;
const nativeSetInterval = global.setInterval;
const nativeClearInterval = global.clearInterval;
let clock = 100;
let nextId = 1;
const timers = new Map();
const intervals = new Map();
const fakeWindow = {
  performance: { now: () => clock },
  console,
  addEventListener() {},
  setTimeout(fn, delay) {
    const id = nextId++;
    timers.set(id, { fn, delay: Number(delay) || 0 });
    return id;
  },
  clearTimeout(id) { timers.delete(id); },
  setInterval(fn, delay) {
    const id = nextId++;
    intervals.set(id, { fn, delay: Number(delay) || 0 });
    return id;
  },
  clearInterval(id) { intervals.delete(id); }
};
global.window = fakeWindow;
global.performance = fakeWindow.performance;
require(path.join(__dirname, "..", "js", "bot.js"));
require(path.join(__dirname, "..", "js", "controls.js"));
const Bot = fakeWindow.GeoBot;
const checks = [];
function check(name, fn) { fn(); checks.push(name); }

check("нормализация принимает только допустимые уровни и безопасно восстанавливает повреждённые значения", () => {
  const normalized = Bot.normalizeBotSettings({
    strength: "impossible", speed: "warp", confidence: "fearless",
    hideAbilityUsage: 1, hidePrediction: false, hideTopicSelection: "yes", hideSecretAssignment: null
  });
  assert.deepEqual(normalized, {
    strength: "medium", speed: "medium", confidence: "balanced",
    hideAbilityUsage: true, hidePrediction: false, hideTopicSelection: true, hideSecretAssignment: false
  });
});

check("сила меняет точность, а скорость и уверенность не подмешиваются в расчёт точности", () => {
  const question = { id: "q", difficulty: "medium", categoryId: "history" };
  const make = (settings) => new Bot.BotDecisionEngine({ settings, random: () => 0.5 });
  const easy = make({ strength: "easy", speed: "slow", confidence: "low" }).estimateAccuracy(question, "normal");
  const medium = make({ strength: "medium", speed: "fast", confidence: "high" }).estimateAccuracy(question, "normal");
  const high = make({ strength: "high", speed: "medium", confidence: "balanced" }).estimateAccuracy(question, "normal");
  assert.ok(easy < medium && medium < high);
  const baseline = make({ strength: "medium", speed: "slow", confidence: "low" }).estimateAccuracy(question, "normal");
  const changedIndependent = make({ strength: "medium", speed: "fast", confidence: "high" }).estimateAccuracy(question, "normal");
  assert.equal(baseline, changedIndependent);
});

check("уверенность изменяет внутреннюю оценку и отказ, но не знания", () => {
  const question = { id: "q", difficulty: "medium", categoryId: "history" };
  const low = new Bot.BotDecisionEngine({ settings: { strength: "medium", confidence: "low" }, random: () => 0.5 });
  const high = new Bot.BotDecisionEngine({ settings: { strength: "medium", confidence: "high" }, random: () => 0.5 });
  const accuracyLow = low.estimateAccuracy(question, "normal");
  const accuracyHigh = high.estimateAccuracy(question, "normal");
  assert.equal(accuracyLow, accuracyHigh);
  assert.ok(high.estimateConfidence(accuracyHigh) > low.estimateConfidence(accuracyLow));
});

check("тайминги обычного решения находятся в заданных диапазонах", () => {
  const min = new Bot.BotTiming(() => 0);
  const max = new Bot.BotTiming(() => 0.999999);
  assert.equal(min.sampleThinkingMs("slow", "easy"), 3500);
  assert.equal(min.sampleThinkingMs("medium", "easy"), 1800);
  assert.equal(min.sampleThinkingMs("fast", "easy"), 700);
  assert.ok(max.sampleThinkingMs("slow", "easy") <= 8000);
  assert.ok(max.sampleThinkingMs("medium", "easy") <= 5500);
  assert.ok(max.sampleThinkingMs("fast", "easy") <= 3500);
});

check("между действиями генерируются отдельные положительные интервалы", () => {
  const timing = new Bot.BotTiming(() => 0.25);
  const samples = [timing.sampleStepMs("slow", 4), timing.sampleStepMs("slow", 3), timing.sampleStepMs("slow", 2)];
  assert.ok(samples.every((value) => value > 0));
  assert.equal(new Set(samples).size, 1, "детерминированный RNG здесь должен давать воспроизводимый интервал");
});

check("при ошибке бот предпочитает правдоподобный дистрактор, а не случайный вариант", () => {
  const engine = new Bot.BotDecisionEngine({ settings: { strength: "easy" }, random: () => 0.40 });
  const question = {
    question: "Введите числовой результат",
    options: [{ text: "1528" }, { text: "1582" }, { text: "9999" }, { text: "птица" }],
    correctIndex: 0
  };
  assert.equal(engine._makeSingleGuess(question, false), 1);
});

check("план поддерживает одиночные, множественные, последовательные и математические задания", () => {
  const engine = new Bot.BotDecisionEngine({ settings: { strength: "high", speed: "fast", confidence: "balanced" }, random: () => 0.42 });
  const single = engine.makePlan({ id: "s", difficulty: "easy", options: ["a", "b", "c", "d"], correctIndex: 2 }, "normal");
  const multiple = engine.makePlan({ id: "m", difficulty: "multiple", options: ["a", "b", "c", "d"], correctIndices: [0, 2] }, "normal");
  const sequence = engine.makePlan({ id: "q", difficulty: "sequence", options: ["a", "b", "c", "d"], correctSequenceIndices: [2, 0, 3] }, "normal");
  const math = engine.makePlan({ id: "x", difficulty: "hard", correctValue: 1528 }, "math");
  assert.ok(Number.isInteger(single.guessedIndex) && single.guessedIndex >= 0 && single.guessedIndex <= 3);
  assert.ok(Array.isArray(multiple.selectedIndices) && multiple.selectedIndices.every((i) => i >= 0 && i <= 3));
  assert.ok(Array.isArray(sequence.sequenceIndices) && sequence.sequenceIndices.length <= 4);
  assert.match(String(math.mathAnswer), /^\d{1,4}$/);
});

check("вероятность правильного результата остаётся вероятностной на каждом уровне силы", () => {
  let seed = 73421;
  const random = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  const question = { id: "q", difficulty: "medium", categoryId: "history", options: ["a", "b", "c", "d"], correctIndex: 1 };
  const rates = {};
  ["easy", "medium", "high"].forEach((strength) => {
    const engine = new Bot.BotDecisionEngine({ settings: { strength, speed: "medium", confidence: "balanced" }, random });
    let correct = 0;
    let answered = 0;
    const sampleCount = 5000;
    for (let i = 0; i < sampleCount; i++) {
      const plan = engine.makePlan(question, "normal");
      if (plan.intendedAction === "answer") {
        answered += 1;
        if (plan.guessedIndex === question.correctIndex) correct += 1;
      }
    }
    rates[strength] = answered ? correct / answered : 0;
  });
  // Считаем точность только среди сделанных ответов; отказы и тайм-ауты
  // проверяются отдельно через intendedAction.
  assert.ok(rates.easy > 0.43 && rates.easy < 0.57, JSON.stringify(rates));
  assert.ok(rates.medium > 0.58 && rates.medium < 0.72, JSON.stringify(rates));
  assert.ok(rates.high > 0.72 && rates.high < 0.86, JSON.stringify(rates));
  assert.ok(rates.easy < rates.medium && rates.medium < rates.high, JSON.stringify(rates));
});

check("таймеры бота сохраняют оставшуюся задержку на паузе и возобновляются без ускорения", () => {
  timers.clear(); intervals.clear(); clock = 100;
  const game = { matchState: { active: true, botMode: true }, roundState: { phase: "playing", p2: { status: "pending" } }, timer: { isPaused: false } };
  const controller = new Bot.BotController(game, { settings: {} });
  controller.started = true;
  controller.token = "phase-1";
  controller._schedule(1000, () => {}, "phase-1");
  const task = Array.from(controller.timeouts)[0];
  assert.equal(Array.from(timers.values())[0].delay, 1000);
  clock = 350;
  controller._pauseScheduledActions();
  assert.equal(task.remaining, 750);
  assert.equal(task.id, null);
  controller._resumeScheduledActions();
  assert.equal(Array.from(timers.values())[0].delay, 750);
  controller.stop();
  assert.equal(timers.size, 0);
});

check("устаревшая команда не исполняется после смены идентификатора фазы", () => {
  timers.clear(); clock = 100;
  let called = false;
  const game = { matchState: { active: true, botMode: true }, roundState: { phase: "playing", p2: { status: "pending" } }, timer: { isPaused: false } };
  const controller = new Bot.BotController(game, {});
  controller.started = true;
  controller.token = "old";
  controller._schedule(0, () => { called = true; }, "old");
  const entry = Array.from(timers.entries())[0];
  controller.token = "new";
  entry[1].fn();
  assert.equal(called, false);
  controller.stop();
});

check("остановка контроллера очищает все отложенные задачи и интервал опроса", () => {
  timers.clear(); intervals.clear(); clock = 100;
  const game = { matchState: { active: true, botMode: true }, roundState: { phase: "playing", p2: { status: "pending" } }, timer: { isPaused: false } };
  const controller = new Bot.BotController(game, {});
  controller.start();
  assert.ok(intervals.size > 0);
  controller._schedule(5000, () => {}, controller.token);
  assert.ok(timers.size > 0);
  controller.stop();
  assert.equal(intervals.size, 0);
  assert.equal(timers.size, 0);
  assert.equal(controller.timeouts.size, 0);
});

check("в режиме бота клавиатура и мышь не позволяют человеку управлять P2, но P1 остаётся доступен", () => {
  const settings = { state: { keybinds: {
    p1: ["KeyA"], p2: ["KeyJ"],
    skip: { p1: "KeyG", p2: "KeyO" },
    abilities: { p1: { fiftyFifty: "KeyQ" }, p2: { fiftyFifty: "KeyW" } },
    global: { pause: "F9", resume: "F10" }
  } } };
  const controls = new fakeWindow.GeoControls.ControlsManager(settings);
  controls.setBotMode(true);
  controls.setRoundInputActive(true);
  const answers = [];
  const abilities = [];
  const skips = [];
  controls.onPlayerAnswer = (player, index) => answers.push([player, index]);
  controls.onAbilityUse = (player, ability) => abilities.push([player, ability]);
  controls.onPlayerSkip = (player) => skips.push(player);
  const key = (code) => controls._handleKeyDown({ code, repeat: false, target: { tagName: "BODY" },
    preventDefault() {}, stopPropagation() {} });
  key("KeyJ");
  key("KeyW");
  key("KeyO");
  controls.triggerMouseAnswer(2, 1);
  controls.triggerMouseSkip(2);
  assert.deepEqual(answers, []);
  assert.deepEqual(abilities, []);
  assert.deepEqual(skips, []);
  key("KeyA");
  key("KeyQ");
  assert.deepEqual(answers, [[1, 0]]);
  assert.deepEqual(abilities, [[1, "fiftyFifty"]]);
  controls.destroy && controls.destroy();
});

check("в режиме бота скрыты все онлайн-настройки приватности, но игровые настройки дуэли остаются доступными", () => {
  const networkOnlyBlocks = [
    "hidden-prediction-network-privacy network-only-setting",
    "secret-assignment-visibility-options network-only-setting",
    "ability-privacy-options network-only-setting"
  ];
  networkOnlyBlocks.forEach((marker) => assert.ok(htmlSource.includes(marker), "не найдена ожидаемая группа сетевых настроек: " + marker));
  assert.match(cssSource, /\.app-shell\.is-bot-mode \.network-only-setting\s*\{[^}]*display:\s*none\s*!important/s);
  assert.match(cssSource, /#screen-setup \.bot-settings-panel\s*\{[^}]*background:\s*var\(--bg-surface\)/,
    "панель настроек компьютера должна использовать тематический цвет поверхности, а не почти чёрный вложенный фон");
  assert.ok(htmlSource.includes('class="risk-settings-panel hidden-prediction-settings-panel duo-only-setting"'),
    "бот должен сохранять доступ к дуэльной механике скрытого прогноза, не к сетевой приватности");
});

check("сетевые настройки не переносятся в локальное состояние игры с ботом", () => {
  assert.match(gameSource, /secretAssignmentsShowTasksToOpponent:\s*!soloMode && !botMode && Boolean\(cfg\.secretAssignmentsShowTasksToOpponent\)/);
  assert.match(gameSource, /secretAssignmentsShowSelectionToOpponent:\s*!soloMode && !botMode && Boolean/);
  assert.match(gameSource, /hiddenPredictionHideFromOpponent:\s*!soloMode && !botMode && cfg\.hiddenPredictionHideFromOpponent/);
  assert.match(gameSource, /this\.matchState\.networkPrivacy = cfg\.networkMode && !this\.matchState\.soloMode && !this\.matchState\.botMode/);
  assert.doesNotMatch(gameSource, /this\.matchState\.abilityPrivacy/);
});

check("режим подключён к существующему движку и загружается до game.js", () => {
  const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");
  const botScript = html.indexOf('<script src="js/bot.js"></script>');
  const gameScript = html.indexOf('<script src="js/game.js"></script>');
  assert.ok(botScript > 0 && gameScript > botScript);
  assert.match(html, /data-game-mode="bot"/);
  const game = fs.readFileSync(path.join(__dirname, "..", "js", "game.js"), "utf8");
  assert.match(game, /options\.mode === "bot"/);
  assert.match(game, /this\.matchState\.botMode = botMode|botMode: botMode/);
});

console.log("Вопросимус — автоматические проверки компьютерного соперника");
console.log(JSON.stringify({ passed: true, totalChecks: checks.length, checks }, null, 2));

global.setTimeout = nativeSetTimeout;
global.clearTimeout = nativeClearTimeout;
global.setInterval = nativeSetInterval;
global.clearInterval = nativeClearInterval;
