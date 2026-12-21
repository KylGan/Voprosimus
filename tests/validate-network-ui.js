/* Static integration checks for the added network UI and local-per-player controls. */
"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const root = path.join(__dirname, "..");
const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
const css = fs.readFileSync(path.join(root, "css/style.css"), "utf8");
const app = fs.readFileSync(path.join(root, "js/app.js"), "utf8");
const network = fs.readFileSync(path.join(root, "js/network.js"), "utf8");

function check(condition, message) {
  assert.ok(condition, message);
}

const menuStart = html.indexOf('<section id="screen-menu"');
const menuEnd = html.indexOf("</section>", menuStart);
const menu = html.slice(menuStart, menuEnd);
const onlineIndex = menu.indexOf(">Играть онлайн</button>");
const firstActionIndex = menu.indexOf('<button type="button" id="btn-open-network"');
check(onlineIndex >= 0 && firstActionIndex >= 0 && firstActionIndex < menu.indexOf('data-game-mode="duo"'), "кнопка онлайн-режима находится первой в главном меню");
check(/id="btn-open-network"[^>]*class="btn btn-primary btn-lg menu-action-button"/.test(menu),
  "кнопка онлайн-режима использует тот же визуальный класс, что и «Играть»");
check(/\.menu-buttons\s*>\s*\[data-nav-screen="screen-setup"\][\s\S]*?#btn-open-network\s*\{[\s\S]*?grid-column:\s*1\s*\/\s*-1/s.test(css),
  "кнопка сети размещается полной шириной в отдельной строке");

check(/\[\[?"Играть онлайн"?[, ]+"Play Online"\]?\]/.test(fs.readFileSync(path.join(root, "js/i18n.js"), "utf8")) || /\["Играть онлайн", "Play Online"\]/.test(fs.readFileSync(path.join(root, "js/i18n.js"), "utf8")), "кнопка локализована на русском и английском");
check(/id="screen-network"/.test(html), "экран сетевого подключения присутствует");
check(/id="network-offer-input"/.test(html), "есть поле ввода приглашения");
check(/id="btn-network-join"/.test(html), "есть действие подключения к другу");
check(/id="btn-network-create"/.test(html), "есть действие создания комнаты");
check(/id="network-answer-output"/.test(html), "есть поле для ответа подключающегося");
check(/id="network-host-offer"/.test(html) && /id="network-host-answer"/.test(html),
  "экран настроек хоста содержит поля приглашения и ответа");
check(/name="network-host-side" value="1"/.test(html) && /name="network-host-side" value="2"/.test(html),
  "создатель может выбрать обе стороны");
check(/guestSide:\s*this\.remoteSide/.test(network) && /this\.remoteSide\s*=\s*value === 1 \? 2 : 1/.test(network),
  "второму игроку назначается противоположная сторона");

check(/data-local-player="1"[^;]*\.p2-key/s.test(css) &&
      /data-local-player="2"[^;]*\.p1-key/s.test(css),
  "чужие клавиши ответов скрываются на обоих клиентах");
check(/\.skip-action-player\.p2/.test(css) && /\.skip-action-player\.p1/.test(css),
  "кнопка отказа соперника скрывается");
check(/network\.send\("SFX"/.test(app), "звуковые события хоста передаются второму клиенту");
check(!/network\.send\([^)]*(theme|volume|musicVolume|effectsVolume)/i.test(app),
  "тема и громкость не заменяются удалёнными настройками");
check(/delete transmittedQuestion\.correctIndex/.test(app) &&
      /mayRevealAnswer\s*=\s*eventName === "ROUND_REVEAL" \|\| eventName === "ROUND_SUMMARY"/.test(app),
  "ключ правильного ответа скрыт до раскрытия");

check(/stun:stun\.l\.google\.com:19302/.test(network), "используется STUN для обнаружения сетевых адресов");
check(!/turns?:[a-z0-9]/i.test(network), "постоянный TURN endpoint и credentials не зашиты в проект");
check(/global\.VOPROSIMUS_TURN_SERVERS/.test(network), "можно подключить TURN через конфигурацию окружения");
check(/createDataChannel/.test(network) && /RTCDataChannel|DataChannel/.test(network),
  "игровой канал создаётся через WebRTC DataChannel");
check(/getTimeoutGraceMs/.test(network) && /isClockSynchronized/.test(network),
  "реализованы сетевое окно доставки пакетов и проверка синхронизации часов");


check(/data-network-privacy="hideAbilityUsage"/.test(html) &&
      /data-network-privacy="hideAbilityCount"/.test(html) &&
      /data-network-privacy="hideRiskChoices"/.test(html) &&
      /data-network-privacy="hideTopicSelections"/.test(html) &&
      /body:not\(\.network-mode\) \.network-only-setting/.test(css) &&
      !/data-ability-privacy=/.test(html) &&
      /privacy\.hideAbilityUsage/.test(app) && /privacy\.hideAbilityCount/.test(app) &&
      /privacy\.hideRiskChoices/.test(app) && /privacy\.hideTopicSelections/.test(app),
  "онлайн-приватность общая для двух сторон и разделена по использованию/количеству способностей");
check(/clone\.phase === "risk-selection"[\s\S]*?sanitizeRiskChoicesForViewer/.test(app) &&
      /clone\.phase === "topic-selection"[\s\S]*?sanitizeTopicSelectionForViewer/.test(app) &&
      /selection\.selectedCategoryId = null/.test(app) && /selection\.selectedDifficulty = null/.test(app) &&
      /selection\.cursorIndex = -1/.test(app) &&
      /snapshot\.roundState\.phase === "risk-selection"/.test(app) &&
      /snapshot\.roundState\.phase === "topic-selection"/.test(app),
  "выборы риска и категории фильтруются в активной фазе для снимка и локального интерфейса");
check(/if \(privacy\.hideAbilityCount[\s\S]*?hiddenCount: true/.test(app) &&
      /if \(privacy\.hideAbilityUsage[\s\S]*?hiddenUsage: true/.test(app) &&
      /snapshot\.extra\.evalResult/.test(app),
  "использование способностей и их количество фильтруются раздельно и симметрично");
check(/data-settings-preset="online-custom"/.test(html) &&
      /ONLINE_SETTINGS_STORAGE_KEY = "voprosimus_online_settings_v1"/.test(app) &&
      /if \(nextNetworkMode\) enterOnlineSettingsProfile\(\)/.test(app) &&
      /networkMode = nextNetworkMode;[\s\S]*?if \(nextNetworkMode\) enterOnlineSettingsProfile\(\)[\s\S]*?else leaveOnlineSettingsProfile\(\)/.test(app),
  "онлайн-кастом использует отдельный локальный ключ и отдельную кнопку");
console.log("Онлайн-интерфейс и локальные настройки игроков: расширенные проверки пройдены.");
