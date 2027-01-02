'use strict';
class SignalBus {
    constructor() { this.handlers = new Map(); }
    on(name, fn) { if (!this.handlers.has(name))
        this.handlers.set(name, []); this.handlers.get(name).push(fn); return this; }
    emit(name, ...args) { for (const fn of [...(this.handlers.get(name) || [])]) {
        try {
            fn(...args);
        }
        catch (error) {
            console.error('Isolated event handler:', name, error);
        }
    } return this; }
}
const mqttUtf8 = new TextEncoder(), mqttText = new TextDecoder();
function joinBytes(...parts) { const result = new Uint8Array(parts.reduce((n, p) => n + p.length, 0)); let at = 0; for (const part of parts) {
    result.set(part, at);
    at += part.length;
} return result; }
function mqttString(s) { const bytes = mqttUtf8.encode(s); if (bytes.length > 65535)
    throw Error('MQTT string too long'); return joinBytes(new Uint8Array([bytes.length >> 8, bytes.length & 255]), bytes); }
function mqttPacket(header, body = new Uint8Array()) {
    const bytes = [];
    let n = body.length;
    do {
        let v = n % 128;
        n = Math.floor(n / 128);
        if (n)
            v |= 128;
        bytes.push(v);
    } while (n);
    return joinBytes(new Uint8Array([header, ...bytes]), body);
}
function networkError(message, type = 'network') { const e = Error(message); e.type = type; return e; }
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
class MqttWire extends SignalBus {
    constructor(node = CONFIG.relays[0]) { super(); this.node = node; this.ws = null; this.ready = false; this.manual = false; this.buffer = new Uint8Array(); this.waiters = new Map(); this.serial = 0; this.lastRx = performance.now(); this.lastRxWall = Date.now(); this.probeTimer = 0; }
    async connect() {
        const cfg = this.node || CONFIG.relay;
        this.manual = false;
        return new Promise((resolve, reject) => {
            let settled = false;
            const settle = (error) => { if (settled)
                return; settled = true; clearTimeout(timer); this.rejectConnect = null; if (error)
                reject(error);
            else
                resolve(); };
            this.rejectConnect = e => settle(e);
            const timer = setTimeout(() => { settle(networkError(TEXT.peerFailed + ' [R01]')); this.close(); }, CONFIG.relay.connectTimeout);
            let ws;
            try {
                ws = this.ws = new WebSocket(cfg.url, 'mqtt');
                ws.binaryType = 'arraybuffer';
            }
            catch (e) {
                settle(networkError(TEXT.peerFailed + ' [R02]'));
                return;
            }
            ws.onopen = () => {
                this.emit('progress', '正在確認中繼連線（' + (cfg.label || 'WSS') + '）…');
                const flags = 2 | (cfg.username ? 128 : 0) | (cfg.password ? 64 : 0);
                const body = joinBytes(mqttString('MQTT'), new Uint8Array([4, flags, 0, 20]), mqttString('tm-' + id().replace(/-/g, '')), cfg.username ? mqttString(cfg.username) : new Uint8Array(), cfg.password ? mqttString(cfg.password) : new Uint8Array());
                try {
                    ws.send(mqttPacket(0x10, body));
                }
                catch (e) {
                    settle(networkError(TEXT.peerFailed + ' [R03]'));
                    this.close();
                }
            };
            this.onConnack = code => {
                if (code !== 0) {
                    settle(networkError('中繼服務拒絕連線（' + code + '）。請稍後重試。 [R04]'));
                    this.close();
                    return;
                }
                this.ready = true;
                this.lastRx = performance.now();
                this.lastRxWall = Date.now();
                settle();
                this.pingTimer = setInterval(() => { if (!this.ready)
                    return; if (performance.now() - this.lastRx > 30000 || Date.now() - this.lastRxWall > 30000) {
                    this.ws?.close();
                    return;
                } try {
                    this.send(mqttPacket(0xc0));
                }
                catch (e) {
                    this.ws?.close();
                } }, 7000);
            };
            ws.onmessage = e => { try {
                this.feed(new Uint8Array(e.data));
            }
            catch (error) {
                settle(networkError('中繼資料格式錯誤，請重試。 [R05]'));
                this.close();
                this.emit('close');
            } };
            ws.onerror = () => { settle(networkError(TEXT.peerFailed + ' [R06]')); };
            ws.onclose = () => { clearInterval(this.pingTimer); this.ready = false; settle(networkError(TEXT.peerFailed + ' [R07]')); for (const w of this.waiters.values())
                w.reject(networkError('Relay disconnected')); this.waiters.clear(); if (!this.manual)
                this.emit('close'); };
        });
    }
    send(bytes) { if (!this.ws || this.ws.readyState !== WebSocket.OPEN)
        throw networkError('Relay disconnected'); if (this.ws.bufferedAmount > 262144) {
        this.ws.close();
        throw networkError('Relay backpressure');
    } this.ws.send(bytes); }
    feed(bytes) {
        this.lastRx = performance.now();
        this.lastRxWall = Date.now();
        clearTimeout(this.probeTimer);
        this.probeTimer = 0;
        this.buffer = joinBytes(this.buffer, bytes);
        if (this.buffer.length > 262144)
            throw Error('Oversize MQTT frame');
        while (this.buffer.length >= 2) {
            let len = 0, mul = 1, i = 1, digit = 0;
            do {
                if (i >= this.buffer.length)
                    return;
                digit = this.buffer[i++];
                len += (digit & 127) * mul;
                mul *= 128;
                if (i > 5)
                    throw Error('Invalid MQTT length');
            } while (digit & 128);
            if (len > 131072)
                throw Error('MQTT payload too large');
            if (this.buffer.length < i + len)
                return;
            const h = this.buffer[0], body = this.buffer.slice(i, i + len);
            this.buffer = this.buffer.slice(i + len);
            const type = h >> 4;
            if (type === 2) {
                if (body.length !== 2)
                    throw Error('Invalid CONNACK');
                this.onConnack?.(body[1]);
            }
            else if (type === 9 || type === 11) {
                const pid = body[0] * 256 + body[1], w = this.waiters.get(pid);
                if (w) {
                    this.waiters.delete(pid);
                    if (type === 9 && (body.length < 3 || body[2] === 128))
                        w.reject(networkError('無法訂閱房間資料，請重試。 [R08]'));
                    else
                        w.resolve();
                }
            }
            else if (type === 3) {
                if (body.length < 2)
                    throw Error('Invalid PUBLISH');
                const size = body[0] * 256 + body[1];
                if (size + 2 > body.length)
                    throw Error('Invalid topic');
                const topic = mqttText.decode(body.slice(2, 2 + size));
                let at = 2 + size;
                const qos = (h >> 1) & 3;
                if (qos === 1) {
                    if (at + 2 > body.length)
                        throw Error('Invalid QoS1');
                    this.send(mqttPacket(0x40, body.slice(at, at + 2)));
                    at += 2;
                }
                else if (qos !== 0)
                    throw Error('Unsupported QoS');
                this.emit('message', topic, mqttText.decode(body.slice(at)));
            }
        }
    }
    command(header, topic, subscribe = true) {
        if (!this.ready)
            return Promise.reject(networkError('Relay not ready'));
        const pid = (this.serial = this.serial % 65535 + 1);
        return new Promise((resolve, reject) => {
            const timer = setTimeout(() => { this.waiters.delete(pid); reject(networkError('中繼沒有回應，請重試。 [R09]')); }, 4500);
            this.waiters.set(pid, { resolve: () => { clearTimeout(timer); resolve(); }, reject: e => { clearTimeout(timer); reject(e); } });
            try {
                this.send(mqttPacket(header, joinBytes(new Uint8Array([pid >> 8, pid & 255]), mqttString(topic), subscribe ? new Uint8Array([0]) : new Uint8Array())));
            }
            catch (e) {
                clearTimeout(timer);
                this.waiters.delete(pid);
                reject(e);
            }
        });
    }
    subscribe(topic) { return this.command(0x82, topic, true); }
    unsubscribe(topic) { return this.command(0xa2, topic, false); }
    publish(topic, data) { if (!this.ready)
        throw networkError('Relay not ready'); const body = mqttUtf8.encode(JSON.stringify(data)); if (body.length > 63000)
        throw Error('Room packet too large'); this.send(mqttPacket(0x30, joinBytes(mqttString(topic), body))); }
    probeAlive(timeoutMs = 2200) {
        if (!this.ready || !this.ws || this.ws.readyState !== 1)
            return false;
        if (Date.now() - this.lastRxWall > 26000) {
            try {
                this.ws.close();
            }
            catch (_) { }
            return false;
        }
        clearTimeout(this.probeTimer);
        const sentAtWall = this.lastRxWall;
        try {
            this.send(mqttPacket(0xc0));
        }
        catch (_) {
            try {
                this.ws.close();
            }
            catch (__) { }
            return false;
        }
        this.probeTimer = setTimeout(() => {
            this.probeTimer = 0;
            if (this.ready && this.lastRxWall === sentAtWall) {
                try {
                    this.ws?.close();
                }
                catch (_) { }
            }
        }, timeoutMs);
        return true;
    }
    close() {
        this.manual = true;
        clearInterval(this.pingTimer);
        clearTimeout(this.probeTimer);
        this.probeTimer = 0;
        this.rejectConnect?.(networkError('Connection cancelled', 'cancelled'));
        for (const w of this.waiters.values())
            w.reject(networkError('Connection cancelled', 'cancelled'));
        this.waiters.clear();
        try {
            if (this.ready)
                this.send(mqttPacket(0xe0));
        }
        catch (e) { }
        this.ready = false;
        try {
            this.ws?.close();
        }
        catch (e) { }
    }
}
class CfWire extends SignalBus {
    constructor(node, roomCode, peerId, uid) {
        super();
        this.node = node;
        this.roomCode = roomCode;
        this.peerId = peerId;
        this.uid = uid;
        this.ws = null;
        this.ready = false;
        this.manual = false;
        this.lastRx = performance.now();
        this.lastRxWall = Date.now();
        this.probeTimer = 0;
        this.pingTimer = 0;
        this.rejectConnect = null;
    }
    endpoint() {
        const base = String(this.node?.url || '').replace(/\/+$/, '');
        return `${base}/room/${encodeURIComponent(this.roomCode)}?peer=${encodeURIComponent(this.peerId)}&uid=${encodeURIComponent(this.uid)}`;
    }
    async connect() {
        this.manual = false;
        clearInterval(this.pingTimer);
        clearTimeout(this.probeTimer);
        this.probeTimer = 0;
        return new Promise((resolve, reject) => {
            let settled = false;
            const settle = error => {
                if (settled)
                    return;
                settled = true;
                clearTimeout(timer);
                this.rejectConnect = null;
                if (error)
                    reject(error);
                else
                    resolve();
            };
            this.rejectConnect = e => settle(e);
            const timer = setTimeout(() => { settle(networkError(TEXT.peerFailed + ' [C01]')); this.close(); }, CONFIG.relay.connectTimeout);
            let ws;
            try {
                ws = this.ws = new WebSocket(this.endpoint());
            }
            catch (_) {
                settle(networkError(TEXT.peerFailed + ' [C02]'));
                return;
            }
            ws.onopen = () => {
                if (this.ws !== ws)
                    return;
                this.ready = true;
                this.lastRx = performance.now();
                this.lastRxWall = Date.now();
                settle();
                this.pingTimer = setInterval(() => {
                    if (!this.ready || this.ws !== ws)
                        return;
                    if (performance.now() - this.lastRx > 60000 || Date.now() - this.lastRxWall > 60000) {
                        this.ws?.close();
                        return;
                    }
                    try {
                        this.send('{"k":"ping"}');
                    }
                    catch (_) {
                        this.ws?.close();
                    }
                }, 25000);
            };
            ws.onmessage = e => {
                if (this.ws !== ws || typeof e.data !== 'string')
                    return;
                this.lastRx = performance.now();
                this.lastRxWall = Date.now();
                clearTimeout(this.probeTimer);
                this.probeTimer = 0;
                if (e.data === '{"k":"pong"}')
                    return;
                let frame;
                try {
                    frame = JSON.parse(e.data);
                }
                catch (_) {
                    return;
                }
                if (frame?.k === 'msg' && typeof frame.t === 'string' && typeof frame.d === 'string')
                    this.emit('message', frame.t, frame.d);
            };
            ws.onerror = () => { if (this.ws === ws)
                settle(networkError(TEXT.peerFailed + ' [C06]')); };
            ws.onclose = () => {
                if (this.ws !== ws)
                    return;
                clearInterval(this.pingTimer);
                this.ready = false;
                settle(networkError(TEXT.peerFailed + ' [C07]'));
                if (!this.manual)
                    this.emit('close');
            };
        });
    }
    send(raw) {
        if (!this.ws || this.ws.readyState !== 1)
            throw networkError('Relay disconnected');
        if (this.ws.bufferedAmount > 262144) {
            this.ws.close();
            throw networkError('Relay backpressure');
        }
        this.ws.send(raw);
    }
    subscribe() { return Promise.resolve(); }
    unsubscribe() { return Promise.resolve(); }
    publish(topic, data) {
        if (!this.ready)
            throw networkError('Relay not ready');
        const payload = JSON.stringify(data);
        if (payload.length > 63000)
            throw Error('Room packet too large');
        this.send(JSON.stringify({ k: 'pub', t: topic, d: payload }));
    }
    probeAlive(timeoutMs = 2200) {
        if (!this.ready || !this.ws || this.ws.readyState !== 1)
            return false;
        if (Date.now() - this.lastRxWall > 60000) {
            try {
                this.ws.close();
            }
            catch (_) { }
            return false;
        }
        clearTimeout(this.probeTimer);
        const sentAtWall = this.lastRxWall;
        try {
            this.send('{"k":"ping"}');
        }
        catch (_) {
            try {
                this.ws.close();
            }
            catch (__) { }
            return false;
        }
        this.probeTimer = setTimeout(() => {
            this.probeTimer = 0;
            if (this.ready && this.lastRxWall === sentAtWall) {
                try {
                    this.ws?.close();
                }
                catch (_) { }
            }
        }, timeoutMs);
        return true;
    }
    async switchRoom(nextCode, nextPeerId) {
        this.roomCode = nextCode;
        this.peerId = nextPeerId;
        this.close();
        await this.connect();
    }
    close() {
        this.manual = true;
        clearInterval(this.pingTimer);
        clearTimeout(this.probeTimer);
        this.probeTimer = 0;
        this.rejectConnect?.(networkError('Connection cancelled', 'cancelled'));
        this.ready = false;
        const old = this.ws;
        this.ws = null;
        try {
            old?.close();
        }
        catch (_) { }
    }
}
class RelayConnection extends SignalBus {
    constructor(owner, peer, cid, remoteUid = '') { super(); this.owner = owner; this.peer = peer; this.cid = cid; this.remoteUid = remoteUid; this.open = false; this.closed = false; this.outgoing = false; this.sent = 0; this.received = 0; }
    begin() {
        this.outgoing = true;
        clearInterval(this.requestTimer);
        clearTimeout(this.requestTimeout);
        const request = () => { if (!this.closed && !this.open)
            this.owner.signal(this.peer, { kind: 'connect', cid: this.cid }); };
        request();
        this.requestTimer = setInterval(request, 700);
        const hasFallback = !this.owner.isHost && !this.owner.everConnectedHost && this.owner.hasNextRelay();
        const waitMs = hasFallback ? CONFIG.relay.probeTimeout : CONFIG.relay.requestTimeout;
        const missingMsg = hasFallback ? '在此中繼找不到此房間 [R10]' : '已檢查主、備援中繼，仍找不到此房間。請確認四位代碼、主持人未關閉網頁，並確認全員都使用這一版。 [R10]';
        this.requestTimeout = setTimeout(() => { if (this.open || this.closed)
            return; this.emit('error', networkError(missingMsg, 'peer-unavailable')); this.close(); }, waitMs);
    }
    activate(remoteUid) { if (this.closed)
        return; this.remoteUid = remoteUid; clearInterval(this.requestTimer); clearTimeout(this.requestTimeout); const wasOpen = this.open; this.open = true; if (!wasOpen)
        this.emit('open'); }
    send(data) { if (this.open && !this.closed)
        this.owner.signal(this.peer, { kind: 'data', cid: this.cid, toUid: this.remoteUid, seq: ++this.sent, data }); }
    close(notify = true) { if (this.closed)
        return; this.closed = true; this.open = false; clearInterval(this.requestTimer); clearTimeout(this.requestTimeout); if (notify)
        this.owner.signal(this.peer, { kind: 'close', cid: this.cid, toUid: this.remoteUid }); this.owner.connections.delete(this.cid); this.emit('close'); }
}
function randomCodeForRelay(relayId = '') {
    const sharded = CONFIG.relays.filter(n => !n.primary && n.shard !== false);
    const idx = sharded.findIndex(n => n.id === relayId);
    const base = Number(randomCode());
    if (idx < 0 || sharded.length < 2)
        return String(base);
    const n = sharded.length;
    let adj = base - (base % n) + idx;
    if (adj < 1000)
        adj += n;
    else if (adj > 9999)
        adj -= n;
    return String(adj);
}
function relayOrder(preferredId = '', roomCode = '') {
    const priority = CONFIG.relays.filter(n => n.primary === true);
    const sharded = CONFIG.relays.filter(n => !n.primary && n.shard !== false);
    const backup = CONFIG.relays.filter(n => !n.primary && n.shard === false);
    let orderedSharded = sharded;
    if (/^\d{4}$/.test(roomCode) && sharded.length > 1) {
        const index = Number(roomCode) % sharded.length;
        orderedSharded = [...sharded.slice(index), ...sharded.slice(0, index)];
    }
    const baseOrder = [...priority, ...orderedSharded, ...backup];
    if (preferredId) {
        const picked = baseOrder.find(n => n.id === preferredId);
        if (picked)
            return [picked, ...baseOrder.filter(n => n.id !== picked.id)];
    }
    return baseOrder;
}
class RelayPeer extends SignalBus {
    constructor(peerId, restoredUid = '', preferredRelayId = '', roomCode = '') {
        super();
        this.id = peerId;
        this.uid = restoredUid || id();
        this.isHost = peerId.startsWith(CONFIG.roomPrefix);
        this.roomCode = /^\d{4}$/.test(roomCode) ? roomCode : (this.isHost ? peerId.slice(CONFIG.roomPrefix.length) : '');
        this.roomHostId = !this.isHost && /^\d{4}$/.test(this.roomCode) ? CONFIG.roomPrefix + this.roomCode : '';
        this.broadcastId = id().slice(0, 12);
        this.broadcastSeq = 0;
        this.broadcastReceived = new Map();
        this.roomBroadcastSubscribed = false;
        this.connections = new Map();
        this.destroyed = false;
        this.disconnected = false;
        this.claimed = false;
        this.everOpened = false;
        this.everConnectedHost = false;
        this.starting = false;
        this.wire = null;
        this.candidates = relayOrder(preferredRelayId, this.roomCode);
        this.candidateIndex = 0;
        this.relay = this.candidates[0];
        queueMicrotask(() => this.start(false));
    }
    topic(peer = this.id) { return (this.relay?.namespace || CONFIG.relay.namespace) + '/in/' + peer; }
    roomTopic(hostPeerId = this.isHost ? this.id : this.roomHostId) { return (this.relay?.namespace || CONFIG.relay.namespace) + '/room/' + hostPeerId; }
    hasNextRelay() { return !this.destroyed && this.candidateIndex + 1 < this.candidates.length; }
    nextRelay() { return this.hasNextRelay() ? this.candidates[this.candidateIndex + 1] : null; }
    switchToNextRelay() {
        if (!this.hasNextRelay() || this.starting)
            return false;
        clearTimeout(this.reconnectTimer);
        this.wire?.close();
        this.wire = null;
        this.candidateIndex++;
        this.relay = this.candidates[this.candidateIndex];
        this.everOpened = false;
        this.disconnected = false;
        queueMicrotask(() => this.start(false));
        return true;
    }
    cycleRelay() {
        if (this.candidates.length < 2 || this.starting)
            return false;
        clearTimeout(this.reconnectTimer);
        this.wire?.close();
        this.wire = null;
        this.candidateIndex = (this.candidateIndex + 1) % this.candidates.length;
        this.relay = this.candidates[this.candidateIndex];
        this.disconnected = false;
        queueMicrotask(() => this.start(true));
        return true;
    }
    signal(to, message) {
        if (!this.wire?.ready || this.destroyed)
            return;
        try {
            this.wire.publish(this.topic(to), { protocol: 'tm-relay-2', from: this.id, uid: this.uid, ...message });
        }
        catch (e) {
            console.warn('Relay send:', e);
            if (!this.starting && (!this.wire.ready || this.wire.ws?.readyState !== 1))
                this.handleDisconnect();
        }
    }
    broadcastRoom(data) {
        if (!this.isHost || !this.wire?.ready || this.destroyed)
            return false;
        try {
            this.wire.publish(this.roomTopic(this.id), { protocol: 'tm-relay-2', kind: 'broadcast', from: this.id, uid: this.uid, sid: this.broadcastId, seq: ++this.broadcastSeq, data });
            return true;
        }
        catch (e) {
            console.warn('Relay broadcast:', e);
            if (!this.starting && (!this.wire.ready || this.wire.ws?.readyState !== 1))
                this.handleDisconnect();
            return false;
        }
    }
    async tryOpenRelay(node, reconnecting) {
        this.relay = node;
        this.roomBroadcastSubscribed = false;
        const old = this.wire;
        old?.close();
        const wire = this.wire = node.type === 'cf'
            ? new CfWire(node, this.roomCode || randomCode(), this.id, this.uid)
            : new MqttWire(node);
        wire.on('progress', s => this.emit('progress', s));
        wire.on('message', (topic, payload) => { if (this.wire === wire)
            this.receive(topic, payload); });
        wire.on('close', () => { if (this.wire === wire && !this.starting)
            this.handleDisconnect(); });
        try {
            await wire.connect();
            if (this.destroyed)
                throw networkError('Cancelled', 'cancelled');
            await wire.subscribe(this.topic());
            if (!this.isHost && this.roomHostId) {
                try {
                    await wire.subscribe(this.roomTopic(this.roomHostId));
                    this.roomBroadcastSubscribed = true;
                }
                catch (_) {
                    this.roomBroadcastSubscribed = false;
                }
            }
            if (this.isHost) {
                let available = false;
                const isCf = node.type === 'cf';
                const probeWait = isCf ? (reconnecting ? 200 : 320) : (reconnecting ? 450 : 1000);
                const claimWait = isCf ? (reconnecting ? 120 : 180) : (reconnecting ? 250 : 550);
                for (let probe = 0; probe < 5 && !available; probe++) {
                    this.emit('progress', '已連上' + node.label + '，正在檢查四位代碼…');
                    this.busy = false;
                    this.claimed = false;
                    this.signal(this.id, { kind: 'probe' });
                    await delay(probeWait);
                    if (this.destroyed)
                        throw networkError('Cancelled', 'cancelled');
                    if (!this.busy) {
                        this.claimed = true;
                        this.signal(this.id, { kind: 'claim' });
                        await delay(claimWait);
                    }
                    if (!wire.ready)
                        throw networkError(TEXT.peerFailed);
                    if (!this.busy) {
                        available = true;
                        break;
                    }
                    this.claimed = false;
                    if (reconnecting)
                        throw networkError('房間代碼已被其他主持人使用，請重新建立房間。', 'unavailable-id');
                    const nextCode = randomCodeForRelay(node.id);
                    this.roomCode = nextCode;
                    this.id = CONFIG.roomPrefix + nextCode;
                    if (typeof wire.switchRoom === 'function')
                        await wire.switchRoom(nextCode, this.id);
                    else {
                        await wire.unsubscribe(this.topic());
                        await wire.subscribe(this.topic());
                    }
                }
                if (!available)
                    throw networkError('房間代碼忙碌，請重試建立。', 'unavailable-id');
            }
            if (this.destroyed)
                throw networkError('Cancelled', 'cancelled');
            this.disconnected = false;
            this.starting = false;
            this.everOpened = true;
            for (const c of this.connections.values())
                if (!c.closed) {
                    if (c.outgoing) {
                        c.open = false;
                        c.begin();
                    }
                    else
                        c.open = true;
                }
            this.emit('open', this.id, node);
            return { status: 'ok' };
        }
        catch (e) {
            wire.close();
            if (this.destroyed || e.type === 'cancelled')
                return { status: 'cancelled' };
            if (e.type === 'unavailable-id')
                return { status: 'fatal', error: e };
            return { status: 'error', error: e };
        }
    }
    async start(reconnecting) {
        if (this.starting || this.destroyed)
            return;
        this.starting = true;
        let failure;
        if (!reconnecting) {
            for (; this.candidateIndex < this.candidates.length; this.candidateIndex++) {
                if (this.destroyed) {
                    this.starting = false;
                    return;
                }
                const node = this.candidates[this.candidateIndex];
                const prefix = this.candidateIndex === 0 ? '主中繼' : '備援中繼';
                this.emit('progress', '正在連接' + prefix + '（' + node.label + '）…');
                const result = await this.tryOpenRelay(node, false);
                if (result.status === 'ok')
                    return;
                if (result.status === 'cancelled') {
                    this.starting = false;
                    return;
                }
                if (result.status === 'fatal') {
                    failure = result.error;
                    break;
                }
                failure = result.error;
                if (this.hasNextRelay()) {
                    this.emit('progress', node.label + ' 無法連線，切換至備援中繼（' + this.nextRelay().label + '）…');
                    await delay(250);
                }
            }
        }
        else {
            const total = this.candidates.length;
            const currentIdx = this.candidateIndex;
            const plan = [
                { index: currentIdx, label: '（1/2）…' },
                { index: currentIdx, label: '（2/2）…' }
            ];
            for (let step = 1; step < total; step++)
                plan.push({ index: (currentIdx + step) % total, label: '…' });
            for (let i = 0; i < plan.length; i++) {
                if (this.destroyed) {
                    this.starting = false;
                    return;
                }
                const step = plan[i], node = this.candidates[step.index];
                this.candidateIndex = step.index;
                const isFailover = step.index !== currentIdx;
                this.emit('progress', isFailover ? '切換至備援中繼（' + node.label + '）重連中…' : '連線中斷，正在重連 ' + node.label + step.label);
                const result = await this.tryOpenRelay(node, true);
                if (result.status === 'ok')
                    return;
                if (result.status === 'cancelled') {
                    this.starting = false;
                    return;
                }
                if (result.status === 'fatal') {
                    failure = result.error;
                    break;
                }
                failure = result.error;
                if (i + 1 < plan.length)
                    await delay(550);
            }
        }
        this.starting = false;
        this.emit('error', failure || networkError(TEXT.peerFailed));
    }
    handleDisconnect() {
        if (this.destroyed || this.disconnected)
            return;
        this.disconnected = true;
        for (const c of this.connections.values())
            c.open = false;
        this.emit('disconnected');
        this.reconnectTimer = setTimeout(() => this.reconnect(), 600);
    }
    reconnect() { if (!this.destroyed && !this.starting)
        this.start(true); }
    connect(peer) { const c = new RelayConnection(this, peer, id()); this.connections.set(c.cid, c); queueMicrotask(() => c.begin()); return c; }
    receive(topic, payload) {
        const cleanTopic = topic.replace(/^\//, '');
        const isBroadcast = !this.isHost && !!this.roomHostId && cleanTopic === this.roomTopic(this.roomHostId);
        if (this.destroyed || (!isBroadcast && cleanTopic !== this.topic()) || payload.length > 65000)
            return;
        let m;
        try {
            m = JSON.parse(payload);
        }
        catch (e) {
            return;
        }
        if (!m || m.protocol !== 'tm-relay-2' || m.uid === this.uid || typeof m.from !== 'string' || m.from.length > 64 || !/^[-a-zA-Z0-9]+$/.test(m.from) || typeof m.uid !== 'string' || m.uid.length > 64)
            return;
        if (isBroadcast) {
            if (m.kind !== 'broadcast' || m.from !== this.roomHostId || typeof m.sid !== 'string' || !m.sid || m.sid.length > 32 || !Number.isSafeInteger(m.seq) || m.seq <= 0)
                return;
            const hostConn = [...this.connections.values()].find(c => c.outgoing && c.peer === this.roomHostId && c.open && c.remoteUid === m.uid);
            if (!hostConn)
                return;
            const key = m.uid + ':' + m.sid;
            const prev = this.broadcastReceived.get(key) || 0;
            if (m.seq <= prev)
                return;
            this.broadcastReceived.set(key, m.seq);
            hostConn.emit('data', m.data);
            return;
        }
        if (m.toUid && m.toUid !== this.uid)
            return;
        if (m.kind === 'probe' && this.isHost && this.claimed) {
            this.signal(this.id, { kind: 'busy', toUid: m.uid });
            return;
        }
        if (m.kind === 'busy' && m.toUid === this.uid) {
            if (!this.everOpened || this.starting)
                this.busy = true;
            return;
        }
        if (m.kind === 'claim' && this.isHost) {
            if ((this.everOpened && !this.starting) || (this.claimed && this.uid < m.uid))
                this.signal(this.id, { kind: 'busy', toUid: m.uid });
            else if (this.claimed)
                this.busy = true;
            return;
        }
        if (typeof m.cid !== 'string' || m.cid.length > 64)
            return;
        let c = this.connections.get(m.cid);
        if (m.kind === 'connect' && this.isHost && this.claimed && !this.starting) {
            if (c && (c.peer !== m.from || c.remoteUid !== m.uid))
                return;
            if (!c) {
                if (this.connections.size >= CONFIG.maxPeople + 4)
                    return;
                c = new RelayConnection(this, m.from, m.cid, m.uid);
                this.connections.set(m.cid, c);
                this.emit('connection', c);
                c.activate(m.uid);
            }
            if (!c.open)
                c.activate(m.uid);
            this.signal(m.from, { kind: 'accepted', cid: m.cid, toUid: m.uid });
            return;
        }
        if (!c || c.peer !== m.from)
            return;
        if (m.kind === 'accepted' && c.outgoing) {
            if (c.remoteUid && c.remoteUid !== m.uid) {
                c.emit('error', networkError(TEXT.lost, 'peer-unavailable'));
                c.close();
                return;
            }
            this.everConnectedHost = true;
            c.activate(m.uid);
            return;
        }
        if (c.remoteUid !== m.uid || m.toUid !== this.uid)
            return;
        if (m.kind === 'data' && m.parked === true && m.seq === 0) {
            c.emit('data', m.data);
            return;
        }
        if (m.kind === 'data' && Number.isSafeInteger(m.seq) && m.seq > c.received) {
            c.received = m.seq;
            c.emit('data', m.data);
        }
        else if (m.kind === 'close')
            c.close(false);
    }
    destroy() { if (this.destroyed)
        return; clearTimeout(this.reconnectTimer); for (const c of [...this.connections.values()])
        c.close(); this.destroyed = true; this.wire?.close(); this.emit('close'); }
}
function randomCode() { return String(1000 + crypto.getRandomValues(new Uint32Array(1))[0] % 9000); }
function peerErrorMessage(e) { return cleanText(e?.message, 260) || TEXT.peerFailed; }
const ROOM_RESUME_SESSION_KEY = 'tempolive.room.resume.v3';
const ROOM_RESUME_FALLBACK_KEY = 'tempolive.room.resume.fallback.v1';
const ROOM_TAB_CHANNEL = 'tempolive-room-tab';
class Room {
    constructor() {
        this.role = 'solo'; this.code = ''; this.name = ''; this.relayId = ''; this.relayLabel = ''; this.peer = null; this.connection = null; this.clients = new Map(); this.offset = 0; this.samples = []; this.pendingPings = new Map(); this.synced = false; this.hostAway = false; this.rejoiningAwakeHost = false; this.lastAwakeRejoinAt = 0; this.session = ''; this.generation = 0; this.connecting = false; this.recovering = false; this.signalOnline = true; this.roster = []; this.backup = null; this.lastSeen = 0; this.lastSeenWall = Date.now(); this.lastPing = 0; this.lastSyncBurst = 0; this.lastSnapshotVersion = 0; this.snapshotVersion = 0; this.acceptedSession = false; this.connectedAt = 0; this.rtt = null; this.spread = null; this.progress = ''; this.startToken = 0; this.startPending = false; this.clockTarget = 0; this.lastClockAdjust = wallNow(); this.lastRetimeOffset = 0; this.rttTail = 0; this.recoveryStreak = 0; this.lastRosterSig = ''; this.lastRosterSentAt = 0; this.lastStatusSig = ''; this.lastStatusSentAt = 0; this.lastHeartbeatSnapshot = 0; this.tabId = id(); this.tabChannel = null; this.syncTimers = []; this.repeatTimers = [];
        try {
            if (typeof BroadcastChannel === 'function') {
                this.tabChannel = new BroadcastChannel(ROOM_TAB_CHANNEL);
                this.tabChannel.onmessage = ev => {
                    const msg = ev?.data;
                    if (msg?.type === 'probe-session' && msg.session && msg.session === this.session && msg.tabId !== this.tabId && ['host', 'guest', 'connecting'].includes(this.role))
                        this.tabChannel.postMessage({ type: 'alive', session: this.session, tabId: this.tabId });
                };
            }
        }
        catch (_) { }
        setInterval(() => this.heartbeat(), 500);
    }
    clearRemembered() {
        try {
            sessionStorage.removeItem(ROOM_RESUME_SESSION_KEY);
        }
        catch (_) { }
        try {
            localStorage.removeItem(ROOM_RESUME_FALLBACK_KEY);
        }
        catch (_) { }
    }
    remember() {
        if (!['host', 'guest'].includes(this.role) || !this.session || !this.peer)
            return;
        const payload = JSON.stringify({ version: 3, savedAt: Date.now(), role: this.role, name: this.name, code: this.code, relayId: this.relayId, session: this.session, peerId: this.peer.id, uid: this.peer.uid, tabId: this.tabId, offset: this.offset, synced: this.synced, events, sequence: this.snapshotVersion, lastSequence: this.lastSnapshotVersion, backup: this.backup });
        try {
            sessionStorage.setItem(ROOM_RESUME_SESSION_KEY, payload);
        }
        catch (_) { }
        try {
            localStorage.setItem(ROOM_RESUME_FALLBACK_KEY, payload);
        }
        catch (_) { }
    }
    probeSiblingTab(session, timeoutMs = 75) {
        if (!session || typeof BroadcastChannel !== 'function')
            return Promise.resolve(false);
        return new Promise(resolve => {
            let settled = false;
            let ch = null;
            const finish = alive => {
                if (settled)
                    return;
                settled = true;
                clearTimeout(timer);
                try {
                    ch?.close();
                }
                catch (_) { }
                resolve(alive);
            };
            const timer = setTimeout(() => finish(false), timeoutMs);
            try {
                ch = new BroadcastChannel(ROOM_TAB_CHANNEL);
                ch.onmessage = ev => {
                    const msg = ev?.data;
                    if (msg?.type === 'alive' && msg.session === session && msg.tabId !== this.tabId)
                        finish(true);
                };
                ch.postMessage({ type: 'probe-session', session, tabId: this.tabId });
            }
            catch (_) {
                finish(false);
            }
        });
    }
    async readRemembered() {
        const parse = raw => {
            try {
                return JSON.parse(raw || 'null');
            }
            catch (_) {
                return null;
            }
        };
        try {
            const sessionRaw = sessionStorage.getItem(ROOM_RESUME_SESSION_KEY);
            const sessionData = parse(sessionRaw);
            if (sessionData)
                return { source: 'session', data: sessionData };
        }
        catch (_) { }
        let fallbackData = null;
        try {
            fallbackData = parse(localStorage.getItem(ROOM_RESUME_FALLBACK_KEY));
        }
        catch (_) { }
        if (!fallbackData || !fallbackData.session)
            return null;
        if (Date.now() - fallbackData.savedAt > 2 * 3600000 || Date.now() < fallbackData.savedAt)
            return null;
        if (await this.probeSiblingTab(fallbackData.session))
            return null;
        return { source: 'fallback', data: fallbackData };
    }
    hold(reason = 'connection') {
        if (!['host', 'guest'].includes(this.role))
            return;
        this.recovering = true;
        this.progress = localText('hold');
        this.lastHold = reason;
        this.remember();
        renderRoom();
        renderRecoveryControl();
        engine.schedule();
    }
    kickRecovery() {
        if (!['host', 'guest'].includes(this.role) || this.remoteConflict)
            return;
        if (!this.peer || this.peer.destroyed)
            return;
        const t = wallNow();
        if (t - (this.lastReconnect || 0) < 2000)
            return;
        this.lastReconnect = t;
        this.recoveryStreak = (this.recoveryStreak || 0) + 1;
        if (!this.peer.wire?.ready) {
            this.peer.reconnect();
            return;
        }
        if (this.role === 'guest') {
            if (Date.now() - (this.lastSeenWall || Date.now()) > 40000) {
                this.connectGuest(this.generation);
                return;
            }
            if ((!this.connection || !this.connection.open) && this.peer.candidates.length > 1 && this.recoveryStreak % 3 === 0) {
                this.peer.cycleRelay();
                return;
            }
            if (!this.connection || this.connection.closed || this.recovering && this.connection.open && (t - this.lastSeen > 12000 || Date.now() - (this.lastSeenWall || Date.now()) > 15000))
                this.connectGuest(this.generation);
            else if (!this.connection.open) {
                if (!this.connection.requestTimer)
                    this.connection.begin();
            }
            else {
                this.send(this.connection, this.packet('resync'));
                this.ping();
            }
        }
        else {
            this.recovering = false;
            this.broadcastSnapshot();
            this.updateRoster(true);
        }
    }
    handlePageResume() {
        if (!['host', 'guest'].includes(this.role) || this.remoteConflict)
            return;
        if (!this.peer || this.peer.destroyed)
            return;
        this.remember();
        const nowWall = Date.now();
        const nowMono = wallNow();
        if (this.role === 'host') {
            for (const c of this.clients.values()) {
                c.lastSeen = Math.max(c.lastSeen, nowMono - 15000);
                c.lastSeenWall = Math.max(c.lastSeenWall || 0, nowWall - 15000);
            }
        }
        if (this.role === 'guest' && Date.now() - (this.lastSeenWall || Date.now()) > 40000) {
            this.lastReconnect = wallNow();
            this.connectGuest(this.generation);
            return;
        }
        const wireAlive = !!this.peer.wire?.probeAlive?.(2200);
        this.lastReconnect = 0;
        if (!wireAlive) {
            this.peer.reconnect();
            return;
        }
        this.kickRecovery();
    }
    connectGuest(generation, onJoin = null, onFailure = null) {
        if (generation !== this.generation || !this.peer || this.peer.destroyed)
            return;
        const previous = this.connection;
        this.connection = null;
        if (previous && !previous.closed)
            previous.close(false);
        const conn = this.peer.connect(CONFIG.roomPrefix + this.code);
        this.connection = conn;
        let helloTimer = 0;
        const stopHelloRetry = () => { if (helloTimer) { clearInterval(helloTimer); helloTimer = 0; } };
        const sendHello = () => {
            if (current() && conn.open)
                this.send(conn, { app: 'tw-beat', v: 2, type: 'hello', name: this.name, bcast: this.peer?.roomBroadcastSubscribed ? 1 : 0, audio: this.localAudioStatus(), timing: this.timingStatus() });
        };
        const current = () => generation === this.generation && this.connection === conn;
        conn.on('open', () => {
            if (!current())
                return;
            sendHello();
            stopHelloRetry();
            helloTimer = setInterval(() => {
                if (!current() || !conn.open) {
                    stopHelloRetry();
                    return;
                }
                sendHello();
            }, 1000);
        });
        conn.on('data', data => {
            if (!current() || data?.app !== 'tw-beat' || data.v !== 2)
                return;
            if (data.type === 'denied') {
                stopHelloRetry();
                if (onFailure && !this.acceptedSession)
                    onFailure(networkError(cleanText(data.message, 160)));
                else {
                    this.hold('denied');
                    this.remoteConflict = true;
                }
                return;
            }
            if (data.type === 'welcome') {
                stopHelloRetry();
                const isHostAway = data.hostAway === true;
                const first = !this.acceptedSession;
                if (!first && data.session !== this.session) {
                    this.hold('different-session');
                    this.remoteConflict = true;
                    return;
                }
                if (first) {
                    this.session = cleanText(data.session, 64);
                    if (!this.session)
                        return;
                    this.acceptedSession = true;
                    this.role = 'guest';
                    this.offset = 0;
                    this.clockTarget = 0;
                    this.lastRetimeOffset = 0;
                    this.synced = false;
                    this.samples = [];
                }
                this.hostAway = isHostAway;
                this.rejoiningAwakeHost = false;
                this.lastSeen = wallNow();
                this.lastSeenWall = Date.now();
                this.recoveryStreak = 0;
                this.connectedAt = this.lastSeen;
                this.recovering = false;
                this.signalOnline = true;
                this.receiveSnapshot(data);
                this.roster = Array.isArray(data.roster) ? data.roster.slice(0, CONFIG.maxPeople) : [];
                onJoin?.();
                if (!isHostAway) {
                    this.burstSync();
                    if (this.roster.length > SYNC_CONFIG.largeRoomThreshold)
                        this.lastSyncBurst = wallNow() - Math.floor(Math.random() * 15000);
                }
                this.remember();
                engine.schedule();
                renderRoom();
                renderControls();
                return;
            }
            this.receiveGuest(data);
        });
        conn.on('close', () => { stopHelloRetry(); if (!current())
            return; if (!this.acceptedSession)
            onFailure?.(networkError(TEXT.lost));
        else
            this.hold('peer-closed'); });
        conn.on('error', e => { stopHelloRetry(); if (!current())
            return; if (!this.acceptedSession)
            onFailure?.(e);
        else
            this.hold('peer-error'); });
    }
    send(conn, data) { try {
        if (conn?.open)
            conn.send(data);
    }
    catch (e) {
        console.warn('Room send failed');
    } }
    packet(type, extra = {}) { return { app: 'tw-beat', v: 2, type, session: this.session, ...extra }; }
    broadcast(data) {
        const isCfStateSync = this.peer?.relay?.type === 'cf' && ['snapshot', 'roster', 'bye'].includes(data?.type);
        let hasBcast = isCfStateSync;
        for (const c of this.clients.values()) {
            if (!c.hello)
                continue;
            if (c.bcast)
                hasBcast = true;
            else
                this.send(c.conn, data);
        }
        if (hasBcast && !this.peer?.broadcastRoom(data)) {
            for (const c of this.clients.values())
                if (c.hello && c.bcast)
                    this.send(c.conn, data);
        }
    }
    snapshot() { return this.packet('snapshot', { sequence: ++this.snapshotVersion, events: clone(events) }); }
    broadcastSnapshot() { this.broadcast(this.snapshot()); }
    setProgress(message) { this.progress = message; if (this.connecting && $('roomDialog').open)
        I18N.set($('roomError'), message); if (this.recovering)
        renderRoom(); }
    async enter(role, name, code, resume = null) {
        this.cancelAttempt();
        const generation = ++this.generation;
        this.connecting = true;
        this.role = 'connecting';
        this.name = cleanText(name, 16);
        this.code = resume ? resume.code : role === 'host' ? randomCode() : code;
        const inviteRelay = role === 'guest' && window.TempoliveInviteRelay?.code === this.code ? window.TempoliveInviteRelay.relay : '';
        const preferredRelayId = cleanText(resume?.relayId || inviteRelay, 32);
        this.relayId = '';
        this.relayLabel = '';
        this.backup = resume?.backup || { settings: clone(state.settings), activeId: state.activeId };
        this.remoteConflict = false;
        this.lastRosterSig = '';
        this.lastRosterSentAt = 0;
        this.lastStatusSig = '';
        this.lastStatusSentAt = 0;
        this.lastHeartbeatSnapshot = 0;
        this.hostAway = false;
        this.rejoiningAwakeHost = false;
        this.lastAwakeRejoinAt = 0;
        if (resume) {
            this.role = role;
            this.session = resume.session;
            this.acceptedSession = role === 'guest';
            this.offset = resume.offset || 0;
            this.clockTarget = this.offset;
            this.lastRetimeOffset = this.offset;
            this.synced = resume.synced === true || role === 'host';
            this.snapshotVersion = resume.sequence || 0;
            this.lastSnapshotVersion = resume.lastSequence || 0;
            events = resume.events;
            rev = Math.max(...events.map(e => e.rev)) + 1;
        }
        else
            resetStopped();
        renderRoom();
        renderControls();
        this.setProgress('正在連接中繼服務…');
        try {
            await new Promise((resolve, reject) => {
                let done = false, joined = false;
                const timer = setTimeout(() => fail(networkError('連線逾時，已停止等待。請確認全員使用新版，並嘗試更換網路後重試。 [R11]')), CONFIG.relay.enterTimeout);
                const success = () => { if (done || generation !== this.generation)
                    return; done = true; joined = true; clearTimeout(timer); this.connecting = false; resolve(); };
                const fail = e => { if (done)
                    return; done = true; clearTimeout(timer); reject(e); };
                this.cancelPending = () => fail(networkError('cancelled', 'cancelled'));
                this.peer = new RelayPeer(resume ? resume.peerId : role === 'host' ? CONFIG.roomPrefix + this.code : 'tw-beat-client-' + id(), resume?.uid || '', preferredRelayId, this.code);
                this.peer.on('progress', text => { if (generation === this.generation)
                    this.setProgress(text); });
                this.peer.on('open', (peerId, relayNode) => {
                    if (generation !== this.generation)
                        return;
                    this.relayId = relayNode?.id || this.peer?.relay?.id || '';
                    this.relayLabel = relayNode?.label || this.peer?.relay?.label || '';
                    this.signalOnline = true;
                    this.recovering = false;
                    if (done) {
                        this.lastSeen = wallNow();
                        this.lastSeenWall = Date.now();
                        this.recoveryStreak = 0;
                        this.connectedAt = wallNow();
                        for (const c of this.clients.values()) {
                            c.lastSeen = wallNow();
                            c.lastSeenWall = Date.now();
                        }
                        if (this.role === 'guest') {
                            if (!this.connection || this.connection.closed)
                                this.connectGuest(generation);
                            else {
                                this.burstSync();
                                this.send(this.connection, this.packet('resync'));
                            }
                        }
                        else
                            this.broadcastSnapshot();
                        this.remember();
                        engine.invalidate();
                        engine.schedule();
                        renderRoom();
                        renderControls();
                        return;
                    }
                    this.connectedAt = wallNow();
                    if (role === 'host') {
                        this.code = peerId.slice(CONFIG.roomPrefix.length);
                        this.role = 'host';
                        this.session = resume ? resume.session : id();
                        this.synced = true;
                        this.offset = 0;
                        this.roster = [];
                        success();
                        this.updateRoster(true);
                        this.broadcastSnapshot();
                        this.remember();
                        renderRoom();
                        renderControls();
                    }
                    else {
                        this.setProgress('已連上 ' + (this.relayLabel || '中繼') + '，正在尋找房間 ' + this.code + '…');
                        this.connectGuest(generation, success, error => {
                            if (generation !== this.generation || done)
                                return;
                            if (!joined && error?.type === 'peer-unavailable' && this.peer?.hasNextRelay()) {
                                const prevLabel = this.relayLabel || this.peer.relay?.label || '目前中繼';
                                const nextNode = this.peer.nextRelay();
                                this.setProgress('在 ' + prevLabel + ' 找不到房間 ' + this.code + '，改試備援中繼（' + nextNode.label + '）…');
                                this.connection = null;
                                this.peer.switchToNextRelay();
                                return;
                            }
                            fail(error);
                        });
                    }
                });
                this.peer.on('connection', conn => { if (generation !== this.generation || this.role !== 'host') {
                    conn.on('open', () => conn.close());
                    return;
                } this.accept(conn, generation); });
                this.peer.on('error', e => { if (generation !== this.generation)
                    return; if (!joined)
                    fail(e);
                else
                    this.hold('relay-error'); });
                this.peer.on('disconnected', () => {
                    if (generation !== this.generation)
                        return;
                    this.signalOnline = false;
                    this.hold('relay-disconnected');
                });
                this.peer.on('close', () => { if (generation === this.generation && !joined)
                    fail(networkError(TEXT.lost)); });
            });
            if (generation !== this.generation)
                return false;
            this.cancelPending = null;
            renderRoom();
            renderControls();
            return true;
        }
        catch (e) {
            if (generation !== this.generation)
                return false;
            if (resume) {
                this.connecting = false;
                this.role = role;
                this.hold('restore-connection');
                return true;
            }
            this.leave(false);
            throw e;
        }
    }
    accept(conn, generation) {
        const entry = { conn, name: '', hello: false, bcast: false, audio: TEXT.audioOff, lastSeen: wallNow(), lastSeenWall: Date.now(), rtt: null, lastPong: 0, timing: null };
        if (this.clients.size >= CONFIG.maxPeople - 1 && !this.clients.has(conn.peer)) {
            conn.on('open', () => { this.send(conn, this.packet('denied', { message: `房間已達本版 ${CONFIG.maxPeople} 人上限。` })); setTimeout(() => conn.close(), 200); });
            return;
        }
        const previous = this.clients.get(conn.peer);
        this.clients.set(conn.peer, entry);
        if (previous && previous.conn !== conn)
            previous.conn.close(false);
        conn.on('data', data => {
            if (generation !== this.generation || this.role !== 'host' || this.clients.get(conn.peer) !== entry || !data || data.app !== 'tw-beat' || data.v !== 2)
                return;
            entry.lastSeen = wallNow();
            entry.lastSeenWall = Date.now();
            if (data.type === 'hello') {
                this.readTiming(entry, data.timing);
                entry.bcast = data.bcast === 1;
                if (!entry.hello) {
                    entry.hello = true;
                    entry.name = cleanText(data.name, 16) || TEXT.guest;
                    entry.audio = cleanText(data.audio, 20);
                }
                this.send(conn, this.packet('welcome', { sequence: ++this.snapshotVersion, events: clone(events), roster: this.makeRoster() }));
                this.updateRoster(true);
            }
            else if (entry.hello && data.session === this.session) {
                if (data.type === 'ping' && Number.isFinite(data.t0) && typeof data.nonce === 'string' && wallNow() - entry.lastPong >= 30) {
                    const t1 = wallNow();
                    entry.lastPong = t1;
                    this.send(conn, this.packet('pong', { nonce: cleanText(data.nonce, 64), t0: data.t0, t1, t2: wallNow() }));
                }
                else if (data.type === 'status') {
                    this.readTiming(entry, data.timing);
                    entry.audio = cleanText(data.audio, 20);
                    entry.rtt = Number.isFinite(data.rtt) ? clamp(data.rtt, 0, 10000) : null;
                    this.updateRoster();
                }
                else if (data.type === 'resync') {
                    this.send(conn, this.snapshot());
                }
            }
        });
        const remove = () => { if (generation !== this.generation)
            return; if (this.clients.get(conn.peer) === entry) {
            this.clients.delete(conn.peer);
            this.updateRoster(true);
        } };
        conn.on('close', remove);
        conn.on('error', () => { try {
            conn.close();
        }
        catch (e) { } remove(); });
        setTimeout(() => { if (!entry.hello && this.clients.get(conn.peer) === entry) {
            conn.close();
            remove();
        } }, 10000);
    }
    receiveGuest(data) {
        if (this.role !== 'guest' || data?.session !== this.session)
            return;
        this.lastSeen = wallNow();
        this.lastSeenWall = Date.now();
        this.recoveryStreak = 0;
        this.recovering = false;
        this.signalOnline = true;
        if (data.type === 'bye') {
            this.leave(true, '主持人已結束房間，節拍已停止。');
            return;
        }
        const wasHostAway = this.hostAway;
        if (data.type === 'snapshot')
            this.receiveSnapshot(data);
        else if (data.type === 'pong')
            this.pong(data);
        else if (data.type === 'sync-refresh') {
            this.burstSync();
            engine.resetOutputTiming();
            engine.invalidate();
            this.sendLocalStatus();
        }
        else if (data.type === 'roster') {
            this.roster = Array.isArray(data.people) ? data.people.slice(0, CONFIG.maxPeople) : [];
            renderRoom();
        }
        if (wasHostAway && ['snapshot', 'roster', 'sync-refresh', 'pong'].includes(data.type)) {
            this.hostAway = false;
            const nowMs = wallNow();
            if (!this.rejoiningAwakeHost && nowMs - (this.lastAwakeRejoinAt || 0) > 3000) {
                this.rejoiningAwakeHost = true;
                this.lastAwakeRejoinAt = nowMs;
                this.connectGuest(this.generation);
                return;
            }
            renderRoom();
            renderControls();
        }
    }
    receiveSnapshot(data) {
        if (!Number.isSafeInteger(data.sequence) || data.sequence <= this.lastSnapshotVersion || !Array.isArray(data.events) || !data.events.length || data.events.length > 20)
            return;
        try {
            const next = data.events.map(e => { if (!e || !Number.isSafeInteger(e.rev) || ![e.at, e.anchor, e.runAt].every(Number.isFinite) || Math.abs(e.at) > 1e15 || Math.abs(e.anchor) > 1e15 || ![0, 1, 2].includes(e.countIn) || !Number.isFinite(e.barBase) || e.barBase < 0)
                throw Error('Bad snapshot'); return { rev: e.rev, at: e.at, anchor: e.anchor, playing: !!e.playing, title: cleanText(e.title) || TEXT.free, settings: validSettings(e.settings, true), countIn: e.countIn, barBase: Math.floor(e.barBase), runAt: e.runAt, phaseId: Number.isSafeInteger(e.phaseId) && e.phaseId > 0 ? e.phaseId : e.rev, syncEdit: e.syncEdit === true }; }).sort((a, b) => a.at - b.at || a.rev - b.rev);
            if (new Set(next.map(e => e.rev)).size !== next.length)
                return;
            this.lastSnapshotVersion = data.sequence;
            applyEvents(next);
            rev = Math.max(rev, ...next.map(e => e.rev));
            this.remember();
            renderRoom();
        }
        catch (e) {
            console.warn('Ignored invalid room snapshot');
        }
    }
    ping() {
        if (this.role !== 'guest' || !this.connection?.open || this.recovering)
            return;
        const t0 = wallNow(), nonce = id();
        this.pendingPings.set(nonce, t0);
        for (const [k, t] of this.pendingPings)
            if (t0 - t > 8000)
                this.pendingPings.delete(k);
        this.send(this.connection, this.packet('ping', { nonce, t0 }));
        this.lastPing = t0;
    }
    pong(data) {
        const t3 = wallNow(), t0 = this.pendingPings.get(data.nonce);
        this.pendingPings.delete(data.nonce);
        if (t0 === undefined || ![data.t1, data.t2].every(Number.isFinite) || data.t2 < data.t1)
            return;
        const rtt = (t3 - t0) - (data.t2 - data.t1), offset = ((data.t1 - t0) + (data.t2 - t3)) / 2;
        if (rtt < 0 || rtt > 3000 || !Number.isFinite(offset))
            return;
        this.samples = this.samples.filter(s => Number.isFinite(s.at) && t3 - s.at <= SYNC_CONFIG.windowMs);
        this.samples.push({ rtt, offset, at: t3 });
        if (this.samples.length > SYNC_CONFIG.maxSamples)
            this.samples.shift();
        const ranked = [...this.samples].sort((a, b) => a.rtt - b.rtt);
        const best = ranked.slice(0, Math.min(9, Math.max(3, Math.ceil(ranked.length * .4))));
        const middle = syncMedian(best.map(s => s.offset)), mad = syncMedian(best.map(s => Math.abs(s.offset - middle)));
        const stable = best.filter(s => Math.abs(s.offset - middle) <= Math.max(3, mad * 3));
        const offsets = stable.map(s => s.offset), target = syncMedian(offsets);
        this.rtt = Math.round(ranked[0].rtt);
        this.rttTail = ranked[Math.floor((ranked.length - 1) * .9)].rtt;
        this.spread = Math.round(Math.max(...offsets) - Math.min(...offsets));
        if (this.samples.length >= 5 && stable.length >= 3) {
            const wasSynced = this.synced;
            this.clockTarget = target;
            if (!wasSynced || !currentEvent().playing) {
                this.offset = target;
                this.lastRetimeOffset = target;
                engine.invalidate();
            }
            this.synced = true;
            this.lastGoodClockAt = t3;
            this.lastClockAdjust = t3;
            if (!wasSynced) {
                engine.schedule();
                toast('\u623f\u9593\u6821\u6642\u5b8c\u6210\uff0c\u6b63\u5728\u8ddf\u96a8\u4e3b\u6301\u4eba\u3002');
            }
            this.sendLocalStatus(!wasSynced);
        }
        renderRoom();
        renderAudioStatus();
    }
    advanceClock() {
        if (this.role !== 'guest' || !this.synced || !Number.isFinite(this.clockTarget))
            return;
        const t = wallNow(), dt = clamp(t - (this.lastClockAdjust || t), 0, 500);
        this.lastClockAdjust = t;
        const limit = SYNC_CONFIG.slewMsPerSecond * dt / 1000;
        this.offset += clamp(this.clockTarget - this.offset, -limit, limit);
        if (Math.abs(this.offset - this.lastRetimeOffset) >= SYNC_CONFIG.retimeThresholdMs) {
            this.lastRetimeOffset = this.offset;
            engine.invalidate();
        }
    }
    burstSync(count = 10) {
        this.lastSyncBurst = wallNow();
        for (const timer of this.syncTimers)
            clearTimeout(timer);
        this.syncTimers = [];
        this.pendingPings.clear();
        const generation = this.generation, session = this.session;
        const n = clamp(Math.round(Number(count) || 10), 1, 10);
        for (let i = 0; i < n; i++)
            this.syncTimers.push(setTimeout(() => { if (generation === this.generation && session === this.session)
                this.ping(); }, i * 150));
    }
    timingStatus() {
        const c = engine.sampleOutputTiming();
        return { version: SYNC_CONFIG.version, ready: engine.isReady() && !engine.gameOutputSuppressed && !document.hidden,
            synced: this.role !== 'guest' || (this.synced && wallNow() - (this.lastGoodClockAt || 0) < SYNC_CONFIG.windowMs),
            residualMs: this.role === 'guest' ? Math.abs((this.clockTarget || 0) - this.offset) : 0,
            leadMs: Math.ceil(engine.requiredLeadMs()), spreadMs: this.spread || 0, rttTailMs: this.rttTail || 0,
            source: state.autoLatency ? (c?.kind || 'unavailable') : 'off' };
    }
    readTiming(entry, t) {
        if (!t || t.version !== SYNC_CONFIG.version)
            return;
        const numeric = k => Number.isFinite(t[k]) && t[k] >= 0 ? t[k] : null;
        const lead = numeric('leadMs'), tail = numeric('rttTailMs'), spread = numeric('spreadMs'), residual = numeric('residualMs');
        if (lead === null || tail === null || spread === null || residual === null)
            return;
        entry.timing = { version: t.version, ready: t.ready === true, synced: t.synced === true,
            leadMs: clamp(lead, 0, 5000), rttTailMs: clamp(tail, 0, 3000), spreadMs: clamp(spread, 0, 3000), residualMs: clamp(residual, 0, 3000), at: wallNow() };
    }
    cancelStart() { this.startToken++; this.startPending = false; }
    repeatSnapshot() {
        for (const timer of this.repeatTimers)
            clearTimeout(timer);
        this.repeatTimers = [];
        const generation = this.generation, session = this.session;
        for (const ms of [80, 220])
            this.repeatTimers.push(setTimeout(() => {
                if (this.role === 'host' && this.generation === generation && this.session === session && !this.recovering)
                    this.broadcastSnapshot();
            }, ms));
    }
    localAudioStatus() { return !engine.isReady() ? TEXT.audioOff : state.mute || !state.volume ? TEXT.silent : this.role === 'guest' && !this.synced ? TEXT.syncing : TEXT.ready; }
    sendLocalStatus(force = true) {
        if (this.role === 'guest') {
            const audio = this.localAudioStatus();
            const timing = this.timingStatus();
            const rttBucket = this.rtt === null ? -1 : Math.round(this.rtt / 15);
            const leadBucket = Math.round((timing.leadMs || 0) / 25);
            const sig = `${audio}|${timing.ready}|${timing.synced}|${leadBucket}|${rttBucket}|${timing.source}`;
            const now = wallNow();
            if (!force && sig === this.lastStatusSig && now - (this.lastStatusSentAt || 0) < SYNC_CONFIG.statusKeepaliveMs)
                return;
            this.lastStatusSig = sig;
            this.lastStatusSentAt = now;
            this.send(this.connection, this.packet('status', { audio, rtt: this.rtt, timing }));
        }
        else if (this.role === 'host')
            this.updateRoster(false);
    }
    makeRoster() { return [{ name: this.name, role: 'host', audio: this.localAudioStatus() }, ...[...this.clients.values()].filter(c => c.hello).map(c => ({ name: c.name, role: 'guest', audio: c.audio }))]; }
    updateRoster(force = false) {
        if (this.role !== 'host')
            return;
        const next = this.makeRoster();
        const sig = JSON.stringify(next);
        const now = wallNow();
        this.roster = next;
        if (force || sig !== this.lastRosterSig || now - (this.lastRosterSentAt || 0) >= SYNC_CONFIG.rosterKeepaliveMs) {
            this.lastRosterSig = sig;
            this.lastRosterSentAt = now;
            this.broadcast(this.packet('roster', { people: this.roster }));
            renderRoom();
        }
    }
    heartbeat() {
        const now = wallNow();
        const wall = Date.now();
        this.advanceClock();
        if (this.recovering) {
            this.kickRecovery();
            return;
        }
        if (this.role === 'guest') {
            if (this.hostAway) {
                renderRecoveryControl();
                return;
            }
            if (now - this.lastSeen > 12000 || wall - (this.lastSeenWall || wall) > 15000) {
                this.hold('host-heartbeat');
                this.kickRecovery();
                return;
            }
            const clockStable = this.synced
                && (now - (this.connectedAt || 0) >= 12000)
                && (this.spread === null || this.spread <= 15)
                && Math.abs((this.clockTarget || 0) - this.offset) <= 3;
            const isCf = this.peer?.relay?.type === 'cf';
            const baseSteady = isCf ? SYNC_CONFIG.cfSteadyPingMs : SYNC_CONFIG.steadyPingMs;
            const baseBurst = isCf ? SYNC_CONFIG.cfBurstMs : SYNC_CONFIG.burstMs;
            const over = Math.max(0, this.roster.length - SYNC_CONFIG.largeRoomThreshold);
            const steadyEvery = over > 0
                ? Math.min(SYNC_CONFIG.maxSteadyPingMs, Math.round(baseSteady * (1 + over * 0.035)))
                : baseSteady;
            const burstEvery = over > 0 ? SYNC_CONFIG.largeBurstMs : baseBurst;
            const pingEvery = clockStable ? steadyEvery : SYNC_CONFIG.pingMs;
            if (this.connection?.open && now - this.lastSyncBurst >= burstEvery)
                this.burstSync(clockStable ? (over > 0 ? 4 : 5) : 10);
            if (now - this.lastPing >= pingEvery) {
                this.ping();
                this.sendLocalStatus(false);
            }
        }
        else if (this.role === 'host') {
            const snapInterval = this.clients.size === 0 && this.peer?.relay?.type === 'cf' ? 60000 : SYNC_CONFIG.hostSnapshotMs;
            if (now - (this.lastHeartbeatSnapshot || 0) >= snapInterval) {
                this.lastHeartbeatSnapshot = now;
                this.broadcastSnapshot();
            }
            for (const [key, c] of [...this.clients])
                if (Math.max(now - c.lastSeen, wall - (c.lastSeenWall || wall)) > 45000) {
                    if (this.clients.get(key) !== c)
                        continue;
                    this.clients.delete(key);
                    try {
                        c.conn.close(false);
                    }
                    catch (_) { }
                    this.updateRoster(true);
                }
        }
        renderRecoveryControl();
    }
    resync() { if (this.role === 'guest') {
        this.samples = [];
        this.burstSync();
        this.send(this.connection, this.packet('resync'));
        toast('已重新取樣校時，不改變播放進度。');
    }
    else if (this.role === 'host') {
        this.broadcast(this.packet('sync-refresh'));
        this.broadcastSnapshot();
        this.updateRoster(true);
        toast('已重新傳送節奏狀態。');
    } }
    cancelAttempt() { if (this.connecting || this.role === 'connecting')
        this.leave(false); }
    leave(notify = true, message = '') {
        this.clearRemembered();
        this.cancelStart();
        for (const t of [...this.syncTimers, ...this.repeatTimers])
            clearTimeout(t);
        this.syncTimers = [];
        this.repeatTimers = [];
        const wasRole = this.role;
        this.generation++;
        this.cancelPending?.();
        this.cancelPending = null;
        this.connecting = false;
        this.recovering = false;
        if (wasRole === 'host')
            this.broadcast(this.packet('bye'));
        const p = this.peer;
        this.peer = null;
        this.connection = null;
        this.role = 'solo';
        this.clients.clear();
        if (this.backup && wasRole === 'guest') {
            state.settings = this.backup.settings;
            state.activeId = this.backup.activeId;
        }
        this.backup = null;
        this.code = '';
        this.relayId = '';
        this.relayLabel = '';
        this.session = '';
        this.offset = 0;
        this.clockTarget = 0;
        this.lastRetimeOffset = 0;
        this.lastGoodClockAt = 0;
        this.synced = false;
        this.hostAway = false;
        this.rejoiningAwakeHost = false;
        this.lastAwakeRejoinAt = 0;
        this.samples = [];
        this.pendingPings.clear();
        this.rtt = null;
        this.roster = [];
        this.lastRosterSig = '';
        this.lastRosterSentAt = 0;
        this.lastStatusSig = '';
        this.lastStatusSentAt = 0;
        this.lastHeartbeatSnapshot = 0;
        this.hostAway = false;
        this.rejoiningAwakeHost = false;
        this.lastAwakeRejoinAt = 0;
        this.lastSnapshotVersion = 0;
        this.acceptedSession = false;
        this.signalOnline = true;
        resetStopped();
        renderRoom();
        renderControls();
        saveLocal();
        if (p)
            setTimeout(() => { try {
                p.destroy();
            }
            catch (e) { } }, 70);
        if (notify)
            toast(message || '已離開房間，回到單人模式。');
    }
}
const room = new Room();
let lastBeatLayout = '';
