/* Regression checks for issues found in the full project audit. */
"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const root = path.resolve(__dirname, "..");
const app = fs.readFileSync(path.join(root, "js/app.js"), "utf8");
const network = fs.readFileSync(path.join(root, "js/network.js"), "utf8");
const css = fs.readFileSync(path.join(root, "css/style.css"), "utf8");
const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
const i18n = fs.readFileSync(path.join(root, "js/i18n.js"), "utf8");
const checks = [];
function check(name, fn) { fn(); checks.push(name); }

check("звуки множественного ответа отправляются гостю только при локальном действии хоста", () => {
  const block = app.match(/onMultipleSelectionChanged: function \(playerNum, selectedIndices\) \{([\s\S]*?)\n        \},/);
  assert.ok(block);
  assert.match(block[1], /network\.localSide === playerNum/);
  assert.doesNotMatch(block[1], /network\.localSide !== playerNum/);
});
check("звуки последовательности используют то же правило локальной стороны", () => {
  const block = app.match(/onSequenceSelectionChanged: function \(playerNum, selectedIndices, playerRecord\) \{([\s\S]*?)\n        \},/);
  assert.ok(block);
  assert.match(block[1], /network\.localSide === playerNum/);
  assert.doesNotMatch(block[1], /network\.localSide !== playerNum/);
});
check("обычные сетевые снимки передают только новую запись истории", () => {
  assert.match(app, /eventName === "ROUND_SUMMARY" \? roundHistory\.slice\(-1\) : \[\]/);
  assert.match(app, /eventName === "RESYNC" \? roundHistory/);
  assert.match(app, /const existingHistory = stats\.currentMatch/);
  assert.match(app, /incomingHistory/);
  assert.match(app, /const previousMatchId = game\.matchState && game\.matchState\.matchId/);
  assert.match(app, /eventName !== "RESYNC" && !isNewMatch/);
});
check("снимок содержит таймер и состояние паузы для восстановления", () => {
  assert.match(app, /timerState:\s*\{/);
  assert.match(app, /remainingMs:[\s\S]{0,150}game\.timer\.getRemainingMs\(\)/);
  assert.match(app, /payload\.event === "RESYNC"/);
  assert.match(app, /broadcastNetworkSnapshot\("RESYNC"\)/);
  assert.match(app, /lastNetworkFinishPayload/);
  assert.match(app, /Number\.isFinite\(Number\(timerState\.remainingMs\)\)/);
});
check("крупные сетевые сообщения поддерживают ограниченную фрагментацию", () => {
  assert.match(network, /MAX_MESSAGE_LENGTH = 16 \* 1024 \* 1024/);
  assert.match(network, /CHUNK_DATA_LENGTH = 12 \* 1024/);
  assert.match(network, /type: "__CHUNK__"/);
  assert.match(network, /_receiveChunk\(message\.payload\)/);
  assert.match(network, /Передача большого сетевого сообщения не завершилась вовремя/);
});
check("TURN можно настроить без зашитых в архив постоянных credentials", () => {
  assert.match(network, /global\.VOPROSIMUS_TURN_SERVERS/);
  assert.match(network, /function getIceServers\(\)/);
  assert.match(network, /typeof server\.credential !== "string"/);
  assert.match(network, /iceServers: getIceServers\(\)/);
});
check("описание игры показывает фактическое количество вопросов", () => {
  assert.match(html, /2 780 вопросов и заданий/);
  assert.doesNotMatch(html, /2 980 вопросов и заданий/);
  assert.match(i18n, /2,780 questions and challenges/);
  assert.doesNotMatch(i18n, /2,980 questions and challenges/);
});
check("новые сетевые статусы локализованы", () => {
  [
    "Связь восстановлена. Состояние матча синхронизировано.",
    "Связь восстановлена. Актуальное состояние матча отправлено второму игроку.",
    "Связь восстановлена. Результат завершённого матча отправлен второму игроку."
  ].forEach((label) => assert.ok(i18n.includes(label), "Нет перевода строки: " + label));
});
check("контраст вторичного текста на фоновом слое карточек соответствует WCAG AA", () => {
  const blocks = [];
  const rootMatch = css.match(/:root,\s*\[data-theme="dark-knowledge"\]\s*\{([\s\S]*?)\n\}/);
  assert.ok(rootMatch, "не найдена базовая тема");
  blocks.push(["dark-knowledge", rootMatch[1]]);
  for (const match of css.matchAll(/\[data-theme="([^"]+)"\]\s*\{([\s\S]*?)\n\}/g)) {
    if (match[1] !== "dark-knowledge") blocks.push([match[1], match[2]]);
  }
  function hex(value) {
    const raw = value.trim().replace(/^#/, "");
    if (!/^[0-9a-f]{6}$/i.test(raw)) throw new Error("ожидался HEX-цвет: " + value);
    return [0, 2, 4].map((index) => parseInt(raw.slice(index, index + 2), 16) / 255);
  }
  function luminance(rgb) {
    const linear = rgb.map((value) => value <= 0.04045 ? value / 12.92 : Math.pow((value + 0.055) / 1.055, 2.4));
    return linear[0] * 0.2126 + linear[1] * 0.7152 + linear[2] * 0.0722;
  }
  for (const [theme, block] of blocks) {
    const muted = block.match(/--text-muted\s*:\s*(#[0-9a-f]{6})/i);
    const surface = block.match(/--bg-surface\s*:\s*(#[0-9a-f]{6})/i);
    // Повторные селекторы ниже могут задавать только color-scheme; они наследуют токены темы.
    if (!muted && !surface) continue;
    assert.ok(muted && surface, "в теме " + theme + " задан только один из двух токенов");
    const values = [luminance(hex(muted[1])), luminance(hex(surface[1]))].sort((a, b) => b - a);
    const ratio = (values[0] + 0.05) / (values[1] + 0.05);
    assert.ok(ratio >= 4.5, theme + " имеет контраст " + ratio.toFixed(2) + ":1");
  }
});

console.log("Исправления аудита: " + checks.length + "/" + checks.length + " регрессионных проверок пройдено.");
