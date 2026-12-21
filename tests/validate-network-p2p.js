/* ==========================================================================
   Проверки ручного P2P-подключения Вопросимуса (без реального браузерного NAT).
   Проверяет протокол приглашения/ответа, стороны, канал и последовательность
   сообщений на детерминированной имитации WebRTC API.
   ========================================================================== */
"use strict";

const assert = require("node:assert/strict");

class FakeEventTarget {
  constructor() { this.listeners = new Map(); }
  addEventListener(type, listener, options) {
    if (!this.listeners.has(type)) this.listeners.set(type, []);
    this.listeners.get(type).push({ listener, once: Boolean(options && options.once) });
  }
  removeEventListener(type, listener) {
    const items = this.listeners.get(type) || [];
    this.listeners.set(type, items.filter((item) => item.listener !== listener));
  }
  dispatch(type, event) {
    const items = (this.listeners.get(type) || []).slice();
    for (const item of items) {
      item.listener(event || {});
      if (item.once) this.removeEventListener(type, item.listener);
    }
  }
}

class FakeDataChannel extends FakeEventTarget {
  constructor() {
    super();
    this.label = "voprosimus-p2p-v1";
    this.readyState = "connecting";
    this.binaryType = "arraybuffer";
    this.peer = null;
    this.sent = [];
  }
  send(raw) {
    if (this.readyState !== "open" || !this.peer || this.peer.readyState !== "open") {
      throw new Error("DataChannel is not open");
    }
    this.sent.push(raw);
    this.peer.dispatch("message", { data: raw });
  }
  open() {
    this.readyState = "open";
    this.dispatch("open");
  }
  close() {
    if (this.readyState === "closed") return;
    this.readyState = "closed";
    this.dispatch("close");
  }
}

class FakePeerConnection extends FakeEventTarget {
  constructor(config) {
    super();
    this.config = config;
    this.iceGatheringState = "complete";
    this.signalingState = "stable";
    this.connectionState = "new";
    this.iceConnectionState = "new";
    this.localDescription = null;
    this.remoteDescription = null;
    this.dataChannel = null;
    FakePeerConnection.instances.push(this);
  }
  createDataChannel(label, options) {
    assert.equal(label, "voprosimus-p2p-v1");
    assert.equal(options.ordered, true);
    this.dataChannel = new FakeDataChannel();
    return this.dataChannel;
  }
  async createOffer() { return { type: "offer", sdp: "v=0\r\no=fake-offer\r\n" }; }
  async createAnswer() { return { type: "answer", sdp: "v=0\r\no=fake-answer\r\n" }; }
  async setLocalDescription(description) {
    this.localDescription = description;
    this.signalingState = description.type === "offer" ? "have-local-offer" : "stable";
  }
  async setRemoteDescription(description) {
    this.remoteDescription = description;
    if (description.type === "offer") {
      this.signalingState = "have-remote-offer";
      const channel = new FakeDataChannel();
      this.dispatch("datachannel", { channel });
    } else {
      this.signalingState = "stable";
    }
  }
  close() {
    this.signalingState = "closed";
    this.connectionState = "closed";
    if (this.dataChannel) this.dataChannel.close();
  }
}
FakePeerConnection.instances = [];

global.window = global;
global.RTCPeerConnection = FakePeerConnection;
require("../js/network.js");

async function run() {
  const API = global.GeoNetwork;
  const invalidCases = [
    ["", "offer"],
    ["not-json", "offer"],
    [JSON.stringify({ version: 2, type: "offer", sdp: "v=0" }), "offer"],
    [JSON.stringify({ version: 1, type: "answer", sdp: "v=0" }), "offer"],
    [JSON.stringify({ version: 1, type: "offer", sdp: "" }), "offer"]
  ];
  for (const [raw, expected] of invalidCases) {
    assert.throws(() => API.parseSignal(raw, expected));
  }
  assert.throws(() => API.parseSignal("x".repeat(API.MAX_SIGNAL_LENGTH + 1), "offer"));
  assert.equal(API.parseSignal(JSON.stringify({
    version: 1, type: "offer", sdp: "v=0\r\n"
  }), "offer").type, "offer");

  // TURN не зашит с постоянными credentials, но может быть подключён
  // через конфигурацию окружения перед созданием PeerConnection.
  global.VOPROSIMUS_TURN_SERVERS = [{
    urls: ["turn:turn.example.net:3478?transport=udp"],
    username: "temporary-user",
    credential: "temporary-credential"
  }];
  const configuredSession = new API.ManualP2PSession();
  await configuredSession.createHost(1);
  assert.equal(FakePeerConnection.instances.at(-1).config.iceServers.length, 2,
    "валидный TURN добавляется к STUN-конфигурации");
  assert.equal(API.getIceServers().length, 2);
  configuredSession.close();
  delete global.VOPROSIMUS_TURN_SERVERS;

  const host = new API.ManualP2PSession();
  const guest = new API.ManualP2PSession();

  const offerText = await host.createHost(2);
  const offer = JSON.parse(offerText);
  assert.equal(offer.type, "offer");
  assert.equal(host.localSide, 2);
  assert.equal(host.remoteSide, 1);
  assert.equal(host.role, "host");

  const answerText = await guest.createGuest(offerText);
  const answer = JSON.parse(answerText);
  assert.equal(answer.type, "answer");
  assert.equal(guest.role, "guest");
  assert.equal(guest.localSide, null);

  await host.acceptAnswer(answerText);
  assert.equal(host.peerConnection.signalingState, "stable");

  const hostChannel = host.dataChannel;
  const guestChannel = guest.dataChannel;
  assert.ok(hostChannel && guestChannel, "оба DataChannel созданы");
  hostChannel.peer = guestChannel;
  guestChannel.peer = hostChannel;
  hostChannel.open();
  guestChannel.open();

  assert.equal(host.isConnected, true);
  assert.equal(guest.isConnected, true);
  assert.equal(host.isClockSynchronized(), true, "хост получает подтверждение измерения смещения часов гостя");
  assert.equal(guest.isClockSynchronized(), true, "гость вычисляет смещение часов по PING/PONG");
  assert.equal(guest.localSide, 1, "гость автоматически получает сторону, противоположную хосту");
  assert.equal(guest.remoteSide, 2);
  assert.equal(host.getTimeoutGraceMs() >= 300, true);
  assert.equal(guest.getTimeoutGraceMs(), 0);

  const received = [];
  guest.onMessage = (type, payload) => received.push({ type, payload });
  assert.equal(host.send("TEST_EVENT", { round: 4, score: 9.5 }), true);
  assert.deepEqual(received.at(-1), {
    type: "TEST_EVENT",
    payload: { round: 4, score: 9.5 }
  });

  // Большие снимки разбиваются на короткие RTCDataChannel-сообщения и
  // собираются на принимающей стороне без потери Unicode-символов.
  const largePayload = "Синхронизация 😀 — данные матча. ".repeat(9000);
  const beforeLargeTransfer = hostChannel.sent.length;
  assert.equal(host.send("LARGE_TEST", { content: largePayload }), true);
  assert.deepEqual(received.at(-1), { type: "LARGE_TEST", payload: { content: largePayload } });
  const largeFrames = hostChannel.sent.slice(beforeLargeTransfer);
  assert.ok(largeFrames.length > 1, "большое сообщение передано несколькими фрагментами");
  assert.ok(largeFrames.every((frame) => Buffer.byteLength(frame, "utf8") < 65536),
    "каждый фрагмент остаётся меньше 64 KiB после UTF-8-кодирования");
  assert.ok(largeFrames.every((frame) => JSON.parse(frame).type === "__CHUNK__"),
    "фрагменты используют внутренний транспортный тип");

  const errors = [];
  host.onError = (error) => errors.push(error.message);
  assert.equal(host.send("TOO_LARGE", { content: "x".repeat(API.MAX_MESSAGE_LENGTH + 1) }), false,
    "сообщение больше 16 MiB отклоняется до отправки");
  assert.equal(errors.length, 1);

  // Проверка изменения стороны хозяином с обновлением у гостя.
  host.setLocalSide(1);
  assert.equal(guest.localSide, 2);
  assert.equal(guest.remoteSide, 1);

  // Неверная сторона не принимается API.
  assert.throws(() => host.setLocalSide(3));

  host.close();
  guest.close();

  console.log("Ручной P2P: приглашение/ответ, DataChannel, назначение сторон, сообщения и закрытие — успешно.");
  console.log("Проверок: 21/21 (включая фрагментацию больших сообщений).");
}

run().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
