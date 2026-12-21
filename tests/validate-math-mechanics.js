/* Комплексные проверки отдельной механики математических раундов.
 * Запуск: node tests/validate-math-mechanics.js
 */
"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const root = path.resolve(__dirname, "..");
global.window = global;
const storage = new Map();
global.localStorage = {
  getItem(key) { return storage.has(key) ? storage.get(key) : null; },
  setItem(key, value) { storage.set(key, String(value)); },
  removeItem(key) { storage.delete(key); }
};
global.document = {
  documentElement: { setAttribute() {} },
  body: { classList: { add() {}, remove() {} } }
};
require(path.join(root, "js/math-questions.js"));
require(path.join(root, "js/scoring.js"));
require(path.join(root, "js/statistics.js"));
require(path.join(root, "js/match-analytics.js"));
require(path.join(root, "js/secret-assignments.js"));
require(path.join(root, "js/settings.js"));
require(path.join(root, "js/controls.js"));
require(path.join(root, "js/game.js"));

const checks = [];
function check(name, fn) { fn(); checks.push(name); }
function parseMathExpression(source, xValue) {
  const tokens = [];
  const regex = /\s*(\d+|x|√|[()+−×÷^=])\s*/gy;
  let position = 0;
  while (position < source.length) {
    regex.lastIndex = position;
    const match = regex.exec(source);
    if (!match) throw new Error("Неожиданный токен в выражении: " + source.slice(position));
    tokens.push(match[1]);
    position = regex.lastIndex;
  }
  let cursor = 0;
  function primary() {
    const token = tokens[cursor++];
    if (token === "√") {
      if (tokens[cursor++] !== "(") throw new Error("После корня ожидалась скобка");
      const value = expression();
      if (tokens[cursor++] !== ")") throw new Error("Не закрыта скобка корня");
      return Math.sqrt(value);
    }
    if (token === "(") {
      const value = expression();
      if (tokens[cursor++] !== ")") throw new Error("Не закрыта скобка");
      return value;
    }
    if (token === "x") return Number(xValue);
    if (/^\d+$/.test(token || "")) return Number(token);
    throw new Error("Неожиданный операнд: " + token);
  }
  function power() {
    const value = primary();
    if (tokens[cursor] === "^") { cursor++; return Math.pow(value, power()); }
    return value;
  }
  function product() {
    let value = power();
    while (tokens[cursor] === "×" || tokens[cursor] === "÷") {
      const operator = tokens[cursor++];
      const right = power();
      value = operator === "×" ? value * right : value / right;
    }
    return value;
  }
  function expression() {
    let value = product();
    while (tokens[cursor] === "+" || tokens[cursor] === "−") {
      const operator = tokens[cursor++];
      const right = product();
      value = operator === "+" ? value + right : value - right;
    }
    return value;
  }
  const equalsAt = tokens.indexOf("=");
  if (equalsAt === -1) {
    const result = expression();
    assert.equal(cursor, tokens.length, "В арифметическом выражении остались необработанные токены");
    return result;
  }
  const leftTokens = tokens.slice(0, equalsAt);
  const rightTokens = tokens.slice(equalsAt + 1);
  function parseSide(side) {
    const saved = tokens.slice();
    tokens.length = 0;
    side.forEach(token => tokens.push(token));
    cursor = 0;
    const value = expression();
    assert.equal(cursor, tokens.length, "В части уравнения остались необработанные токены");
    tokens.length = 0;
    saved.forEach(token => tokens.push(token));
    return value;
  }
  return { left: parseSide(leftTokens), right: parseSide(rightTokens) };
}
function answer(isCorrect, ms, distance) {
  return {
    status: "answered", isCorrect, responseTimeMs: ms,
    mathAnswer: isCorrect ? 4321 : 4319,
    mathDistance: distance == null ? (isCorrect ? 0 : 2) : distance
  };
}

check("каждый тип и уровень генерирует математически корректные ответы в требуемом диапазоне", () => {
  let generated = 0;
  ["examples", "equations"].forEach(type => {
    ["easy", "medium", "hard"].forEach(difficulty => {
      for (let i = 0; i < 500; i++) {
        const question = GeoMathQuestions.generate({ type, difficulty });
        assert.equal(question.type, "math");
        assert.equal(question.categoryId, null, "математика не должна попадать в область знаний");
        assert.equal(question.difficulty, "math", "математика не должна считаться уровнем сложности");
        assert.equal(question.mathType, type);
        assert.equal(question.mathDifficulty, difficulty);
        assert.ok(question.mathOperationCount >= 3, "должно быть не менее трёх операций");
        const lower = difficulty === "easy" ? 100 : difficulty === "medium" ? 1000 : 5000;
        const upper = difficulty === "easy" ? 999 : difficulty === "medium" ? 4999 : 9999;
        assert.ok(Number.isInteger(question.correctValue) && question.correctValue >= lower && question.correctValue <= upper,
          `${type}/${difficulty}: ответ вне диапазона ${lower}–${upper}: ${question.correctValue}`);
        const calculated = parseMathExpression(question.prompt, question.correctValue);
        if (type === "equations") {
          assert.ok(Math.abs(calculated.left - calculated.right) < 1e-8,
            `Уравнение не выполняется при x=${question.correctValue}: ${question.prompt}`);
        } else {
          assert.ok(Math.abs(calculated - question.correctValue) < 1e-8,
            `Пример вычисляется в ${calculated}, ожидается ${question.correctValue}: ${question.prompt}`);
        }
        if (difficulty !== "easy") {
          assert.match(question.prompt, /\^/, "средний и сложный уровни должны включать возведение в степень");
          assert.match(question.prompt, /√/, "средний и сложный уровни должны включать квадратный корень");
        }
        assert.match(question.prompt, /[()]/, "должны использоваться скобки");
        generated += 1;
      }
    });
  });
  assert.equal(generated, 3000);
});

check("парсер ответа принимает только от одной до четырёх цифр", () => {
  const question = { correctValue: 1234 };
  assert.deepEqual(GeoMathQuestions.evaluate(question, "1234"), { valid: true, value: 1234, isCorrect: true, distance: 0 });
  assert.equal(GeoMathQuestions.evaluate(question, "123").valid, true);
  ["", "12345", "-123", "12.3", "1 234", "12a"].forEach(value => {
    assert.equal(GeoMathQuestions.evaluate(question, value).valid, false, "Недопустимый ввод: " + value);
  });
});

check("правильный ответ побеждает ошибочный независимо от времени", () => {
  const result = GeoScoring.evaluateMathRound(answer(true, 500), answer(false, 100, 100), { p1: 0, p2: 0 }, null, {}, 10);
  assert.deepEqual([result.p1Delta, result.p2Delta], [2, 1]);
  assert.equal(result.mathWinner, "p1");
  assert.equal(result.speedCompared, false);
});

check("при двух ошибках побеждает более близкое число, даже если соперник быстрее", () => {
  const result = GeoScoring.evaluateMathRound(answer(false, 500, 2), answer(false, 100, 9), { p1: 0, p2: 0 }, null, {}, 10);
  assert.deepEqual([result.p1Delta, result.p2Delta], [2, 1]);
  assert.equal(result.mathWinner, "p1");
  assert.equal(result.fasterPlayer, null);
  assert.equal(result.speedCompared, false);
});

check("при одинаковой точности победитель определяется скоростью", () => {
  const result = GeoScoring.evaluateMathRound(answer(false, 100, 4), answer(false, 250, 4), { p1: 0, p2: 0 }, null, {}, 10);
  assert.deepEqual([result.p1Delta, result.p2Delta], [2, 1]);
  assert.equal(result.mathWinner, "p1");
  assert.equal(result.fasterPlayer, "p1");
  assert.equal(result.speedCompared, true);
});

check("при равной точности и разнице времени до 10 мс фиксируется ничья", () => {
  const result = GeoScoring.evaluateMathRound(answer(true, 100), answer(true, 110), { p1: 0, p2: 0 }, null, {}, 10);
  assert.deepEqual([result.p1Delta, result.p2Delta], [1.5, 1.5]);
  assert.equal(result.roundOutcome, "draw");
  assert.equal(result.simultaneous, true);
});

check("если ответил только один игрок, его база равна +2, а тайм-аут соперника −1", () => {
  const result = GeoScoring.evaluateMathRound(answer(false, 350, 10), { status: "timeout" }, { p1: 0, p2: 0 }, null, {}, 10);
  assert.deepEqual([result.p1Delta, result.p2Delta], [2, -1]);
  assert.equal(result.mathWinner, "p1");
});

check("отказ применяет фактический штраф, право на риск и серии сохраняют общую модель", () => {
  const result = GeoScoring.evaluateMathRound(
    answer(true, 100), { status: "skipped", skipPenalty: -0.5 }, { p1: 2, p2: 1 },
    { enabled: true, choices: { p1: "confident", p2: "cautious" }, autoSelected: { p1: false, p2: false } },
    { confidentCorrectBonus: 0.5, cautiousWrongPenalty: 1, confidentWrongPenalty: 1.5 }, 10
  );
  assert.equal(result.p1BaseDelta, 2);
  assert.equal(result.p1StreakBonus, 1);
  assert.equal(result.p1ConfidenceDelta, 0.5);
  assert.equal(result.p1Delta, 3.5);
  assert.equal(result.p2Delta, -0.5);
  assert.deepEqual(result.streaks, { p1: 3, p2: 0 });
});

check("отдельные цели секретных заданий создаются только при включённой математике", () => {
  const disabled = GeoSecretAssignments.generateOptions({ mathQuestionsEnabled: false }, {
    estimatedRounds: 12, expectedMathRounds: 3, categories: [], difficulties: []
  }, () => 0);
  assert.equal(disabled.some(item => item.type.indexOf("math_") === 0), false);
  const enabled = GeoSecretAssignments.generateOptions({
    mathQuestionsEnabled: true, secretAssignmentsIncludeCategories: false,
    secretAssignmentsIncludeDifficulties: false, secretAssignmentsIncludeUniversal: false,
    secretAssignmentsIncludeMechanics: true
  }, { estimatedRounds: 12, expectedMathRounds: 3, categories: [], difficulties: [] }, () => 0);
  assert.ok(enabled.some(item => item.type === "math_answer_questions"));
  assert.ok(enabled.some(item => item.type === "math_correct_answers"));
  assert.ok(enabled.some(item => item.type === "math_win_rounds"));
});

check("прогресс секретных заданий обрабатывает математический ответ/победу без ошибки", () => {
  const task = { id: "math_win_rounds:1", type: "math_win_rounds", target: 1 };
  const state = {
    enabled: true, phase: "active", options: [task], selectedIds: { p1: task.id, p2: null },
    progress: { p1: 0, p2: 0 }, completed: { p1: false, p2: false }, correctStreak: { p1: 0, p2: 0 }
  };
  GeoSecretAssignments.recordRound(state, {
    roundType: "math", question: { categoryId: null, difficulty: "math" },
    p1: { status: "answered", isCorrect: false, mathDistance: 1 },
    p2: { status: "answered", isCorrect: false, mathDistance: 4 }
  }, { mathWinner: "p1", roundOutcome: "p1_win" }, 10);
  assert.equal(state.progress.p1, 1);
  assert.equal(state.completed.p1, true);
});

check("математические раунды учитываются отдельно от областей и уровней сложности в аналитике", () => {
  const history = [{
    roundId: "m1", roundNumber: 1, roundType: "math", categoryId: null, categoryName: null, difficulty: null,
    mathType: "equations", mathDifficulty: "hard", questionText: "3x + 4 = 1234", correctAnswer: "410",
    p1: { status: "answered", isCorrect: false, responseTimeMs: 200, mathAnswer: 409, mathDistance: 2 },
    p2: { status: "answered", isCorrect: true, responseTimeMs: 300, mathAnswer: 410, mathDistance: 0 },
    p1Delta: 1, p2Delta: 2, p1ScoreAfter: 1, p2ScoreAfter: 2,
    mathWinner: "p2", roundOutcome: "p2_win", speedCompared: false, fasterPlayer: null,
    p1Confidence: { enabled: true, choice: "cautious", outcome: "wrong", modifier: 0 },
    p2Confidence: { enabled: true, choice: "confident", outcome: "correct", modifier: 0.5 }
  }];
  const analytics = GeoMatchAnalytics.build(history);
  assert.equal(analytics.math.played, 1);
  assert.equal(analytics.math.equations, 1);
  assert.equal(analytics.math.difficulties.hard, 1);
  assert.equal(analytics.math.players.p1.wrong, 1);
  assert.equal(analytics.math.players.p2.wins, 1);
  assert.equal(analytics.normalRounds, 0);
  assert.equal(analytics.categories.math, undefined);
  assert.equal(analytics.players.p1.categories.null, undefined);
  assert.equal(analytics.players.p1.difficulties.easy.questions, 0);
  assert.equal(analytics.scoreTimeline[1].categoryId, null);
  assert.equal(analytics.scoreTimeline[1].difficulty, null);
  assert.equal(analytics.scoreTimeline[1].p1Confidence.choice, "cautious");
  assert.equal(analytics.speed.simultaneous.math, 0);
});

check("настройки содержат независимые режимы частоты, типа, уровня и двух таймеров", () => {
  const defaults = new GeoSettings.SettingsManager().state;
  assert.equal(defaults.mathQuestionsEnabled, false);
  assert.equal(defaults.mathFrequencyMode, "fixed");
  assert.deepEqual(defaults.mathTypes, ["examples", "equations"]);
  assert.equal(defaults.mathExampleDifficulty, "medium");
  assert.equal(defaults.mathEquationDifficulty, "medium");
  assert.equal(defaults.mathExampleDurationSec, 20);
  assert.equal(defaults.mathEquationDurationSec, 30);
  const settings = new GeoSettings.SettingsManager();
  settings.update({ mathQuestionsEnabled: true, mathTypes: ["equations"], mathFrequencyMode: "random", mathIntervalMin: 2, mathIntervalMax: 6, mathEquationDifficulty: "hard", mathEquationDurationSec: 45 });
  assert.deepEqual(settings.state.mathTypes, ["equations"]);
  assert.equal(settings.state.mathFrequencyMode, "random");
  assert.equal(settings.state.mathEquationDifficulty, "hard");
  assert.equal(settings.state.mathEquationDurationSec, 45);
});

check("случайная частота математических раундов выбирает новый шанс на каждый слот и кеширует решение", () => {
  const values = [0, 0.9, 0.999999, 0.5]; let index = 0;
  const engine = Object.create(GeoGame.GameEngine.prototype);
  engine.riskRandom = () => values[Math.min(index++, values.length - 1)];
  engine.matchState = {
    mathQuestionsEnabled: true, mathFrequencyMode: "random",
    mathRandomChanceMinPercent: 20, mathRandomChanceMaxPercent: 80,
    mathRoundDecisions: Object.create(null), currentRoundNumber: 1, totalPlayedRounds: 0
  };
  assert.equal(engine.isMathDueForNextRound(), false, "20% шанс проигрывает при броске 90%");
  assert.equal(engine.isMathDueForNextRound(), false, "повторная проверка не перебрасывает шанс");
  assert.equal(engine.matchState.mathRoundDecisions["1:1"].randomChancePercent, 20);
  engine.matchState.currentRoundNumber = 2; engine.matchState.totalPlayedRounds = 1;
  assert.equal(engine.isMathDueForNextRound(), true, "на следующем раунде новый шанс 80% срабатывает при броске 50%");
  assert.equal(engine.matchState.mathRoundDecisions["2:2"].randomChancePercent, 80);
});

check("посимвольное удаление стирает только последний знак и не меняет чужой или уже отправленный ответ", () => {
  const engine = Object.create(GeoGame.GameEngine.prototype);
  engine.matchState = { active: true };
  engine.roundState = {
    roundType: "math", phase: "playing", evaluated: false,
    p1: { status: "pending", mathDraft: "1205" },
    p2: { status: "pending", mathDraft: "77" }
  };
  const changed = [];
  engine.audio = { playMechanicCue(name, player) { changed.push(["audio", name, player]); } };
  engine.ui = { onMathDraftChanged(player, draft) { changed.push(["draft", player, draft]); } };
  assert.equal(engine.handlePlayerMathBackspace(1), true);
  assert.equal(engine.roundState.p1.mathDraft, "120");
  assert.equal(engine.roundState.p2.mathDraft, "77");
  assert.deepEqual(changed.slice(-1)[0], ["draft", 1, "120"]);
  assert.equal(engine.handlePlayerMathBackspace(1), true);
  assert.equal(engine.roundState.p1.mathDraft, "12");
  engine.roundState.p2.status = "answered";
  assert.equal(engine.handlePlayerMathBackspace(2), false, "подтверждённый ответ изменять нельзя");
  engine.roundState.p1.mathDraft = "";
  assert.equal(engine.handlePlayerMathBackspace(1), false, "пустой черновик не перехватывает нажатие");
  engine.roundState.evaluated = true;
  engine.roundState.p1.mathDraft = "9";
  assert.equal(engine.handlePlayerMathBackspace(1), false, "после оценки раунда ответ заблокирован");
});

check("клавиши отказа остаются активными в математическом раунде и не теряются за цифровым режимом", () => {
  const controls = Object.create(GeoControls.ControlsManager.prototype);
  controls.mathInputMode = true;
  controls.isRoundInputActive = true;
  controls.remapState = { active: false };
  controls.settingsManager = { state: { keybinds: { p1: [], p2: [], skip: { p1: "KeyG", p2: "KeyO" } } } };
  const calls = [];
  controls.onPlayerSkip = (player, time) => calls.push(["skip", player, time]);
  controls.onPlayerMathDigit = (player, digit) => calls.push(["digit", player, digit]);
  function send(code) {
    let prevented = false;
    controls._handleKeyDown({ code, repeat: false, preventDefault() { prevented = true; } });
    return prevented;
  }
  assert.equal(send("KeyG"), true);
  assert.equal(send("KeyO"), true);
  assert.deepEqual(calls.map(item => item.slice(0, 2)), [["skip", 1], ["skip", 2]]);
  calls.length = 0;
  assert.equal(send("Digit1"), true);
  assert.deepEqual(calls.map(item => item.slice(0, 3)), [["digit", 1, "1"]]);
});

check("интерфейс и клавиатура включают оба способа ввода и отдельные кнопки очистки", () => {
  const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
  const controls = fs.readFileSync(path.join(root, "js/controls.js"), "utf8");
  const app = fs.readFileSync(path.join(root, "js/app.js"), "utf8");
  const settings = fs.readFileSync(path.join(root, "js/settings.js"), "utf8");
  assert.match(html, /id="math-answer-panel"/);
  assert.match(html, /id="btn-math-clear-p1"/);
  assert.match(html, /id="btn-math-clear-p2"/);
  assert.match(html, /data-math-type="examples"/);
  assert.match(html, /data-math-type="equations"/);
  assert.match(html, /data-math-difficulty="examples"/);
  assert.match(html, /data-math-difficulty="equations"/);
  assert.match(html, /data-setting-number="mathExampleDurationSec"/);
  assert.match(html, /data-setting-number="mathEquationDurationSec"/);
  assert.match(controls, /mathKeys\.mathDigits/);
  assert.match(controls, /mathKeys\.mathConfirm/);
  assert.match(controls, /mathKeys\.mathClear/);
  assert.match(controls, /mathKeys\.mathBackspace/);
  assert.match(app, /Удалить последний символ/);
  assert.match(app, /Очистить всё число/);
  assert.match(settings, /mathBackspace/);
  assert.match(fs.readFileSync(path.join(root, "js/game.js"), "utf8"), /handlePlayerMathBackspace\(playerNum\)/);
  assert.match(settings, /mathDigits:/);
  assert.match(controls, /const skipProfile = this\._profileForPlayer\(1\)/);
  assert.match(controls, /mathKeybinds\.skip\[skipProfile\] === code/);
  assert.match(controls, /!this\.soloMode && mathKeybinds\.skip\.p2 === code/);
  assert.match(controls, /mathKeys\.mathConfirm/);
  assert.match(controls, /mathKeys\.mathClear/);
  assert.match(app, /btn-math-clear-p1/);
  assert.match(app, /btn-math-clear-p2/);
  assert.match(settings, /mathQuestionsEnabled/);
});

check("онлайн-гость отправляет только подтверждённое число, а ключ и черновики удаляются из снимка", () => {
  const app = fs.readFileSync(path.join(root, "js/app.js"), "utf8");
  assert.match(app, /sendCommand\("MATH_CONFIRM"/);
  assert.match(app, /answer:\s*answer/);
  assert.match(app, /delete transmittedQuestion\.correctValue/);
  assert.match(app, /record\.mathDraft = ""/);
  assert.match(app, /record\.mathAnswer = null/);
  assert.match(app, /record\.mathDistance = null/);
});

console.log("Вопросимус — автоматические тесты математической механики");
console.log(JSON.stringify({ passed: true, totalChecks: checks.length, generatedQuestions: 3000, checks }, null, 2));
