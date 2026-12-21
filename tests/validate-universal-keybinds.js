/* Полная проверка назначения клавиш для всех игровых действий. */
"use strict";
const assert = require("node:assert/strict");
global.window = global;
global.localStorage = { getItem() { return null; }, setItem() {}, removeItem() {} };
global.document = { documentElement: { setAttribute() {} }, body: { classList: { add() {}, remove() {} } } };
global.addEventListener = function () {};
require("../js/settings.js");
require("../js/controls.js");

const defaults = JSON.parse(JSON.stringify(GeoSettings.DEFAULT_KEYBINDS));
function listCodes(binds) {
  const out = [];
  ["p1", "p2"].forEach(player => {
    out.push(...binds[player]);
    out.push(binds.skip[player]);
    out.push(...Object.values(binds.abilities[player]));
    Object.values(binds.mechanics[player]).forEach(value => Array.isArray(value) ? out.push(...value) : out.push(value));
  });
  out.push(binds.global.pause, binds.global.resume);
  return out;
}
function assertUnique(binds) {
  const codes = listCodes(binds);
  assert.equal(new Set(codes).size, codes.length, "ни одна клавиша не должна управлять несколькими действиями");
}

// Набор по умолчанию также обязан быть взаимно-однозначным.
assertUnique(defaults);

// Последовательно переназначаем абсолютно каждую клавишу, используя только что освобождённый код.
const fakeSettings = { state: { keybinds: defaults }, saveToStorage() {} };
const manager = new GeoControls.ControlsManager(fakeSettings);
const targets = [];
["p1", "p2"].forEach(player => {
  for (let i = 0; i < 4; i++) targets.push({ player, index: i, action: "answer" });
  targets.push({ player, index: null, action: "skip" });
  ["fiftyFifty", "answerCheck", "shield"].forEach(name => targets.push({ player, index: name, action: "ability" }));
  const mechanics = defaults.mechanics[player];
  Object.keys(mechanics).forEach(name => {
    const value = mechanics[name];
    if (Array.isArray(value)) value.forEach((_, index) => targets.push({ player, index: name + "." + index, action: "mechanic" }));
    else targets.push({ player, index: name, action: "mechanic" });
  });
});
let spare = "F13";
targets.forEach(target => {
  const binds = fakeSettings.state.keybinds;
  const old = target.action === "answer" ? binds[target.player][target.index]
    : target.action === "skip" ? binds.skip[target.player]
    : target.action === "ability" ? binds.abilities[target.player][target.index]
    : target.action === "global" ? binds.global[target.index]
    : target.index.indexOf("mathDigits.") === 0 ? binds.mechanics[target.player].mathDigits[Number(target.index.split(".")[1])]
    : binds.mechanics[target.player][target.index];
  const result = manager.validateAndAssignKey(target.player, target.index, spare, target.action);
  assert.equal(result.ok, true, "не удалось переназначить " + target.player + "/" + target.action + "/" + target.index + ": " + result.reason);
  spare = old;
  assertUnique(binds);
});
// Общие системные действия переназначаются отдельно: старые коды из профилей
// игроков и соло не должны автоматически становиться глобальными клавишами.
assert.equal(manager.validateAndAssignKey("global", "pause", "F14", "global").ok, true);
assert.equal(manager.validateAndAssignKey("global", "resume", "F15", "global").ok, true);
assertUnique(fakeSettings.state.keybinds);

// Конфликт должен обнаруживаться между разными игроками и разными механиками.
const conflict = manager.validateAndAssignKey("p2", "topicUp", fakeSettings.state.keybinds.p1[0], "mechanic");
assert.equal(conflict.ok, false);

// Посимвольное удаление: отдельный Backspace для каждого офлайн-профиля.
assert.equal(GeoSettings.DEFAULT_KEYBINDS.mechanics.p1.mathBackspace, "Backquote");
assert.equal(GeoSettings.DEFAULT_KEYBINDS.mechanics.p2.mathBackspace, "Backspace");
assert.equal(GeoSettings.DEFAULT_KEYBINDS.mechanics.solo.mathBackspace, "Backspace");
assert.equal(GeoControls.formatKeyCodeLabel("Backquote"), "Ё / ~");
assert.equal(GeoControls.formatKeyCodeLabel("Backspace"), "Backspace");
// Сетевой биндинг изолирован от офлайн-профилей: на обоих устройствах Backspace общий.
assert.equal(manager.validateAndAssignKey("network", "mathBackspace", "KeyR", "network").ok, true);
assert.equal(manager.validateAndAssignKey("network", "mathBackspace", "Backspace", "network").ok, true,
  "сетевой Backspace разрешён, даже если он назначен Правому игроку и профилю соло офлайн-режима");
assert.equal(fakeSettings.state.keybinds.network.mathBackspace, "Backspace");
assert.equal(manager.validateAndAssignKey("network", "mathBackspace", "KeyJ", "network").ok, true);
assert.equal(manager.validateAndAssignKey("network", "mathBackspace", "KeyJ", "network").ok, true,
  "повторное назначение собственной клавиши остаётся допустимым");

// Нормализация старого профиля сохраняет старые answer/skip keys и дополняет новые механики.
const migrated = GeoSettings.normalizeKeybinds({ p1: ["KeyA", "KeyS", "KeyD", "KeyF"], p2: ["KeyJ", "KeyK", "KeyL", "KeyI"], skip: { p1: "KeyG", p2: "KeyO" } });
assert.deepEqual(migrated.p1, ["KeyA", "KeyS", "KeyD", "KeyF"]);
assert.ok(migrated.mechanics.p1.mathDigits.length === 10);
assertUnique(migrated);

// Контроллеры действительно вызывают все группы действий по назначенным клавишам.
const runtime = new GeoControls.ControlsManager({ state: { keybinds: JSON.parse(JSON.stringify(GeoSettings.DEFAULT_KEYBINDS)) }, saveToStorage() {} });
const calls = [];
const send = code => {
  let prevented = false;
  runtime._handleKeyDown({ code, repeat: false, preventDefault() { prevented = true; }, stopPropagation() {} });
  return prevented;
};
runtime.onTopicSelectionMove = (p, d) => calls.push(["topicMove", p, d]);
runtime.onTopicSelectionConfirm = p => calls.push(["topicConfirm", p]);
runtime.setTopicSelectionActive(true, 1);
assert.equal(send("KeyW"), true); assert.equal(send("Space"), true);
runtime.onSecretAssignmentMove = (p, d) => calls.push(["secretMove", p, d]);
runtime.onSecretAssignmentConfirm = p => calls.push(["secretConfirm", p]);
runtime.setSecretAssignmentActive(true, 1);
assert.equal(send("KeyQ"), true); assert.equal(send("Enter"), true);
runtime.onHiddenPredictionMove = (p, d) => calls.push(["predictionMove", p, d]);
runtime.onHiddenPredictionConfirm = p => calls.push(["predictionConfirm", p]);
runtime.setHiddenPredictionActive(true, 1);
assert.equal(send("KeyT"), true); assert.equal(send("NumpadEnter"), true);
runtime.onPlayerConfidenceChoice = (p, choice) => calls.push(["risk", p, choice]);
runtime.setConfidenceSelectionActive(true, 1);
assert.equal(send("KeyZ"), true); assert.equal(send("KeyX"), true);
runtime.setConfidenceSelectionActive(false);
runtime.multipleChoiceMode = true; runtime.isRoundInputActive = true;
runtime.onPlayerMultipleSubmit = p => calls.push(["multiSubmit", p]);
runtime.onPlayerMultipleNone = p => calls.push(["multiNone", p]);
assert.equal(send("KeyC"), true); assert.equal(send("KeyV"), true);
runtime.multipleChoiceMode = false; runtime.mathInputMode = true;
runtime.onPlayerMathDigit = (p, d) => calls.push(["digit", p, d]);
runtime.onPlayerMathConfirm = p => calls.push(["mathConfirm", p]);
runtime.onPlayerMathClear = p => calls.push(["mathClear", p]);
assert.equal(send("Digit7"), true); assert.equal(send("KeyB"), true); assert.equal(send("KeyN"), true);
const backspaceCalls = [];
runtime.onPlayerMathBackspace = player => backspaceCalls.push(player);
assert.equal(send("Backquote"), true, "Ё / тильда стирает один символ у Левого игрока");
assert.equal(send("Backspace"), true, "Backspace стирает один символ у Правого игрока");
assert.deepEqual(backspaceCalls, [1, 2]);
runtime.mathInputMode = false;
runtime.onPauseRequest = () => calls.push(["pause"]); runtime.onResumeRequest = () => calls.push(["resume"]);
assert.equal(send("F9"), true); assert.equal(send("F10"), true);
assert.ok(calls.some(item => item[0] === "topicMove"));
assert.ok(calls.some(item => item[0] === "secretConfirm"));
assert.ok(calls.some(item => item[0] === "predictionConfirm"));
assert.ok(calls.some(item => item[0] === "risk"));
assert.ok(calls.some(item => item[0] === "multiSubmit"));
assert.ok(calls.some(item => item[0] === "digit"));
assert.ok(calls.some(item => item[0] === "mathConfirm"));
assert.ok(calls.some(item => item[0] === "pause"));

// Соло имеет собственную область назначения: её можно переназначать
// независимо от дуо, а второй набор клавиш не участвует в одиночном матче.
assert.deepEqual(GeoSettings.normalizeKeybinds({}).solo, GeoSettings.DEFAULT_KEYBINDS.solo);
assert.equal(manager.validateAndAssignKey("solo", 0, "KeyJ", "answer").ok, true,
  "соло-профиль может использовать клавишу, назначенную Правому игроку в дуо");
const soloSettings = { state: { keybinds: JSON.parse(JSON.stringify(GeoSettings.DEFAULT_KEYBINDS)) }, saveToStorage() {} };
const soloRuntime = new GeoControls.ControlsManager(soloSettings);
soloRuntime.setSoloMode(true);
soloRuntime.setRoundInputActive(true);
const soloCalls = [];
soloRuntime.onPlayerAnswer = (player, option) => soloCalls.push([player, option]);
const soloSend = code => {
  let prevented = false;
  soloRuntime._handleKeyDown({ code, repeat: false, preventDefault() { prevented = true; }, stopPropagation() {} });
  return prevented;
};
assert.equal(soloSend("KeyA"), true);
assert.equal(soloSend("KeyJ"), false, "клавиши второго дуо-профиля игнорируются в соло");
assert.deepEqual(soloCalls, [[1, 0]]);
soloSettings.state.keybinds.mechanics.solo.topicUp = "KeyG";
soloRuntime.setTopicSelectionActive(true, 1);
soloRuntime.onTopicSelectionMove = (player, delta) => soloCalls.push(["topic", player, delta]);
assert.equal(soloSend("KeyG"), true, "выбор области использует отдельный соло-профиль");
assert.deepEqual(soloCalls[1], ["topic", 1, -1]);
soloRuntime.setTopicSelectionActive(false);
soloRuntime.mathInputMode = true;
soloRuntime.setRoundInputActive(true);
soloRuntime.onPlayerMathBackspace = player => soloCalls.push(["mathBackspace", player]);
assert.equal(soloSend("Backspace"), true, "в соло Backspace удаляет последний символ");
assert.deepEqual(soloCalls[2], ["mathBackspace", 1]);

// В сети общий Backspace управляет только локальным игроком данного устройства.
const networkRuntime = new GeoControls.ControlsManager({ state: { keybinds: JSON.parse(JSON.stringify(GeoSettings.DEFAULT_KEYBINDS)) }, saveToStorage() {} });
networkRuntime.setRoundInputActive(true);
networkRuntime.mathInputMode = true;
networkRuntime.setNetworkLocalSide(1);
const networkCalls = [];
networkRuntime.onPlayerMathBackspace = player => networkCalls.push(player);
const networkSend = code => {
  let prevented = false;
  networkRuntime._handleKeyDown({ code, repeat: false, preventDefault() { prevented = true; }, stopPropagation() {} });
  return prevented;
};
assert.equal(networkSend("Backspace"), true);
assert.equal(networkSend("Backquote"), false, "в сети локальная клавиша Ё не подменяет общий Backspace");
assert.deepEqual(networkCalls, [1]);
networkRuntime.setNetworkLocalSide(2);
assert.equal(networkSend("Backspace"), true);
assert.deepEqual(networkCalls, [1, 2]);
console.log("Universal keyboard bindings: duo, solo and network math deletion are isolated, remappable and dispatchable");
