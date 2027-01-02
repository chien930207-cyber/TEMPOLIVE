'use strict';
(() => {
    const beats = document.getElementById('beats');
    let pending = 0, last = '';
    const transport = document.querySelector('.metro-card .transport');
    const normalControls = ['playBtn', 'transportPrevSong', 'transportNextSong', 'tapBtn'];
    const stageControls = ['playBtn', 'transportPrevSong', 'transportNextSong', 'tapBtn'];
    function syncTransportOrder() {
        const stage = document.body.classList.contains('focus-mode') && !document.body.classList.contains('tour-active');
        const nodes = (stage ? stageControls : normalControls).map(id => document.getElementById(id));
        if (!transport || nodes.some(node => !node) || nodes.every((node, i) => transport.children[i] === node))
            return;
        const focused = document.activeElement, retainFocus = transport.contains(focused);
        transport.append(...nodes);
        if (retainFocus && focused?.isConnected)
            focused.focus({ preventScroll: true });
    }
    const liveButton = document.getElementById('bandQuickOpen');
    const liveSlot = document.getElementById('stageLiveSlot');
    const liveHome = document.createComment('LIVE launcher home in normal view');
    if (liveButton)
        liveButton.before(liveHome);
    function syncStageLivePosition() {
        if (!liveButton || !liveSlot)
            return;
        const stage = document.body.classList.contains('focus-mode') && !document.body.classList.contains('tour-active');
        const joined = document.body.classList.contains('band-in-room');
        const docked = stage && joined;
        if (docked ? liveButton.parentElement === liveSlot : liveButton.previousSibling === liveHome)
            return;
        const retainFocus = document.activeElement === liveButton;
        if (docked)
            liveSlot.append(liveButton);
        else
            liveHome.after(liveButton);
        if (retainFocus && liveButton.getClientRects().length)
            liveButton.focus({ preventScroll: true });
    }
    function layout() {
        pending = 0;
        syncStageLivePosition();
        syncTransportOrder();
        if (!document.body.classList.contains('focus-mode') || document.body.classList.contains('tour-active'))
            return;
        const n = beats.children.length;
        if (!n)
            return;
        const r = beats.getBoundingClientRect(), gap = parseFloat(getComputedStyle(beats).gap) || 10;
        if (r.width <= 0 || r.height <= 0)
            return;
        let best = { score: Infinity, cols: 2, rows: 2, w: 100, h: 100 };
        for (let cols = 1; cols <= n; cols++) {
            const rows = Math.ceil(n / cols), w = (r.width - gap * (cols - 1)) / cols, h = (r.height - gap * (rows - 1)) / rows;
            if (w <= 0 || h <= 0)
                continue;
            const score = Math.abs(Math.log(w / h)) + (cols * rows - n) * .28;
            if (score < best.score)
                best = { score, cols, rows, w, h };
        }
        const font = Math.floor(Math.min(best.w, best.h) * .40), key = [n, best.cols, best.rows, font].join(':');
        if (key !== last) {
            last = key;
            beats.style.setProperty('--stage-cols', best.cols);
            beats.style.setProperty('--stage-rows', best.rows);
            beats.style.setProperty('--stage-font', font + 'px');
        }
    }
    function queue() { if (!pending)
        pending = requestAnimationFrame(layout); }
    new MutationObserver(queue).observe(beats, { childList: true });
    new MutationObserver(queue).observe(document.body, { attributes: true, attributeFilter: ['class'] });
    if (window.ResizeObserver)
        new ResizeObserver(queue).observe(beats);
    window.addEventListener('resize', queue);
    window.visualViewport?.addEventListener('resize', queue);
    document.addEventListener('keydown', event => {
        if (event.key !== 'Escape' || event.defaultPrevented || document.querySelector('dialog[open]') || document.querySelector('#languageMenu:not([hidden])') || document.body.classList.contains('tour-active'))
            return;
        if (document.body.classList.contains('focus-mode')) {
            event.preventDefault();
            toggleFocus();
            document.getElementById('focusBtn').focus({ preventScroll: true });
        }
    });
    window.TempoliveStageView = Object.freeze({ layout: queue, snapshot: () => ({ active: document.body.classList.contains('focus-mode'), columns: Number(beats.style.getPropertyValue('--stage-cols')), rows: Number(beats.style.getPropertyValue('--stage-rows')) }) });
    queue();
})();
;
(() => {
    const boundContexts = new WeakSet(), boundGates = new WeakSet();
    let timer = 0, busy = false, attempts = 0, episode = false, status = 'idle', lastReason = '', totalAttempts = 0;
    const wanted = () => state.continueAudio !== false && !!engine.ctx && desiredEvent().playing && !state.mute && state.volume > 0 && !engine.gameOutputSuppressed && room.role !== 'connecting' && (room.role !== 'guest' || room.synced);
    function cancel(reason = 'idle') { clearTimeout(timer); timer = 0; attempts = 0; episode = false; status = reason; }
    function check(reason = 'audio-state') {
        lastReason = reason;
        if (!wanted()) {
            cancel('not-requested');
            return;
        }
        if (engine.isReady()) {
            if (episode) {
                engine.resetOutputTiming();
                engine.invalidate();
                engine.schedule();
            }
            cancel('running');
            guestAudioRecoveryRequired = false;
            renderRecoveryControl();
            return;
        }
        if (busy || timer || engine.recoverPromise)
            return;
        if (['foreground', 'window-focus', 'system-audio-session', 'pageshow', 'devicechange', 'media-playing'].includes(reason))
            attempts = 0;
        if (navigator.audioSession?.state === 'interrupted') {
            status = 'waiting-for-system';
            renderRecoveryControl();
            return;
        }
        const maxAttempts = document.hidden ? 8 : 3;
        if (attempts >= maxAttempts) {
            status = 'manual-action-required';
            renderRecoveryControl();
            return;
        }
        episode = true;
        const context = engine.ctx, generation = room.generation;
        timer = setTimeout(async () => {
            timer = 0;
            if (!wanted() || context !== engine.ctx || generation !== room.generation)
                return;
            busy = true;
            attempts++;
            totalAttempts++;
            status = 'resuming';
            try {
                await engine.ensure();
                if (context === engine.ctx && wanted() && engine.isReady()) {
                    engine.resetOutputTiming();
                    engine.invalidate();
                    engine.schedule();
                    guestAudioRecoveryRequired = false;
                    cancel('running');
                }
            }
            catch (_) {
                status = 'retrying';
            }
            finally {
                busy = false;
                renderRecoveryControl();
                if (wanted() && !engine.isReady())
                    check('retry');
            }
        }, [150, 500, 1200, 2500, 4000, 5000, 5000, 5000][attempts] || 5000);
    }
    function bindContext(context) { if (!context || boundContexts.has(context))
        return; boundContexts.add(context); context.addEventListener('statechange', () => { if (context === engine.ctx)
        check('audio-state'); }); }
    function bindGate(gate) { if (!gate || boundGates.has(gate))
        return; boundGates.add(gate); gate.addEventListener('pause', () => check('media-pause')); gate.addEventListener('playing', () => check('media-playing')); }
    function refreshSetting() { document.getElementById('continueAudio').checked = state.continueAudio !== false; }
    document.getElementById('continueAudio').addEventListener('change', e => { state.continueAudio = e.target.checked; saveLocal(true); cancel(); check('enabled'); });
    document.addEventListener('visibilitychange', () => check(document.hidden ? 'background' : 'foreground'));
    navigator.audioSession?.addEventListener?.('statechange', () => check('system-audio-session'));
    window.addEventListener('focus', () => check('window-focus'));
    window.addEventListener('pageshow', () => check('pageshow'));
    for (const id of ['playBtn', 'muteBtn', 'volume'])
        document.getElementById(id).addEventListener(id === 'volume' ? 'input' : 'click', () => queueMicrotask(() => check('user-action')));
    window.TempoliveAudioContinuity = Object.freeze({ check, cancel, bindContext, bindGate, refreshSetting, snapshot: () => ({ enabled: state.continueAudio !== false, status, lastReason, attempts, totalAttempts, pending: !!timer, inFlight: busy }) });
    bindContext(engine.ctx);
    bindGate(engine.mediaGate);
    refreshSetting();
})();
;
(() => {
    'use strict';
    const BRAND = 'TEMPOLIVE';
    const ARTWORK = './tempolive-cover.png?v=launch-r1';
    const artSrc = (() => { try {
        return new URL(ARTWORK, document.baseURI).href;
    }
    catch (e) {
        return ARTWORK;
    } })();
    const COPY = Object.freeze({
        'zh-Hant': {
            heading: '\u9396\u5b9a\u756b\u9762\u54c1\u724c\u8cc7\u8a0a',
            subtitle: '\u9023\u7dda\u7bc0\u62cd\u5668',
            hint: '\u64ad\u653e\u6642\u63d0\u4f9b TEMPOLIVE \u540d\u7a31\u8207 Logo\uff1b\u5be6\u969b\u986f\u793a\u7531\u7cfb\u7d71\u6c7a\u5b9a\uff0c\u4ecd\u53ef\u80fd\u4fdd\u7559\u7db2\u7ad9\u4f86\u6e90\u3002',
            unsupported: '\u6b64\u700f\u89bd\u5668\u4e0d\u652f\u63f4\u81ea\u8a02\u5a92\u9ad4\u8cc7\u8a0a\uff1b\u4e0d\u5f71\u97ff\u7bc0\u62cd\u5668\u64cd\u4f5c\u3002',
            rejected: '\u700f\u89bd\u5668\u76ee\u524d\u672a\u63a5\u53d7\u54c1\u724c\u8cc7\u8a0a\uff1b\u4e0d\u5f71\u97ff\u7bc0\u62cd\u5668\u64cd\u4f5c\u3002'
        },
        en: {
            heading: 'Lock-screen branding', subtitle: 'Connected metronome',
            hint: 'Provides the TEMPOLIVE name and logo during playback. Your system controls the final display and may still show the website address.',
            unsupported: 'This browser does not support custom media metadata. Metronome controls are unaffected.',
            rejected: 'The browser has not accepted the branding metadata. Metronome controls are unaffected.'
        }
    });
    const frame = document.getElementById('rhythmGameFrame') || document.getElementById('rhythmGameFrameTemplate')?.content.querySelector('iframe');
    const sessions = new WeakMap(), boundDocuments = new WeakSet();
    let writes = 0, lastError = '', pageExiting = false;
    const language = () => window.TempoliveI18n?.lang || document.documentElement.lang || 'zh-Hant';
    const copy = () => COPY[language()] || COPY['zh-Hant'];
    function api(win) { try {
        return win?.navigator?.mediaSession && typeof win.MediaMetadata === 'function' ? win.navigator.mediaSession : null;
    }
    catch (e) {
        return null;
    } }
    function paintHint() {
        const node = document.getElementById('mediaBrandingHint');
        if (node)
            node.textContent = api(window) ? (lastError ? copy().rejected : copy().hint) : copy().unsupported;
    }
    function writeMetadata(win, force = false) {
        const session = api(win);
        if (!session || pageExiting)
            return false;
        const subtitle = copy().subtitle;
        try {
            const metadata = session.metadata;
            const correct = metadata?.title === BRAND && metadata.artist === subtitle && metadata.album === '' && metadata.artwork?.some(image => image.src === artSrc);
            if (!force && correct)
                return true;
            session.metadata = new win.MediaMetadata({ title: BRAND, artist: subtitle, album: '', artwork: [{ src: artSrc, sizes: '512x512', type: 'image/png' }] });
            sessions.set(win, { title: BRAND, artist: subtitle, artwork: true });
            writes++;
            if (win === window)
                lastError = '';
            return true;
        }
        catch (error) {
            if (win === window)
                lastError = error?.name || 'MetadataError';
            return false;
        }
    }
    function gameWindow() { try {
        return frame?.contentDocument?.getElementById('start-btn') ? frame.contentWindow : null;
    }
    catch (e) {
        return null;
    } }
    function refresh(force = false) {
        writeMetadata(window, force);
        const game = gameWindow();
        if (game)
            writeMetadata(game, force);
        paintHint();
    }
    function bind(win) {
        let doc;
        try {
            doc = win.document;
        }
        catch (e) {
            return;
        }
        if (boundDocuments.has(doc))
            return;
        boundDocuments.add(doc);
        writeMetadata(win);
        for (const type of ['play', 'playing', 'loadedmetadata'])
            doc.addEventListener(type, () => writeMetadata(win, true), true);
        doc.addEventListener('click', event => {
            if (!event.target?.closest?.('button'))
                return;
            writeMetadata(win);
            queueMicrotask(() => { writeMetadata(win); paintHint(); });
        }, true);
    }
    function mount() {
        bind(window);
        const game = gameWindow();
        if (game)
            bind(game);
        const label = document.getElementById('mediaBrandingLabel');
        const hint = document.getElementById('mediaBrandingHint');
        if (window.TempoliveI18n) {
            if (label)
                TempoliveI18n.bind(label, () => copy().heading);
            if (hint)
                TempoliveI18n.bind(hint, () => api(window) ? (lastError ? copy().rejected : copy().hint) : copy().unsupported);
            TempoliveI18n.onChange(() => refresh(true));
        }
        else {
            if (label)
                label.textContent = copy().heading;
            paintHint();
        }
        refresh();
    }
    frame?.addEventListener('load', () => { const game = gameWindow(); if (game)
        bind(game); refresh(true); });
    document.addEventListener('visibilitychange', () => refresh(true));
    window.addEventListener('pageshow', () => { pageExiting = false; refresh(true); });
    window.addEventListener('pagehide', () => { pageExiting = true; });
    window.TempoliveMediaBranding = Object.freeze({
        refresh: () => refresh(true),
        snapshot: () => ({ version: '2.1.9-media-branding', supported: !!api(window), title: api(window)?.metadata?.title || '', artist: api(window)?.metadata?.artist || '', artwork: !!api(window)?.metadata?.artwork?.length, artworkSource: artSrc.startsWith('data:') ? 'embedded-png' : 'site-png', gameSupported: !!api(gameWindow()), writes, error: lastError })
    });
    if (document.readyState === 'loading')
        document.addEventListener('DOMContentLoaded', mount, { once: true });
    else
        mount();
})();
;
(() => {
    'use strict';
    const session = navigator.mediaSession;
    if (!session || typeof session.setActionHandler !== 'function')
        return;
    const registrations = {}, boundContexts = new WeakSet(), boundGates = new WeakSet();
    let serial = 0, pending = false, seenPlayback = false, queued = false, lastAction = '', lastError = '';
    let playTask = null, carrierAttemptAt = -Infinity, carrierPending = false, refreshTimer = 0, lastRequested = false;
    let timelineDirty = true, timelineMode = 'not-set', timelineState = '', timelineGate = null;
    let timelineMetadata = null, timelineWrites = 0, timelineError = '';
    const isGame = () => engine.gameOutputSuppressed || !!document.getElementById('rhythmGameDialog')?.open;
    const connectedRole = () => room.role === 'solo' || room.role === 'host' || room.role === 'guest';
    const requested = () => connectedRole() && !isGame() && !state.mute && state.volume > 0 &&
        (desiredEvent().playing || room.startPending || pending);
    const supported = () => !!registrations.play && !!registrations.pause;
    function updateTimeline() {
        if (typeof session.setPositionState !== 'function') {
            timelineMode = 'unavailable';
            timelineDirty = false;
            return;
        }
        if (isGame()) {
            timelineDirty = true;
            return;
        }
        if (!timelineDirty && timelineState === session.playbackState &&
            timelineMetadata === session.metadata && timelineGate === engine.mediaGate)
            return;
        timelineDirty = false;
        timelineState = session.playbackState;
        timelineMetadata = session.metadata;
        timelineGate = engine.mediaGate;
        try {
            session.setPositionState();
            timelineWrites++;
            timelineError = '';
            timelineMode = engine.mediaGateMode === 'live-stream' ? 'live-source-no-position' : 'no-position';
        }
        catch (error) {
            timelineMode = 'rejected';
            timelineError = error?.name || 'PositionStateError';
        }
    }
    function timelineChanged() { timelineDirty = true; refresh(); }
    function stopCarrier() {
        engine.stopMediaGate();
    }
    function reportError(error) {
        lastError = error?.name || 'AudioUnavailable';
        if (!document.hidden)
            toast(localText('system'));
        renderRecoveryControl();
    }
    function bindAudio() {
        const ctx = engine.ctx, gate = engine.mediaGate;
        if (ctx && !boundContexts.has(ctx)) {
            boundContexts.add(ctx);
            timelineDirty = true;
            ctx.addEventListener('statechange', refresh);
        }
        if (gate && !boundGates.has(gate)) {
            boundGates.add(gate);
            timelineDirty = true;
            for (const name of ['loadedmetadata', 'durationchange', 'play', 'playing', 'pause', 'ended', 'error', 'ratechange', 'seeked'])
                gate.addEventListener(name, timelineChanged);
        }
    }
    function synchronize() {
        queued = false;
        bindAudio();
        if (desiredEvent().playing || room.startPending)
            seenPlayback = true;
        const wants = requested(), wasRequested = lastRequested, ctx = engine.ctx;
        lastRequested = wants;
        if (!wants) {
            if (engine.mediaGate && !engine.mediaGate.paused && !engine.previewVoices.length &&
                !window.TempoliveBand?.snapshot()?.speaking && (wasRequested || wallNow() >= engine.gateHoldUntil))
                stopCarrier();
        }
        else if (ctx && ctx.state !== 'closed' && navigator.audioSession?.state !== 'interrupted') {
            if (!engine.mediaGate || engine.mediaGate.paused) {
                if (!carrierPending && performance.now() - carrierAttemptAt > 3000) {
                    carrierAttemptAt = performance.now();
                    carrierPending = true;
                    try {
                        Promise.resolve(engine.openMediaGate()).catch(() => { }).finally(() => {
                            carrierPending = false;
                            if (!requested())
                                stopCarrier();
                            refresh();
                        });
                    }
                    catch (_) {
                        carrierPending = false;
                    }
                }
            }
        }
        const playing = wants && engine.isReady() && navigator.audioSession?.state !== 'interrupted' &&
            (room.role !== 'guest' || room.synced);
        const playbackState = playing ? 'playing' : seenPlayback ? 'paused' : 'none';
        try {
            if (session.playbackState !== playbackState)
                session.playbackState = playbackState;
        }
        catch (error) {
            lastError = error?.name || 'PlaybackStateError';
        }
        updateTimeline();
    }
    function refresh() {
        if (queued)
            return;
        queued = true;
        queueMicrotask(synchronize);
    }
    function refreshSoon() {
        timelineDirty = true;
        clearTimeout(refreshTimer);
        refreshTimer = setTimeout(refresh, 80);
        refresh();
    }
    function play() {
        if (isGame() || !connectedRole())
            return Promise.resolve(false);
        if (playTask)
            return playTask;
        const token = ++serial, generation = room.generation, role = room.role;
        lastAction = 'play';
        lastError = '';
        pending = true;
        seenPlayback = true;
        if (state.volume === 0) {
            pending = false;
            if (!document.hidden)
                toast(localText('zero'));
            refresh();
            return Promise.resolve(false);
        }
        state.mute = false;
        engine.setVolume();
        window.TempoliveMediaBranding?.refresh();
        let task;
        try {
            if (role === 'guest') {
                const ready = (guestAudioRecoveryRequired && desiredEvent().playing) ? engine.recover() : engine.ensure();
                task = Promise.resolve(ready).then(() => {
                    if (token !== serial || generation !== room.generation || role !== room.role)
                        return false;
                    guestAudioRecoveryRequired = false;
                    engine.setVolume();
                    engine.schedule();
                    room.kickRecovery();
                    room.sendLocalStatus();
                    return true;
                });
            }
            else {
                task = Promise.resolve(startPlayback({ fromMediaSession: true })).then(() => token === serial && generation === room.generation && role === room.role && desiredEvent().playing);
            }
        }
        catch (error) {
            task = Promise.reject(error);
        }
        const tracked = task.catch(error => { if (token === serial)
            reportError(error); return false; }).finally(() => {
            if (playTask === tracked)
                playTask = null;
            if (token === serial)
                pending = false;
            if (!requested())
                stopCarrier();
            renderAudio();
            renderControls();
            refresh();
        });
        playTask = tracked;
        refresh();
        return tracked;
    }
    function pause() {
        if (isGame() || !connectedRole())
            return;
        ++serial;
        pending = false;
        playTask = null;
        lastAction = 'pause';
        lastError = '';
        seenPlayback = true;
        window.TempoliveAudioContinuity?.cancel('media-session-pause');
        if (room.role === 'guest') {
            state.mute = true;
            engine.setVolume();
            if (engine.ctx?.state === 'running')
                try {
                    engine.ctx.suspend().catch(() => { });
                }
                catch (_) { }
            room.sendLocalStatus();
        }
        else if (desiredEvent().playing || room.startPending) {
            stopTransport();
        }
        stopCarrier();
        renderAudio();
        renderControls();
        refreshSoon();
    }
    for (const [name, handler] of [['play', play], ['pause', pause]]) {
        try {
            session.setActionHandler(name, handler);
            registrations[name] = true;
        }
        catch (_) {
            registrations[name] = false;
        }
    }
    for (const name of ['stop', 'seekbackward', 'seekforward', 'seekto', 'previoustrack', 'nexttrack']) {
        try {
            session.setActionHandler(name, null);
        }
        catch (_) { }
    }
    updateTimeline();
    for (const name of ['click', 'input'])
        document.addEventListener(name, refreshSoon, true);
    document.addEventListener('visibilitychange', refreshSoon);
    window.addEventListener('pageshow', refreshSoon);
    window.addEventListener('pagehide', () => { ++serial; pending = false; playTask = null; clearTimeout(refreshTimer); });
    navigator.audioSession?.addEventListener?.('statechange', refresh);
    const game = document.getElementById('rhythmGameDialog');
    if (game)
        new MutationObserver(refresh).observe(game, { attributes: true, attributeFilter: ['open'] });
    window.TempoliveMediaControls = Object.freeze({
        refresh, usesCarrier: supported,
        snapshot: () => ({ version: '2.4.6', supported: supported(), actions: { ...registrations },
            playbackState: session.playbackState, lastAction, error: lastError, pending,
            timelineMode, timelineWrites, timelineError,
            reportedDuration: null, carrierMode: engine.mediaGateMode,
            carrierDuration: engine.mediaGate?.duration === Infinity ? 'unbounded' : Number.isFinite(engine.mediaGate?.duration) ? engine.mediaGate.duration : null,
            carrierSeekableRanges: engine.mediaGate?.seekable?.length ?? 0,
            role: room.role, localMute: state.mute, carrierCreated: !!engine.mediaGate,
            carrierPlaying: !!engine.mediaGate && !engine.mediaGate.paused })
    });
    setInterval(refresh, 500);
    refresh();
})();
;
(() => {
    const standalone = () => navigator.standalone === true || !!window.matchMedia?.('(display-mode: standalone)').matches;
    window.TempoliveAppShell = Object.freeze({ snapshot: () => ({ release: 'app-r4-launch-isolation', standalone: standalone(), expectedIdentity: location.pathname.startsWith('/TEMPOLIVE/') ? '/TEMPOLIVE/' : '/', manifestURL: document.querySelector('link[rel="manifest"]')?.href || '', appleCapable: document.querySelector('meta[name="apple-mobile-web-app-capable"]')?.content === 'yes', iconURLs: [...document.querySelectorAll('link[rel="icon"],link[rel="apple-touch-icon"]')].map(e => e.href), serviceWorkerAdded: !!window.TempoliveLaunchSafety?.snapshot().workerRegistered }) });
})();
;
window.TempoliveRuntimeRelease = "2.5.0-room-tools";
;
(() => {
    const panel = document.createElement('section');
    panel.className = 'calibration';
    panel.id = 'syncCompensationPanel';
    panel.dataset.i18nDynamic = '';
    panel.innerHTML = "<h3 style=\"display:flex;align-items:center;gap:8px;font-size:16px\"><span id=\"syncHeading\"></span></h3><p id=\"syncNetworkLine\" class=\"audio-explain\" style=\"margin-top:12px\"></p><p id=\"syncOutputLine\" class=\"audio-explain\"></p><p id=\"syncBufferLine\" class=\"audio-explain\"></p><p id=\"syncDetail\" class=\"audio-explain\" style=\"margin-top:10px\"></p><button type=\"button\" class=\"btn full\" id=\"syncRefresh\" style=\"margin-top:14px\"></button><p id=\"syncBoundary\" class=\"audio-explain\" style=\"margin-top:12px\"></p>";
    const target = document.querySelector('#audioPanel .audio-content');
    target.append(panel);
    for (const name of ['latency', 'latencyValue']) {
        const input = document.getElementById(name);
        input.min = '-1000';
        input.max = '1000';
    }
    const labels = document.querySelector('#latency').nextElementSibling?.children;
    if (labels?.length === 2)
        for (const label of labels)
            label.dataset.i18nDynamic = '';
    function snapshot() {
        const c = engine.outputClock, guest = room.role === 'guest';
        return { version: '2.3.0', role: room.role, networkOffsetMs: room.offset,
            clockTargetMs: guest ? room.clockTarget : 0, clockResidualMs: guest ? Math.abs(room.clockTarget - room.offset) : 0,
            rttMs: room.rtt, rttTailMs: room.rttTail || 0, clockSampleSpreadMs: room.spread, sampleCount: room.samples.length,
            networkSynced: room.synced, outputSource: state.autoLatency ? (c?.kind || 'unavailable') : 'off',
            reportedOutputMs: c?.reportedMs ?? null, localSchedulingLeadMs: Math.ceil(engine.requiredLeadMs()),
            manualCorrectionMs: state.latency, commandLeadMs: room.role === 'host' ? hostLead() : null, startPending: room.startPending,
            lateClicksSkipped: engine.dropped, acousticLatencyMeasured: false };
    }
    function paint() {
        if (labels?.length === 2) {
            labels[0].textContent = I18N.lang === 'zh-Hant' ? '\u63d0\u524d 1000 ms' : '1000 ms earlier';
            labels[1].textContent = I18N.lang === 'zh-Hant' ? '\u5ef6\u5f8c 1000 ms' : '1000 ms later';
        }
        const d = snapshot(), guest = room.role === 'guest';
        const key = room.role === 'solo' ? 'solo' : room.role === 'host' ? 'host' : !room.synced ? 'sampling' : d.clockResidualMs > 10 ? 'adjusting' : (room.spread || 0) > 20 ? 'unstable' : 'tracking';
        document.getElementById('syncHeading').textContent = syncText('heading');
        document.getElementById('syncNetworkLine').textContent = syncText('network') + ' | ' + syncText(key) + (guest && room.rtt !== null ? ' | RTT ' + room.rtt + ' ms' : '');
        document.getElementById('syncOutputLine').textContent = syncText('output') + ' | ' + syncText(d.outputSource) + (d.reportedOutputMs > 0 ? ' | ' + Math.round(d.reportedOutputMs) + ' ms' : '');
        const buffer = document.getElementById('syncBufferLine');
        buffer.hidden = room.role !== 'host';
        buffer.textContent = syncText('buffer') + ' | ' + d.commandLeadMs + ' ms';
        document.getElementById('syncDetail').textContent = syncText('pending');
        document.getElementById('syncBoundary').textContent = syncText('note');
        if (I18N.lang === 'zh-Hant') {
            document.getElementById('syncDetail').innerHTML = '<span class="clause">房間內的調整會經指令緩衝後同時生效；</span><span class="clause">單人操作仍立即生效。</span>';
            document.getElementById('syncBoundary').innerHTML = '<span class="clause">輸出時間是瀏覽器估計，不是耳機實際發聲的量測。</span><span class="clause">仍有差異時，</span><span class="clause">可用上方<span class="keep">「本機時間校正」</span>微調。</span>';
        }
        document.getElementById('syncRefresh').textContent = syncText('refresh');
    }
    document.getElementById('syncRefresh').addEventListener('click', async () => {
        const button = document.getElementById('syncRefresh');
        button.disabled = true;
        try {
            await engine.ensure();
            engine.resetOutputTiming();
            engine.sampleOutputTiming(true);
            engine.invalidate();
            engine.schedule();
            if (room.role !== 'solo')
                room.resync();
            room.sendLocalStatus();
            toast(syncText('refreshed'));
        }
        catch (e) {
            toast(e.message);
        }
        finally {
            button.disabled = false;
            paint();
        }
    });
    I18N.onChange(paint);
    document.getElementById('settingsBtn').addEventListener('click', paint);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) {
        engine.resetOutputTiming();
        engine.invalidate();
    } });
    setInterval(() => { if (document.getElementById('settingsDialog').open)
        paint(); }, 1000);
    window.TempoliveSync = Object.freeze({ snapshot });
    paint();
})();
