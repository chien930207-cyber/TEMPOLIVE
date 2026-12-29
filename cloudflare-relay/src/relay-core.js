export const MAX_FRAME_BYTES = 65536;
export const MAX_SOCKETS_PER_ROOM = 64;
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
 * Pure Hibernatable Durable Object core managing unicast and O(1) room broadcast fan-out.
 */
export class RoomRelayCore {
    constructor(ctx, env) {
        this.ctx = ctx;
        this.env = env;
        if (typeof WebSocketRequestResponsePair === 'function' && typeof ctx?.setWebSocketAutoResponse === 'function') {
            ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair(PING_FRAME, PONG_FRAME));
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
        server.serializeAttachment({ peer: params.peer, uid: params.uid, room });
        return new Response(null, { status: 101, webSocket: client });
    }

    async webSocketMessage(ws, message) {
        if (typeof message !== 'string' || message.length > MAX_FRAME_BYTES)
            return;
        if (message === PING_FRAME) {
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
            recipients = this.ctx.getWebSockets(targetPeer);
        }
        else if (frame.t.includes('/room/')) {
            const roomIdx = frame.t.indexOf('/room/');
            const topicPeer = frame.t.slice(roomIdx + 6);
            if (!PEER_RE.test(topicPeer))
                return;
            const att = typeof ws.deserializeAttachment === 'function' ? ws.deserializeAttachment() : null;
            if (!att || att.peer !== topicPeer)
                return;
            if (att.room && !topicPeer.endsWith('-' + att.room))
                return;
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
        try {
            ws.close(code >= 1000 && code <= 4999 ? code : 1000, typeof reason === 'string' ? reason : '');
        }
        catch (_) { }
    }

    async webSocketError(ws) {
        try {
            ws.close(1011, 'Socket error');
        }
        catch (_) { }
    }
}
