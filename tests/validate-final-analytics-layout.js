/* Регрессия геометрии, порядка и отсутствия повторов в итоговой аналитике. */
"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const root = path.resolve(__dirname, "..");
const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
const css = fs.readFileSync(path.join(root, "css/style.css"), "utf8");
const app = fs.readFileSync(path.join(root, "js/app.js"), "utf8");

const start = html.indexOf('<section class="match-analytics"');
const end = html.indexOf('</section>', html.indexOf('id="analytics-round-history"', start));
assert.ok(start >= 0 && end > start, "основной блок аналитики должен существовать");
const analytics = html.slice(start, end);
const orderedIds = [
  'id="analytics-overview"',
  'analytics-chart-title',
  'analytics-category-title',
  'analytics-difficulty-title',
  'analytics-math-title',
  'analytics-special-title',
  'analytics-skip-title',
  'analytics-risk-title',
  'analytics-speed-title',
  'analytics-streak-title',
  'analytics-history-title'
];
let previous = -1;
orderedIds.forEach(id => {
  const position = analytics.indexOf(id);
  assert.ok(position > previous, "разделы аналитики расположены в логическом порядке: " + id);
  previous = position;
});
assert.equal((html.match(/id="analytics-overview"/g) || []).length, 1, "обзор игроков должен быть единственным");
assert.equal((html.match(/id="analytics-round-history"/g) || []).length, 1, "история раундов не должна дублироваться");
assert.ok(!html.includes('final-comparison-tbody'), "старая дублирующая таблица сравнения удалена");
assert.ok(!html.includes('final-special-summary'), "старый повторный блок специальной статистики удалён");
assert.match(app, /function renderFinalScreen[\s\S]*?renderMatchAnalytics\(analytics, matchRecord\.roundHistory \|\| \[\]\)/);
assert.match(app, /function renderMatchAnalytics\(analytics, history\)/);
assert.doesNotMatch(app, /function renderFinalComparisonRows\(/);
assert.doesNotMatch(app, /function renderComparisonRows\(/);
assert.match(app, /dom\.analyticsSpecialSection\.hidden = !hasSpecial/);
assert.doesNotMatch(app, /Успешные \/ неудачные уверенные решения/);
assert.match(app, /Бонусы \/ дополнительные потери \/ чистый эффект/);
const overviewRenderer = app.match(/function makeAnalyticsPlayerPanel\([\s\S]*?\n    function appendAnalyticsTableRow/);
assert.ok(overviewRenderer, "рендерер обзорных карточек должен существовать");
assert.doesNotMatch(overviewRenderer[0], /\["Отказы"/);
assert.doesNotMatch(overviewRenderer[0], /\["Тайм-ауты"/);
assert.match(css, /#screen-final \.analytics-player-panel\s*\{[^}]*padding:[^}]*border:[^}]*border-radius:[^}]*background:/s);
assert.match(css, /#screen-final \.analytics-section\s*\{[^}]*padding:[^}]*border:[^}]*border-radius:[^}]*background:/s);
assert.match(css, /#screen-final \.analytics-table th,[\s\S]*?#screen-final \.analytics-table td\s*\{[^}]*padding:/);
console.log("Final analytics layout: ordered sections, unified panel geometry and no duplicate summaries");
