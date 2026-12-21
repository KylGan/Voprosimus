/* Network timeout grace: accept only on-time clicks that arrive after local expiry. */
"use strict";
const assert = require("node:assert/strict");

global.window = global;
global.document = { addEventListener() {} };
global.addEventListener = () => {};
require("../js/timer.js");
require("../js/game.js");

function makeEngine(graceMs, isRemoteClient) {
  const timer = new GeoTimer.PrecisionRoundTimer();
  const engine = new GeoGame.GameEngine({
    settings: { state: {} },
    stats: {},
    questions: {},
    timer,
    controls: { setRoundInputActive() {} },
    audio: { playSelect() {}, setTimerPressure() {}, stopTimerCues() {} },
    ui: {},
    networkTiming: {
      getTimeoutGraceMs: () => graceMs,
      getThresholdMs: () => 10,
      isRemoteClient: () => Boolean(isRemoteClient)
    }
  });
  const now = performance.now();
  timer.durationMs = 1000;
  timer.startTimePerf = now - 1020;
  timer.accumulatedPauseMs = 0;
  timer.isRunning = false;
  timer.isPaused = false;
  engine.matchState.active = true;
  engine.roundState.phase = "playing";
  engine.roundState.evaluated = false;
  engine.roundState.question = {
    id: "test",
    correctIndex: 0,
    options: [{ text: "A" }, { text: "B" }, { text: "C" }, { text: "D" }],
    difficulty: "easy"
  };
  return engine;
}

async function run() {
  const engine = makeEngine(300);
  let timedOut = false;
  engine._scheduleTimeoutWithNetworkGrace(() => { timedOut = true; });
  const deadline = engine.timer.startTimePerf + engine.timer.durationMs;

  assert.equal(engine.networkTimeoutGraceUntilPerf > performance.now(), true);
  assert.equal(engine.handlePlayerInput(1, 0, deadline - 20), true,
    "пакет с временной меткой до дедлайна принимается в сетевом grace-окне");
  assert.equal(engine.roundState.p1.status, "answered");
  assert.equal(engine.roundState.p1.responseTimeMs, 980);

  const engineLate = makeEngine(300);
  engineLate._scheduleTimeoutWithNetworkGrace(() => {});
  const lateDeadline = engineLate.timer.startTimePerf + engineLate.timer.durationMs;
  assert.equal(engineLate.handlePlayerInput(1, 0, lateDeadline + 5), undefined);
  assert.equal(engineLate.roundState.p1.status, "pending",
    "ответ с временной меткой после дедлайна отклоняется даже в grace-окне");

  const engineExpired = makeEngine(300);
  engineExpired._scheduleTimeoutWithNetworkGrace(() => {});
  engineExpired.networkTimeoutGraceUntilPerf = performance.now() - 1;
  const expiredDeadline = engineExpired.timer.startTimePerf + engineExpired.timer.durationMs;
  assert.equal(engineExpired.handlePlayerInput(1, 0, expiredDeadline - 50), undefined);
  assert.equal(engineExpired.roundState.p1.status, "pending",
    "после окончания grace-окна запоздавшие сообщения не принимаются");

  // Проверь, что планировщик действительно выполняет timeout ровно один раз.
  const engineTimer = makeEngine(25);
  let calls = 0;
  engineTimer._scheduleTimeoutWithNetworkGrace(() => { calls += 1; });
  await new Promise((resolve) => setTimeout(resolve, 45));
  assert.equal(calls, 1);
  assert.equal(engineTimer.networkTimeoutGraceUntilPerf, 0);
  assert.equal(engineTimer.networkTimeoutGraceTimeoutId, null);

  let inputEnabled = true;
  const guest = new GeoGame.GameEngine({
    settings: { state: {} },
    stats: {},
    questions: {},
    timer: new GeoTimer.PrecisionRoundTimer(),
    controls: { setRoundInputActive(value) { inputEnabled = value; } },
    audio: {},
    ui: {},
    networkTiming: { isRemoteClient: () => true, getTimeoutGraceMs: () => 0 }
  });
  guest.matchState.active = true;
  guest.roundState.phase = "playing";
  guest.pauseRoundOnFocusLoss();
  assert.equal(inputEnabled, true, "потеря фокуса гостем не блокирует его управление локально");

  console.log("Сетевое окно задержанных пакетов и защита фокуса гостя: 9/9 проверок пройдены.");
}

run().catch((error) => { console.error(error); process.exitCode = 1; });
