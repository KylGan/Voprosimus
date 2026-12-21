/* Статические и функциональные проверки защитных исправлений.
 * Запуск: node tests/validate-hardening.js
 */
"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const root = path.resolve(__dirname, "..");
const read = relative => fs.readFileSync(path.join(root, relative), "utf8");

global.window = global;
require(path.join(root, "js/settings.js"));
const settings = read("js/settings.js");
const app = read("js/app.js");
const html = read("index.html");
const bat = read("start-game-windows.bat");
const data = read("js/data.js");
const checks = [];
function check(name, fn) { fn(); checks.push(name); }

check("повреждённая HTML-строка в сохранённом биндинге отклоняется", () => {
  const hostile = {
    p1: ['<img src=x onerror=alert(1)>', "KeyS", "KeyD", "KeyF"],
    p2: ["KeyJ", "KeyK", "KeyL", "KeyI"],
    skip: { p1: "<svg/onload=alert(1)>", p2: "KeyO" }
  };
  const safe = GeoSettings.normalizeKeybinds(hostile);
  assert.equal(safe.p1[0], "KeyA");
  assert.equal(safe.skip.p1, "KeyG");
  assert.equal(safe.p1[1], "KeyS");
  assert.equal(safe.p1.length, 4);
  const extendedKeyboard = GeoSettings.normalizeKeybinds({ p1: ["F13", "KeyS", "KeyD", "KeyF"] });
  assert.equal(extendedKeyboard.p1[0], "F13", "валидный ранее назначенный расширенный код не должен сбрасываться");
});

check("рендер подписей клавиш использует textContent, а не интерполяцию в HTML", () => {
  assert.match(app, /keycap\.textContent\s*=\s*keyLabel/);
  assert.match(app, /container\.textContent\s*=\s*""/);
  assert.doesNotMatch(app, /keycap[^\n]*innerHTML|row\.innerHTML\s*=\s*[\s\S]{0,260}formatKeyCodeLabel/);
  assert.match(settings, /isSafeStoredKeyCode/);
});

check("оба диалога имеют доступные названия и описания", () => {
  assert.match(html, /id="modal-remap"[^>]*aria-labelledby="modal-remap-title"[^>]*aria-describedby="modal-remap-desc"/);
  assert.match(html, /id="modal-pause"[^>]*aria-labelledby="modal-pause-title"[^>]*aria-describedby="modal-pause-desc"/);
  assert.match(html, /id="modal-remap-error" role="status" aria-live="polite"/);
});

check("приложение управляет фокусом и удерживает Tab-навигацию внутри диалога", () => {
  assert.match(app, /function openAccessibleModal\(/);
  assert.match(app, /function closeAccessibleModal\(/);
  assert.match(app, /event\.key !== "Tab"/);
  assert.match(app, /event\.stopPropagation\(\)/);
  assert.match(app, /document\.addEventListener\("visibilitychange", focusVisibleModal\)/);
});

check("Windows-лаунчер запускает проверку готовности до HTTP-сервера и не открывает вкладку преждевременно", () => {
  const launchers = ["start-game-windows.bat"];
  for (const name of launchers) {
    const source = read(name);
    const watcherStart = source.indexOf("tools\\open_game_after_server.py");
    const serverStart = source.indexOf("-m http.server %PORT% --bind %HOST%");
    assert.ok(watcherStart >= 0, `${name}: отсутствует watcher готовности`);
    assert.ok(serverStart > watcherStart, `${name}: watcher должен запускаться перед HTTP-сервером`);
    assert.doesNotMatch(source, /start\s+""\s+"http:\/\/%HOST%:%PORT%\/index\.html"/i,
      `${name}: прямое открытие URL создаёт race condition`);
    assert.match(source, /netstat -ano -p tcp/);
    assert.match(source, /:PORTS_BUSY/);
  }
  const watcher = read("tools/open_game_after_server.py");
  assert.ok(watcher.indexOf("socket.create_connection") < watcher.indexOf("webbrowser.open"),
    "браузер открывается только после успешного TCP-соединения");
  assert.match(watcher, /time\.monotonic\(\) \+ 20\.0/);
});

check("резервный адрес не открывается при занятых обоих портах", () => {
  assert.match(bat, /if not errorlevel 1 goto PORTS_BUSY/);
  assert.match(bat, /The browser tab was not opened\./);
});

check("в базе геоданных больше нет ведущего пробела в названии Алжира", () => {
  assert.match(data, /capitalEnglish:\s*"Algiers"/);
  assert.doesNotMatch(data, /capitalEnglish:\s*"\s+Algiers"/);
});

console.log(`Проверки защитных исправлений: ${checks.length}/${checks.length} пройдено.`);
