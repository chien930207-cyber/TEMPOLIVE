export const MAX_FRAME_BYTES = 65536;
export const MAX_SOCKETS_PER_ROOM = 64;
export const MAX_ROOM_PEOPLE = 50;
export const HOST_GRACE_MS = 30 * 60 * 1000;
export const FROZEN_HOST_FALLBACK_MS = 500;
export const PERSIST_TOUCH_INTERVAL_MS = 120_000;
export const PING_FRAME = '{"k":"ping"}';
export const PONG_FRAME = '{"k":"pong"}';

const PEER_RE = /^[a-zA-Z0-9-]{1,64}$/;
const ROOM_RE = /^\/room\/(\d{4})$/;
const CORS_HEADERS = Object.freeze({
    'Access-Control-Allow-Origin': '*',
    'Cache-Control': 'no-store'
});

function jsonResponse(data, status = 200) {
    return new Response(JSON.stringify(data), {
        status,
        headers: {
            'Content-Type': 'application/json; charset=utf-8',
            ...CORS_HEADERS
        }
    });
}

function readPeerParams(url) {
    const peer = url.searchParams.get('peer') || '';
    const uid = url.searchParams.get('uid') || '';
    if (!PEER_RE.test(peer) || !uid || uid.length > 64)
        return null;
    return { peer, uid };
}

function cleanText(v, max = 20) {
    return String(v ?? '').replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, max);
}

function safeJsonParse(raw) {
    if (typeof raw !== 'string' || !raw)
        return null;
    try {
        return JSON.parse(raw);
    }
    catch (_) {
        return null;
    }
}

/**
 * Route HTTP health checks and WebSocket room upgrades to a room-scoped Durable Object.
 */
export async function handleWorkerFetch(request, env) {
    const url = new URL(request.url);
    if (request.method === 'GET' && url.pathname === '/health') {
        return jsonResponse({
            ok: true,
            service: 'tempolive-cf-relay',
            mode: 'hibernation-do',
            hostParking: true,
            colo: request.cf?.colo || null,
            continent: request.cf?.continent || null
        });
    }

    const match = ROOM_RE.exec(url.pathname);
    if (!match)
        return new Response('Not Found', { status: 404, headers: CORS_HEADERS });

    if ((request.headers.get('Upgrade') || '').toLowerCase() !== 'websocket')
        return new Response('Expected Upgrade: websocket', { status: 426, headers: CORS_HEADERS });

    if (!readPeerParams(url))
        return new Response('Invalid peer or uid', { status: 400, headers: CORS_HEADERS });

    const id = env.ROOM_RELAY.idFromName('room-' + match[1]);
    return env.ROOM_RELAY.get(id).fetch(request);
}

/**
 * Hibernatable Durable Object core managing unicast, O(1) broadcast fan-out,
 * and host-away lobby parking persisted in SQLite so guests can join by code
 * or invite link while the host's screen is off or JS is background-frozen.
 */
export class RoomRelayCore {
    constructor(ctx, env) {
        this.ctx = ctx;
        this.env = env;
        this.sql = ctx?.storage?.sql || null;
        this.memState = null;
        this.stateLoaded = false;
        this.lastPersistedAt = 0;
        this.pendingConnects = new Map();
        this.pendingHellos = new Map();
        if (typeof WebSocketRequestResponsePair === 'function' && typeof ctx?.setWebSocketAutoResponse === 'function') {
            ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair(PING_FRAME, PONG_FRAME));
        }
        if (this.sql && typeof ctx?.blockConcurrencyWhile === 'function') {
            ctx.blockConcurrencyWhile(async () => {
                this.initSchema();
                this.loadRoomState();
            });
        }
        else if (this.sql) {
            this.initSchema();
        }
    }

    initSchema() {
        if (!this.sql)
            return;
        this.sql.exec(`
            CREATE TABLE IF NOT EXISTS room_state (
                id INTEGER PRIMARY KEY CHECK (id = 1),
                host_peer TEXT NOT NULL,
                host_uid TEXT NOT NULL,
                session TEXT NOT NULL,
                snapshot_json TEXT NOT NULL,
                roster_json TEXT NOT NULL,
                updated_at INTEGER NOT NULL
            )
        `);
    }

    loadRoomState() {
        if (this.stateLoaded) {
            if (this.memState && Date.now() - this.memState.updatedAt > HOST_GRACE_MS) {
                this.clearRoomState();
                return null;
            }
            return this.memState;
        }
        this.stateLoaded = true;
        if (!this.sql)
            return this.memState;
        try {
            const rows = this.sql.exec(
                'SELECT host_peer, host_uid, session, snapshot_json, roster_json, updated_at FROM room_state WHERE id = 1'
            ).toArray();
            if (!rows.length) {
                this.memState = null;
                return null;
            }
            const r = rows[0];
            if (Date.now() - Number(r.updated_at || 0) > HOST_GRACE_MS) {
                this.clearRoomState();
                return null;
            }
            this.memState = {
                hostPeer: String(r.host_peer || ''),
                hostUid: String(r.host_uid || ''),
                session: String(r.session || ''),
                snapshotJson: String(r.snapshot_json || ''),
                rosterJson: String(r.roster_json || '[]'),
                updatedAt: Number(r.updated_at || 0)
            };
            this.lastPersistedAt = this.memState.updatedAt;
            return this.memState;
        }
        catch (_) {
            return null;
        }
    }

    activeRoomState() {
        const st = this.loadRoomState();
        if (!st || !st.hostPeer || !st.hostUid || !st.session || !st.snapshotJson)
            return null;
        if (Date.now() - st.updatedAt > HOST_GRACE_MS) {
            this.clearRoomState();
            return null;
        }
        return st;
    }

    saveRoomState(next, forcePersist = false) {
        const now = Date.now();
        const prev = this.memState;
        const contentChanged = !prev
            || prev.hostPeer !== next.hostPeer
            || prev.hostUid !== next.hostUid
            || prev.session !== next.session
            || prev.snapshotJson !== next.snapshotJson
            || prev.rosterJson !== next.rosterJson;
        this.memState = { ...next, updatedAt: now };
        this.stateLoaded = true;
        if (!contentChanged && !forcePersist && now - this.lastPersistedAt < PERSIST_TOUCH_INTERVAL_MS)
            return;
        this.lastPersistedAt = now;
        if (this.sql) {
            try {
                this.sql.exec(
                    `INSERT INTO room_state (id, host_peer, host_uid, session, snapshot_json, roster_json, updated_at)
                     VALUES (1, ?, ?, ?, ?, ?, ?)
                     ON CONFLICT(id) DO UPDATE SET
                       host_peer = excluded.host_peer,
                       host_uid = excluded.host_uid,
                       session = excluded.session,
                       snapshot_json = excluded.snapshot_json,
                       roster_json = excluded.roster_json,
                       updated_at = excluded.updated_at`,
                    next.hostPeer,
                    next.hostUid,
                    next.session,
                    next.snapshotJson,
                    next.rosterJson,
                    now
                );
            }
            catch (_) { }
        }
        this.scheduleExpiry(now + HOST_GRACE_MS);
    }

    clearRoomState() {
        this.memState = null;
        this.stateLoaded = true;
        this.lastPersistedAt = 0;
        this.pendingConnects.clear();
        this.pendingHellos.clear();
        if (this.sql) {
            try {
                this.sql.exec('DELETE FROM room_state WHERE id = 1');
            }
            catch (_) { }
        }
        if (typeof this.ctx?.storage?.deleteAlarm === 'function') {
            Promise.resolve(this.ctx.storage.deleteAlarm()).catch(() => { });
        }
    }

    scheduleExpiry(untilMs) {
        if (typeof this.ctx?.storage?.setAlarm === 'function') {
            Promise.resolve(this.ctx.storage.setAlarm(untilMs)).catch(() => { });
        }
    }

    async alarm() {
        const st = this.loadRoomState();
        if (!st)
            return;
        const hostSockets = this.ctx.getWebSockets(st.hostPeer);
        const now = Date.now();
        if (hostSockets.length > 0) {
            this.saveRoomState(st, true);
            return;
        }
        if (now - st.updatedAt >= HOST_GRACE_MS) {
            this.clearRoomState();
        }
        else {
            this.scheduleExpiry(st.updatedAt + HOST_GRACE_MS);
        }
    }

    readAttachment(ws) {
        try {
            return typeof ws.deserializeAttachment === 'function' ? ws.deserializeAttachment() : null;
        }
        catch (_) {
            return null;
        }
    }

    writeAttachment(ws, value) {
        try {
            if (typeof ws.serializeAttachment === 'function')
                ws.serializeAttachment(value);
        }
        catch (_) { }
    }

    sendEnvelope(ws, topic, innerObj) {
        try {
            ws.send(JSON.stringify({ k: 'msg', t: topic, d: JSON.stringify(innerObj) }));
        }
        catch (_) { }
    }

    buildMergedRoster(state) {
        const base = safeJsonParse(state.rosterJson);
        const list = Array.isArray(base) ? base.slice(0, MAX_ROOM_PEOPLE) : [];
        const seen = new Set(list.map(p => p && typeof p.id === 'string' ? p.id : '').filter(Boolean));
        for (const sock of this.ctx.getWebSockets()) {
            const att = this.readAttachment(sock);
            if (!att || !att.parked || !att.peer || seen.has(att.peer))
                continue;
            seen.add(att.peer);
            list.push({
                id: att.peer,
                instrument: att.name || '參與者',
                name: att.name || '參與者',
                role: 'guest',
                audio: att.audio || '待啟用聲音',
                bandVersion: 1,
                voiceState: '待啟用語音',
                parked: true
            });
        }
        return list.slice(0, MAX_ROOM_PEOPLE);
    }

    sendParkedWelcome(ws, topic, state, m) {
        const snapshot = safeJsonParse(state.snapshotJson);
        if (!snapshot || !Array.isArray(snapshot.events) || !snapshot.events.length)
            return;
        const att = this.readAttachment(ws) || { peer: m.from, uid: m.uid, room: '' };
        const guestName = cleanText(m.data?.name, 16) || '參與者';
        const guestAudio = cleanText(m.data?.audio, 20) || '待啟用聲音';
        const currentRoster = this.buildMergedRoster(state);
        const alreadyIn = currentRoster.some(p => p && p.id === m.from);
        if (!alreadyIn && currentRoster.length >= MAX_ROOM_PEOPLE) {
            this.sendEnvelope(ws, topic, {
                protocol: 'tm-relay-2',
                from: state.hostPeer,
                uid: state.hostUid,
                kind: 'data',
                cid: m.cid,
                toUid: m.uid,
                seq: 0,
                parked: true,
                data: {
                    app: 'tw-beat',
                    v: 2,
                    type: 'denied',
                    message: `房間已達本版 ${MAX_ROOM_PEOPLE} 人上限。`
                }
            });
            return;
        }
        this.writeAttachment(ws, {
            ...att,
            parked: true,
            name: guestName,
            audio: guestAudio,
            cid: m.cid
        });
        const mergedRoster = this.buildMergedRoster(state);
        this.sendEnvelope(ws, topic, {
            protocol: 'tm-relay-2',
            from: state.hostPeer,
            uid: state.hostUid,
            kind: 'data',
            cid: m.cid,
            toUid: m.uid,
            seq: 0,
            parked: true,
            data: {
                app: 'tw-beat',
                v: 2,
                type: 'welcome',
                session: state.session,
                sequence: snapshot.sequence,
                events: snapshot.events,
                roster: mergedRoster,
                hostAway: true
            }
        });
    }

    touchIfHost(ws) {
        const st = this.loadRoomState();
        if (!st)
            return;
        const att = this.readAttachment(ws);
        if (att && att.peer === st.hostPeer && att.uid === st.hostUid) {
            this.saveRoomState(st, false);
        }
    }

    handleHostBroadcastState(topicPeer, rawPayload) {
        const m = safeJsonParse(rawPayload);
        if (!m || m.protocol !== 'tm-relay-2' || m.kind !== 'broadcast' || m.from !== topicPeer || typeof m.uid !== 'string' || !m.data)
            return;
        const type = m.data.type;
        if (type === 'bye') {
            this.clearRoomState();
            return;
        }
        const prev = this.loadRoomState();
        if (type === 'snapshot' && typeof m.data.session === 'string' && m.data.session && Array.isArray(m.data.events) && m.data.events.length) {
            const snapshotJson = JSON.stringify({
                sequence: Number.isSafeInteger(m.data.sequence) ? m.data.sequence : 1,
                events: m.data.events
            });
            const sameHostSession = prev && prev.hostPeer === topicPeer && prev.session === m.data.session;
            this.saveRoomState({
                hostPeer: topicPeer,
                hostUid: m.uid,
                session: m.data.session,
                snapshotJson,
                rosterJson: sameHostSession ? prev.rosterJson : '[]'
            }, false);
        }
        else if (type === 'roster' && typeof m.data.session === 'string' && m.data.session && Array.isArray(m.data.people)) {
            const rosterJson = JSON.stringify(m.data.people.slice(0, MAX_ROOM_PEOPLE));
            const sameHostSession = prev && prev.hostPeer === topicPeer && prev.session === m.data.session;
            if (sameHostSession && prev.snapshotJson) {
                this.saveRoomState({
                    hostPeer: topicPeer,
                    hostUid: m.uid,
                    session: m.data.session,
                    snapshotJson: prev.snapshotJson,
                    rosterJson
                }, false);
            }
        }
    }

    async fetch(request) {
        const url = new URL(request.url);
        const params = readPeerParams(url);
        if (!params)
            return new Response('Invalid peer or uid', { status: 400, headers: CORS_HEADERS });

        if (this.ctx.getWebSockets().length >= MAX_SOCKETS_PER_ROOM)
            return new Response('Room relay capacity reached', { status: 503, headers: CORS_HEADERS });

        const PairCtor = this.env?.WebSocketPair || globalThis.WebSocketPair;
        const [client, server] = Object.values(new PairCtor());
        const roomMatch = ROOM_RE.exec(url.pathname);
        const room = roomMatch ? roomMatch[1] : '';
        this.ctx.acceptWebSocket(server, [params.peer]);
        this.writeAttachment(server, { peer: params.peer, uid: params.uid, room });
        return new Response(null, { status: 101, webSocket: client });
    }

    async webSocketMessage(ws, message) {
        if (typeof message !== 'string' || message.length > MAX_FRAME_BYTES)
            return;
        if (message === PING_FRAME) {
            this.touchIfHost(ws);
            try {
                ws.send(PONG_FRAME);
            }
            catch (_) { }
            return;
        }
        let frame;
        try {
            frame = JSON.parse(message);
        }
        catch (_) {
            return;
        }
        if (!frame || frame.k !== 'pub' || typeof frame.t !== 'string' || !frame.t || frame.t.length > 160 || frame.d === undefined)
            return;

        const rawPayload = typeof frame.d === 'string' ? frame.d : JSON.stringify(frame.d);
        if (!rawPayload || rawPayload.length > MAX_FRAME_BYTES)
            return;

        const out = JSON.stringify({ k: 'msg', t: frame.t, d: rawPayload });
        const inIdx = frame.t.indexOf('/in/');
        let recipients;
        if (inIdx >= 0) {
            const targetPeer = frame.t.slice(inIdx + 4);
            if (!PEER_RE.test(targetPeer))
                return;
            const ns = frame.t.slice(0, inIdx);
            const senderAtt = this.readAttachment(ws);
            const inner = safeJsonParse(rawPayload);
            const state = this.activeRoomState();
            recipients = this.ctx.getWebSockets(targetPeer);

            // Track live host replying to a guest so parked state clears immediately.
            if (state && senderAtt && senderAtt.peer === state.hostPeer && senderAtt.uid === state.hostUid && inner?.protocol === 'tm-relay-2' && typeof inner.cid === 'string') {
                if (inner.kind === 'accepted' || (inner.kind === 'data' && inner.data?.type === 'welcome')) {
                    this.pendingConnects.delete(inner.cid);
                    this.pendingHellos.delete(inner.cid);
                    for (const gSock of recipients) {
                        const gAtt = this.readAttachment(gSock);
                        if (gAtt?.parked) {
                            this.writeAttachment(gSock, { peer: gAtt.peer, uid: gAtt.uid, room: gAtt.room });
                        }
                    }
                }
            }

            // Host-away handling for messages targeted at the host peer.
            if (state && targetPeer === state.hostPeer && inner?.protocol === 'tm-relay-2' && typeof inner.from === 'string' && typeof inner.uid === 'string') {
                const replyTopic = ns + '/in/' + inner.from;
                if ((inner.kind === 'probe' || inner.kind === 'claim') && inner.uid !== state.hostUid) {
                    this.sendEnvelope(ws, replyTopic, {
                        protocol: 'tm-relay-2',
                        from: state.hostPeer,
                        uid: state.hostUid,
                        kind: 'busy',
                        toUid: inner.uid
                    });
                    return;
                }
                if (inner.uid !== state.hostUid && typeof inner.cid === 'string' && inner.cid.length <= 64) {
                    const now = Date.now();
                    if (inner.kind === 'connect') {
                        const rec = this.pendingConnects.get(inner.cid);
                        if (recipients.length === 0) {
                            this.pendingConnects.set(inner.cid, { firstAt: rec?.firstAt || now, parked: true });
                            this.sendEnvelope(ws, replyTopic, {
                                protocol: 'tm-relay-2',
                                from: state.hostPeer,
                                uid: state.hostUid,
                                kind: 'accepted',
                                cid: inner.cid,
                                toUid: inner.uid,
                                parked: true
                            });
                            return;
                        }
                        if (!rec) {
                            this.pendingConnects.set(inner.cid, { firstAt: now, parked: false });
                        }
                        else if (rec.parked || now - rec.firstAt >= FROZEN_HOST_FALLBACK_MS) {
                            rec.parked = true;
                            this.sendEnvelope(ws, replyTopic, {
                                protocol: 'tm-relay-2',
                                from: state.hostPeer,
                                uid: state.hostUid,
                                kind: 'accepted',
                                cid: inner.cid,
                                toUid: inner.uid,
                                parked: true
                            });
                        }
                    }
                    else if (inner.kind === 'data' && inner.data?.type === 'hello') {
                        const connRec = this.pendingConnects.get(inner.cid);
                        const hRec = this.pendingHellos.get(inner.cid);
                        const shouldParkWelcome = recipients.length === 0
                            || connRec?.parked === true
                            || (hRec && now - hRec.firstAt >= FROZEN_HOST_FALLBACK_MS);
                        if (!hRec)
                            this.pendingHellos.set(inner.cid, { firstAt: now });
                        if (shouldParkWelcome) {
                            this.sendParkedWelcome(ws, replyTopic, state, inner);
                            if (recipients.length === 0)
                                return;
                        }
                    }
                }
            }
        }
        else if (frame.t.includes('/room/')) {
            const roomIdx = frame.t.indexOf('/room/');
            const topicPeer = frame.t.slice(roomIdx + 6);
            if (!PEER_RE.test(topicPeer))
                return;
            const att = this.readAttachment(ws);
            if (!att || att.peer !== topicPeer)
                return;
            if (att.room && !topicPeer.endsWith('-' + att.room))
                return;
            this.handleHostBroadcastState(topicPeer, rawPayload);
            recipients = this.ctx.getWebSockets();
        }
        else {
            return;
        }

        for (const sock of recipients) {
            if (sock === ws)
                continue;
            try {
                sock.send(out);
            }
            catch (_) { }
        }
    }

    async webSocketClose(ws, code, reason) {
        const att = this.readAttachment(ws);
        if (att?.cid) {
            this.pendingConnects.delete(att.cid);
            this.pendingHellos.delete(att.cid);
        }
        try {
            ws.close(code >= 1000 && code <= 4999 ? code : 1000, typeof reason === 'string' ? reason : '');
        }
        catch (_) { }
    }

    async webSocketError(ws) {
        const att = this.readAttachment(ws);
        if (att?.cid) {
            this.pendingConnects.delete(att.cid);
            this.pendingHellos.delete(att.cid);
        }
        try {
            ws.close(1011, 'Socket error');
        }
        catch (_) { }
    }
}
