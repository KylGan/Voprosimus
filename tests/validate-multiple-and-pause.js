/* Проверки множественных вопросов, горячих клавиш паузы и сетевой приватности. */
"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const root = path.resolve(__dirname, "..");

global.window = global;
global.addEventListener = function () {};
[
  "js/data.js", "js/flags.js", "js/scoring.js", "js/timer.js", "js/category-registry.js",
  "js/categories/mathematics.js", "js/categories/biology.js", "js/categories/physics.js", "js/categories/chemistry.js",
  "js/categories/astronomy.js", "js/categories/history.js", "js/categories/literature.js", "js/categories/informatics.js",
  "js/categories/geography.js", "js/categories/logic.js", "js/multiple-questions.js", "js/sequence-questions.js", "js/questions.js", "js/controls.js", "js/game.js"
].forEach((file) => require(path.join(root, file)));

const checks = [];
function check(name, fn) { fn(); checks.push(name); }

const categories = QuestionCategoryRegistry.getAll();
const generator = new GeoQuestions.QuestionGenerator(QuestionCategoryRegistry);

check("каждая из десяти категорий содержит ровно 50 множественных вопросов", () => {
  assert.equal(categories.length, 10);
  for (const category of categories) assert.equal(category.questions.filter(q => q.difficulty === "multiple").length, 50, category.id);
});
check("в каждой категории равномерно по 10 вопросов с 0, 1, 2, 3 и 4 правильными вариантами", () => {
  for (const category of categories) {
    const multiple = category.questions.filter(q => q.difficulty === "multiple");
    const counts = [0, 1, 2, 3, 4].map(n => multiple.filter(q => q.correctOptionIds.length === n).length);
    assert.deepEqual(counts, [10, 10, 10, 10, 10], category.id);
  }
});
check("новые типы сложности отображаются в общем ряду; есть последовательные кнопки и три независимых фильтра длины", () => {
  const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
  const css = fs.readFileSync(path.join(root, "css/style.css"), "utf8");
  assert.match(html, /data-difficulty="multiple"/);
  assert.match(css, /\.difficulty-selector\s*\{[^}]*grid-template-columns:\s*repeat\(5,\s*minmax\(0,\s*1fr\)\)/s);
  ["2", "3", "4"].forEach(length => assert.match(html, new RegExp('data-sequence-variant="' + length + '"')));
  assert.match(html, /data-difficulty="sequence"/);
  ["btn-multiple-submit-p1", "btn-multiple-none-p1", "btn-multiple-submit-p2", "btn-multiple-none-p2"].forEach(id => assert.match(html, new RegExp('id="' + id + '"')));
});
check("генератор выбирает множественные вопросы отдельно и в смешанной сложности", () => {
  generator.resetAllBags();
  const single = generator.generateQuestion(["mathematics"], ["multiple"]);
  assert.equal(single.difficulty, "multiple");
  assert.equal(single.correctIndices.length >= 0 && single.correctIndices.length <= 4, true);
  generator.resetAllBags();
  const mixed = generator.generateQuestion(["biology"], ["easy", "multiple"]);
  assert.ok(["easy", "multiple"].includes(mixed.difficulty));
});

check("генератор выбирает последовательные вопросы и фильтрует варианты длины 3/4", () => {
  generator.resetAllBags();
  const one = generator.generateQuestion(["mathematics"], ["sequence"], ["3", "4"]);
  assert.equal(one.difficulty, "sequence");
  assert.ok([3, 4].includes(one.sequenceLength));
  assert.equal(one.options.length, 4);
  assert.equal(one.correctSequenceIndices.length, one.sequenceLength);
  generator.resetAllBags();
  const specialSequence = generator.selectSpecialQuestion(["mathematics"], ["easy"], 0, ["sequence"], ["mathematics"], ["2"]);
  assert.equal(specialSequence.difficulty, "sequence");
  assert.equal(specialSequence.sequenceLength, 2);
});

check("контрольный генератор принимает выбранные сложности и отдельный набор отраслей", () => {
  generator.resetAllBags();
  const special = generator.selectSpecialQuestion(["mathematics"], ["easy"], 0, ["easy", "multiple"], categories.map(c => c.id));
  assert.ok(special);
  assert.ok(["easy", "multiple"].includes(special.difficulty));
  assert.ok(categories.some(c => c.id === special.categoryId));
  const gameSource = fs.readFileSync(path.join(root, "js/game.js"), "utf8");
  assert.match(gameSource, /specialCategoryMode === "custom"[\s\S]*?specialCategories[\s\S]*?: this\.matchState\.enabledCategories/);
  assert.match(gameSource, /specialDifficulty: specialDifficultyPool\.slice\(\)/);
  const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
  ["easy", "medium", "hard", "multiple", "sequence"].forEach(level => assert.match(html, new RegExp('data-special-difficulty="' + level + '"')));
  assert.match(html, /chk-special-match-categories/);
  assert.match(html, /special-category-selector-grid/);
});
check("точный ответ с двумя или четырьмя правильными вариантами увеличивает серию ровно на один", () => {
  const two = GeoScoring.evaluateMultipleRound({ status: "answered", selectedIndices: [0, 1], responseTimeMs: 120 }, { status: "timeout" }, { correctIndices: [0, 1] }, { p1: 0, p2: 0 });
  const four = GeoScoring.evaluateMultipleRound({ status: "answered", selectedIndices: [0, 1, 2, 3], responseTimeMs: 120 }, { status: "timeout" }, { correctIndices: [0, 1, 2, 3] }, { p1: 0, p2: 0 });
  assert.equal(two.p1Accuracy, 1);
  assert.equal(two.streaks.p1, 1);
  assert.equal(four.p1Accuracy, 1);
  assert.equal(four.streaks.p1, 1);
});
check("баллы рассчитываются как выбранные правильные минус выбранные неправильные", () => {
  const q = { correctIndices: [0, 1, 2] };
  const oneNet = GeoScoring.evaluateMultipleRound({ status: "answered", selectedIndices: [0, 1, 3], responseTimeMs: 120 }, { status: "timeout" }, q, { p1: 0, p2: 0 });
  const twoNet = GeoScoring.evaluateMultipleRound({ status: "answered", selectedIndices: [0, 1], responseTimeMs: 120 }, { status: "timeout" }, q, { p1: 0, p2: 0 });
  const threeNet = GeoScoring.evaluateMultipleRound({ status: "answered", selectedIndices: [0, 1, 2], responseTimeMs: 120 }, { status: "timeout" }, q, { p1: 0, p2: 0 });
  const fourNet = GeoScoring.evaluateMultipleRound({ status: "answered", selectedIndices: [0, 1, 2, 3], responseTimeMs: 120 }, { status: "timeout" }, { correctIndices: [0, 1, 2, 3] }, { p1: 0, p2: 0 });
  assert.deepEqual([oneNet.p1BaseDelta, twoNet.p1BaseDelta, threeNet.p1BaseDelta, fourNet.p1BaseDelta], [1.5, 2, 2.5, 3]);
  assert.equal(oneNet.p1NetCorrect, 1, "2 верных минус 1 неверный = 1 зачтённый");
});
check("частичный положительный ответ не меняет ни серию побед, ни серию поражений", () => {
  const partial = { status: "answered", selectedIndices: [0, 1], responseTimeMs: 120 };
  const result = GeoScoring.evaluateMultipleRound(partial, { status: "timeout" }, { correctIndices: [0, 1, 2] }, { p1: 3, p2: 0 });
  assert.equal(result.p1NetCorrect, 2);
  assert.equal(result.p1Exact, false);
  assert.equal(result.streaks.p1, 3);
  assert.equal(result.p1StreakBonus, 0);
});
check("результат net меньше одного сбрасывает серию побед и увеличивает серию поражений в движке", () => {
  const gameSource = fs.readFileSync(path.join(root, "js/game.js"), "utf8");
  assert.match(gameSource, /else if \(Number\(input\.multipleNetCorrect\) < 1\) this\.wrongAnswerStreaks\[key\] = beforeWrong \+ 1/);
  const exact = GeoScoring.evaluateMultipleRound({ status: "answered", selectedIndices: [0, 1, 2], responseTimeMs: 120 }, { status: "timeout" }, { correctIndices: [0, 1, 2] }, { p1: 3, p2: 0 });
  const failure = GeoScoring.evaluateMultipleRound({ status: "answered", selectedIndices: [3], responseTimeMs: 120 }, { status: "timeout" }, { correctIndices: [0, 1, 2] }, { p1: 3, p2: 0 });
  assert.equal(exact.streaks.p1, 4);
  assert.equal(failure.streaks.p1, 0);
});
check("вопрос с нулём правильных вариантов: пустой набор точен и приносит 1,5 очка", () => {
  const result = GeoScoring.evaluateMultipleRound({ status: "answered", selectedIndices: [], responseTimeMs: 120 }, { status: "timeout" }, { correctIndices: [] }, { p1: 0, p2: 0 });
  assert.equal(result.p1Accuracy, 1);
  assert.equal(result.p1Exact, true);
  assert.equal(result.p1BaseDelta, 1.5);
  assert.equal(result.streaks.p1, 1);
});
check("при одинаковом количестве правильных вариантов быстрый получает полную награду, медленный — ноль", () => {
  const q = { correctIndices: [0] };
  const result = GeoScoring.evaluateMultipleRound({ status: "answered", selectedIndices: [0], responseTimeMs: 100 }, { status: "answered", selectedIndices: [0], responseTimeMs: 900 }, q, { p1: 0, p2: 0 });
  assert.deepEqual([result.p1Delta, result.p2Delta], [1.5, 0]);
  assert.equal(result.fasterPlayer, "p1");
  assert.equal(result.timeDiffMs, 800);
  assert.equal(result.roundOutcome, "p1_win");
});
check("если быстрый набрал на один правильный вариант меньше, оба получают половину своих наград", () => {
  const q = { correctIndices: [0, 1, 2] };
  const result = GeoScoring.evaluateMultipleRound({ status: "answered", selectedIndices: [0], responseTimeMs: 100 }, { status: "answered", selectedIndices: [0, 1], responseTimeMs: 800 }, q, { p1: 0, p2: 0 });
  assert.deepEqual([result.p1Delta, result.p2Delta], [0.75, 1]);
  assert.match(result.situationCode, /FASTER_ONE_LESS/);
});
check("если быстрый набрал больше правильных вариантов, он получает свою награду, соперник −1", () => {
  const q = { correctIndices: [0, 1, 2] };
  const result = GeoScoring.evaluateMultipleRound({ status: "answered", selectedIndices: [0, 1, 2], responseTimeMs: 100 }, { status: "answered", selectedIndices: [0], responseTimeMs: 800 }, q, { p1: 0, p2: 0 });
  assert.deepEqual([result.p1Delta, result.p2Delta], [2.5, -1]);
});
check("разница времени до 10 мс считается одновременным ответом и делит собственную награду пополам", () => {
  const q = { correctIndices: [0, 1, 2] };
  const result = GeoScoring.evaluateMultipleRound({ status: "answered", selectedIndices: [0, 1], responseTimeMs: 100 }, { status: "answered", selectedIndices: [0, 1], responseTimeMs: 109 }, q, { p1: 0, p2: 0 });
  assert.deepEqual([result.p1Delta, result.p2Delta], [1, 1]);
  assert.equal(result.simultaneous, true);
});
check("сравнение множественных ответов выполняется только при двух подтверждённых ответах", () => {
  const q = { correctIndices: [0, 1, 2] };
  const normal = GeoScoring.evaluateMultipleRound(
    { status: "answered", selectedIndices: [0, 1] },
    { status: "answered", selectedIndices: [0], responseTimeMs: 9999 }, q, { p1: 0, p2: 0 }
  );
  assert.deepEqual([normal.p1Delta, normal.p2Delta], [2, 1.5]);
  assert.equal(normal.roundOutcome, "p1_win");
  const special = GeoScoring.evaluateSpecialMultipleRound(
    { status: "answered", selectedIndices: [0, 1] },
    { status: "answered", selectedIndices: [0], responseTimeMs: 9999 }, q
  );
  assert.deepEqual([special.p1Delta, special.p2Delta], [2, 1.5]);
  assert.equal(special.speedCompared, false);
  assert.equal(special.roundOutcome, "p1_win");
});
check("при нуле правильных вариантов пустой точный ответ также распределяется по времени", () => {
  const result = GeoScoring.evaluateMultipleRound(
    { status: "answered", selectedIndices: [], responseTimeMs: 100 },
    { status: "answered", selectedIndices: [], responseTimeMs: 900 },
    { correctIndices: [] }, { p1: 0, p2: 0 }
  );
  assert.deepEqual([result.p1Delta, result.p2Delta], [1.5, 0]);
  assert.equal(result.p1Exact, true);
  assert.equal(result.timeDiffMs, 800);
});
check("контрольный множественный вопрос сохраняет штрафы тайм-аута и отказа при частичной системе начисления", () => {
  const q = { correctIndices: [0, 1, 2] };
  const result = GeoScoring.evaluateSpecialMultipleRound(
    { status: "answered", selectedIndices: [0, 1, 3], responseTimeMs: 100 },
    { status: "timeout" }, q
  );
  assert.equal(result.p1Delta, 1.5);
  assert.equal(result.p2Delta, -5);
  const refused = GeoScoring.evaluateSpecialMultipleRound({ status: "skipped", skipPenalty: -3 }, { status: "timeout" }, q);
  assert.equal(refused.p1Delta, -3);
});
check("Право на риск принимает максимум или на один правильный вариант меньше", () => {
  const partial = { status: "answered", selectedIndices: [0, 1], responseTimeMs: 120 };
  const result = GeoScoring.evaluateMultipleRound(partial, { status: "timeout" }, { correctIndices: [0, 1, 2] }, { p1: 0, p2: 0 }, { enabled: true, choices: { p1: "confident" } }, { confidentWrongPenalty: 1.5, cautiousWrongPenalty: 1 });
  assert.equal(result.p1Exact, false);
  assert.equal(result.confidence.p1.outcome, "correct");
  assert.equal(result.p1ConfidenceDelta, 0.5);
});
check("игровой движок различает пустой ответ «нет правильных» и добровольный отказ", () => {
  const engine = Object.create(GeoGame.GameEngine.prototype);
  engine.matchState = { active: true, answerOrRefusalEnabled: true };
  engine.roundState = {
    phase: "playing", evaluated: false, roundType: "normal",
    question: { difficulty: "multiple", correctIndices: [], options: ["A", "B", "C", "D"].map(text => ({ text })) },
    p1: { status: "pending", selectedIndices: [] },
    p2: { status: "pending", selectedIndices: [] }
  };
  engine.timer = { isPaused: false, isRunning: true, canAcceptAnswer: () => true, getElapsedMs: () => 123 };
  engine.controls = { setRoundInputActive() {} };
  engine.audio = { playSelect() {} };
  engine.ui = { onMultipleAnswerLocked() {} };
  engine.skipStreaks = { p1: 0, p2: 0 };
  assert.equal(engine.handlePlayerMultipleSubmit(1, 123), false, "пустой выбор нельзя отправить как обычный submit");
  assert.equal(engine.handlePlayerMultipleNone(1, 123), true);
  assert.equal(engine.roundState.p1.status, "answered");
  assert.equal(engine.roundState.p1.noCorrectGuess, true);
  assert.equal(engine.roundState.p1.selectedLabel, "Правильных ответов нет");
  assert.equal(engine.roundState.p1.multipleAccuracy, 1);
  assert.equal(engine.roundState.p2.status, "pending", "добровольный отказ/ответ другого игрока остаётся независимым");
});
check("клавиши F9/F10 вызывают отдельные действия паузы и продолжения", () => {
  const handlers = {};
  global.addEventListener = (name, fn) => { handlers[name] = fn; };
  const controls = new GeoControls.ControlsManager({ state: { keybinds: { p1: [], p2: [], skip: { p1: "KeyG", p2: "KeyO" } } }, saveToStorage() {} });
  let paused = 0, resumed = 0;
  controls.onPauseRequest = () => paused++;
  controls.onResumeRequest = () => resumed++;
  function key(code) {
    let prevented = false;
    handlers.keydown({ code, repeat: false, preventDefault() { prevented = true; }, stopPropagation() {} });
    return prevented;
  }
  assert.equal(key("F9"), true);
  assert.equal(key("F10"), true);
  assert.equal(paused, 1);
  assert.equal(resumed, 1);
  assert.ok(GeoControls.FORBIDDEN_CODES.has("F9") && GeoControls.FORBIDDEN_CODES.has("F10"));
});
check("пауза и подсказки показаны в настройках и неброско в углу игрового экрана", () => {
  const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
  const css = fs.readFileSync(path.join(root, "css/style.css"), "utf8");
  assert.match(html, /data-global-hotkey="pause"/);
  assert.match(html, /data-global-hotkey="resume"/);
  assert.match(html, /keybind-rows-global/);
  assert.match(html, /id="round-hotkeys-hint"/);
  assert.match(css, /\.round-hotkeys-hint[\s\S]*?opacity:\s*\.?[0-9]+/);
});
check("онлайн-гость не может ставить/снимать паузу, а принимает только PAUSE_STATE от хоста", () => {
  const app = fs.readFileSync(path.join(root, "js/app.js"), "utf8");
  assert.match(app, /controls\.onPauseRequest\s*=\s*function\s*\(\)\s*\{[\s\S]*?network\.role === "guest"[\s\S]*?return;[\s\S]*?game\.pauseRoundManually\(\)/);
  assert.match(app, /controls\.onResumeRequest\s*=\s*function\s*\(\)\s*\{[\s\S]*?network\.role === "guest"[\s\S]*?return;[\s\S]*?game\.resumeRoundFromPause\(\)/);
  assert.match(app, /if \(type === "PAUSE_STATE"\)[\s\S]*?game\.timer\.pause\(\)[\s\S]*?game\.timer\.resume\(\)/);
});
check("сетевой снимок скрывает точность, правильность и время обоих игроков до ROUND_REVEAL, а выбор хоста — полностью", () => {
  const app = fs.readFileSync(path.join(root, "js/app.js"), "utf8");
  ["selectedIndex", "selectedIndices", "isCorrect", "multipleAccuracy", "multipleCorrectCount", "multipleClassifiedCorrect", "multipleSelectedCorrect", "multipleSelectedWrong", "multipleNetCorrect", "responseTimeMs"].forEach(field => {
    assert.match(app, new RegExp("privateOpponent\\." + field + "\\s*="));
  });
  assert.match(app, /mayRevealAnswer\s*=\s*eventName === "ROUND_REVEAL" \|\| eventName === "ROUND_SUMMARY"/);
  assert.match(app, /\[snapshot\.roundState\.p1, snapshot\.roundState\.p2\]\.forEach[\s\S]*?record\.multipleAccuracy = null[\s\S]*?record\.responseTimeMs = null/);
});
check("кнопка начала дуэли расположена непосредственно после заголовка настроек", () => {
  const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
  const setupStart = html.indexOf('<section id="screen-setup"');
  const setupEnd = html.indexOf("</section>", setupStart);
  const setup = html.slice(setupStart, setupEnd);
  const title = setup.indexOf("Настройка матча");
  const start = setup.indexOf('id="btn-launch-match"');
  const series = setup.indexOf("Формат состязания");
  assert.ok(title >= 0 && start > title && series > start && start < 800);
});

check("вкладка «Правила игры» объясняет распределение очков составных ответов по времени и точности", () => {
  const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
  const infoStart = html.indexOf('<section id="screen-info"');
  const infoEnd = html.indexOf('<!-- 9.', infoStart);
  const rules = html.slice(infoStart, infoEnd > infoStart ? infoEnd : undefined);
  assert.match(rules, /Сравнение времени и распределение очков[\s\S]*?на один правильный вариант меньше[\s\S]*?−1/);
  assert.match(rules, /В контрольном множественном вопросе[\s\S]*?распределяются по времени и числу правильных элементов/);
  assert.match(rules, /Для всех обычных вопросов, включая множественные и последовательные[\s\S]*?время реакции/);
  assert.doesNotMatch(rules, /время учитывается только для двух точных ответов/i);
});
check("окно сетевого приглашения находится сразу под кнопкой «Начать дуэль»", () => {
  const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
  const setupStart = html.indexOf('<section id="screen-setup"');
  const launch = html.indexOf('id="btn-launch-match"', setupStart);
  const hostPanel = html.indexOf('id="network-host-panel"', setupStart);
  const series = html.indexOf('class="series-setup-panel"', setupStart);
  assert.ok(launch > -1 && hostPanel > launch && series > hostPanel);
  assert.ok(hostPanel - launch < 500);
});
check("локальный и гостевой звук множественного вопроса не сравнивают время и не воспроизводят звук одновременности", () => {
  const app = fs.readFileSync(path.join(root, "js/app.js"), "utf8");
  const game = fs.readFileSync(path.join(root, "js/game.js"), "utf8");
  const start = app.indexOf("function playGuestRoundOutcome");
  const end = app.indexOf("function applyGuestNetworkMessage", start);
  const source = app.slice(start, end);
  const multipleStart = source.indexOf("if (isMultiple) {");
  const classicStart = source.indexOf("} else if (isMath && p1Answered", multipleStart);
  const multipleBranch = source.slice(multipleStart, classicStart);
  assert.ok(multipleStart >= 0 && classicStart > multipleStart);
  assert.match(multipleBranch, /outcome = "bothCorrect"/);
  assert.match(multipleBranch, /outcome = "mixed"/);
  assert.doesNotMatch(multipleBranch, /responseTimeMs|playSimultaneous|difference|threshold/);
  assert.match(source, /audio\.playRoundOutcome\(outcome, context\)/);
  const finalizeStart = game.indexOf("const p1CorrectForSound");
  const finalizeEnd = game.indexOf("this.ui.onRoundRevealCards", finalizeStart);
  const localSound = game.slice(finalizeStart, finalizeEnd);
  assert.match(localSound, /isMathDrawForSound[\s\S]*?outcome = "draw"/);
  assert.doesNotMatch(localSound, /equalMultipleQuality|playSimultaneous|responseTimeMs|timeDiff/);
});
check("множественные и последовательные вопросы сравнивают время ответов в аналитике и истории", () => {
  const analytics = fs.readFileSync(path.join(root, "js/match-analytics.js"), "utf8");
  const game = fs.readFileSync(path.join(root, "js/game.js"), "utf8");
  assert.match(analytics, /const individualAnswerRound = multipleRound \|\| sequenceRound \|\| mathRound/);
  assert.match(analytics, /const speedComparable = mathRound \? round\.speedCompared === true/);
  assert.match(analytics, /individualAnswerRound \? bothHaveReactionTimes : bothExactlyCorrect/);
  assert.match(game, /const speedComparable = isMathQuestion\s*\? Boolean\(evalResult && evalResult\.speedCompared\)/);
  assert.match(game, /:\s*isIndividualQuestion \? p1Answered && p2Answered \s*:\s*p1Correct && p2Correct/);
  assert.match(game, /const timeDiff = isMathQuestion/);
  assert.match(game, /specialOutcome = isSequenceQuestion \? "sequence_individual" : "multiple_individual"/);
});
console.log("Вопросимус — новые множественные вопросы и пауза");
console.log(JSON.stringify({ passed: true, totalChecks: checks.length, checks }, null, 2));
