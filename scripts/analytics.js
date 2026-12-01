/* TEMPOLIVE Google Analytics 4 UI click telemetry (non-blocking, offline-safe). */
(() => {
    'use strict';
    const CLICK_EVENTS = Object.freeze({
        playBtn: { name: 'click_play', label: 'play_toggle' },
        tapBtn: { name: 'click_tap_tempo', label: 'tap_tempo', throttleMs: 4000 },
        focusBtn: { name: 'click_stage_mode', label: 'stage_mode' },
        openRhythmGame: { name: 'click_rhythm_game', label: 'rhythm_game' },
        createRoom: { name: 'click_create_room', label: 'create_room' },
        joinRoom: { name: 'click_join_room', label: 'join_room' },
        copyCode: { name: 'click_copy_room_code', label: 'copy_room_code' },
        leaveRoom: { name: 'click_leave_room', label: 'leave_room' },
        roomLiveTalkToggle: { name: 'click_live_talk', label: 'live_talk_toggle' },
        roomOpenLiveTalk: { name: 'click_live_talk', label: 'live_talk_open' },
        bandQuickOpen: { name: 'click_live_talk', label: 'live_talk_quick' },
        addSong: { name: 'click_save_song', label: 'add_song' },
        saveCurrent: { name: 'click_save_song', label: 'save_current' },
        prevSong: { name: 'click_switch_song', label: 'prev_song' },
        nextSong: { name: 'click_switch_song', label: 'next_song' },
        transportPrevSong: { name: 'click_switch_song', label: 'transport_prev' },
        transportNextSong: { name: 'click_switch_song', label: 'transport_next' },
        exportSongs: { name: 'click_setlist_transfer', label: 'export_songs' },
        importSongs: { name: 'click_setlist_transfer', label: 'import_songs' },
        settingsBtn: { name: 'click_settings', label: 'settings' },
        helpBtn: { name: 'click_help', label: 'help' },
        tutorialBtn: { name: 'click_tutorial', label: 'tutorial' },
        languageBtn: { name: 'click_language', label: 'language' },
        themeBtn: { name: 'click_theme', label: 'theme' },
        screenFlashBtn: { name: 'click_screen_flash', label: 'screen_flash' }
    });

    const lastSent = Object.create(null);

    function sendEvent(name, params) {
        try {
            if (typeof window.gtag !== 'function')
                return;
            window.gtag('event', name, params);
        }
        catch (_) {
        }
    }

    document.addEventListener('click', event => {
        try {
            const target = event.target?.closest?.('button, input[type="checkbox"], a');
            if (!target || !target.id)
                return;
            const spec = CLICK_EVENTS[target.id];
            if (!spec)
                return;
            if (spec.throttleMs) {
                const now = Date.now();
                if (now - (lastSent[spec.name] || 0) < spec.throttleMs)
                    return;
                lastSent[spec.name] = now;
            }
            sendEvent(spec.name, { button_id: target.id, ui_action: spec.label });
        }
        catch (_) {
        }
    }, { capture: true, passive: true });
})();
