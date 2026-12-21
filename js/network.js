/* ==========================================================================
   ВОПРОСИМУС — РУЧНОЕ P2P-СОЕДИНЕНИЕ (WebRTC DataChannel)
   Без собственного сервера сигнализации: игроки вручную обмениваются SDP.
   Внешний STUN используется только для обнаружения сетевых адресов.
   ========================================================================== */
(function (global) {
  "use strict";

  const SIGNAL_VERSION = 1;
  const MAX_SIGNAL_LENGTH = 300000;
  // Ограничиваем общий размер transfer, а большие снимки передаём частями:
  // отдельные RTCDataChannel-сообщения остаются меньше типового лимита 64 KiB.
  const MAX_MESSAGE_LENGTH = 16 * 1024 * 1024;
  const CHUNK_DATA_LENGTH = 12 * 1024;
  const MAX_CHUNKS = Math.ceil(MAX_MESSAGE_LENGTH / CHUNK_DATA_LENGTH) + 1;
  const MAX_BUFFERED_AMOUNT = 256 * 1024;
  const CHANNEL_LABEL = "voprosimus-p2p-v1";
  const STUN_SERVERS = [{ urls: "stun:stun.l.google.com:19302" }];

  function getIceServers() {
    const configured = Array.isArray(global.VOPROSIMUS_TURN_SERVERS) ? global.VOPROSIMUS_TURN_SERVERS : [];
    const turnServers = configured.filter(function (server) {
      if (!server || typeof server !== "object" || typeof server.username !== "string" ||
          typeof server.credential !== "string" || !server.username || !server.credential) return false;
      const urls = Array.isArray(server.urls) ? server.urls : [server.urls];
      return urls.length > 0 && urls.every(function (url) {
        return typeof url === "string" && /^turns?:/i.test(url);
      });
    }).map(function (server) {
      return { urls: server.urls, username: server.username, credential: server.credential };
    });
    return STUN_SERVERS.concat(turnServers);
  }

  function parseSignal(raw, expectedType) {
    if (typeof raw !== "string" || !raw.trim()) {
      throw new Error("Вставьте данные подключения, полученные от второго игрока.");
    }
    if (raw.length > MAX_SIGNAL_LENGTH) {
      throw new Error("Данные подключения слишком большие или повреждены.");
    }
    let parsed;
    try { parsed = JSON.parse(raw); }
    catch (_) { throw new Error("Не удалось прочитать данные подключения. Скопируйте весь текст целиком."); }
    if (!parsed || parsed.version !== SIGNAL_VERSION || parsed.type !== expectedType ||
        typeof parsed.sdp !== "string" || !parsed.sdp.trim() || parsed.sdp.length > MAX_SIGNAL_LENGTH) {
      throw new Error("Формат данных подключения неверен. Убедитесь, что скопировали нужное приглашение.");
    }
    return { type: expectedType, sdp: parsed.sdp };
  }

  function serializeSignal(description) {
    if (!description || !description.type || typeof description.sdp !== "string" || !description.sdp.trim()) {
      throw new Error("Браузер не сформировал корректное описание соединения.");
    }
    const text = JSON.stringify({ version: SIGNAL_VERSION, type: description.type, sdp: description.sdp });
    if (text.length > MAX_SIGNAL_LENGTH) throw new Error("Сформированные данные подключения превышают допустимый размер.");
    return text;
  }

  function waitForIceGatheringComplete(peerConnection, timeoutMs) {
    if (peerConnection.iceGatheringState === "complete") return Promise.resolve();
    return new Promise(function (resolve, reject) {
      let settled = false;
      const timeout = setTimeout(function () {
        finish(new Error("Не удалось собрать сетевые кандидаты за отведённое время. Проверьте подключение к интернету и повторите попытку."));
      }, timeoutMs || 25000);
      function finish(error) {
        if (settled) return;
        settled = true;
        clearTimeout(timeout);
        peerConnection.removeEventListener("icegatheringstatechange", onState);
        if (error) reject(error); else resolve();
      }
      function onState() {
        if (peerConnection.iceGatheringState === "complete") finish();
      }
      peerConnection.addEventListener("icegatheringstatechange", onState);
      if (peerConnection.iceGatheringState === "complete") finish();
    });
  }

  class ManualP2PSession {
    constructor() {
      this.peerConnection = null;
      this.dataChannel = null;
      this.role = "none";
      this.localSide = null;
      this.remoteSide = null;
      this.state = "idle";
      this.lastSentSequence = 0;
      this.lastReceivedSequence = 0;
      this.onMessage = null;
      this.onStateChange = null;
      this.onError = null;
      this._pingTimer = null;
      this._clockSamples = [];
      this.clockOffsetMs = 0;
      this.clockUncertaintyMs = 2;
      this.remoteClockUncertaintyMs = 2;
      this.remoteRttMs = 100;
      this.clockSyncReady = false;
      this.remoteClockSyncReady = false;
      this._closedByUser = false;
      this._outboundFrames = [];
      this._chunkAssemblies = new Map();
      this._transferSequence = 0;
    }

    get isConnected() {
      return Boolean(this.dataChannel && this.dataChannel.readyState === "open");
    }

    _setState(state, detail) {
      this.state = state;
      if (typeof this.onStateChange === "function") this.onStateChange(state, detail || null);
    }

    _createPeerConnection() {
      if (typeof global.RTCPeerConnection !== "function") {
        throw new Error("Этот браузер не поддерживает WebRTC. Откройте игру в актуальной версии Chrome, Edge или Firefox.");
      }
      this._closedByUser = false;
      const pc = new global.RTCPeerConnection({
        iceServers: getIceServers(),
        iceCandidatePoolSize: 2
      });
      this.peerConnection = pc;
      pc.addEventListener("connectionstatechange", () => {
        const state = pc.connectionState;
        if (state === "connected") this._setState("connected");
        else if (state === "connecting") this._setState("connecting");
        else if (state === "disconnected") this._setState("disconnected");
        else if (state === "failed") {
          this._setState("failed", "Не удалось установить P2P-соединение. Проверьте сеть и доступность STUN/TURN-серверов.");
          this._reportError(new Error("Не удалось установить P2P-соединение. Если прямой маршрут заблокирован NAT или firewall, настройте TURN-ретранслятор."));
        } else if (state === "closed" && !this._closedByUser) this._setState("closed");
      });
      pc.addEventListener("iceconnectionstatechange", () => {
        if (pc.iceConnectionState === "failed") {
          this._setState("failed", "ICE-подключение не удалось.");
        }
      });
      return pc;
    }

    _attachChannel(channel) {
      this.dataChannel = channel;
      channel.binaryType = "arraybuffer";
      try { channel.bufferedAmountLowThreshold = 128 * 1024; } catch (_) {}
      channel.addEventListener("bufferedamountlow", () => this._flushSendQueue());
      channel.addEventListener("open", () => {
        this._setState("connected");
        this._flushSendQueue();
        this._startClockSync();
        if (this.role === "guest") this.send("HELLO", { protocol: SIGNAL_VERSION });
        else this._sendRoomInfo();
      });
      channel.addEventListener("message", (event) => this._receive(event.data));
      channel.addEventListener("close", () => {
        this._stopClockSync();
        this._outboundFrames = [];
        if (!this._closedByUser) this._setState("closed", "Канал передачи данных закрыт.");
      });
      channel.addEventListener("error", () => {
        this._reportError(new Error("Ошибка канала WebRTC. Проверьте стабильность соединения."));
      });
    }

    async createHost(localSide) {
      this.close();
      this.role = "host";
      this.setLocalSide(localSide || 1);
      this._setState("creating-offer");
      try {
        const pc = this._createPeerConnection();
        this._attachChannel(pc.createDataChannel(CHANNEL_LABEL, { ordered: true }));
        const offer = await pc.createOffer();
        await pc.setLocalDescription(offer);
        await waitForIceGatheringComplete(pc, 25000);
        this._setState("waiting-answer");
        return serializeSignal(pc.localDescription);
      } catch (error) {
        this._reportError(error);
        this._setState("failed", error.message);
        throw error;
      }
    }

    async createGuest(offerText) {
      this.close();
      this.role = "guest";
      this.localSide = null;
      this.remoteSide = null;
      this._setState("reading-offer");
      try {
        const offer = parseSignal(offerText, "offer");
        const pc = this._createPeerConnection();
        pc.addEventListener("datachannel", (event) => this._attachChannel(event.channel), { once: true });
        await pc.setRemoteDescription(offer);
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        await waitForIceGatheringComplete(pc, 25000);
        this._setState("waiting-host");
        return serializeSignal(pc.localDescription);
      } catch (error) {
        this._reportError(error);
        this._setState("failed", error.message);
        throw error;
      }
    }

    async acceptAnswer(answerText) {
      if (this.role !== "host" || !this.peerConnection) {
        throw new Error("Сначала создайте комнату и сформируйте приглашение.");
      }
      const answer = parseSignal(answerText, "answer");
      if (this.peerConnection.signalingState !== "have-local-offer") {
        throw new Error("Ответ уже принят или состояние соединения изменилось. Создайте новое приглашение.");
      }
      await this.peerConnection.setRemoteDescription(answer);
      this._setState("connecting");
      return true;
    }

    setLocalSide(side) {
      const value = Number(side);
      if (value !== 1 && value !== 2) throw new Error("Сторона игрока должна быть левой или правой.");
      this.localSide = value;
      this.remoteSide = value === 1 ? 2 : 1;
      if (this.isConnected && this.role === "host") this._sendRoomInfo();
    }

    _sendRoomInfo() {
      if (this.role === "host" && this.isConnected) {
        this.send("ROOM_INFO", {
          protocol: SIGNAL_VERSION,
          hostSide: this.localSide,
          guestSide: this.remoteSide
        });
      }
    }

    send(type, payload) {
      if (!this.isConnected) return false;
      const body = JSON.stringify({ type: String(type), payload: payload == null ? null : payload });
      if (body.length > MAX_MESSAGE_LENGTH) {
        this._reportError(new Error("Сетевое сообщение слишком велико. Размер одного снимка не должен превышать 16 МБ."));
        return false;
      }
      try {
        if (body.length <= CHUNK_DATA_LENGTH) {
          this._outboundFrames.push(JSON.stringify({
            version: SIGNAL_VERSION,
            sequence: ++this.lastSentSequence,
            type: String(type),
            payload: payload == null ? null : payload
          }));
        } else {
          const transferId = String(++this._transferSequence);
          const total = Math.ceil(body.length / CHUNK_DATA_LENGTH);
          for (let index = 0; index < total; index += 1) {
            this._outboundFrames.push(JSON.stringify({
              version: SIGNAL_VERSION,
              sequence: ++this.lastSentSequence,
              type: "__CHUNK__",
              payload: {
                id: transferId,
                index: index,
                total: total,
                data: body.slice(index * CHUNK_DATA_LENGTH, (index + 1) * CHUNK_DATA_LENGTH)
              }
            }));
          }
        }
        this._flushSendQueue();
        return true;
      } catch (error) {
        this._outboundFrames = [];
        this._reportError(error);
        return false;
      }
    }

    _flushSendQueue() {
      const channel = this.dataChannel;
      if (!channel || channel.readyState !== "open") return;
      try {
        while (this._outboundFrames.length && Number(channel.bufferedAmount || 0) <= MAX_BUFFERED_AMOUNT) {
          channel.send(this._outboundFrames.shift());
        }
      } catch (error) {
        this._outboundFrames = [];
        this._reportError(error);
      }
    }

    _receiveChunk(payload) {
      if (!payload || typeof payload.id !== "string" || payload.id.length > 32 ||
          !Number.isInteger(payload.index) || !Number.isInteger(payload.total) ||
          payload.total < 2 || payload.total > MAX_CHUNKS || payload.index < 0 || payload.index >= payload.total ||
          typeof payload.data !== "string" || payload.data.length > CHUNK_DATA_LENGTH) {
        this._reportError(new Error("Получен некорректный фрагмент сетевого сообщения."));
        return;
      }
      let assembly = this._chunkAssemblies.get(payload.id);
      if (!assembly) {
        if (this._chunkAssemblies.size >= 2) {
          this._reportError(new Error("Слишком много незавершённых сетевых передач."));
          return;
        }
        assembly = { total: payload.total, chunks: new Array(payload.total), received: 0, length: 0, timeout: null };
        assembly.timeout = global.setTimeout(() => {
          this._chunkAssemblies.delete(payload.id);
          this._reportError(new Error("Передача большого сетевого сообщения не завершилась вовремя. Запросите синхронизацию повторно."));
        }, 30000);
        this._chunkAssemblies.set(payload.id, assembly);
      }
      if (assembly.total !== payload.total) {
        global.clearTimeout(assembly.timeout);
        this._chunkAssemblies.delete(payload.id);
        this._reportError(new Error("Фрагменты сетевого сообщения не совпадают по размеру."));
        return;
      }
      if (assembly.chunks[payload.index] !== undefined) return;
      assembly.chunks[payload.index] = payload.data;
      assembly.received += 1;
      assembly.length += payload.data.length;
      if (assembly.length > MAX_MESSAGE_LENGTH) {
        global.clearTimeout(assembly.timeout);
        this._chunkAssemblies.delete(payload.id);
        this._reportError(new Error("Собранное сетевое сообщение превышает допустимый размер."));
        return;
      }
      if (assembly.received !== assembly.total) return;
      global.clearTimeout(assembly.timeout);
      this._chunkAssemblies.delete(payload.id);
      let complete;
      try { complete = JSON.parse(assembly.chunks.join("")); }
      catch (_) {
        this._reportError(new Error("Не удалось собрать большое сетевое сообщение."));
        return;
      }
      if (!complete || typeof complete.type !== "string" || complete.type === "__CHUNK__") {
        this._reportError(new Error("Собранное сетевое сообщение имеет неверный формат."));
        return;
      }
      this._dispatchMessage({ type: complete.type, payload: complete.payload || {} });
    }

    sendCommand(command, payload) {
      const data = Object.assign({}, payload || {});
      if (this.role === "guest") data.clockUncertaintyMs = this.clockUncertaintyMs;
      return this.send("COMMAND", { command: command, data: data });
    }

    _receive(raw) {
      if (typeof raw !== "string" || raw.length > MAX_MESSAGE_LENGTH) {
        this._reportError(new Error("Получено некорректное или слишком большое сетевое сообщение."));
        return;
      }
      let message;
      try { message = JSON.parse(raw); }
      catch (_) {
        this._reportError(new Error("Получено повреждённое сетевое сообщение."));
        return;
      }
      if (!message || message.version !== SIGNAL_VERSION || !Number.isInteger(message.sequence) ||
          message.sequence <= this.lastReceivedSequence || typeof message.type !== "string") return;
      this.lastReceivedSequence = message.sequence;
      if (message.type === "__CHUNK__") {
        this._receiveChunk(message.payload);
        return;
      }
      this._dispatchMessage(message);
    }

    _dispatchMessage(message) {
      const payload = message.payload || {};
      if (message.type === "PING" && this.role === "host") {
        const receivedAt = global.performance.now();
        const sentAt = global.performance.now();
        this.send("PONG", { clientSentAt: Number(payload.clientSentAt), hostReceivedAt: receivedAt, hostSentAt: sentAt });
        return;
      }
      if (message.type === "PONG" && this.role === "guest") {
        this._recordClockSample(payload);
        return;
      }
      if (message.type === "CLOCK_QUALITY" && this.role === "host") {
        const uncertainty = Number(payload.uncertaintyMs);
        const rtt = Number(payload.rttMs);
        if (Number.isFinite(uncertainty)) this.remoteClockUncertaintyMs = Math.max(2, Math.min(500, uncertainty));
        if (Number.isFinite(rtt)) this.remoteRttMs = Math.max(0, Math.min(2000, rtt));
        this.remoteClockSyncReady = true;
        return;
      }
      if (message.type === "COMMAND" && this.role === "host" && payload && payload.data) {
        const uncertainty = Number(payload.data.clockUncertaintyMs);
        if (Number.isFinite(uncertainty)) this.remoteClockUncertaintyMs = Math.max(2, Math.min(500, uncertainty));
      }
      if (message.type === "HELLO" && this.role === "host") {
        this._sendRoomInfo();
      }
      if (message.type === "ROOM_INFO" && this.role === "guest") {
        if ((payload.hostSide === 1 || payload.hostSide === 2) &&
            payload.guestSide === (payload.hostSide === 1 ? 2 : 1)) {
          this.remoteSide = payload.hostSide;
          this.localSide = payload.guestSide;
        }
      }
      if (typeof this.onMessage === "function") this.onMessage(message.type, payload);
    }

    _startClockSync() {
      this._stopClockSync();
      if (this.role !== "guest") return;
      const sendPing = () => {
        this.send("PING", { clientSentAt: global.performance.now() });
      };
      sendPing();
      this._pingTimer = global.setInterval(sendPing, 1000);
    }

    _stopClockSync() {
      if (this._pingTimer !== null) {
        global.clearInterval(this._pingTimer);
        this._pingTimer = null;
      }
    }

    _recordClockSample(payload) {
      const t0 = Number(payload.clientSentAt);
      const t1 = Number(payload.hostReceivedAt);
      const t2 = Number(payload.hostSentAt);
      const t3 = global.performance.now();
      if (![t0, t1, t2, t3].every(Number.isFinite) || t3 < t0 || t2 < t1) return;
      const rtt = Math.max(0, (t3 - t0) - (t2 - t1));
      const offset = ((t1 - t0) + (t2 - t3)) / 2;
      this.clockSyncReady = true;
      this._clockSamples.push({ rtt: rtt, offset: offset });
      if (this._clockSamples.length > 24) this._clockSamples.shift();
      const best = this._clockSamples.slice().sort((a, b) => a.rtt - b.rtt).slice(0, 7);
      const offsets = best.map((item) => item.offset).sort((a, b) => a - b);
      this.clockOffsetMs = offsets[Math.floor(offsets.length / 2)] || 0;
      const minRtt = best.length ? Math.min.apply(null, best.map((item) => item.rtt)) : 100;
      const deviations = best.map((item) => Math.abs(item.offset - this.clockOffsetMs)).sort((a, b) => a - b);
      const mad = deviations.length ? deviations[Math.floor(deviations.length / 2)] : 0;
      this.clockUncertaintyMs = Math.max(2, minRtt / 2 + mad);
      this.send("CLOCK_QUALITY", { uncertaintyMs: this.clockUncertaintyMs, rttMs: rtt });
    }

    toHostPerformanceTime(localPerfTime) {
      const value = Number(localPerfTime);
      return Number.isFinite(value) ? value + this.clockOffsetMs : null;
    }

    getTimingToleranceMs() {
      // Хост использует оценку, полученную от гостя; гость хранит собственную оценку.
      // Верхняя граница не позволяет плохой сети превратить почти весь раунд в ничью по скорости.
      const uncertainty = this.role === "host" ? this.remoteClockUncertaintyMs : this.clockUncertaintyMs;
      return Math.max(10, Math.min(150, uncertainty * 2 + 5));
    }

    getTimeoutGraceMs() {
      if (this.role !== "host") return 0;
      // Позволяет принять пакет, который был отправлен до дедлайна, но
      // пришёл с задержкой. Сама временная метка всё равно проверяется.
      return Math.max(300, Math.min(1500, this.remoteRttMs * 1.5 + 150));
    }

    isClockSynchronized() {
      return this.role === "host" ? this.remoteClockSyncReady : this.clockSyncReady;
    }

    _reportError(error) {
      if (typeof this.onError === "function") this.onError(error instanceof Error ? error : new Error(String(error)));
    }

    close() {
      this._closedByUser = true;
      this._stopClockSync();
      try { if (this.dataChannel && this.dataChannel.readyState !== "closed") this.dataChannel.close(); } catch (_) {}
      try { if (this.peerConnection && this.peerConnection.signalingState !== "closed") this.peerConnection.close(); } catch (_) {}
      this.dataChannel = null;
      this.peerConnection = null;
      this.role = "none";
      this.localSide = null;
      this.remoteSide = null;
      this.lastSentSequence = 0;
      this.lastReceivedSequence = 0;
      this._outboundFrames = [];
      this._chunkAssemblies.forEach(function (assembly) { global.clearTimeout(assembly.timeout); });
      this._chunkAssemblies.clear();
      this._transferSequence = 0;
      this._clockSamples = [];
      this.clockOffsetMs = 0;
      this.clockUncertaintyMs = 2;
      this.remoteClockUncertaintyMs = 2;
      this.remoteRttMs = 100;
      this.clockSyncReady = false;
      this.remoteClockSyncReady = false;
      this._setState("idle");
    }
  }

  global.GeoNetwork = {
    ManualP2PSession: ManualP2PSession,
    parseSignal: parseSignal,
    serializeSignal: serializeSignal,
    SIGNAL_VERSION: SIGNAL_VERSION,
    MAX_SIGNAL_LENGTH: MAX_SIGNAL_LENGTH,
    MAX_MESSAGE_LENGTH: MAX_MESSAGE_LENGTH,
    CHUNK_DATA_LENGTH: CHUNK_DATA_LENGTH,
    getIceServers: getIceServers
  };
})(window);
