/* Автотесты контрольных раундов. Запуск: node tests/validate-special-rounds.js */
"use strict";
const assert = require("node:assert/strict");
const path = require("node:path");
const root = path.resolve(__dirname, "..");
const storage = new Map();
global.window = global;
global.localStorage = { getItem(k) { return storage.get(k) || null; }, setItem(k, v) { storage.set(k, String(v)); }, removeItem(k) { storage.delete(k); } };
global.document = { hidden: false, documentElement: { setAttribute() {} }, body: { classList: { add() {}, remove() {} } }, addEventListener() {} };
global.addEventListener = function () {};
[
  "js/data.js", "js/flags.js", "js/scoring.js", "js/timer.js", "js/category-registry.js",
  "js/categories/mathematics.js", "js/categories/biology.js", "js/categories/physics.js", "js/categories/chemistry.js",
  "js/categories/astronomy.js", "js/categories/history.js", "js/categories/literature.js", "js/categories/informatics.js",
  "js/categories/geography.js", "js/categories/logic.js", "js/questions.js", "js/statistics.js", "js/match-analytics.js", "js/settings.js", "js/game.js"
].forEach(f => require(path.join(root, f)));
const checks = [];
function check(name, fn) { fn(); checks.push(name); }
const answer = (correct, ms) => ({ status: "answered", selectedIndex: 0, selectedLabel: correct ? "Верно" : "Ошибка", isCorrect: correct, responseTimeMs: ms });
const timeout = () => ({ status: "timeout", selectedIndex: null, selectedLabel: "Время вышло", isCorrect: false, responseTimeMs: null });

// Начисление и граница одновременности.
check("special: только P1 правильно → +10/−5", () => assert.deepEqual([GeoScoring.evaluateSpecialRound(answer(true, 100), answer(false, 200)).p1Delta, GeoScoring.evaluateSpecialRound(answer(true, 100), answer(false, 200)).p2Delta], [10, -5]));
check("special: только P2 правильно, соперник timeout → −5/+10", () => { const r = GeoScoring.evaluateSpecialRound(timeout(), answer(true, 200)); assert.deepEqual([r.p1Delta, r.p2Delta], [-5, 10]); });
check("special: P1 быстрее → +7/+3", () => { const r = GeoScoring.evaluateSpecialRound(answer(true, 100), answer(true, 200)); assert.deepEqual([r.p1Delta, r.p2Delta], [7, 3]); });
check("special: P2 быстрее → +3/+7", () => { const r = GeoScoring.evaluateSpecialRound(answer(true, 200), answer(true, 100)); assert.deepEqual([r.p1Delta, r.p2Delta], [3, 7]); });
check("special: разница 9,9 мс → +5/+5", () => { const r = GeoScoring.evaluateSpecialRound(answer(true, 100), answer(true, 109.9)); assert.deepEqual([r.p1Delta, r.p2Delta], [5, 5]); });
check("special: разница 10 мс включительно → +5/+5", () => { const r = GeoScoring.evaluateSpecialRound(answer(true, 100), answer(true, 110)); assert.deepEqual([r.p1Delta, r.p2Delta], [5, 5]); });
check("special: разница 10,1 мс → +7/+3", () => { const r = GeoScoring.evaluateSpecialRound(answer(true, 100), answer(true, 110.1)); assert.deepEqual([r.p1Delta, r.p2Delta], [7, 3]); });
check("special: оба ошиблись → −5/−5", () => { const r = GeoScoring.evaluateSpecialRound(answer(false, 100), answer(false, 200)); assert.deepEqual([r.p1Delta, r.p2Delta], [-5, -5]); });
check("special: оба timeout → −5/−5", () => { const r = GeoScoring.evaluateSpecialRound(timeout(), timeout()); assert.deepEqual([r.p1Delta, r.p2Delta], [-5, -5]); });
check("special: ошибка + timeout → −5/−5", () => { const r = GeoScoring.evaluateSpecialRound(answer(false, 100), timeout()); assert.deepEqual([r.p1Delta, r.p2Delta], [-5, -5]); });
check("обычный и special используют общий порог 10 мс", () => { assert.equal(GeoScoring.SIMULTANEOUS_THRESHOLD_MS, 10); assert.equal(GeoScoring.evaluateRound(answer(true, 100), answer(true, 110), "hard").situationCode, "BOTH_CORRECT_SIMULTANEOUS"); assert.equal(GeoScoring.evaluateSpecialRound(answer(true, 100), answer(true, 110)).situationCode, "SPECIAL_BOTH_CORRECT_SIMULTANEOUS"); });
check("special не возвращает изменённые серии/компенсации", () => { const r = GeoScoring.evaluateSpecialRound(answer(true, 100), answer(false, 200)); assert.equal("streaks" in r, false); assert.equal(r.p1StreakBonus + r.p2StreakBonus, 0); assert.equal(r.p1CompensatedPenalty || r.p2CompensatedPenalty, false); });

// Настройки и случайные значения.
check("дефолтное состояние — special выключен", () => { storage.clear(); const s = new GeoSettings.SettingsManager(); assert.equal(s.state.specialQuestionsEnabled, false); assert.equal(s.state.specialFixedInterval, 5); assert.equal(s.state.specialFixedDurationSec, 20); });
check("старые сохранённые настройки загружаются без новых полей", () => { storage.set("voprosimus_settings_v1", JSON.stringify({ rounds: 12, difficulty: "easy" })); const s = new GeoSettings.SettingsManager(); assert.equal(s.state.rounds, 12); assert.equal(s.state.specialQuestionsEnabled, false); assert.deepEqual([s.state.specialIntervalMin, s.state.specialIntervalMax], [3, 7]); });
check("параметры special сохраняются и восстанавливаются", () => { const s = new GeoSettings.SettingsManager(); s.update({ specialQuestionsEnabled: true, specialFrequencyMode: "random", specialIntervalMin: 4, specialIntervalMax: 9, specialTimeMode: "random", specialTimeMinSec: 12, specialTimeMaxSec: 28 }); const r = new GeoSettings.SettingsManager(); assert.equal(r.state.specialQuestionsEnabled, true); assert.equal(r.state.specialFrequencyMode, "random"); assert.deepEqual([r.state.specialIntervalMin, r.state.specialIntervalMax], [4, 9]); assert.equal(r.state.specialTimeMode, "random"); assert.deepEqual([r.state.specialTimeMinSec, r.state.specialTimeMaxSec], [12, 28]); });
check("четыре комбинации фиксированной и случайной частоты/длительности независимы", () => { const s = new GeoSettings.SettingsManager(); [["fixed", "fixed"], ["fixed", "random"], ["random", "fixed"], ["random", "random"]].forEach(([f, t]) => { s.update({ specialFrequencyMode: f, specialTimeMode: t }); assert.equal(s.state.specialFrequencyMode, f); assert.equal(s.state.specialTimeMode, t); }); });
check("конфликтующие диапазоны исправляются без min > max", () => { const s = GeoSettings.normalizeSpecialSettings({ specialIntervalMin: 9, specialIntervalMax: 4, specialTimeMinSec: 30, specialTimeMaxSec: 15 }); assert.ok(s.specialIntervalMin <= s.specialIntervalMax); assert.ok(s.specialTimeMinSec <= s.specialTimeMaxSec); });
check("рандом частоты включает минимум и максимум", () => { assert.equal(GeoGame.randomIntInclusive(3, 7, () => 0), 3); assert.equal(GeoGame.randomIntInclusive(3, 7, () => .999999999), 7); });
check("рандом времени включает минимум и максимум", () => { assert.equal(GeoGame.randomIntInclusive(15, 30, () => 0), 15); assert.equal(GeoGame.randomIntInclusive(15, 30, () => .999999999), 30); });

// Только hard, выбранные категории, общий запрет повторов по ID и контенту.
const chosenCats = ["mathematics", "physics", "history"];
check("special выбирает hard при обычной сложности easy", () => { const g = new GeoQuestions.QuestionGenerator(QuestionCategoryRegistry); g.resetAllBags(); const q = g.selectSpecialQuestion(chosenCats, "easy", 0); assert.ok(q && q.difficulty === "hard" && chosenCats.includes(q.categoryId)); });
check("special выбирает hard при обычной сложности medium", () => { const g = new GeoQuestions.QuestionGenerator(QuestionCategoryRegistry); g.resetAllBags(); assert.equal(g.selectSpecialQuestion(chosenCats, "medium", 0).difficulty, "hard"); });
check("special выбирает hard при обычной сложности all", () => { const g = new GeoQuestions.QuestionGenerator(QuestionCategoryRegistry); g.resetAllBags(); assert.equal(g.selectSpecialQuestion(chosenCats, "all", 0).difficulty, "hard"); });
check("обычный вопрос не повторяется как обычный", () => { const g = new GeoQuestions.QuestionGenerator(QuestionCategoryRegistry); g.resetAllBags(); const a = g.generateQuestion(["mathematics"], "easy"); g.registerUsed(a); const b = g.generateQuestion(["mathematics"], "easy"); assert.ok(b && b.id !== a.id); });
check("уже использованный обычный вопрос исключён из special-пула", () => { const g = new GeoQuestions.QuestionGenerator(QuestionCategoryRegistry); g.resetAllBags(); const q = g.generateQuestion(["mathematics"], "hard"); g.registerUsed(q); const s = g.selectSpecialQuestion(["mathematics"], "easy", 0); assert.ok(s && s.id !== q.id); });
check("special-вопрос исключается из последующего обычного пула", () => { const g = new GeoQuestions.QuestionGenerator(QuestionCategoryRegistry); g.resetAllBags(); const s = g.selectSpecialQuestion(["mathematics"], "easy", 0); g.registerUsed(s); const q = g.generateQuestion(["mathematics"], "all"); assert.ok(q && q.id !== s.id); });
check("контрольные вопросы не повторяются между собой", () => { const g = new GeoQuestions.QuestionGenerator(QuestionCategoryRegistry); g.resetAllBags(); const a = g.selectSpecialQuestion(chosenCats, "easy", 0); g.registerUsed(a); const b = g.selectSpecialQuestion(chosenCats, "easy", 0); assert.ok(b && b.id !== a.id); });
check("реестр хранит ID и fingerprint фактически показанного вопроса", () => { const g = new GeoQuestions.QuestionGenerator(QuestionCategoryRegistry); g.resetAllBags(); const q = g.generateQuestion(["mathematics"], "easy"); g.registerUsed(q); const u = g.getUsedRegistrySnapshot(); assert.ok(u.ids.includes(q.id) && u.fingerprints.length === 1); });
check("точный содержательный дубль с другим ID не выбирается", () => { const opts = ["А", "Б", "В", "Г"].map((text, i) => ({ id: "o" + i, text })); const q1 = { id: "x1", question: "Один и тот же вопрос?", difficulty: "easy", options: opts, correctOptionId: "o0" }; const q2 = { id: "x2", question: "Один и тот же вопрос?", difficulty: "hard", options: opts, correctOptionId: "o0" }; const c = { id: "d", name: "Дубли", questions: [q1, q2] }; const r = { get: id => id === "d" ? c : null, getAll: () => [c] }; const g = new GeoQuestions.QuestionGenerator(r); g.registerUsed(q1); assert.equal(g.selectSpecialQuestion(["d"], "all", 0), null); });
check("дубль hard/easy с разными ID резервирует один нормальный вопрос", () => { const opts = ["А", "Б", "В", "Г"].map((text, i) => ({ id: "o" + i, text })); const q1 = { id: "easy-copy", question: "Идентичный по содержанию вопрос?", difficulty: "easy", options: opts, correctOptionId: "o0" }; const q2 = { id: "hard-copy", question: "Идентичный по содержанию вопрос?", difficulty: "hard", options: opts.slice().reverse(), correctOptionId: "o0" }; const c = { id: "d", name: "Дубли", questions: [q1, q2] }; const r = { get: id => id === "d" ? c : null, getAll: () => [c] }; const g = new GeoQuestions.QuestionGenerator(r); assert.equal(g.getAvailableCount(["d"], "easy"), 1); assert.equal(g.selectSpecialQuestion(["d"], "easy", 1), null); });
check("выбор special не изменяет исходную запись hard-вопроса", () => { const g = new GeoQuestions.QuestionGenerator(QuestionCategoryRegistry); g.resetAllBags(); const q = QuestionCategoryRegistry.get("chemistry").questions.find(x => x.difficulty === "hard"); const before = JSON.stringify(q); const selected = g.selectSpecialQuestion(["chemistry"], "easy", 0); assert.ok(selected && selected.difficulty === "hard"); assert.equal(JSON.stringify(q), before); });
check("после исчерпания нормального пула генератор возвращает null, не повтор", () => { const g = new GeoQuestions.QuestionGenerator(QuestionCategoryRegistry); g.resetAllBags(); const total = QuestionCategoryRegistry.get("mathematics").questions.filter(q => q.difficulty === "easy").length; for (let i = 0; i < total; i++) { const q = g.generateQuestion(["mathematics"], "easy"); assert.ok(q); g.registerUsed(q); } assert.equal(g.generateQuestion(["mathematics"], "easy"), null); });
check("предпросмотр меню не считает вопросы предыдущего матча использованными", () => { const g = new GeoQuestions.QuestionGenerator(QuestionCategoryRegistry); g.resetAllBags(); const total = g.getAvailableCount(["mathematics"], "easy", true); const q = g.generateQuestion(["mathematics"], "easy"); g.registerUsed(q); assert.equal(g.getAvailableCount(["mathematics"], "easy"), total - 1); assert.equal(g.getAvailableCount(["mathematics"], "easy", true), total); g.resetAllBags(); assert.equal(g.getAvailableCount(["mathematics"], "easy"), total); });
check("special пропускается, если кандидат уменьшит нормальный пул ниже остатка матчевых вопросов", () => { const g = new GeoQuestions.QuestionGenerator(QuestionCategoryRegistry); g.resetAllBags(); assert.equal(g.selectSpecialQuestion(["mathematics"], "all", 1000), null); });

// Статистика — отдельная, без обновления серий и обычных счётчиков.
check("special статистика меняет общий счёт, но сохраняет серии", () => { const s = new GeoStats.StatisticsManager(); s.currentMatch.p1.currentStreak = 4; s.currentMatch.p2.currentStreak = 2; const before = [s.currentMatch.p1.currentStreak, s.currentMatch.p2.currentStreak]; const r = GeoScoring.evaluateSpecialRound(answer(true, 700), answer(false, 900)); s.recordSpecialRoundResult(answer(true, 700), answer(false, 900), r); assert.deepEqual([s.currentMatch.p1.currentStreak, s.currentMatch.p2.currentStreak], before); assert.deepEqual([s.currentMatch.p1.score, s.currentMatch.p2.score], [10, -5]); assert.equal(s.currentMatch.p1.roundsPlayed, 0); assert.equal(s.currentMatch.p1.specialReward10Count, 1); assert.equal(s.currentMatch.p2.specialPenalty5Count, 1); });

// Полный тест матча: 3 обычных раунда, контрольный после последнего, затем финиш.
const tasks = []; const nativeSetTimeout = global.setTimeout; const nativeClearTimeout = global.clearTimeout; let nextTaskId = 1;
global.setTimeout = (fn, delay) => { const t = { id: nextTaskId++, fn, delay, cancelled: false }; tasks.push(t); return t.id; };
global.clearTimeout = id => { const t = tasks.find(x => x.id === id); if (t) t.cancelled = true; };
function runTask(delay) { const i = tasks.findIndex(x => !x.cancelled && (delay == null || x.delay === delay)); assert.ok(i >= 0, "таймер не найден: " + delay); tasks.splice(i, 1)[0].fn(); }
class MockTimer { constructor() { this.isRunning = false; this.isPaused = false; } stop() { this.isRunning = false; this.isPaused = false; } start(sec, callbacks) { this.durationMs = sec * 1000; this.callbacks = callbacks; this.isRunning = true; } canAcceptAnswer() { return this.isRunning && !this.isPaused; } getElapsedMs(t) { return t; } pause() { this.isPaused = true; } resume() { this.isPaused = false; } }

check("диапазоны частоты и времени контрольных вопросов ограничиваются установленными пределами", () => {
  const normalized = GeoSettings.normalizeSpecialSettings({
    specialFixedInterval: 1000, specialIntervalMin: 0, specialIntervalMax: 1200,
    specialFixedDurationSec: 0, specialTimeMinSec: 1, specialTimeMaxSec: 999
  });
  assert.equal(normalized.specialFixedInterval, 999);
  assert.deepEqual([normalized.specialIntervalMin, normalized.specialIntervalMax], [1, 999]);
  assert.equal(normalized.specialFixedDurationSec, 1);
  assert.equal(normalized.specialTimeMaxSec, 180);
});
const cfg = { rounds: 4, durationMode: "rounds", targetScore: 20, roundDurationSec: 15, enabledCategories: ["mathematics"], difficulty: "easy", autoNextRound: false, autoNextDelaySec: 4, specialQuestionsEnabled: true, specialFrequencyMode: "fixed", specialFixedInterval: 3, specialIntervalMin: 3, specialIntervalMax: 7, specialTimeMode: "fixed", specialFixedDurationSec: 20, specialTimeMinSec: 15, specialTimeMaxSec: 30 };
const stats = new GeoStats.StatisticsManager(); const gen = new GeoQuestions.QuestionGenerator(QuestionCategoryRegistry); const timer = new MockTimer();
const controls = { setRoundInputActive(active) { this.active = active; } };
const audio = { startBackgroundMusic() {}, stopBackgroundMusic() {}, playSelect() {}, playTimeout() {}, playCorrect() {}, playWrong() {}, playMatchFinish() {}, playTimerWarn() {}, playSpecialStart() {} };
const events = { intro: 0, finish: null, matchRecord: null, starts: [] };
const engine = new GeoGame.GameEngine({ settings: { state: cfg }, stats, questions: gen, timer, controls, audio, ui: { onSpecialRoundIntro() { events.intro++; }, onRoundStart(ms, rs) { events.starts.push({ type: rs.roundType, q: rs.question }); }, onMatchFinish(m, metrics, record) { events.finish = m; events.matchRecord = record; } } });
function finishCurrentNormal() { const q = engine.roundState.question; engine.handlePlayerInput(1, q.correctIndex, 100); engine.handlePlayerInput(2, (q.correctIndex + 1) % 4, 160); assert.equal(engine.roundState.phase, "resolving"); runTask(550); assert.equal(engine.roundState.phase, "summary"); }
check("интеграция: контрольный раунд занимает один слот общего лимита: три обычных и один контрольный", () => { engine.startMatch(); for (let i = 0; i < 2; i++) { finishCurrentNormal(); engine.proceedAfterSummary(); } finishCurrentNormal(); assert.equal(engine.matchState.currentRoundNumber, 3); assert.equal(engine.matchState.totalRounds, 4); engine.proceedAfterSummary(); assert.equal(engine.matchState.active, true); assert.equal(engine.roundState.phase, "intro"); assert.equal(engine.roundState.roundType, "special"); assert.equal(timer.isRunning, false); assert.equal(events.intro, 1); });
check("интеграция: заставка завершается до старта 20-секундного таймера", () => { runTask(GeoGame.SPECIAL_INTRO_DURATION_MS); assert.equal(engine.roundState.phase, "playing"); assert.equal(engine.roundState.question.difficulty, "hard"); assert.equal(timer.durationMs, 20000); assert.equal(timer.isRunning, true); });
check("интеграция: после первого ответа общий таймер продолжает идти для второго", () => { const q = engine.roundState.question; engine.handlePlayerInput(1, q.correctIndex, 500); assert.equal(engine.roundState.p1.status, "answered"); assert.equal(engine.roundState.p2.status, "pending"); assert.equal(timer.isRunning, true); });
check("интеграция: тайм-аут второго игрока после первого ответа не прерывает раунд и даёт +10/−5", () => { const streaks = { ...engine.streaks }; const statsStreaks = [stats.currentMatch.p1.currentStreak, stats.currentMatch.p2.currentStreak]; assert.deepEqual(streaks, { p1: 3, p2: 0 }); assert.deepEqual(statsStreaks, [3, 0]); timer.callbacks.onTimeout(); assert.equal(engine.roundState.p2.status, "timeout"); assert.equal(engine.roundState.phase, "resolving"); assert.deepEqual(engine.streaks, streaks); assert.deepEqual([stats.currentMatch.p1.currentStreak, stats.currentMatch.p2.currentStreak], statsStreaks); runTask(550); assert.equal(stats.currentMatch.p1.specialReward10Count, 1); assert.equal(stats.currentMatch.p2.specialPenalty5Count, 1); assert.equal(stats.currentMatch.p1.roundsPlayed, 3); assert.equal(stats.currentMatch.p2.roundsPlayed, 3); assert.deepEqual(engine.streaks, { p1: 3, p2: 0 }); });
check("интеграция: журнал специального раунда сохраняет ID, время, ответы, тайм-аут и дельты", () => { const h = stats.currentMatch.roundHistory; assert.equal(h.length, 4); const x = h[3]; assert.equal(x.roundType, "special"); assert.equal(x.durationSec, 20); assert.ok(x.questionId); assert.equal(x.p1.responseTimeMs, 500); assert.equal(x.p2.status, "timeout"); assert.equal(x.p2.responseTimeMs, null); assert.deepEqual([x.p1Delta, x.p2Delta], [10, -5]); });
check("интеграция: после последнего контрольного раунда завершается матч с 4 событиями", () => { engine.proceedAfterSummary(); assert.equal(engine.matchState.active, false); assert.equal(events.finish.rounds, 4); assert.equal(engine.matchState.specialRoundsPlayed, 1); assert.equal(stats.currentMatch.p1.specialQuestionsPlayed, 1); assert.equal(stats.currentMatch.roundHistory.filter(x => x.roundType === "special").length, 1); });
check("интеграция: журнал хранит категорию, сложность, формулировку и счёт после каждого события", () => { const h = stats.currentMatch.roundHistory; assert.ok(h[0].categoryId); assert.ok(h[0].categoryName); assert.ok(h[0].questionText); assert.ok(["easy", "medium", "hard"].includes(h[0].difficulty)); assert.equal(h[0].p1ScoreAfter, 1); assert.equal(h[3].p1ScoreAfter, stats.currentMatch.p1.score); });
check("интеграция: итоговый журнал матча согласован с реальным счётом и содержит полную временную шкалу", () => { assert.ok(events.matchRecord); assert.equal(events.matchRecord.analytics.roundCount, 4); assert.equal(events.matchRecord.analytics.scoreTimeline.length, 5); assert.equal(events.matchRecord.scoreAudit.scoreConsistent, true); assert.equal(events.matchRecord.scoreAudit.historyComplete, true); assert.equal(events.matchRecord.summary.normalRounds, 3); assert.equal(events.matchRecord.summary.specialRounds, 1); });
check("отключённые контрольные вопросы не определяют следующий интервал", () => { const old = cfg.specialQuestionsEnabled; cfg.specialQuestionsEnabled = false; const e = new GeoGame.GameEngine({ settings: { state: cfg }, stats: new GeoStats.StatisticsManager(), questions: new GeoQuestions.QuestionGenerator(QuestionCategoryRegistry), timer: new MockTimer(), controls: { setRoundInputActive() {} }, audio, ui: {} }); assert.equal(e.getNextSpecialRoundInterval(), null); cfg.specialQuestionsEnabled = old; });
check("выключенный режим проводит только обычные раунды без заставки и дополнительного события", () => { const cfgDisabled = { ...cfg, rounds: 1, specialQuestionsEnabled: false }; const st = new GeoStats.StatisticsManager(); const tm = new MockTimer(); const ev = { intro: 0, finish: null }; const e = new GeoGame.GameEngine({ settings: { state: cfgDisabled }, stats: st, questions: new GeoQuestions.QuestionGenerator(QuestionCategoryRegistry), timer: tm, controls: { setRoundInputActive() {} }, audio, ui: { onSpecialRoundIntro() { ev.intro++; }, onMatchFinish(m) { ev.finish = m; } } }); e.startMatch(); assert.equal(e.roundState.roundType, "normal"); assert.equal(ev.intro, 0); const q = e.roundState.question; e.handlePlayerInput(1, q.correctIndex, 100); e.handlePlayerInput(2, (q.correctIndex + 1) % 4, 200); runTask(550); e.proceedAfterSummary(); assert.equal(ev.finish.rounds, 1); assert.equal(e.matchState.specialRoundsPlayed, 0); assert.equal(ev.intro, 0); });
check("фиксированные интервалы 3, 5 и 10 раундов сохраняются предсказуемо", () => { cfg.specialQuestionsEnabled = true; cfg.specialFrequencyMode = "fixed"; const e = new GeoGame.GameEngine({ settings: { state: cfg }, stats: new GeoStats.StatisticsManager(), questions: gen, timer: new MockTimer(), controls: { setRoundInputActive() {} }, audio, ui: {} }); [3, 5, 10].forEach(v => { cfg.specialFixedInterval = v; assert.equal(e.getNextSpecialRoundInterval(), v); }); });
check("случайная частота контрольных вопросов выбирает шанс заново на каждом раунде, время остаётся диапазоном секунд", () => {
  const values = [0, 0.9, 0.999999, 0.5]; let index = 0;
  cfg.specialFrequencyMode = "random";
  const e = new GeoGame.GameEngine({ settings: { state: cfg }, stats: new GeoStats.StatisticsManager(), questions: gen, timer: new MockTimer(), controls: { setRoundInputActive() {} }, audio, ui: {}, riskRandom: () => values[Math.min(index++, values.length - 1)] });
  e.matchState = { active: true, specialQuestionsEnabled: true, specialFrequencyMode: "random",
    specialRandomChanceMinPercent: 20, specialRandomChanceMaxPercent: 80,
    specialRoundDecisions: Object.create(null), currentRoundNumber: 1, totalPlayedRounds: 1 };
  assert.equal(e.shouldStartSpecialRound(), false, "20% шанс проигрался при roll=90%");
  assert.equal(e.shouldStartSpecialRound(), false, "повторная проверка не выполняет новый бросок");
  assert.equal(e.matchState.specialRoundDecisions["1:1"].randomChancePercent, 20);
  e.matchState.currentRoundNumber = 2; e.matchState.totalPlayedRounds = 2;
  assert.equal(e.shouldStartSpecialRound(), true, "на следующем раунде 80% шанс срабатывает при roll=50%");
  assert.equal(e.matchState.specialRoundDecisions["2:2"].randomChancePercent, 80);
  assert.equal(e.getNextSpecialRoundInterval(), null, "случайный режим больше не планирует интервалы раундов");
  const prev = Math.random; try {
    cfg.specialTimeMode = "random"; cfg.specialTimeMinSec = 15; cfg.specialTimeMaxSec = 30;
    Math.random = () => 0; assert.equal(e.getSpecialRoundDuration(), 15);
    Math.random = () => 0.999999999; assert.equal(e.getSpecialRoundDuration(), 30);
  } finally { Math.random = prev; cfg.specialFrequencyMode = "fixed"; cfg.specialTimeMode = "fixed"; }
});
check("повторный запуск нового матча очищает общий реестр только на старте матча", () => { const before = gen.getUsedRegistrySnapshot().ids.length; assert.ok(before > 0); engine.startMatch(); assert.equal(engine.matchState.currentRoundNumber, 1); assert.equal(gen.getUsedRegistrySnapshot().ids.length, 1); engine.abortMatch(); });
check("при исчерпании контрольного пула специальный вопрос пропускается без очков, слот занимает обычный раунд", () => {
  const cfgSkip = { ...cfg, rounds: 4, difficulty: "easy", specialQuestionsEnabled: true, specialFrequencyMode: "fixed", specialFixedInterval: 3, specialTimeMode: "fixed" };
  const base = new GeoQuestions.QuestionGenerator(QuestionCategoryRegistry);
  const limited = { resetAllBags: () => base.resetAllBags(), getAvailableCount: (...a) => base.getAvailableCount(...a), generateQuestion: (...a) => base.generateQuestion(...a), registerUsed: q => base.registerUsed(q), selectSpecialQuestion: () => null };
  const ss = new GeoStats.StatisticsManager(); const tt = new MockTimer(); const skipped = { count: 0, finish: null };
  const e = new GeoGame.GameEngine({ settings: { state: cfgSkip }, stats: ss, questions: limited, timer: tt, controls: { setRoundInputActive() {} }, audio, ui: { onSpecialRoundSkipped() { skipped.count++; }, onMatchFinish(m) { skipped.finish = m; } } });
  e.startMatch();
  for (let n = 0; n < 3; n++) {
    const q = e.roundState.question; e.handlePlayerInput(1, q.correctIndex, 100); e.handlePlayerInput(2, (q.correctIndex + 1) % 4, 200); runTask(550);
    if (n < 2) e.proceedAfterSummary();
  }
  const scoreBefore = [ss.currentMatch.p1.score, ss.currentMatch.p2.score]; const streaksBefore = { ...e.streaks };
  e.proceedAfterSummary();
  assert.equal(skipped.count, 1); assert.equal(e.matchState.active, true); assert.equal(e.matchState.totalPlayedRounds, 4);
  assert.equal(e.matchState.specialRoundsPlayed, 0); assert.equal(e.roundState.roundType, "normal");
  assert.deepEqual([ss.currentMatch.p1.score, ss.currentMatch.p2.score], scoreBefore); assert.deepEqual(e.streaks, streaksBefore);
  const finalQuestion = e.roundState.question; e.handlePlayerInput(1, finalQuestion.correctIndex, 100); e.handlePlayerInput(2, (finalQuestion.correctIndex + 1) % 4, 200); runTask(550); e.proceedAfterSummary();
  assert.equal(e.matchState.active, false); assert.equal(skipped.finish.rounds, 4); assert.equal(ss.currentMatch.roundHistory.length, 4); assert.equal(ss.currentMatch.p1.specialQuestionsPlayed, 0);
});

global.setTimeout = nativeSetTimeout; global.clearTimeout = nativeClearTimeout;
console.log("Вопросимус — автоматические тесты контрольных раундов");
console.log(JSON.stringify({ passed: true, totalChecks: checks.length, checks }, null, 2));
