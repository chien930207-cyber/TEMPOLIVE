(function () {
    'use strict';
    const dialog = document.createElement('dialog');
    dialog.id = 'recoveryDialog';
    dialog.setAttribute('aria-labelledby', 'recoveryTitle');
    dialog.setAttribute('aria-describedby', 'recoveryBody recoveryDetail');
    dialog.setAttribute('data-i18n-dynamic', '');
    dialog.innerHTML = "<div class=\"rp-top\"><span class=\"rp-brand\">TEMPOLIVE</span><button type=\"button\" id=\"recoveryClose\" class=\"rp-close\"><svg aria-hidden=\"true\"><use href=\"#i-close\"/></svg></button></div>\n<div class=\"rp-content\"><div class=\"rp-symbol\" aria-hidden=\"true\"><svg viewBox=\"0 0 24 24\"><path d=\"M20 7v5h-5M4 17v-5h5M6.1 7a7 7 0 0 1 11.7-1.2L20 9M4 15l2.2 3.2A7 7 0 0 0 17.9 17\"/></svg></div><h2 id=\"recoveryTitle\"></h2><p id=\"recoveryBody\"></p><div class=\"rp-track\"><span id=\"recoveryTrack\"></span><span id=\"recoveryTempo\"></span></div><button type=\"button\" id=\"recoverPlayback\" class=\"rp-action\"><svg viewBox=\"0 0 24 24\" aria-hidden=\"true\"><path d=\"m8 4 12 8-12 8Z\" fill=\"currentColor\" stroke=\"none\"/></svg><span id=\"recoveryActionText\"></span></button><p id=\"recoveryNotice\" role=\"status\" aria-live=\"polite\" hidden></p><button type=\"button\" id=\"recoveryLater\" class=\"rp-later\"></button><p id=\"recoveryDetail\"></p></div>";
    document.body.append(dialog);
    const button = document.getElementById('recoverPlayback');
    const later = document.getElementById('recoveryLater');
    const close = document.getElementById('recoveryClose');
    const notice = document.getElementById('recoveryNotice');
    const COPY = {
        'zh-Hant': {
            title: '\u6062\u5fa9\u7bc0\u62cd\u64ad\u653e',
            returned: '\u5df2\u8fd4\u56de TEMPOLIVE\u3002\n\u9ede\u4e00\u4e0b\uff0c\u91cd\u65b0\u63a5\u56de\u76ee\u524d\u7bc0\u62cd\u3002',
            returnedHtml: '<span class="clause">已返回 <span class="keep">TEMPOLIVE</span>。</span>\n<span class="clause">點一下，重新接回目前節拍。</span>',
            interrupted: '\u5075\u6e2c\u5230\u672c\u6a5f\u97f3\u8a0a\u4e2d\u65b7\u3002\n\u9ede\u4e00\u4e0b\uff0c\u7e7c\u7e8c\u8ddf\u4e0a\u7bc0\u62cd\u3002',
            interruptedHtml: '<span class="clause">偵測到本機音訊中斷。</span>\n<span class="clause">點一下，繼續跟上節拍。</span>',
            detail: '\u53ea\u6062\u5fa9\u9019\u53f0\u88dd\u7f6e\uff0c\u4e0d\u5f71\u97ff\u5176\u4ed6\u5718\u54e1\u3002',
            detailHtml: '<span class="clause">只恢復這台裝置，</span><span class="clause">不影響其他團員。</span>',
            action: '\u6062\u5fa9\u64ad\u653e', working: '\u6062\u5fa9\u4e2d\u2026', later: '\u5148\u4e0d\u8981', close: '\u95dc\u9589\u6062\u5fa9\u63d0\u9192',
            error: '\u7cfb\u7d71\u4ecd\u672a\u91cb\u653e\u97f3\u8a0a\u3002\u8acb\u5148\u7d50\u675f\u5176\u4ed6\u97f3\u6e90\u6216\u901a\u8a71\uff0c\u518d\u9ede\u4e00\u6b21\u3002',
            success: '\u5df2\u91cd\u65b0\u555f\u7528\u672c\u6a5f\u64ad\u653e\u3002', stopped: '\u7bc0\u62cd\u5df2\u66ab\u505c\uff0c\u4e0d\u6703\u81ea\u52d5\u555f\u52d5\u3002', test: '\u56de\u5fa9\u64ad\u653e\u6e2c\u8a66'
        },
        en: { title: 'Restore the beat', returned: 'Welcome back to TEMPOLIVE.\nTap to reconnect to the current beat.', interrupted: 'Local audio was interrupted.\nTap to rejoin the beat.', detail: 'Restores only this device. Other members keep playing.', action: 'Restore playback', working: 'Restoring...', later: 'Not now', close: 'Close recovery reminder', error: 'Audio is still blocked. End the other audio or call, then try again.', success: 'Local playback re-enabled.', stopped: 'The beat is paused. It will not start automatically.', test: 'Playback recovery test' }
    };
    let reason = '', pending = '', priorFocus = null, busy = false, queued = false, hiddenWanted = false;
    let faultSince = null, healthySince = null, dismissedFault = false, guardUntil = 0;
    let clockContext = null, clockValue = 0, clockMovedAt = performance.now(), lastFault = '';
    let openedCount = 0, restoredCount = 0, closedBy = '', epoch = 0;
    const text = () => COPY[I18N.lang] || COPY['zh-Hant'];
    const time = () => performance.now();
    const wanted = () => { const ev = desiredEvent(); return !!ev.playing && !state.mute && state.volume > 0 && !engine.gameOutputSuppressed && room.role !== 'connecting' && (ev.settings.accents.some(v => v > 0) || (ev.countIn > 0 && hostNow() < ev.runAt)); };
    function resetClock() { clockContext = engine.ctx; clockValue = engine.ctx?.currentTime || 0; clockMovedAt = time(); }
    function fault() {
        if (!wanted())
            return '';
        const ev = currentEvent();
        if (!ev.playing || hostNow() < ev.at + 350 || (room.role === 'guest' && !room.synced))
            return '';
        const ctx = engine.ctx;
        if (!ctx)
            return 'audio-not-created';
        if (ctx.state !== 'running')
            return ctx.state || 'audio-unavailable';
        if (navigator.audioSession?.state === 'interrupted')
            return 'system-interrupted';
        if (engine.mediaGateNeeded && (!engine.mediaGate || engine.mediaGate.paused))
            return 'media-paused';
        if (clockContext !== ctx || Math.abs(ctx.currentTime - clockValue) > .002) {
            clockContext = ctx;
            clockValue = ctx.currentTime;
            clockMovedAt = time();
        }
        else if (time() - clockMovedAt > 1500)
            return 'audio-clock-stalled';
        const settings = localPlaybackSettings(ev.settings);
        if (ev.countIn === 0 && !settings.accents.some(v => v > 0))
            return '';
        const renderAt = ctx.currentTime;
        const hasLoop = [...engine.loopSources].some(loop => !loop.finished && loop.stopAt > renderAt + .002 && loop.when < renderAt + .4);
        return hasLoop ? '' : 'no-active-loop';
    }
    function canShow() {
        if (document.hidden || !wanted() || busy || localRestoreBusy || engine.recoverPromise)
            return false;
        if (document.body.classList.contains('tour-active') || window.TempoliveTutorial?.snapshot()?.active)
            return false;
        if ([...document.querySelectorAll('dialog[open]')].some(el => el !== dialog))
            return false;
        const menu = document.getElementById('languageMenu');
        if (menu && !menu.hidden)
            return false;
        return true;
    }
    function paint() {
        const t = text();
        document.getElementById('recoveryTitle').textContent = t.title;
        if (I18N.lang === 'zh-Hant') {
            document.getElementById('recoveryBody').innerHTML = reason === 'returned' ? t.returnedHtml : t.interruptedHtml;
            document.getElementById('recoveryDetail').innerHTML = t.detailHtml;
        }
        else {
            document.getElementById('recoveryBody').textContent = t[reason === 'returned' ? 'returned' : 'interrupted'];
            document.getElementById('recoveryDetail').textContent = t.detail;
        }
        document.getElementById('recoveryActionText').textContent = busy ? t.working : t.action;
        button.setAttribute('aria-label', busy ? t.working : t.action);
        button.disabled = busy;
        later.disabled = busy;
        close.disabled = busy;
        later.textContent = t.later;
        close.setAttribute('aria-label', t.close);
        const settings = localPlaybackSettings(desiredEvent().settings);
        const title = document.getElementById('currentTitle')?.textContent || '';
        document.getElementById('recoveryTrack').textContent = title;
        document.getElementById('recoveryTempo').textContent = settings.bpm + ' BPM \u00b7 ' + settings.meter;
        dialog.setAttribute('aria-busy', String(busy));
    }
    function finish(kind, restoreFocus = true) {
        pending = '';
        reason = '';
        closedBy = kind;
        epoch++;
        if (dialog.open)
            dialog.close();
        notice.hidden = true;
        notice.textContent = '';
        if (restoreFocus && !document.hidden && priorFocus?.isConnected && !document.querySelector('dialog[open]')) {
            try {
                priorFocus.focus({ preventScroll: true });
            }
            catch (_) { }
        }
        priorFocus = null;
    }
    function dismiss() {
        if (busy)
            return;
        dismissedFault = true;
        faultSince = null;
        finish('dismissed');
    }
    function open(kind) {
        if (!canShow()) {
            pending = kind;
            return false;
        }
        if (dialog.open) {
            if (kind === 'returned') {
                reason = 'returned';
                paint();
            }
            pending = '';
            return true;
        }
        reason = kind;
        pending = '';
        notice.hidden = true;
        notice.textContent = '';
        priorFocus = document.activeElement;
        paint();
        try {
            dialog.showModal();
        }
        catch (_) {
            pending = kind;
            return false;
        }
        openedCount++;
        dialog.scrollTop = 0;
        button.focus({ preventScroll: true });
        return true;
    }
    function returned() {
        resetClock();
        if (!wanted())
            return false;
        dismissedFault = false;
        faultSince = null;
        pending = 'returned';
        if (dialog.open) {
            reason = 'returned';
            paint();
            pending = '';
            return true;
        }
        return open('returned');
    }
    function inspect() {
        queued = false;
        if (document.hidden) {
            resetClock();
            return;
        }
        if (!wanted()) {
            pending = '';
            faultSince = null;
            healthySince = null;
            dismissedFault = false;
            resetClock();
            if (dialog.open && !busy)
                finish('playback-not-requested');
            return;
        }
        if (busy || localRestoreBusy || engine.recoverPromise) {
            resetClock();
            return;
        }
        const t = time(), issue = fault();
        lastFault = issue;
        if (issue) {
            healthySince = null;
            if (faultSince === null)
                faultSince = t;
        }
        else {
            faultSince = null;
            if (healthySince === null)
                healthySince = t;
            if (t - healthySince >= 1600)
                dismissedFault = false;
            if (pending === 'interrupted')
                pending = '';
            if (dialog.open && reason === 'interrupted' && t - healthySince >= 500) {
                finish('auto-recovered');
                return;
            }
        }
        if (dialog.open) {
            paint();
            return;
        }
        if (pending === 'returned') {
            open('returned');
            return;
        }
        if (issue && !dismissedFault && t >= guardUntil && faultSince !== null && t - faultSince >= 800)
            open('interrupted');
    }
    function refresh() { if (queued)
        return; queued = true; queueMicrotask(inspect); }
    async function restore() {
        if (busy || !dialog.open)
            return;
        if (!wanted()) {
            finish('already-paused');
            return;
        }
        busy = true;
        const token = ++epoch;
        notice.hidden = true;
        paint();
        let result;
        try {
            result = await recoverLocalPlayback({ allowSoloStart: false, report: false });
        }
        catch (_) {
            result = { outcome: 'error' };
        }
        if (token !== epoch) {
            busy = false;
            return;
        }
        busy = false;
        resetClock();
        guardUntil = time() + 1400;
        faultSince = null;
        if (!wanted() || result?.outcome === 'not-requested' || result?.outcome === 'cancelled') {
            finish('playback-not-requested');
            return;
        }
        if (result?.outcome === 'restored' && engine.isReady()) {
            restoredCount++;
            dismissedFault = false;
            finish('restored');
            toast(text().success);
        }
        else {
            notice.textContent = text().error;
            notice.hidden = false;
            paint();
            button.focus({ preventScroll: true });
        }
    }
    function hidden() {
        if (document.hidden) {
            hiddenWanted = hiddenWanted || wanted();
            resetClock();
        }
        else {
            const shouldReturn = hiddenWanted;
            hiddenWanted = false;
            resetClock();
            if (shouldReturn)
                returned();
            else
                refresh();
        }
    }
    document.addEventListener('visibilitychange', hidden);
    window.addEventListener('pagehide', () => { hiddenWanted = hiddenWanted || wanted(); });
    window.addEventListener('pageshow', e => { if ((e.persisted || hiddenWanted) && !document.hidden) {
        const shouldReturn = hiddenWanted || wanted();
        hiddenWanted = false;
        if (shouldReturn)
            returned();
    } });
    dialog.addEventListener('cancel', e => { e.preventDefault(); dismiss(); });
    dialog.addEventListener('keydown', e => {
        if (e.key === 'Tab') {
            const controls = [button, later, close].filter(x => !x.disabled && x.getClientRects().length);
            const first = controls[0], last = controls[controls.length - 1];
            if (e.shiftKey && document.activeElement === first) {
                e.preventDefault();
                last?.focus();
            }
            else if (!e.shiftKey && document.activeElement === last) {
                e.preventDefault();
                first?.focus();
            }
        }
        e.stopPropagation();
    });
    button.addEventListener('click', restore);
    later.addEventListener('click', dismiss);
    close.addEventListener('click', dismiss);
    window.TempoliveI18n?.onChange(paint);
    const api = { refresh, restore, snapshot: () => ({ open: dialog.open, reason, pending, busy, wanted: wanted(), fault: lastFault, dismissedFault, openedCount, restoredCount, closedBy }) };
    window.TempoliveRecoveryUI = Object.freeze(api);
    paint();
    setInterval(inspect, 250);
    refresh();
})();
