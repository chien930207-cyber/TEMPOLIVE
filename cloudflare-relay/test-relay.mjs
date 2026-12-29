import assert from 'node:assert/strict';
import { MAX_FRAME_BYTES, MAX_SOCKETS_PER_ROOM, PING_FRAME, PONG_FRAME, RoomRelayCore, handleWorkerFetch } from './src/relay-core.js';

function createMockEnv() {
    const rooms = new Map();
    let autoPair = null;

    class MockWebSocket {
        constructor(peerEnd = null) {
            this.sent = [];
            this.closed = false;
            this.attachment = null;
            this.peerEnd = peerEnd;
        }
        send(data) {
            this.sent.push(data);
        }
        close(code = 1000, reason = '') {
            this.closed = { code, reason };
        }
        serializeAttachment(v) {
            this.attachment = v;
        }
        deserializeAttachment() {
            return this.attachment;
        }
    }

    class MockPair {
        constructor() {
            this[0] = new MockWebSocket();
            this[1] = new MockWebSocket(this[0]);
            this[0].peerEnd = this[1];
        }
    }

    function createRoomDo(name) {
        const sockets = [];
        const tagsByWs = new Map();
        const ctx = {
            setWebSocketAutoResponse(pair) {
                autoPair = pair;
            },
            acceptWebSocket(ws, tags = []) {
                sockets.push(ws);
                tagsByWs.set(ws, tags);
            },
            getWebSockets(tag) {
                const active = sockets.filter(s => !s.closed);
                return tag === undefined ? active : active.filter(s => (tagsByWs.get(s) || []).includes(tag));
            }
        };
        const core = new RoomRelayCore(ctx, { WebSocketPair: MockPair });
        return { name, core, ctx, sockets };
    }

    const env = {
        ROOM_RELAY: {
            idFromName(name) {
                return name;
            },
            get(name) {
                if (!rooms.has(name))
                    rooms.set(name, createRoomDo(name));
                return {
                    fetch: req => rooms.get(name).core.fetch(req)
                };
            }
        }
    };

    const origPair = globalThis.WebSocketRequestResponsePair;
    globalThis.WebSocketRequestResponsePair = class {
        constructor(req, res) {
            this.req = req;
            this.res = res;
        }
    };
    const origResponse = globalThis.Response;
    globalThis.Response = class extends origResponse {
        constructor(body, init) {
            if (init?.status === 101 && init?.webSocket) {
                super(null, { status: 200 });
                Object.defineProperty(this, 'status', { value: 101 });
                this.webSocket = init.webSocket;
                return;
            }
            super(body, init);
        }
    };

    return {
        env,
        rooms,
        getAutoPair: () => autoPair,
        cleanup: () => {
            globalThis.WebSocketRequestResponsePair = origPair;
            globalThis.Response = origResponse;
        }
    };
}

function wsReq(url) {
    return new Request(url, { headers: { Upgrade: 'websocket' } });
}

const mock = createMockEnv();
try {
    // 1. Health check
    const health = await handleWorkerFetch(new Request('https://relay.example/health'), mock.env);
    assert.equal(health.status, 200);
    const hJson = await health.json();
    assert.equal(hJson.ok, true);
    assert.equal(hJson.mode, 'hibernation-do');

    // 2. Reject invalid room / missing upgrade / bad params
    assert.equal((await handleWorkerFetch(new Request('https://relay.example/room/123'), mock.env)).status, 404);
    assert.equal((await handleWorkerFetch(new Request('https://relay.example/room/4826?peer=host&uid=u1'), mock.env)).status, 426);
    assert.equal((await handleWorkerFetch(wsReq('https://relay.example/room/4826?peer=bad$peer&uid=u1'), mock.env)).status, 400);

    // 3. Connect Host + 12 Guests to room 4826
    const hostRes = await handleWorkerFetch(wsReq('https://relay.example/room/4826?peer=tw-beat-v2-4826&uid=u-host'), mock.env);
    assert.equal(hostRes.status, 101);
    const room = mock.rooms.get('room-4826');
    const hostWs = room.sockets[0];
    assert.equal(mock.getAutoPair()?.req, PING_FRAME);
    assert.equal(mock.getAutoPair()?.res, PONG_FRAME);

    // Ping/pong fallback check
    await room.core.webSocketMessage(hostWs, PING_FRAME);
    assert.equal(hostWs.sent.pop(), PONG_FRAME);

    const guestSockets = [];
    for (let i = 1; i <= 12; i++) {
        const res = await handleWorkerFetch(wsReq(`https://relay.example/room/4826?peer=g-${i}&uid=u-${i}`), mock.env);
        assert.equal(res.status, 101);
        guestSockets.push(room.sockets[i]);
    }

    // 4. Unicast /in/ delivers only to target peer (no leak to others or sender)
    await room.core.webSocketMessage(guestSockets[0], JSON.stringify({
        k: 'pub',
        t: 'tw-metronome-202609-v2/in/tw-beat-v2-4826',
        d: { protocol: 'tm-relay-2', from: 'g-1', uid: 'u-1', kind: 'ping' }
    }));
    assert.equal(hostWs.sent.length, 1);
    const hMsg = JSON.parse(hostWs.sent.pop());
    assert.equal(hMsg.k, 'msg');
    assert.equal(JSON.parse(hMsg.d).kind, 'ping');
    assert.equal(guestSockets[1].sent.length, 0);

    // 5. Host probe collision check (second host probes existing room topic)
    const challengerRes = await handleWorkerFetch(wsReq('https://relay.example/room/4826?peer=tw-beat-v2-4826&uid=u-host-2'), mock.env);
    const challengerWs = room.sockets[13];
    await room.core.webSocketMessage(challengerWs, JSON.stringify({
        k: 'pub',
        t: 'tw-metronome-202609-v2/in/tw-beat-v2-4826',
        d: { protocol: 'tm-relay-2', from: 'tw-beat-v2-4826', uid: 'u-host-2', kind: 'probe' }
    }));
    assert.equal(hostWs.sent.length, 1);
    const probeFrame = JSON.parse(hostWs.sent.pop());
    assert.equal(JSON.parse(probeFrame.d).kind, 'probe');
    assert.equal(challengerWs.sent.length, 0);
    await room.core.webSocketClose(challengerWs, 1000, 'busy');

    // 6. O(1) broadcast /room/ fans out to all 12 active guests with zero echo back to host
    await room.core.webSocketMessage(hostWs, JSON.stringify({
        k: 'pub',
        t: 'tw-metronome-202609-v2/room/tw-beat-v2-4826',
        d: { protocol: 'tm-relay-2', kind: 'broadcast', from: 'tw-beat-v2-4826', uid: 'u-host', seq: 1, data: { type: 'snapshot' } }
    }));
    assert.equal(hostWs.sent.length, 0);
    for (const g of guestSockets) {
        assert.equal(g.sent.length, 1);
        const packet = JSON.parse(g.sent.pop());
        assert.equal(packet.t, 'tw-metronome-202609-v2/room/tw-beat-v2-4826');
        assert.equal(JSON.parse(packet.d).data.type, 'snapshot');
    }

    // 6b. Guest attempting to spoof /room/<hostPeer> broadcast must be dropped silently
    await room.core.webSocketMessage(guestSockets[0], JSON.stringify({
        k: 'pub',
        t: 'tw-metronome-202609-v2/room/tw-beat-v2-4826',
        d: { protocol: 'tm-relay-2', kind: 'broadcast', from: 'tw-beat-v2-4826', uid: 'u-host', seq: 99, data: { type: 'snapshot' } }
    }));
    assert.equal(hostWs.sent.length, 0);
    for (const g of guestSockets) {
        assert.equal(g.sent.length, 0);
    }

    // 7. Reject oversized message without throwing
    await room.core.webSocketMessage(hostWs, 'x'.repeat(MAX_FRAME_BYTES + 10));
    assert.equal(guestSockets[0].sent.length, 0);

    // 8. Cap connections cleanly at MAX_SOCKETS_PER_ROOM (64)
    for (let i = 14; i <= MAX_SOCKETS_PER_ROOM + 2; i++) {
        await handleWorkerFetch(wsReq(`https://relay.example/room/4826?peer=extra-${i}&uid=ue-${i}`), mock.env);
    }
    const overflow = await handleWorkerFetch(wsReq('https://relay.example/room/4826?peer=overflow&uid=uo'), mock.env);
    assert.equal(overflow.status, 503);

    console.log('CF_RELAY_TESTS_PASS');
}
finally {
    mock.cleanup();
}
