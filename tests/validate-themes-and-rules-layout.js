/*
 * Проверки реестра цветовых тем и плотной раскладки карточек правил.
 * Запуск: node tests/validate-themes-and-rules-layout.js
 */
"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const root = path.resolve(__dirname, "..");
const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
const css = fs.readFileSync(path.join(root, "css/style.css"), "utf8");
const settings = fs.readFileSync(path.join(root, "js/settings.js"), "utf8");
const checks = [];
function check(name, fn) { fn(); checks.push(name); }
const storage = new Map();
global.window = global;
global.localStorage = {
  getItem(key) { return storage.has(key) ? storage.get(key) : null; },
  setItem(key, value) { storage.set(key, String(value)); },
  removeItem(key) { storage.delete(key); }
};
global.document = {
  documentElement: { setAttribute(name, value) { this[name] = value; } },
  body: { classList: { add() {}, remove() {} } }
};
require(path.join(root, "js/settings.js"));
const themes = [
  "dark-knowledge", "light-minimal", "deep-space", "emerald-library", "crimson-arena",
  "amber-vintage", "arctic-cyan", "royal-violet", "graphite", "sunset-neon"
];

check("в интерфейсе настроек представлены ровно десять разных тем", () => {
  const ids = Array.from(html.matchAll(/data-theme-choice="([^"]+)"/g), match => match[1]);
  assert.equal(ids.length, 10);
  assert.deepEqual(ids, themes);
});
check("каждая тема имеет собственный CSS-блок", () => {
  themes.forEach(theme => assert.ok(css.includes(`[data-theme="${theme}"]`), `Не найдены CSS-переменные темы ${theme}`));
});
check("каждая тема включена в список поддерживаемых сохранённых настроек", () => {
  const themeList = settings.match(/const supportedThemes = \[([\s\S]*?)\];/);
  assert.ok(themeList, "Не найден список поддерживаемых тем в менеджере настроек");
  themes.forEach(theme => assert.ok(themeList[1].includes(`"${theme}"`), `Тема ${theme} не поддерживается хранилищем`));
});
check("все десять тем применяются и восстанавливаются после перезапуска настроек", () => {
  themes.forEach(theme => {
    storage.clear();
    const manager = new GeoSettings.SettingsManager();
    manager.update({ theme });
    assert.equal(global.document.documentElement["data-theme"], theme);
    const restored = new GeoSettings.SettingsManager();
    assert.equal(restored.state.theme, theme);
  });
});
check("сетка правил не задаёт промежутки между карточками", () => {
  const block = css.match(/\.rules-grid-comprehensive\s*\{([^}]*)\}/g) || [];
  assert.ok(block.some(rule => /gap\s*:\s*0\s*;/.test(rule)), "У comprehensive-сетки должен быть gap: 0");
});
check("карточки правил соприкасаются общей границей без радиусов и внешних промежутков", () => {
  const card = css.match(/\.rules-grid-comprehensive \.rules-card\s*\{([^}]*)\}/);
  assert.ok(card, "Не найден стиль карточек правил");
  assert.match(card[1], /border\s*:\s*0\s*;/);
  assert.match(card[1], /border-right\s*:\s*1px/);
  assert.match(card[1], /border-bottom\s*:\s*1px/);
  assert.match(card[1], /border-radius\s*:\s*0/);
});
check("раздел правил описывает процентную частоту отказа и новый шанс каждого раунда", () => {
  assert.ok(html.includes("перед каждой подходящей проверкой выбирается новый шанс из установленного диапазона"));
  assert.ok(html.includes("0–100%"));
  assert.ok(html.includes("которое учитывает обычные и контрольные раунды"));
});
check("правила соответствуют настраиваемому времени выбора уверенности", () => {
  assert.ok(html.includes("Время прогноза задаётся фиксированным значением либо случайным целым числом из выбранного диапазона от 1 до 180 секунд."));
});
console.log(`Проверки тем и раскладки правил: ${checks.length}/${checks.length} пройдено.`);
