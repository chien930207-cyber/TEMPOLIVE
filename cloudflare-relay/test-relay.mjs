import assert from 'node:assert/strict';
import { HOST_GRACE_MS, FROZEN_HOST_FALLBACK_MS, MAX_FRAME_BYTES, MAX_SOCKETS_PER_ROOM, PING_FRAME, PONG_FRAME, RoomRelayCore, handleWorkerFetch } from './src/relay-core.js';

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

    function createRoomDo(name, sharedSql = null) {
        const sockets = [];
        const tagsByWs = new Map();
        let alarmAt = null;
        const rows = sharedSql || new Map();
        const sql = {
            exec(query, ...params) {
                const q = query.trim();
                if (q.startsWith('CREATE TABLE')) return { toArray: () => [] };
                if (q.startsWith('DELETE FROM room_state')) { rows.delete(1); return { toArray: () => [] }; }
                if (q.startsWith('SELECT')) {
                    const r = rows.get(1);
                    return { toArray: () => r ? [r] : [] };
                }
                if (q.startsWith('INSERT INTO room_state')) {
                    rows.set(1, {
                        host_peer: params[0],
                        host_uid: params[1],
                        session: params[2],
                        snapshot_json: params[3],
                        roster_json: params[4],
                        updated_at: params[5]
                    });
                    return { toArray: () => [] };
                }
                return { toArray: () => [] };
            }
        };
        const ctx = {
            storage: {
                sql,
                setAlarm: async ts => { alarmAt = ts; },
                deleteAlarm: async () => { alarmAt = null; },
                getAlarm: () => alarmAt
            },
            blockConcurrencyWhile: fn => fn(),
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
        return { name, core, ctx, sockets, sqlRows: rows, getAlarm: () => alarmAt };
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

    // 9. Host-away parking tests on fresh room 7319
    await handleWorkerFetch(wsReq('https://relay.example/room/7319?peer=tw-beat-v2-7319&uid=h-uid'), mock.env);
    const r7319 = mock.rooms.get('room-7319');
    const h7319 = r7319.sockets[0];
    const sampleEvents = [{ rev: 1, at: 1000, anchor: 1000, playing: false, title: '歌曲 1', settings: { bpm: 120, meter: '4/4', note: 4, countIn: 0, accents: [1,1,1,1] }, countIn: 0, barBase: 0, runAt: 1000, phaseId: 1 }];
    await r7319.core.webSocketMessage(h7319, JSON.stringify({
        k: 'pub',
        t: 'tw-metronome-202609-v2/room/tw-beat-v2-7319',
        d: { protocol: 'tm-relay-2', kind: 'broadcast', from: 'tw-beat-v2-7319', uid: 'h-uid', seq: 1, data: { app: 'tw-beat', v: 2, type: 'snapshot', session: 'sess-7319', sequence: 1, events: sampleEvents } }
    }));
    await r7319.core.webSocketMessage(h7319, JSON.stringify({
        k: 'pub',
        t: 'tw-metronome-202609-v2/room/tw-beat-v2-7319',
        d: { protocol: 'tm-relay-2', kind: 'broadcast', from: 'tw-beat-v2-7319', uid: 'h-uid', seq: 2, data: { app: 'tw-beat', v: 2, type: 'roster', session: 'sess-7319', people: [{ id: 'tw-beat-v2-7319', name: '鋼琴', role: 'host', audio: '已就緒' }] } }
    }));
    assert.ok(r7319.sqlRows.get(1)?.session === 'sess-7319', 'room_state should persist in SQLite');

    // 9a. Host disconnects (screen off / OS killed WS)
    await r7319.core.webSocketClose(h7319, 1001, 'away');

    // 9b. Different host probing room 7319 gets busy; original host uid is NOT blocked
    await handleWorkerFetch(wsReq('https://relay.example/room/7319?peer=tw-beat-v2-7319&uid=other-host'), mock.env);
    const otherHostWs = r7319.sockets.at(-1);
    await r7319.core.webSocketMessage(otherHostWs, JSON.stringify({
        k: 'pub',
        t: 'tw-metronome-202609-v2/in/tw-beat-v2-7319',
        d: { protocol: 'tm-relay-2', from: 'tw-beat-v2-7319', uid: 'other-host', kind: 'probe' }
    }));
    assert.equal(JSON.parse(JSON.parse(otherHostWs.sent.pop()).d).kind, 'busy');
    await r7319.core.webSocketClose(otherHostWs, 1000, 'done');

    await handleWorkerFetch(wsReq('https://relay.example/room/7319?peer=tw-beat-v2-7319&uid=h-uid'), mock.env);
    const sameHostProbeWs = r7319.sockets.at(-1);
    await r7319.core.webSocketMessage(sameHostProbeWs, JSON.stringify({
        k: 'pub',
        t: 'tw-metronome-202609-v2/in/tw-beat-v2-7319',
        d: { protocol: 'tm-relay-2', from: 'tw-beat-v2-7319', uid: 'h-uid', kind: 'probe' }
    }));
    assert.equal(sameHostProbeWs.sent.length, 0);
    await r7319.core.webSocketClose(sameHostProbeWs, 1000, 'done');

    // 9c. Guest A & Guest B join while host is disconnected -> both get accepted (parked) + welcome (hostAway: true)
    await handleWorkerFetch(wsReq('https://relay.example/room/7319?peer=guest-a&uid=ga-uid'), mock.env);
    const gaWs = r7319.sockets.at(-1);
    await r7319.core.webSocketMessage(gaWs, JSON.stringify({
        k: 'pub',
        t: 'tw-metronome-202609-v2/in/tw-beat-v2-7319',
        d: { protocol: 'tm-relay-2', from: 'guest-a', uid: 'ga-uid', kind: 'connect', cid: 'cid-a' }
    }));
    const gaAcc = JSON.parse(JSON.parse(gaWs.sent.pop()).d);
    assert.equal(gaAcc.kind, 'accepted');
    assert.equal(gaAcc.parked, true);
    await r7319.core.webSocketMessage(gaWs, JSON.stringify({
        k: 'pub',
        t: 'tw-metronome-202609-v2/in/tw-beat-v2-7319',
        d: { protocol: 'tm-relay-2', from: 'guest-a', uid: 'ga-uid', kind: 'data', cid: 'cid-a', seq: 1, data: { app: 'tw-beat', v: 2, type: 'hello', name: '貝斯', audio: '待啟用聲音' } }
    }));
    const gaWel = JSON.parse(JSON.parse(gaWs.sent.pop()).d);
    assert.equal(gaWel.seq, 0);
    assert.equal(gaWel.parked, true);
    assert.equal(gaWel.data.type, 'welcome');
    assert.equal(gaWel.data.hostAway, true);
    assert.equal(gaWel.data.session, 'sess-7319');

    await handleWorkerFetch(wsReq('https://relay.example/room/7319?peer=guest-b&uid=gb-uid'), mock.env);
    const gbWs = r7319.sockets.at(-1);
    await r7319.core.webSocketMessage(gbWs, JSON.stringify({
        k: 'pub',
        t: 'tw-metronome-202609-v2/in/tw-beat-v2-7319',
        d: { protocol: 'tm-relay-2', from: 'guest-b', uid: 'gb-uid', kind: 'connect', cid: 'cid-b' }
    }));
    gbWs.sent.pop();
    await r7319.core.webSocketMessage(gbWs, JSON.stringify({
        k: 'pub',
        t: 'tw-metronome-202609-v2/in/tw-beat-v2-7319',
        d: { protocol: 'tm-relay-2', from: 'guest-b', uid: 'gb-uid', kind: 'data', cid: 'cid-b', seq: 1, data: { app: 'tw-beat', v: 2, type: 'hello', name: '鼓', audio: '已就緒' } }
    }));
    const gbWel = JSON.parse(JSON.parse(gbWs.sent.pop()).d);
    assert.equal(gbWel.data.roster.some(p => p.name === '貝斯'), true, 'Guest B roster should include parked Guest A');
    assert.equal(gbWel.data.roster.some(p => p.name === '鼓'), true, 'Guest B roster should include Guest B');

    // 9d. Frozen host (WS still open, JS doesn't reply): retry after FROZEN_HOST_FALLBACK_MS parks guest
    await handleWorkerFetch(wsReq('https://relay.example/room/7319?peer=tw-beat-v2-7319&uid=h-uid'), mock.env);
    const frozenHostWs = r7319.sockets.at(-1);
    await handleWorkerFetch(wsReq('https://relay.example/room/7319?peer=guest-c&uid=gc-uid'), mock.env);
    const gcWs = r7319.sockets.at(-1);
    await r7319.core.webSocketMessage(gcWs, JSON.stringify({
        k: 'pub',
        t: 'tw-metronome-202609-v2/in/tw-beat-v2-7319',
        d: { protocol: 'tm-relay-2', from: 'guest-c', uid: 'gc-uid', kind: 'connect', cid: 'cid-c' }
    }));
    assert.equal(gcWs.sent.length, 0, 'First connect while host WS open should only forward');
    r7319.core.pendingConnects.get('cid-c').firstAt = Date.now() - FROZEN_HOST_FALLBACK_MS - 20;
    await r7319.core.webSocketMessage(gcWs, JSON.stringify({
        k: 'pub',
        t: 'tw-metronome-202609-v2/in/tw-beat-v2-7319',
        d: { protocol: 'tm-relay-2', from: 'guest-c', uid: 'gc-uid', kind: 'connect', cid: 'cid-c' }
    }));
    assert.equal(JSON.parse(JSON.parse(gcWs.sent.pop()).d).parked, true, 'Retry after fallback ms should auto-park');
    await r7319.core.webSocketMessage(gcWs, JSON.stringify({
        k: 'pub',
        t: 'tw-metronome-202609-v2/in/tw-beat-v2-7319',
        d: { protocol: 'tm-relay-2', from: 'guest-c', uid: 'gc-uid', kind: 'data', cid: 'cid-c', seq: 1, data: { app: 'tw-beat', v: 2, type: 'hello', name: '歌唱', audio: '已就緒' } }
    }));
    assert.equal(JSON.parse(JSON.parse(gcWs.sent.pop()).d).data.hostAway, true);

    // 9e. Host sends bye -> clears room_state immediately so new guests cannot join
    await r7319.core.webSocketMessage(frozenHostWs, JSON.stringify({
        k: 'pub',
        t: 'tw-metronome-202609-v2/room/tw-beat-v2-7319',
        d: { protocol: 'tm-relay-2', kind: 'broadcast', from: 'tw-beat-v2-7319', uid: 'h-uid', seq: 3, data: { app: 'tw-beat', v: 2, type: 'bye', session: 'sess-7319' } }
    }));
    assert.equal(r7319.sqlRows.get(1), undefined, 'bye must clear persisted room_state');
    await r7319.core.webSocketClose(frozenHostWs, 1000, 'bye');
    await handleWorkerFetch(wsReq('https://relay.example/room/7319?peer=guest-d&uid=gd-uid'), mock.env);
    const gdWs = r7319.sockets.at(-1);
    await r7319.core.webSocketMessage(gdWs, JSON.stringify({
        k: 'pub',
        t: 'tw-metronome-202609-v2/in/tw-beat-v2-7319',
        d: { protocol: 'tm-relay-2', from: 'guest-d', uid: 'gd-uid', kind: 'connect', cid: 'cid-d' }
    }));
    assert.equal(gdWs.sent.length, 0, 'After bye, DO must not park new guests');

    // 9f. Alarm clears expired room_state after HOST_GRACE_MS
    await handleWorkerFetch(wsReq('https://relay.example/room/8822?peer=tw-beat-v2-8822&uid=h8-uid'), mock.env);
    const r8822 = mock.rooms.get('room-8822');
    const h8822 = r8822.sockets[0];
    await r8822.core.webSocketMessage(h8822, JSON.stringify({
        k: 'pub',
        t: 'tw-metronome-202609-v2/room/tw-beat-v2-8822',
        d: { protocol: 'tm-relay-2', kind: 'broadcast', from: 'tw-beat-v2-8822', uid: 'h8-uid', seq: 1, data: { app: 'tw-beat', v: 2, type: 'snapshot', session: 'sess-8822', sequence: 1, events: sampleEvents } }
    }));
    await r8822.core.webSocketClose(h8822, 1001, 'away');
    r8822.core.memState.updatedAt = Date.now() - HOST_GRACE_MS - 1000;
    await r8822.core.alarm();
    assert.equal(r8822.sqlRows.get(1), undefined, 'Expired room_state must be cleared by alarm');

    console.log('CF_RELAY_TESTS_PASS');
}
finally {
    mock.cleanup();
}
