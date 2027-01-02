import { DurableObject } from 'cloudflare:workers';
import { RoomRelayCore, handleWorkerFetch } from './relay-core.js';

/**
 * Hibernatable SQLite Durable Object handling WebSocket signaling for a single 4-digit room.
 */
export class RoomRelay extends DurableObject {
    constructor(ctx, env) {
        super(ctx, env);
        this.core = new RoomRelayCore(ctx, env);
    }

    fetch(request) {
        return this.core.fetch(request);
    }

    webSocketMessage(ws, message) {
        return this.core.webSocketMessage(ws, message);
    }

    webSocketClose(ws, code, reason, wasClean) {
        return this.core.webSocketClose(ws, code, reason, wasClean);
    }

    webSocketError(ws, error) {
        return this.core.webSocketError(ws, error);
    }

    alarm() {
        return this.core.alarm();
    }
}

export default {
    fetch(request, env) {
        return handleWorkerFetch(request, env);
    }
};
