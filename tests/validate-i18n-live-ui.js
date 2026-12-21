/* Regression coverage for live UI labels that are assembled during player actions. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.resolve(__dirname, '..');
const context = {
  console, Map, Set, Array, Object, String, Number, Boolean, Math, RegExp, Date, JSON, WeakMap,
  NodeFilter: { SHOW_TEXT: 4 }, CustomEvent: function () {}, dispatchEvent: function () {},
  localStorage: { getItem: () => 'en', setItem: () => {} }
};
context.window = context;
vm.createContext(context);
vm.runInContext(fs.readFileSync(path.join(root, 'js/i18n.js'), 'utf8'), context, { filename: 'i18n.js' });
for (const name of fs.readdirSync(path.join(root, 'js')).filter(name => /^i18n.*\.js$/i.test(name) && name !== 'i18n.js').sort()) {
  vm.runInContext(fs.readFileSync(path.join(root, 'js', name), 'utf8'), context, { filename: name });
}
context.GameI18n.setLanguage('en');

const regressions = [
  ['Start-series launch button', 'Начать серию из 2 игр →', 'Start a series of 2 games →'],
  ['Next game launch button', 'Начать игру 3 из 5 →', 'Start Game 3 of 5 →'],
  ['Normal round kicker', 'ОБЫЧНЫЙ ВОПРОС · ВЫБОР ПЕРЕД РАУНДОМ', 'STANDARD QUESTION · PRE-ROUND SELECTION'],
  ['Challenge round kicker', 'КОНТРОЛЬНЫЙ ВОПРОС · ВЫБОР ПЕРЕД РАУНДОМ', 'CHALLENGE QUESTION · PRE-ROUND SELECTION'],
  ['Category chooser instruction', 'Игрок 1 выбирает область знаний.', 'Player 1 is choosing a knowledge category.'],
  ['Category chooser instruction with auto difficulty', 'Игрок 2 выбирает область знаний. Сложность будет подобрана автоматически.', 'Player 2 is choosing a knowledge category. Difficulty will be selected automatically.'],
  ['Difficulty chooser instruction', 'Игрок 1 выбирает сложность. Область знаний будет подобрана автоматически.', 'Player 1 is choosing the difficulty. The knowledge category will be selected automatically.'],
  ['CPU category chooser', 'Компьютер выбирает область знаний.', 'The CPU is choosing a knowledge category.'],
  ['CPU difficulty chooser', 'Компьютер выбирает сложность. Область знаний будет подобрана автоматически.', 'The CPU is choosing the difficulty. The knowledge category will be selected automatically.'],
  ['Solo category chooser', 'Вы выбираете область знаний. Сложность будет подобрана автоматически.', 'You are choosing a knowledge category. Difficulty will be selected automatically.'],
  ['Same-player difficulty chooser', 'Игрок 2 (тот же игрок) выбирает сложность для области «Математика».', 'Player 2 (the same player) is choosing the difficulty for “Mathematics”.'],
  ['Other-player difficulty chooser', 'Игрок 1 (другой игрок) выбирает сложность для области «Биология».', 'Player 1 (the other player) is choosing the difficulty for “Biology”.'],
  ['Topic navigation hint', 'W / E — перемещение · Пробел — подтвердить', 'W / E — move · Space — confirm'],
  ['Mixed-language topic navigation hint from the screenshot', 'W / E — перемещение · Пробел — confirm', 'W / E — move · Space — confirm'],
  ['Secret assignment navigation hint', 'ArrowUp / ArrowDown — выбор задания · Пробел — подтвердить', 'ArrowUp / ArrowDown — choose assignment · Space — confirm'],
  ['Hidden prediction navigation hint', 'ArrowUp / ArrowDown — прогноз · Пробел — подтвердить', 'ArrowUp / ArrowDown — make prediction · Space — confirm'],
  ['Math question type label', 'Математический пример', 'Math problem'],
  ['Math equation type label', 'Уравнение', 'Equation'],
  ['Math generation fallback', 'Не удалось сгенерировать корректное арифметическое выражение.', 'Unable to generate a valid arithmetic expression.'],
  ['Math validation fallback', 'Математический вопрос не содержит целочисленный правильный ответ.', 'The maths question does not contain a valid integer answer.'],
  ['Selected-category summary from settings screenshot', 'Все области выбраны · доступно 672 вопросов', 'All categories selected · 672 questions available'],
  ['Category card counts from settings screenshot', '890 вопросов · лёгкие 312 · средние 272 · высокие 196 · множественные 50 · последовательные 60', '890 questions · Easy 312 · Medium 272 · Hard 196 · Multiple-choice 50 · Ordering 60'],
  ['Numeric key binding label from settings screenshot', 'Ввести цифру 0', 'Enter digit 0'],
  ['Last numeric key binding label from settings screenshot', 'Ввести цифру 9', 'Enter digit 9'],
  ['Hidden prediction instruction from results screenshot', 'Игрок 1 прогнозирует, как ответит Правый игрок. Выбор делается до показа вопроса.', 'Player 1 predicts how Player 2 will answer. The prediction is made before the question is shown.'],
  ['Series standings subtitle from screenshot', 'Сыграно игр: 1 из 2 · ничьих: 0', 'Games played: 1 of 2 · draws: 0'],
  ['Series score subtitle from screenshot', 'Счёт серии: 0 : 1 · сыграно 1 из 2', 'Series score: 0 : 1 · games played: 1 of 2'],
  ['Accuracy note from screenshot', '1 точных из 3 вопросов', '1 exact out of 3 questions'],
  ['Aggregate performance value from screenshot', '0/1 точных · 0,0% · ошибок 1 · отказов 0 · тайм-аутов 0 · ср. 1,61 с', '0/1 exact · 0.0% · incorrect 1 · passes 0 · timeouts 0 · avg. 1.61 s'],
  ['Math analytics problem format', 'Формат заданий: примеры 2 · уравнения 1 · уровни: лёгкий 1, средний 2, сложный 3', 'Problem formats: calculations 2 · equations 1 · difficulty: Easy 1, Medium 2, Hard 3'],
  ['Math analytics played/submitted counts', 'Сыграно / подтверждено 1 / 2', 'Played / submitted 1 / 2'],
  ['Fast-answer analytics value', 'Победы в быстрых ответах 4 (обычные: 2, контрольные: 1, математика: 1)', 'Fast-answer wins 4 (standard: 2, challenge: 1, maths: 1)'],
  ['Simultaneous-answer analytics value', 'Одновременные ответы 3 (обычные: 1, контрольные: 1, математика: 1)', 'Simultaneous answers 3 (standard: 1, challenge: 1, maths: 1)'],
  ['Risk-choice analytics value', 'Ост.: 60.0% (3/5) · Увер.: 75.0% (6/8)', 'Cautious: 60.0% (3/5) · Confident: 75.0% (6/8)'],
  ['Risk breakdown explanatory note', 'Точность считается только внутри соответствующего выбора. В скобках указано число правильных ответов / число завершённых выборов; пропуски входят в знаменатель.', 'Accuracy is calculated only for the corresponding choice. Values in parentheses show correct answers / completed choices; passes are included in the denominator.']
];

for (const [label, source, expected] of regressions) {
  const actual = context.GameI18n.t(source);
  assert.equal(actual, expected, label + ' translation mismatch');
  assert.doesNotMatch(actual, /[А-Яа-яЁё]/, label + ' still contains Cyrillic');
}

const app = fs.readFileSync(path.join(root, 'js/app.js'), 'utf8');
const controls = fs.readFileSync(path.join(root, 'js/controls.js'), 'utf8');
assert.match(app, /Start a series of " \+ totalGames \+ " games →/, 'series start must be rendered directly in English');
assert.match(app, /STANDARD QUESTION/, 'topic selection must render the English round kicker');
assert.match(app, /choosing a knowledge category/, 'topic chooser must render English instructions');
assert.match(app, /All categories selected/, 'category selection summary must be composed directly in English');
assert.ok(app.includes('total + " questions · Easy " + easy + " · Medium " + medium + " · Hard " + hard + " · Multiple-choice " + multiple + " · Ordering " + sequence'), 'category-card question counts must be rendered directly in English');
assert.ok(app.includes('title.textContent = localizeUiText(category.name);') && app.includes('description.textContent = localizeUiText(category.description);'), 'category names and descriptions must use the active locale when cards are built');
assert.ok(app.includes('screen.id === "screen-setup"; })) validateSetupState();'), 'setup summary and warnings must be recalculated after a language change');
assert.ok(app.includes('screen.id === "screen-settings"; })) renderSettingsScreen();'), 'settings keybind rows and math hints must be rebuilt after a language change');
assert.match(app, /titleStrong\.textContent = localizeUiText\(title\)/, 'dynamic key binding labels must pass through the locale renderer');
assert.match(fs.readFileSync(path.join(root, 'js/i18n-live-ui.js'), 'utf8'), /"Enter digit " \+ digit/, 'numeric key binding labels must have an English pattern');
assert.match(app, /Submit: .*delete character: .*clear all:/s, 'math keyboard instructions must render directly in English');
assert.match(app, /PREDICT YOUR OPPONENT'S RESULT/, 'hidden-prediction title must render directly in English');
assert.match(app, /Player " \+ activePlayer \+ " predicts how /, 'hidden-prediction instructions must render directly in English');
assert.match(app, /Games played: .* of .* · draws:/s, 'series standings must render directly in English');
assert.match(app, /Series score: .* · games played:/s, 'series results must render directly in English');
assert.ok(app.includes('englishUI ? "Game " : "Игра "'), 'series-transition title must render directly in English');
assert.ok(app.includes('Game " + nextGame + " of " + current.totalGames'), 'series-transition subtitle must render directly in English');
assert.ok(app.includes('Start Game " + nextGame + " →'), 'next-game launch control must render directly in English');
assert.ok(app.includes('Waiting for the next game'), 'series wait state must render directly in English');
assert.match(app, /STANDARD QUESTION|Challenge question/, 'round labels must have English source rendering');
assert.match(app, /Completed round number/, 'canvas axis labels must render in English');
assert.match(app, /dom.analyticsChartTooltip.textContent = roundLabel/, 'chart hover cards must be composed in the active language');
assert.match(app, /Final score: /, 'final match score must render in English');
assert.match(app, /GAME SERIES COMPLETE/, 'final series kicker must render in English');
assert.match(app, /formatAggregate\(aggregate\)/, 'category and difficulty analytics must use the language-aware aggregate formatter');
assert.ok(app.includes(' fully correct · ') && app.includes(' · partially correct '), 'aggregate analytics must use natural English accuracy labels');
assert.ok(app.includes(' correct answer out of ') && app.includes(' correct answers out of '), 'English accuracy notes must use natural singular/plural wording');
assert.ok(app.includes('const difficultyNames = { easy: "Easy", medium: "Medium", hard: "Hard", multiple: "Multiple Choice", sequence: "Ordering" }'), 'chart tooltip difficulty names must be fully localised');
assert.ok(app.includes('analytics.roundCount + " events · including the initial state"'), 'chart caption must use English in the English locale');
assert.match(controls, /getLanguage\(\) === \"en\" \? \"Space\" : \"Пробел\"/, 'Space key name must follow the selected UI language');
assert.match(controls, /getLanguage\(\) === \"en\" \? \"Backquote \/ ~\" : \"Ё \/ ~\"/, 'Backquote key name must follow the selected UI language');

// Exhaustively check Russian string literals in the app-owned UI renderer.
// The only allowed untranslated literal is the Russian-mode single-character P1 badge.
const appLiteralPattern = /(\"(?:\\\\.|[^\"\\\\])*\"|'(?:\\\\.|[^'\\\\])*')/g;
const untranslatedAppLiterals = [];
let literalMatch;
while ((literalMatch = appLiteralPattern.exec(app))) {
  let value;
  try { value = vm.runInNewContext(literalMatch[1]); } catch (_) { continue; }
  if (typeof value !== 'string' || !/[А-Яа-яЁё]/.test(value)) continue;
  const translated = context.GameI18n.t(value);
  if (/[А-Яа-яЁё]/.test(translated) && value !== 'И') untranslatedAppLiterals.push(value);
}
assert.deepEqual(untranslatedAppLiterals, [], 'app.js contains untranslated player-facing Russian string literals');

console.log('Live UI localisation regressions passed: ' + regressions.length + ' dynamic labels, screenshot regressions, analytics, charts, game results and keyboard language checks.');
