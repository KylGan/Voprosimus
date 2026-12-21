/* Полные проверки новой механики «Способности». Запуск: node tests/validate-abilities.js */
"use strict";
const assert = require("node:assert/strict");
const path = require("node:path");
const root = path.resolve(__dirname, "..");
const storage = new Map();
global.window = global;
global.localStorage = {
  getItem(key) { return storage.has(key) ? storage.get(key) : null; },
  setItem(key, value) { storage.set(key, String(value)); },
  removeItem(key) { storage.delete(key); }
};
global.document = {
  hidden: false,
  documentElement: { setAttribute() {} },
  body: { classList: { add() {}, remove() {} } },
  addEventListener() {}
};
global.addEventListener = function () {};
[
  "js/data.js", "js/flags.js", "js/scoring.js", "js/timer.js", "js/category-registry.js",
  "js/categories/mathematics.js", "js/categories/biology.js", "js/categories/physics.js", "js/categories/chemistry.js",
  "js/categories/astronomy.js", "js/categories/history.js", "js/categories/literature.js", "js/categories/informatics.js",
  "js/categories/geography.js", "js/categories/logic.js", "js/questions.js", "js/multiple-questions.js",
  "js/sequence-questions.js", "js/statistics.js", "js/match-analytics.js",
  "js/settings.js", "js/controls.js", "js/game.js"
].forEach(file => require(path.join(root, file)));

const checks = [];
function check(name, fn) { fn(); checks.push(name); }
const abilityNames = ["fiftyFifty", "answerCheck", "shield"];
function config(overrides) {
  const base = GeoSettings.normalizeAbilitiesSettings({});
  abilityNames.forEach(name => {
    base[name].enabled = true;
    base[name].initialMode = "fixed";
    base[name].initialFixed = 2;
    base[name].rechargeMode = "fixed";
    base[name].rechargeFixed = 2;
    base[name].capMode = "fixed";
    base[name].capFixed = 3;
  });
  return Object.assign(base, overrides || {});
}
function makeEngine(options) {
  const opts = options || {};
  const engine = Object.create(GeoGame.GameEngine.prototype);
  engine.riskRandom = opts.random || (() => 0);
  engine.settings = { state: { abilities: config(opts.config), networkPrivacy: opts.privacy || {} } };
  engine.matchState = {
    active: true, durationMode: "rounds", totalPlayedRounds: opts.totalPlayedRounds || 1,
    abilitiesConfig: config(opts.config), networkPrivacy: Object.assign({ hideAbilityUsage: false, hideAbilityCount: false }, opts.privacy || {}),
    abilityInventory: {
      p1: {}, p2: {}
    }
  };
  abilityNames.forEach(name => ["p1", "p2"].forEach(key => {
    const cfg = engine.matchState.abilitiesConfig[name];
    engine.matchState.abilityInventory[key][name] = {
      available: cfg.enabled ? cfg.initialFixed : 0,
      cap: cfg.enabled ? cfg.capFixed : 0,
      pending: []
    };
  }));
  engine.roundState = {
    phase: "playing", roundType: opts.roundType || "normal", evaluated: false,
    question: opts.question || { id: "q1", difficulty: "hard", correctIndex: 2, options: [0, 1, 2, 3].map(i => ({ text: "Вариант " + i })) },
    p1: Object.assign({ status: "pending", selectedIndices: [], mathDraft: "" }, opts.p1 || {}),
    p2: Object.assign({ status: "pending", selectedIndices: [], mathDraft: "" }, opts.p2 || {}),
    abilities: engine._createRoundAbilityState()
  };
  engine.timer = { isPaused: false, isRunning: true, canAcceptAnswer: () => true, getElapsedMs: () => 500 };
  engine.skipStreaks = { p1: 0, p2: 0 };
  engine.audio = { playSelect() {} };
  engine.ui = { onAbilitiesChanged() {} };
  return engine;
}

check("новые способности выключены по умолчанию, диапазоны настроек нормализуются", () => {
  const defaults = new GeoSettings.SettingsManager().state;
  abilityNames.forEach(name => assert.equal(defaults.abilities[name].enabled, false));
  const fixed = GeoSettings.normalizeAbilitiesSettings({ fiftyFifty: { enabled: true, initialMin: 8, initialMax: 2, capMin: 9, capMax: 3 } });
  assert.ok(fixed.fiftyFifty.initialMin <= fixed.fiftyFifty.initialMax);
  assert.ok(fixed.fiftyFifty.capMin <= fixed.fiftyFifty.capMax);
});
check("начальный запас и лимит выдаются независимо каждому игроку", () => {
  const engine = makeEngine({ random: () => 0, config: {
    fiftyFifty: { enabled: true, initialMode: "random", initialMin: 1, initialMax: 2, capMode: "random", capMin: 2, capMax: 3 }
  } });
  engine._initializeAbilityInventory({ abilities: engine.matchState.abilitiesConfig, networkPrivacy: {} });
  assert.deepEqual(engine.matchState.abilityInventory.p1.fiftyFifty, { available: 1, cap: 2, pending: [] });
  assert.deepEqual(engine.matchState.abilityInventory.p2.fiftyFifty, { available: 1, cap: 2, pending: [] });
});
check("случайный выбор формирует непустую комбинацию из отмеченных способностей один раз для всего матча", () => {
  const engine = makeEngine({ random: () => 0.6 });
  engine._initializeAbilityInventory({ abilities: config(), abilitySelectionMode: "random", networkPrivacy: { hideAbilityUsage: true, hideAbilityCount: true } });
  assert.deepEqual(engine.matchState.abilityCandidatePool, ["fiftyFifty", "answerCheck", "shield"]);
  assert.deepEqual(engine.matchState.selectedAbilities, ["fiftyFifty", "shield"]);
  assert.equal(engine.matchState.abilitiesConfig.answerCheck.enabled, false);
  assert.equal(engine.matchState.abilitySelectionMode, "random");
  const onlineSnapshot = JSON.parse(JSON.stringify({ matchState: engine.matchState, roundState: engine.roundState }));
  assert.deepEqual(onlineSnapshot.matchState.selectedAbilities, ["fiftyFifty", "shield"], "снимок онлайн-матча переносит тот же набор, не выбирая новый");
  assert.deepEqual(onlineSnapshot.matchState.abilityInventory, engine.matchState.abilityInventory);
});
check("50/50 выделяет ровно два варианта, включая один правильный, и доступно обоим игрокам", () => {
  const engine = makeEngine();
  assert.equal(engine.useAbility(1, "fiftyFifty", 100), true);
  const selected = engine.roundState.abilities.players.p1.fiftyFiftyOptions;
  assert.equal(selected.length, 2);
  assert.ok(selected.includes(engine.roundState.question.correctIndex));
  assert.equal(engine.useAbility(1, "fiftyFifty", 101), false, "один игрок использует способность только один раз за раунд");
  assert.equal(engine.useAbility(2, "fiftyFifty", 102), true, "соперник может применить ту же способность в том же раунде");
  assert.equal(engine.roundState.abilities.priorityPlayer, "p1", "преимущество получает тот, кто применил первым");
});
check("50/50 блокируется в математических, множественных и последовательных раундах", () => {
  [
    { roundType: "math", question: { id: "m", difficulty: "hard", correctIndex: 1 } },
    { question: { id: "a", difficulty: "multiple", correctIndices: [1, 2] } },
    { question: { id: "b", difficulty: "sequence", correctSequenceIndices: [1, 2] } },
  ].forEach(opts => assert.equal(makeEngine(opts).useAbility(1, "fiftyFifty", 100), false));
});
check("проверка ответа сообщает верный/неверный вариант, не фиксируя ответ игрока", () => {
  const correct = makeEngine();
  assert.equal(correct.useAbility(1, "answerCheck", 100), true);
  assert.equal(correct.handlePlayerInput(1, 2, 200), true);
  assert.equal(correct.roundState.p1.status, "pending");
  assert.equal(correct.roundState.abilities.players.p1.feedback.isCorrect, true);
  const wrong = makeEngine();
  wrong.useAbility(1, "answerCheck", 100);
  wrong.handlePlayerInput(1, 0, 200);
  assert.equal(wrong.roundState.abilities.players.p1.feedback.isCorrect, false);
});
check("проверка последовательного ответа показывает его позицию в правильном порядке", () => {
  const engine = makeEngine({ question: { id: "seq", difficulty: "sequence", correctSequenceIndices: [2, 0, 3] } });
  engine.useAbility(1, "answerCheck", 100);
  engine.handlePlayerInput(1, 0, 200);
  assert.equal(engine.roundState.abilities.players.p1.feedback.position, 2);
  assert.match(engine.roundState.abilities.players.p1.feedback.message, /позиция 2/);
});
check("щит отменяет отрицательную дельту, сохраняет положительную и расходуется независимо от исхода", () => {
  const engine = makeEngine();
  assert.equal(engine.useAbility(1, "shield", 100), true);
  const result = { p1Delta: -1.5, p2Delta: 2, explanation: "Исход раунда." };
  engine._applyAbilityShields(result);
  assert.deepEqual([result.p1Delta, result.p2Delta, result.p1ShieldedPenalty], [0, 2, 1.5]);
  assert.equal(engine.matchState.abilityInventory.p1.shield.available, 1);
  const noPenalty = makeEngine();
  noPenalty.useAbility(1, "shield", 100);
  const positive = { p1Delta: 1, p2Delta: 0, explanation: "" };
  noPenalty._applyAbilityShields(positive);
  assert.equal(positive.p1Delta, 1);
  assert.equal(noPenalty.matchState.abilityInventory.p1.shield.available, 1);
});
check("восстановление срабатывает после заданного числа полных раундов и не превышает лимит", () => {
  const engine = makeEngine({ totalPlayedRounds: 1 });
  engine.matchState.abilityInventory.p1.fiftyFifty.cap = 2;
  engine.matchState.abilityInventory.p1.fiftyFifty.available = 2;
  engine.useAbility(1, "fiftyFifty", 100);
  const ticket = engine.matchState.abilityInventory.p1.fiftyFifty.pending[0];
  assert.equal(ticket.readyRound, 4, "два полных раунда должны пройти до восстановления");
  engine.matchState.totalPlayedRounds = 3;
  engine._processAbilityRecharges();
  assert.equal(engine.matchState.abilityInventory.p1.fiftyFifty.available, 1);
  engine.matchState.totalPlayedRounds = 4;
  engine._processAbilityRecharges();
  assert.equal(engine.matchState.abilityInventory.p1.fiftyFifty.available, 2);
  assert.equal(engine.matchState.abilityInventory.p1.fiftyFifty.pending.length, 0);
  engine.matchState.abilityInventory.p1.fiftyFifty.pending = [{ readyRound: 5 }];
  engine.matchState.totalPlayedRounds = 5;
  engine._processAbilityRecharges();
  assert.equal(engine.matchState.abilityInventory.p1.fiftyFifty.available, 2, "заряд сверх максимума не накапливается");
});
check("щит корректно обнуляет штраф, не меняя публичное объяснение", () => {
  const engine = makeEngine();
  engine.useAbility(1, "shield", 100);
  assert.equal(engine.roundState.abilities.priorityPlayer, "p1");
  const result = { p1Delta: -1, p2Delta: 0, explanation: "Обычное объяснение." };
  engine._applyAbilityShields(result);
  assert.equal(result.p1Delta, 0);
  assert.equal(result.explanation, "Обычное объяснение.", "публичный текст не сообщает, что был использован щит");
});
check("секундное преимущество меняет сравнение скорости, сохраняя исходное время реакции", () => {
  const engine = makeEngine();
  engine.matchState.matchId = "match_test";
  engine.matchState.currentRoundNumber = 1;
  engine.roundState.question = { id: "q", difficulty: "hard", categoryId: "mathematics", question: "Вопрос?", options: [0, 1, 2, 3].map(i => ({ text: "Вариант " + i })) , correctIndex: 0 };
  engine.roundState.p1 = { status: "answered", selectedIndex: 0, selectedLabel: "Вариант 0", isCorrect: true, responseTimeMs: 2000 };
  engine.roundState.p2 = { status: "answered", selectedIndex: 0, selectedLabel: "Вариант 0", isCorrect: true, responseTimeMs: 1500 };
  engine.roundState.abilities.priorityPlayer = "p1";
  engine.roundState.simultaneousThresholdMs = 10;
  engine.stats = { currentMatch: { p1: { score: 5 }, p2: { score: 5 } } };
  engine.isScoreMode = () => false;
  const entry = engine._createHistoryEntry({
    p1Delta: 2, p2Delta: 1, p1StreakBonus: 0, p2StreakBonus: 0,
    previousStreaks: { p1: 0, p2: 0 }, streaks: { p1: 0, p2: 0 },
    p1StreakBroken: false, p2StreakBroken: false, p1CompensatedPenalty: false, p2CompensatedPenalty: false,
    explanation: "", speedCompared: true
  });
  assert.equal(entry.fasterPlayer, "p1", "после бонуса 1 секунда P1 эффективное время 1 с против 1,5 с");
  assert.equal(entry.responseTimeDifferenceMs, 500);
  assert.equal(entry.p1.responseTimeMs, 2000, "реальное время реакции остаётся неизменным");
});
check("интерфейс, управление и онлайн-снимки подключены к механике и приватности", () => {
  const fs = require("node:fs");
  const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
  const app = fs.readFileSync(path.join(root, "js/app.js"), "utf8");
  const controls = fs.readFileSync(path.join(root, "js/controls.js"), "utf8");
  const css = fs.readFileSync(path.join(root, "css/style.css"), "utf8");
  assert.match(html, /data-ability-enabled="fiftyFifty"/);
  assert.match(html, /data-ability-enabled="answerCheck"/);
  assert.match(html, /data-ability-enabled="shield"/);
  assert.match(html, /data-network-privacy="hideAbilityUsage"/);
  assert.match(html, /data-network-privacy="hideAbilityCount"/);
  assert.match(html, /data-network-privacy="hideRiskChoices"/);
  assert.match(html, /data-network-privacy="hideTopicSelections"/);
  assert.doesNotMatch(html, /data-ability-privacy=/);
  assert.match(app, /sanitizeAbilitiesForViewer/);
  assert.match(app, /roundState: safeNetworkClone\(roundState\)/);
  assert.match(app, /matchState: safeNetworkClone\(game\.matchState\)[\s\S]*?roundState: safeNetworkClone\(game\.roundState\)[\s\S]*?sanitizeAbilitiesForViewer\(snapshot, network\.remoteSide\)/,
    "хост отправляет выбранную комбинацию способностей и состояние раунда одним авторитетным снимком");
  const guestSyncStart = app.indexOf("function syncGuestGameState(");
  const guestSyncEnd = app.indexOf("function renderGuestPlayerUpdates", guestSyncStart);
  const guestSync = app.slice(guestSyncStart, guestSyncEnd);
  assert.match(guestSync, /game\.matchState = safeNetworkClone\(snapshot\.matchState\)/);
  assert.match(guestSync, /game\.roundState = safeNetworkClone\(snapshot\.roundState\)/);
  assert.doesNotMatch(guestSync, /_initializeAbilityInventory|startMatch\(/,
    "гость принимает уже выбранные способности и не генерирует комбинацию повторно");
  assert.match(app, /visibleRoundState = abilitySnapshot\.roundState/);
  assert.match(app, /!hiddenUsage && Boolean\(playerState\.shieldActive\)/);
  assert.match(app, /network\.sendCommand\("ABILITY"/);
  assert.match(app, /data-ability-player/);
  assert.match(controls, /onAbilityUse/);
  assert.match(css, /ability-fifty-p1/);
  assert.match(css, /ability-check-p1-correct/);
  assert.match(css, /ability-shield-active/);
});

console.log("Вопросимус — проверки способностей");
console.log(JSON.stringify({ passed: true, totalChecks: checks.length, checks }, null, 2));
