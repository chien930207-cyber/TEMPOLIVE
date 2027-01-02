'use strict';
function renderBeatLayout(settings) {
    const locked = room.role === 'guest' || room.role === 'connecting' || room.recovering || settings.meter !== state.settings.meter;
    const layout = settings.meter + ':' + settings.accents.join(',') + ':' + locked;
    if (layout === lastBeatLayout)
        return;
    lastBeatLayout = layout;
    const track = $('beats');
    if (track.children.length !== settings.accents.length) {
        track.replaceChildren();
        settings.accents.forEach((_, i) => {
            const b = document.createElement('button');
            b.className = 'beat';
            I18N.set(b, i + 1);
            b.addEventListener('click', () => { const accents = [...state.settings.accents]; if (i >= accents.length)
                return; const nextAccent = [1, 2, 0]; accents[i] = nextAccent[accents[i]] ?? 1; requestSettings({ accents }); });
            track.append(b);
        });
    }
    settings.accents.forEach((level, i) => {
        const b = track.children[i];
        b.dataset.level = level;
        b.disabled = locked;
        I18N.attr(b, 'aria-label', '第 ' + (i + 1) + ' 拍：' + [TEXT.rest, TEXT.normal, TEXT.strong][level] + '，點選切換');
    });
    lastVisualBeat = -2;
}
function renderControls() {
    const follower = room.role === 'guest', busy = room.role === 'connecting' || room.recovering, settings = follower ? desiredEvent().settings : state.settings;
    document.body.classList.toggle('room-guest', follower);
    if (!follower)
        guestAudioRecoveryRequired = false;
    $('bpm').value = settings.bpm;
    $('bpmRange').value = settings.bpm;
    $('meter').value = settings.meter;
    $('countIn').value = settings.countIn;
    I18N.bind($('stageMeter'), () => settings.meter);
    I18N.bindAttr($('stageMeter'), 'aria-label', () => I18N.t('拍號') + ' ' + settings.meter);
    I18N.bindAttr($('stageMeter'), 'title', () => I18N.t('拍號') + ' ' + settings.meter);
    I18N.set($('tempoWord'), settings.bpm < 70 ? '慢板呼吸' : settings.bpm < 100 ? '從容前行' : settings.bpm < 140 ? '穩定律動' : settings.bpm < 190 ? '輕快推進' : '高速節奏');
    I18N.bind($('currentTitle'), () => { if (follower)
        return desiredEvent().title === TEXT.free ? I18N.t(TEXT.free) : desiredEvent().title; const song = state.songs.find(s => s.id === state.activeId); return song ? I18N.song(song) : I18N.t(TEXT.free); });
    I18N.bindAttr($('currentTitle'), 'title', () => $('currentTitle').textContent);
    for (const id of ['bpm', 'bpmRange', 'bpmMinus', 'bpmPlus', 'meter', 'countIn', 'tapBtn', 'saveCurrent', 'prevSong', 'nextSong', 'transportPrevSong', 'transportNextSong', 'freeMode'])
        $(id).disabled = follower || busy;
    document.querySelectorAll('[data-note]').forEach(b => { b.setAttribute('aria-pressed', String(Number(b.dataset.note) === localPlaybackSettings(settings).note)); b.disabled = room.role === 'connecting'; });
    I18N.bind($('noteLabel'), () => ['host', 'guest'].includes(room.role) ? localText('note') : I18N.t('音符細分'));
    if ($('localNoteHint')) {
        I18N.bind($('localNoteHint'), () => localText('noteHint'));
        $('localNoteHint').hidden = !['host', 'guest'].includes(room.role);
    }
    renderBeatLayout(currentEvent().playing ? currentEvent().settings : settings);
    I18N.set($('beatHint'), follower ? '節奏由主持人統一控制' : '點選拍點：一般 → 重音 → 靜音');
    const playing = desiredEvent().playing;
    const needsRecovery = follower && !state.mute && state.volume > 0 && (guestAudioRecoveryRequired || !engine.isReady());
    $('playBtn').disabled = room.role === 'connecting';
    setIcon($('playBtn'), follower ? (needsRecovery || state.mute ? 'volume' : 'muted') : (playing ? 'stop' : 'play'));
    $('playBtn').classList.toggle('audio-muted', follower && (needsRecovery || state.mute));
    I18N.set($('playBtn').querySelector('span'), follower ? (needsRecovery ? '恢復本機聲音' : state.mute ? TEXT.unmute : TEXT.muted) : (playing ? TEXT.stop : TEXT.start));
    I18N.bindAttr($('playBtn'), 'aria-label', () => $('playBtn').textContent.trim());
    I18N.set($('modeText'), follower ? '團隊收聽' : room.role === 'host' ? '房間主持' : busy ? '連線中' : TEXT.solo);
    if (room.startPending) {
        setIcon($('playBtn'), 'stop');
        I18N.bind($('playBtn').querySelector('span'), () => syncText('cancel'));
        $('playBtn').setAttribute('aria-label', syncText('cancel'));
    }
    renderAudioStatus();
    renderSongs();
    renderRecoveryControl();
    window.TempoliveMediaControls?.refresh();
}
function renderAudio() {
    if (!$('tone').options.length) {
        for (const [key, spec] of Object.entries(AUDIO_TONES))
            $('tone').append(I18N.option(spec.label, key));
    }
    $('audioPower').value = state.audioPower;
    I18N.set($('toneDescription'), AUDIO_TONES[state.tone].description);
    I18N.set($('audioPowerHint'), AUDIO_POWER[state.audioPower].description);
    $('volume').value = state.volume;
    $('volumeValue').value = state.volume + '%';
    I18N.set($('volumeValue'), state.volume + '%');
    $('tone').value = state.tone;
    $('latency').value = state.latency;
    $('latencyValue').value = state.latency;
    $('autoLatency').checked = state.autoLatency;
    $('keepAwake').checked = state.keepAwake;
    $('muteBtn').setAttribute('aria-pressed', String(state.mute));
    I18N.attr($('muteBtn'), 'aria-label', state.mute ? TEXT.unmute : TEXT.muted);
    setIcon($('muteBtn'), state.mute ? 'muted' : 'volume');
    const output = $('audioOutput').selectedOptions[0]?.textContent || TEXT.outputDefault;
    I18N.set($('audioSummary'), AUDIO_TONES[state.tone].label + ' · ' + AUDIO_POWER[state.audioPower].label);
    I18N.bindAttr($('audioSummary'), 'title', () => $('audioOutput').selectedOptions[0]?.textContent || I18N.t(TEXT.outputDefault));
}
function renderAudioStatus() {
    const follower = room.role === 'guest', needAudio = !engine.isReady() && (follower || desiredEvent().playing);
    if (follower && needAudio && !state.mute && state.volume > 0)
        guestAudioRecoveryRequired = true;
    window.TempoliveMediaControls?.refresh();
}
function moveSongAt(fromIndex, toIndex) {
    if (fromIndex < 0 || toIndex < 0 || fromIndex >= state.songs.length || toIndex >= state.songs.length || fromIndex === toIndex)
        return false;
    const [moved] = state.songs.splice(fromIndex, 1);
    state.songs.splice(toIndex, 0, moved);
    saveLocal(true);
    renderSongs();
    return true;
}
function attachSongDrag(dragBtn, li, song) {
    let dragging = false, pointerId = null, grabOffset = 0, currentY = 0, lastClientY = 0, scrollRaf = 0;
    const list = $('songList');
    const canDrag = () => state.songs.length > 1 && room.role !== 'guest' && room.role !== 'connecting' && !room.recovering && !document.body.classList.contains('focus-mode');
    const stopAutoScroll = () => {
        if (scrollRaf) {
            cancelAnimationFrame(scrollRaf);
            scrollRaf = 0;
        }
    };
    const syncPosition = (clientY) => {
        const beforeTop = li.getBoundingClientRect().top - currentY;
        let prev = li.previousElementSibling;
        while (prev) {
            const r = prev.getBoundingClientRect();
            if (clientY < r.top + r.height * 0.5) {
                list.insertBefore(li, prev);
                prev = li.previousElementSibling;
            }
            else
                break;
        }
        let next = li.nextElementSibling;
        while (next) {
            const r = next.getBoundingClientRect();
            if (clientY > r.top + r.height * 0.5) {
                list.insertBefore(next, li);
                next = li.nextElementSibling;
            }
            else
                break;
        }
        const restingTop = li.getBoundingClientRect().top - currentY;
        const nextY = (clientY - grabOffset) - restingTop;
        currentY = Number.isFinite(nextY) ? nextY : (restingTop === beforeTop ? currentY : 0);
        li.style.transform = 'translateY(' + currentY + 'px)';
    };
    const stepAutoScroll = () => {
        if (!dragging) {
            scrollRaf = 0;
            return;
        }
        const rect = list.getBoundingClientRect();
        let delta = 0;
        if (lastClientY < rect.top + 32)
            delta = -Math.ceil((rect.top + 32 - lastClientY) * 0.28);
        else if (lastClientY > rect.bottom - 32)
            delta = Math.ceil((lastClientY - (rect.bottom - 32)) * 0.28);
        if (delta !== 0) {
            const prevScroll = list.scrollTop;
            list.scrollTop += delta;
            if (list.scrollTop !== prevScroll)
                syncPosition(lastClientY);
        }
        scrollRaf = requestAnimationFrame(stepAutoScroll);
    };
    const finish = (commit) => {
        if (!dragging)
            return;
        dragging = false;
        stopAutoScroll();
        if (pointerId !== null) {
            try {
                if (dragBtn.hasPointerCapture?.(pointerId))
                    dragBtn.releasePointerCapture(pointerId);
            }
            catch (_) { }
            pointerId = null;
        }
        li.classList.remove('dragging');
        list.classList.remove('reordering');
        li.style.transform = '';
        currentY = 0;
        if (commit) {
            const orderedIds = [...list.children].map(el => el.dataset.songId).filter(Boolean);
            const changed = orderedIds.length === state.songs.length && orderedIds.some((sid, idx) => state.songs[idx]?.id !== sid);
            if (changed) {
                const byId = new Map(state.songs.map(s => [s.id, s]));
                state.songs = orderedIds.map(sid => byId.get(sid)).filter(Boolean);
                saveLocal(true);
            }
        }
        renderSongs();
    };
    dragBtn.addEventListener('pointerdown', e => {
        if (e.button !== 0 || e.isPrimary === false || !canDrag())
            return;
        e.preventDefault();
        e.stopPropagation();
        dragging = true;
        pointerId = e.pointerId;
        lastClientY = e.clientY;
        currentY = 0;
        grabOffset = e.clientY - li.getBoundingClientRect().top;
        li.classList.add('dragging');
        list.classList.add('reordering');
        try {
            dragBtn.setPointerCapture(pointerId);
        }
        catch (_) { }
        stepAutoScroll();
    });
    dragBtn.addEventListener('pointermove', e => {
        if (!dragging || e.pointerId !== pointerId)
            return;
        e.preventDefault();
        lastClientY = e.clientY;
        syncPosition(e.clientY);
    });
    dragBtn.addEventListener('pointerup', e => {
        if (e.pointerId === pointerId)
            finish(true);
    });
    dragBtn.addEventListener('pointercancel', e => {
        if (e.pointerId === pointerId)
            finish(false);
    });
    dragBtn.addEventListener('lostpointercapture', () => {
        if (dragging)
            finish(true);
    });
    dragBtn.addEventListener('keydown', e => {
        if (!canDrag() || (e.key !== 'ArrowUp' && e.key !== 'ArrowDown'))
            return;
        e.preventDefault();
        e.stopPropagation();
        const from = state.songs.findIndex(s => s.id === song.id);
        const to = from + (e.key === 'ArrowUp' ? -1 : 1);
        if (moveSongAt(from, to)) {
            list.querySelector(`[data-song-id="${song.id}"] .song-drag`)?.focus({ preventScroll: true });
        }
    });
}
function attachSongSwipe(li, fg, bg, bgText, song) {
    let active = false, swiping = false, startX = 0, startY = 0, startTime = 0, lastX = 0, lastTime = 0, velocityX = 0, dx = 0, pointerId = null, wasReady = false, suppressClickUntil = 0;
    const canSwipe = () => room.role !== 'guest' && room.role !== 'connecting' && !room.recovering && !document.body.classList.contains('focus-mode');
    const thresholdFor = () => Math.min(72, Math.max(48, li.clientWidth * 0.2));
    const readyBySwipe = (dist, vel) => dist >= thresholdFor() || (dist >= 30 && vel >= 0.25);
    const detachWindow = () => {
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
        window.removeEventListener('pointercancel', onCancel);
    };
    const reset = () => {
        detachWindow();
        active = false;
        swiping = false;
        wasReady = false;
        velocityX = 0;
        dx = 0;
        pointerId = null;
        li.classList.remove('swiping', 'ready-delete');
        fg.style.transform = '';
        bg.style.opacity = '';
        I18N.set(bgText, '刪除');
    };
    const commitDelete = () => {
        detachWindow();
        active = false;
        swiping = false;
        pointerId = null;
        suppressClickUntil = performance.now() + 450;
        li.classList.remove('swiping');
        li.classList.add('deleting');
        fg.style.transform = 'translateX(' + Math.max(li.clientWidth, 260) + 'px)';
        fg.style.opacity = '0';
        bg.style.opacity = '0';
        const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
        setTimeout(() => deleteSongById(song.id, { undoable: true }), reduced ? 0 : 170);
    };
    const onMove = (e) => {
        if (!active || e.pointerId !== pointerId)
            return;
        const now = performance.now();
        const rawDx = e.clientX - startX, rawDy = e.clientY - startY;
        const dt = now - lastTime;
        if (dt > 0 && dt < 120) {
            const instV = (e.clientX - lastX) / dt;
            velocityX = velocityX * 0.4 + instV * 0.6;
        }
        lastX = e.clientX;
        lastTime = now;
        if (!swiping) {
            if (Math.abs(rawDx) < 5 && Math.abs(rawDy) < 5)
                return;
            if (Math.abs(rawDy) > 14 && Math.abs(rawDy) > Math.abs(rawDx) * 1.4) {
                reset();
                return;
            }
            if (rawDx < -12) {
                reset();
                return;
            }
            if (rawDx >= 6 && rawDx >= Math.abs(rawDy) * 0.8) {
                swiping = true;
                li.classList.add('swiping');
            }
            else
                return;
        }
        dx = clamp(rawDx, 0, Math.max(li.clientWidth, 180));
        fg.style.transform = 'translateX(' + dx + 'px)';
        bg.style.opacity = String(clamp(dx / 28, 0.35, 1));
        const ready = readyBySwipe(dx, velocityX);
        if (ready !== wasReady) {
            wasReady = ready;
            li.classList.toggle('ready-delete', ready);
            I18N.set(bgText, ready ? '放開刪除' : '刪除');
        }
    };
    const onUp = (e) => {
        if (!active || e.pointerId !== pointerId)
            return;
        const finalDx = Math.max(dx, e.clientX - startX);
        const finalDy = Math.abs(e.clientY - startY);
        const elapsed = Math.max(1, performance.now() - startTime);
        const peakV = Math.max(velocityX, finalDx / elapsed);
        const quickFlick = finalDx >= 30 && peakV >= 0.25 && finalDx > finalDy;
        if (swiping) {
            suppressClickUntil = performance.now() + 450;
            if (readyBySwipe(finalDx, peakV)) {
                commitDelete();
                return;
            }
        }
        else if (quickFlick) {
            suppressClickUntil = performance.now() + 450;
            commitDelete();
            return;
        }
        reset();
    };
    const onCancel = (e) => {
        if (!active || e.pointerId !== pointerId)
            return;
        if (swiping && readyBySwipe(dx, velocityX)) {
            commitDelete();
            return;
        }
        reset();
    };
    li.addEventListener('dragstart', e => e.preventDefault());
    li.addEventListener('touchmove', e => {
        if (swiping) {
            e.preventDefault();
            return;
        }
        if (active && e.touches?.length === 1) {
            const t = e.touches[0], rdx = t.clientX - startX, rdy = Math.abs(t.clientY - startY);
            if (rdx >= 6 && rdx >= rdy * 0.8)
                e.preventDefault();
        }
    }, { passive: false });
    li.addEventListener('click', e => {
        if (performance.now() < suppressClickUntil) {
            e.preventDefault();
            e.stopPropagation();
        }
    }, true);
    li.addEventListener('pointerdown', e => {
        if ((e.pointerType === 'mouse' && e.button !== 0) || e.isPrimary === false || li.classList.contains('deleting') || li.classList.contains('dragging') || e.target.closest('.song-drag') || !canSwipe())
            return;
        reset();
        active = true;
        startTime = lastTime = performance.now();
        startX = lastX = e.clientX;
        startY = e.clientY;
        pointerId = e.pointerId;
        window.addEventListener('pointermove', onMove);
        window.addEventListener('pointerup', onUp);
        window.addEventListener('pointercancel', onCancel);
    });
}
let lastSongsStructureSig = '';
function renderSongs() {
    I18N.set($('songCount'), String(state.songs.length).padStart(2, '0'));
    const list = $('songList');
    const disabled = room.role === 'guest' || room.role === 'connecting' || room.recovering;
    const focus = document.body.classList.contains('focus-mode');
    const structureSig = JSON.stringify([disabled, focus, state.songs.map(s => [s.id, s.name, s.sample, s.settings.bpm, s.settings.meter])]);
    if (state.songs.length > 0 && structureSig === lastSongsStructureSig && list.children.length === state.songs.length && !list.querySelector('.song-item.deleting')) {
        for (let i = 0; i < state.songs.length; i++) {
            const song = state.songs[i], li = list.children[i], main = li?.querySelector('.song-main');
            const selected = song.id === state.activeId && room.role !== 'guest';
            li?.classList.toggle('selected', selected);
            if (main) {
                if (song.id === state.activeId)
                    main.setAttribute('aria-current', 'true');
                else
                    main.removeAttribute('aria-current');
            }
        }
        for (const id of ['prevSong', 'nextSong', 'transportPrevSong', 'transportNextSong'])
            $(id).disabled = state.songs.length === 0 || disabled;
        return;
    }
    lastSongsStructureSig = structureSig;
    list.replaceChildren();
    if (!state.songs.length) {
        const empty = document.createElement('li');
        empty.className = 'song-empty muted small';
        empty.style.padding = '20px 8px';
        empty.style.listStyle = 'none';
        I18N.set(empty, '還沒有歌曲，將目前的節奏存成第一首吧。');
        list.append(empty);
    }
    state.songs.forEach((song, i) => {
        const li = document.createElement('li');
        li.className = 'song-item' + (song.id === state.activeId && room.role !== 'guest' ? ' selected' : '');
        li.dataset.songId = song.id;
        const bg = document.createElement('div');
        bg.className = 'song-swipe-bg';
        bg.setAttribute('aria-hidden', 'true');
        bg.innerHTML = '<svg><use href="#i-trash"/></svg>';
        const bgText = document.createElement('span');
        I18N.set(bgText, '刪除');
        bg.append(bgText);
        const fg = document.createElement('div');
        fg.className = 'song-swipe-fg';
        const drag = document.createElement('button');
        drag.type = 'button';
        drag.className = 'icon-btn song-drag';
        drag.disabled = state.songs.length <= 1 || room.role === 'guest' || room.role === 'connecting' || room.recovering;
        I18N.bindAttr(drag, 'aria-label', () => I18N.t('拖曳調整順序：') + I18N.song(song));
        I18N.attr(drag, 'title', '拖曳調整順序');
        drag.innerHTML = '<svg aria-hidden="true"><use href="#i-drag"/></svg>';
        const main = document.createElement('button');
        main.className = 'song-main';
        main.disabled = room.role === 'guest' || room.role === 'connecting' || room.recovering;
        I18N.bindAttr(main, 'aria-label', () => I18N.song(song) + ', ' + song.settings.bpm + ' BPM, ' + song.settings.meter);
        if (song.id === state.activeId)
            main.setAttribute('aria-current', 'true');
        const num = document.createElement('span');
        num.className = 'song-number';
        I18N.set(num, String(i + 1).padStart(2, '0'));
        const copy = document.createElement('span');
        copy.className = 'song-copy';
        const name = document.createElement('span');
        name.className = 'song-name';
        I18N.bind(name, () => I18N.song(song));
        const meta = document.createElement('span');
        meta.className = 'song-meta';
        I18N.set(meta, document.body.classList.contains('focus-mode') ? song.settings.bpm + ' BPM' : song.settings.bpm + ' BPM · ' + song.settings.meter + (song.sample ? ' · ' + TEXT.sample : ''));
        copy.append(name, meta);
        main.append(num, copy);
        main.addEventListener('click', () => selectSong(song.id, { autoPlay: true }));
        const edit = document.createElement('button');
        edit.className = 'icon-btn song-edit';
        I18N.bindAttr(edit, 'aria-label', () => I18N.t('編輯 ') + I18N.song(song));
        edit.innerHTML = '<svg><use href="#i-edit"/></svg>';
        edit.addEventListener('click', () => openSong(song.id));
        fg.append(drag, main, edit);
        li.append(bg, fg);
        attachSongDrag(drag, li, song);
        attachSongSwipe(li, fg, bg, bgText, song);
        list.append(li);
    });
    for (const id of ['prevSong', 'nextSong', 'transportPrevSong', 'transportNextSong'])
        $(id).disabled = state.songs.length === 0 || room.role === 'guest' || room.role === 'connecting' || room.recovering;
}
function renderRoom() {
    document.body.classList.toggle('room-guest', room.role === 'guest');
    const live = room.role === 'host' || room.role === 'guest';
    $('roomIdle').hidden = live;
    $('roomLive').hidden = !live;
    $('createRoom').disabled = room.connecting;
    $('joinRoom').disabled = room.connecting;
    if (!live)
        return;
    I18N.set($('rolePill'), room.role === 'host' ? TEXT.host : TEXT.guest);
    I18N.set($('roomCode'), room.code);
    I18N.set($('roomHeading'), room.role === 'host' ? '我的團隊房間' : '已加入團隊房間');
    const relayTag = room.relayLabel ? '（' + room.relayLabel + '）' : '';
    I18N.set($('roomConnection'), room.recovering ? (room.progress || '中繼中斷，重連中') : room.role === 'guest' && room.hostAway ? '已加入 · 等待主持人回到畫面' + relayTag : room.role === 'guest' && !room.synced ? '已連線，校時中' + relayTag : '已連線 · 中繼同步' + relayTag);
    I18N.set($('memberCount'), (room.roster.length || 1) + ' 人在房間');
    $('memberList').replaceChildren();
    for (const person of room.roster) {
        const li = document.createElement('li');
        li.className = 'member';
        const avatar = document.createElement('span');
        avatar.className = 'avatar';
        I18N.bind(avatar, () => I18N.lang !== 'zh-Hant' ? (I18N.person(person).split(/\s+/).map(w => w[0]).join('').slice(0, 2) || 'P') : (cleanText(person.name, 1) || '人'));
        const name = document.createElement('span');
        name.className = 'member-name';
        I18N.bind(name, () => I18N.person(person) + (person.role === 'host' ? ' · ' + I18N.t(TEXT.host) : ''));
        const status = document.createElement('span');
        status.className = 'member-state';
        I18N.set(status, cleanText(person.audio, 20));
        li.append(avatar, name, status);
        $('memberList').append(li);
    }
    $('roomStats').hidden = room.role !== 'guest';
    I18N.set($('rttValue'), room.rtt === null ? '--' : room.rtt + ' ms');
    I18N.set($('syncValue'), room.hostAway ? '等待主持人' : !room.synced ? '校時中' : room.rtt > 150 || room.spread > 20 ? '網路波動' : '已校時');
    I18N.set($('connectionNote'), room.role === 'host' ? '四位數字是邀請碼，不是密碼。知道代碼的人可加入；關閉網頁會結束房間。' : '顯示的是網路往返延遲，不是耳機的實際聲音誤差。');
    I18N.set($('leaveRoom'), room.role === 'host' ? '結束房間' : '離開房間');
}
let lastVisualBeat = -1, lastVisualRev = -1, lastSecondText = '', lastInfo = '', lastStateText = '', wakeTick = 0;
const SCREEN_FLASH = Object.freeze({ minIntervalMs: 350, durationMs: 320, attackMs: 20, holdUntilMs: 140, darkPeak: .98, lightPeak: .94 });
const screenFlash = { key: '', lastPulse: -Infinity, pulseAt: -Infinity, peak: 0, count: 0, opacity: 0 };
function renderScreenFlashSetting() {
    $('screenFlashBtn').setAttribute('aria-checked', String(state.screenFlash));
    I18N.set($('screenFlashState'), state.screenFlash ? '\u5df2\u958b\u555f\uff0c\u50c5\u7bc0\u62cd\u5668\u5340\u584a\u767c\u5149' : '\u95dc\u9589\uff0c\u4e0d\u986f\u793a\u62cd\u9ede\u87a2\u5149');
}
function clearScreenFlash() {
    screenFlash.key = '';
    screenFlash.pulseAt = -Infinity;
    screenFlash.opacity = 0;
    $('beatScreenFlash').style.opacity = '0';
}
function updateScreenFlash(now, ev, perfNow = performance.now()) {
    const overlay = $('beatScreenFlash');
    if (!state.screenFlash || !ev.playing || !desiredEvent().playing || document.hidden || room.role === 'connecting' || (room.role === 'guest' && !room.synced) || $('rhythmGameDialog')?.open) {
        if (screenFlash.opacity || screenFlash.key)
            clearScreenFlash();
        return;
    }
    const m = metrics(ev.settings), beatMs = 60000 / ev.settings.bpm * m.beatQ;
    const elapsed = Math.max(0, now - ev.anchor), ordinal = Math.floor(elapsed / beatMs + 1e-7), beat = ordinal % m.n;
    const phaseId = ev.phaseId || ev.rev, key = phaseId + ':' + ordinal;
    if (key !== screenFlash.key) {
        screenFlash.key = key;
        const pre = ordinal < ev.countIn * m.n, level = pre ? (beat === 0 ? 2 : 1) : ev.settings.accents[beat];
        const q = beat * m.beatQ, onNote = pre || Math.abs(q / m.noteQ - Math.round(q / m.noteQ)) < 1e-6;
        const stride = Math.max(1, Math.ceil(SCREEN_FLASH.minIntervalMs / beatMs));
        const late = elapsed - ordinal * beatMs;
        if (level > 0 && onNote && ordinal % stride === 0 && late < Math.min(90, beatMs * .35) && perfNow - screenFlash.lastPulse >= SCREEN_FLASH.minIntervalMs) {
            screenFlash.lastPulse = perfNow;
            screenFlash.pulseAt = perfNow;
            screenFlash.peak = (state.theme === 'dark' ? SCREEN_FLASH.darkPeak : SCREEN_FLASH.lightPeak) * (level === 2 ? 1 : .78);
            screenFlash.count++;
        }
    }
    const age = perfNow - screenFlash.pulseAt, duration = SCREEN_FLASH.durationMs;
    let envelope = 0;
    if (age >= 0 && age < duration) {
        if (age < SCREEN_FLASH.attackMs)
            envelope = Math.sin(Math.PI * .5 * age / SCREEN_FLASH.attackMs) ** 2;
        else if (age <= SCREEN_FLASH.holdUntilMs)
            envelope = 1;
        else
            envelope = Math.cos(Math.PI * .5 * (age - SCREEN_FLASH.holdUntilMs) / (duration - SCREEN_FLASH.holdUntilMs)) ** 2;
    }
    const amount = envelope * screenFlash.peak;
    if (amount === 0 ? screenFlash.opacity !== 0 : Math.abs(amount - screenFlash.opacity) > .0001) {
        screenFlash.opacity = amount;
        overlay.style.opacity = String(amount);
    }
}
$('screenFlashBtn').addEventListener('click', () => {
    state.screenFlash = !state.screenFlash;
    clearScreenFlash();
    renderScreenFlashSetting();
    saveLocal();
});
document.addEventListener('visibilitychange', () => { if (document.hidden)
    clearScreenFlash(); });
function animate() {
    const now = hostNow(), ev = currentEvent(now), latest = desiredEvent(), pending = latest.at > now && latest.rev !== ev.rev;
    let beat = -1, status = TEXT.notStarted, info = TEXT.readyHint, counter = '00:00 · 第 0 小節';
    if (ev.playing && !(room.role === 'guest' && !room.synced)) {
        const m = metrics(ev.settings), elapsed = Math.max(0, now - ev.anchor), bar = Math.floor(elapsed / m.barMs), phase = (elapsed % m.barMs) / m.barMs;
        beat = Math.min(m.n - 1, Math.floor(phase * m.n));
        status = bar < ev.countIn ? TEXT.countIn : TEXT.playing;
        if (bar < ev.countIn) {
            info = '預備 ' + (bar + 1) + ' / ' + ev.countIn + ' 小節';
            counter = '預備拍 · ' + (beat + 1) + ' / ' + m.n;
        }
        else {
            const seconds = Math.max(0, Math.floor((now - ev.runAt) / 1000));
            counter = String(Math.floor(seconds / 60)).padStart(2, '0') + ':' + String(seconds % 60).padStart(2, '0') + ' · 第 ' + (bar - ev.countIn + ev.barBase + 1) + ' 小節';
            info = room.role === 'guest' ? '跟隨主持人 · ' + ev.settings.bpm + ' BPM' : ev.settings.bpm + ' BPM · ' + ev.settings.meter + ' · 四分音符為基準';
        }
        if ((elapsed % (m.barMs / m.n)) / (m.barMs / m.n) > .78)
            beat = -1;
    }
    if (pending) {
        const wait = Math.max(0, (latest.at - now) / 1000).toFixed(1);
        info = latest.playing ? (ev.playing ? (latest.syncEdit ? syncText('change') : TEXT.nextBar) + ' · ' + wait + ' 秒' : '將於 ' + wait + ' 秒後開始') : '將於 ' + wait + ' 秒後停止';
        if (!ev.playing)
            status = TEXT.waiting;
    }
    if (room.role === 'guest' && room.hostAway) {
        status = I18N.t('等待主持人');
        info = '已加入房間，主持人回到畫面後自動同步。';
        beat = -1;
    }
    else if (room.role === 'guest' && !room.synced) {
        status = TEXT.syncing;
        info = '正在校正裝置時間…';
        beat = -1;
    }
    if (room.recovering) {
        status = I18N.t('重連中');
        info = localText('hold');
    }
    if (room.startPending) {
        status = room.role === 'host' ? syncText('waiting') : TEXT.waiting;
        info = room.role === 'host' ? syncText('waiting') : TEXT.audioOff;
        beat = -1;
    }
    if (ev.rev !== lastVisualRev)
        renderBeatLayout(ev.playing ? ev.settings : (room.role === 'guest' ? latest.settings : state.settings));
    if (beat !== lastVisualBeat || ev.rev !== lastVisualRev) {
        const buttons = $('beats').children;
        for (let i = 0; i < buttons.length; i++)
            buttons[i].classList.toggle('active', i === beat);
        lastVisualBeat = beat;
        lastVisualRev = ev.rev;
    }
    if (lastSecondText !== counter) {
        I18N.set($('counter'), counter);
        lastSecondText = counter;
    }
    if (lastInfo !== info) {
        I18N.set($('transportInfo'), info);
        lastInfo = info;
    }
    if (lastStateText !== status) {
        I18N.set($('transportState'), status);
        lastStateText = status;
    }
    updateScreenFlash(now, ev);
    if (++wakeTick % 180 === 0 && desiredEvent().playing)
        requestWake();
    requestAnimationFrame(animate);
}
let editingSong = null, editingBase = null;
function selectSong(songId, { autoPlay = false } = {}) {
    if (room.role === 'guest' || room.role === 'connecting' || room.recovering)
        return;
    const song = state.songs.find(s => s.id === songId);
    if (!song)
        return;
    state.activeId = song.id;
    requestSettings(clone(song.settings), { songChange: true, immediate: true, keepAccents: true });
    if (autoPlay)
        return startPlayback();
}
function stepSong(direction) {
    if (!state.songs.length || room.role === 'guest' || room.role === 'connecting' || room.recovering)
        return;
    const count = state.songs.length, index = state.songs.findIndex(s => s.id === state.activeId);
    const target = index < 0 ? (direction > 0 ? 0 : count - 1) : (index + direction + count) % count;
    selectSong(state.songs[target].id);
}
function nextSong() { stepSong(1); }
function previousSong() { stepSong(-1); }
function openSong(songId = null, useCurrent = false) {
    if (!songId && state.songs.length >= CONFIG.maxSongs) {
        toast('歌單上限為 200 首，請先匯出備份並整理。');
        return;
    }
    editingSong = songId;
    const song = state.songs.find(s => s.id === songId);
    editingBase = clone(useCurrent ? state.settings : (song?.settings || state.settings));
    I18N.set($('songDialogTitle'), song ? '編輯歌曲' : '新增歌曲');
    $('songName').value = song?.name || '';
    $('songBpm').value = editingBase.bpm;
    $('songMeter').value = editingBase.meter;
    $('songNote').value = editingBase.note;
    $('songCountIn').value = editingBase.countIn;
    $('deleteSong').hidden = !song;
    $('songOrder').hidden = !song;
    updateSongOrder();
    $('songDialog').showModal();
    setTimeout(() => $('songName').focus(), 20);
}
function updateSongOrder() { const index = state.songs.findIndex(s => s.id === editingSong); $('moveSongUp').disabled = index <= 0; $('moveSongDown').disabled = index < 0 || index === state.songs.length - 1; I18N.set($('songPosition'), (index + 1) + ' / ' + state.songs.length); }
function moveSong(delta) { const i = state.songs.findIndex(s => s.id === editingSong), j = i + delta; if (i < 0 || j < 0 || j >= state.songs.length)
    return; [state.songs[i], state.songs[j]] = [state.songs[j], state.songs[i]]; saveLocal(true); renderSongs(); updateSongOrder(); }
$('songForm').addEventListener('submit', e => {
    e.preventDefault();
    const name = cleanText($('songName').value);
    if (!name) {
        $('songName').setCustomValidity(I18N.t('請輸入歌曲名稱'));
        $('songName').reportValidity();
        return;
    }
    const meter = $('songMeter').value, settings = validSettings({ bpm: Number($('songBpm').value), meter, note: Number($('songNote').value), countIn: Number($('songCountIn').value), accents: meter === editingBase.meter ? editingBase.accents : fitAccentCarry(meter, accentCarryFrom(editingBase.accents)) }, true);
    const song = { id: editingSong || id(), name, settings, sample: false }, index = state.songs.findIndex(s => s.id === editingSong);
    const isEditingExisting = index >= 0;
    const isEditingActive = isEditingExisting && song.id === state.activeId;
    const isPlayingNow = !!desiredEvent().playing;
    if (isEditingExisting)
        state.songs[index] = song;
    else
        state.songs.push(song);
    if (room.role !== 'guest' && room.role !== 'connecting' && !room.recovering) {
        if (isEditingActive) {
            requestSettings(settings, { immediate: true, songChange: false, keepAccents: true });
        }
        else if (!isEditingExisting && !isPlayingNow) {
            state.activeId = song.id;
            requestSettings(settings, { immediate: true, songChange: true, keepAccents: true });
        }
    }
    const stored = saveLocal(true);
    renderSongs();
    $('songDialog').close();
    toast(stored ? TEXT.saved : '\u6b4c\u66f2\u5df2\u4fdd\u7559\u5728\u76ee\u524d\u9801\u9762\uff0c\u4f46\u700f\u89bd\u5668\u7121\u6cd5\u5132\u5b58\uff1b\u8acb\u5148\u532f\u51fa\u6b4c\u55ae\u5099\u4efd\u3002');
});
$('songName').addEventListener('input', () => $('songName').setCustomValidity(I18N.t('')));
const deletedSongStack = [];
function showUndoToast(message) {
    if (!deletedSongStack.length) {
        toast(message);
        return;
    }
    toast(message, {
        label: '\u5fa9\u539f',
        onClick: () => {
            const item = deletedSongStack.pop();
            if (!item)
                return;
            if (!state.songs.some(s => s.id === item.song.id)) {
                const insertAt = clamp(item.index, 0, state.songs.length);
                state.songs.splice(insertAt, 0, item.song);
                if (item.wasActive && room.role !== 'guest' && room.role !== 'connecting' && !room.recovering) {
                    state.activeId = item.song.id;
                    requestSettings(clone(item.song.settings), { songChange: true, immediate: true, keepAccents: true });
                }
                else {
                    if (item.wasActive)
                        state.activeId = item.song.id;
                    renderControls();
                }
                saveLocal(true);
            }
            const rest = deletedSongStack.length;
            showUndoToast(rest ? ('\u5df2\u5fa9\u539f\u300c' + I18N.song(item.song) + '\u300d') : '\u5df2\u5fa9\u539f\u6b4c\u66f2\u3002');
        }
    });
}
function deleteSongById(songId, { undoable = false } = {}) {
    const index = state.songs.findIndex(s => s.id === songId);
    if (index < 0)
        return false;
    const removed = state.songs[index];
    const wasActive = state.activeId === songId;
    state.songs = state.songs.filter(s => s.id !== songId);
    if (wasActive) {
        state.activeId = null;
        if (room.role !== 'guest')
            commitSettings();
    }
    const stored = saveLocal(true);
    renderControls();
    if (!undoable) {
        toast(stored ? '\u5df2\u522a\u9664\u6b4c\u66f2\u3002' : '\u5df2\u5f9e\u76ee\u524d\u9801\u9762\u522a\u9664\uff0c\u4f46\u700f\u89bd\u5668\u672a\u80fd\u4fdd\u5b58\u8b8a\u66f4\uff1b\u8acb\u532f\u51fa\u6b4c\u55ae\u5099\u4efd\u3002');
        return true;
    }
    deletedSongStack.push({ song: removed, index, wasActive });
    if (deletedSongStack.length > 5)
        deletedSongStack.shift();
    showUndoToast('\u5df2\u522a\u9664\u300c' + I18N.song(removed) + '\u300d');
    return true;
}
$('deleteSong').addEventListener('click', () => {
    const song = state.songs.find(s => s.id === editingSong);
    if (!song || !confirm(I18N.t('確定刪除「' + song.name + '」？')))
        return;
    deleteSongById(editingSong, { undoable: false });
    $('songDialog').close();
});
$('moveSongUp').addEventListener('click', () => moveSong(-1));
$('moveSongDown').addEventListener('click', () => moveSong(1));
$('addSong').addEventListener('click', () => openSong());
$('saveCurrent').addEventListener('click', () => openSong(state.activeId, true));
function bindInstantSongStep(button, direction, { touchSafe = false } = {}) {
    let lastPointerAt = -Infinity, flashTimer = 0, downX = 0, downY = 0, downId = null;
    const trigger = () => {
        if (button.disabled)
            return;
        button.classList.add('stepped');
        clearTimeout(flashTimer);
        flashTimer = setTimeout(() => button.classList.remove('stepped'), 130);
        stepSong(direction);
    };
    button.addEventListener('pointerdown', e => {
        if ((e.pointerType === 'mouse' && e.button !== 0) || e.isPrimary === false || button.disabled)
            return;
        if (touchSafe && e.pointerType === 'touch') {
            downId = e.pointerId;
            downX = e.clientX;
            downY = e.clientY;
            return;
        }
        lastPointerAt = performance.now();
        trigger();
    });
    if (touchSafe) {
        button.addEventListener('pointerup', e => {
            if (downId === null || e.pointerId !== downId)
                return;
            const moved = Math.hypot(e.clientX - downX, e.clientY - downY);
            downId = null;
            if (moved < 10) {
                lastPointerAt = performance.now();
                trigger();
            }
        });
        button.addEventListener('pointercancel', () => { downId = null; });
    }
    button.addEventListener('click', e => {
        if (e.detail !== 0 && performance.now() - lastPointerAt < 650)
            return;
        trigger();
    });
}
bindInstantSongStep($('prevSong'), -1, { touchSafe: true });
bindInstantSongStep($('nextSong'), 1, { touchSafe: true });
bindInstantSongStep($('transportNextSong'), 1);
bindInstantSongStep($('transportPrevSong'), -1);
$('freeMode').addEventListener('click', () => { state.activeId = null; requestSettings({}, { immediate: true, songChange: true }); });
$('exportSongs').addEventListener('click', () => {
    const payload = { app: 'tw-metronome-setlist', version: 1, exportedAt: new Date().toISOString(), songs: state.songs };
    const url = URL.createObjectURL(new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = 'metronome-setlist-' + new Date().toISOString().slice(0, 10) + '.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    toast('已匯出歌單備份。');
});
$('importSongs').addEventListener('click', () => $('importFile').click());
$('importFile').addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file)
        return;
    try {
        if (file.size > 2000000)
            throw Error('large');
        const raw = await file.text();
        if (window.TempoliveMigrate?.importFromText && (/^\s*TL-MIGRATE-V1:/i.test(raw) || raw.includes('"tempolive-migration"'))) {
            await window.TempoliveMigrate.importFromText(raw);
            return;
        }
        const data = JSON.parse(raw);
        if (data.app !== 'tw-metronome-setlist' || data.version !== 1 || !Array.isArray(data.songs) || data.songs.length === 0 || data.songs.length > CONFIG.maxSongs)
            throw Error('format');
        const songs = data.songs.map(s => { const name = cleanText(s.name); if (!name)
            throw Error('name'); return { id: id(), name, sample: !!s.sample, settings: validSettings(s.settings, true) }; });
        if (!confirm(I18N.t('匯入 ' + songs.length + ' 首歌曲，並取代此瀏覽器原有歌單？原歌單請先匯出備份。')))
            return;
        state.songs = songs;
        state.activeId = null;
        if (room.role !== 'guest')
            commitSettings();
        const stored = saveLocal(true);
        renderControls();
        toast(stored ? '\u5df2\u532f\u5165 ' + songs.length + ' \u9996\u6b4c\u66f2\u3002' : '\u5df2\u532f\u5165\u6b4c\u55ae\uff0c\u4f46\u50c5\u4fdd\u7559\u5728\u76ee\u524d\u9801\u9762\uff1b\u8acb\u78ba\u8a8d\u700f\u89bd\u5668\u5141\u8a31\u5132\u5b58\u8cc7\u6599\u3002');
    }
    catch (e) {
        toast('無法匯入：請選擇由本節拍器匯出、2 MB 以下的有效 JSON 歌單。');
    }
});
$('playBtn').addEventListener('click', togglePlay);
(() => {
    const buttons = [$('bpmMinus'), $('bpmPlus')];
    let held = null, suppressed = null;
    const permitted = () => !document.hidden && !room.recovering &&
        (room.role === 'solo' || room.role === 'host') && !document.querySelector('dialog[open]') &&
        !document.body.classList.contains('tour-active');
    function finish(cancelClick = false) {
        if (!held)
            return;
        const previous = held;
        held = null;
        clearTimeout(previous.timer);
        previous.button.removeAttribute('data-tempo-holding');
        if (previous.repeated || cancelClick)
            suppressed = { button: previous.button, until: performance.now() + 900 };
        try {
            if (previous.button.hasPointerCapture?.(previous.pointerId))
                previous.button.releasePointerCapture(previous.pointerId);
        }
        catch (_) { }
    }
    function advance(button, direction, amount = 1) {
        if (button.disabled || !permitted())
            return false;
        const bpm = clamp(state.settings.bpm + direction * amount, CONFIG.minBpm, CONFIG.maxBpm);
        if (bpm === state.settings.bpm)
            return false;
        requestSettings({ bpm });
        return true;
    }
    function repeat() {
        const current = held;
        if (!current)
            return;
        if (current.button.disabled || !permitted()) {
            finish(true);
            return;
        }
        const duration = performance.now() - current.started;
        const amount = duration >= 2500 ? 5 : duration >= 1200 ? 2 : 1;
        const interval = duration >= 2500 ? 90 : duration >= 1200 ? 110 : 160;
        current.repeated = true;
        if (!advance(current.button, current.direction, amount)) {
            finish(true);
            return;
        }
        if (held === current)
            current.timer = setTimeout(repeat, interval);
    }
    buttons.forEach((button, index) => {
        const direction = index === 0 ? -1 : 1;
        button.style.setProperty('-webkit-touch-callout', 'none');
        const hint = () => I18N.lang === 'en' ?
            (direction > 0 ? 'Increase' : 'Decrease') + ' 1 BPM; hold to adjust faster' :
            (direction > 0 ? '\u589e\u52a0' : '\u6e1b\u5c11') + ' 1 BPM\uff0c\u9577\u6309\u53ef\u52a0\u901f\u8abf\u6574';
        I18N.bindAttr(button, 'aria-label', hint);
        I18N.bindAttr(button, 'title', () => hint() + " ");
        button.addEventListener('pointerdown', event => {
            if (event.button !== 0 || event.isPrimary === false || button.disabled || !permitted())
                return;
            finish(true);
            suppressed = null;
            held = { button, direction, pointerId: event.pointerId, started: performance.now(), repeated: false, timer: null };
            button.setAttribute('data-tempo-holding', '');
            held.timer = setTimeout(repeat, 350);
            try {
                button.setPointerCapture(event.pointerId);
            }
            catch (_) { }
        });
        button.addEventListener('pointermove', event => {
            if (!held || held.button !== button || held.pointerId !== event.pointerId)
                return;
            const rect = button.getBoundingClientRect(), margin = event.pointerType === 'touch' ? 6 : 0;
            if (event.clientX < rect.left - margin || event.clientX > rect.right + margin ||
                event.clientY < rect.top - margin || event.clientY > rect.bottom + margin)
                finish(true);
        });
        button.addEventListener('lostpointercapture', event => {
            if (held?.button === button && held.pointerId === event.pointerId)
                finish(true);
        });
        button.addEventListener('contextmenu', event => event.preventDefault());
        button.addEventListener('dragstart', event => event.preventDefault());
        button.addEventListener('click', event => {
            if (suppressed?.button === button && performance.now() <= suppressed.until && event.detail !== 0) {
                suppressed = null;
                event.preventDefault();
                return;
            }
            suppressed = null;
            advance(button, direction);
        });
    });
    document.addEventListener('pointerup', event => { if (held?.pointerId === event.pointerId)
        finish(); }, true);
    document.addEventListener('pointercancel', event => { if (held?.pointerId === event.pointerId)
        finish(true); }, true);
    document.addEventListener('visibilitychange', () => { if (document.hidden)
        finish(true); });
    document.addEventListener('keydown', event => { if (event.key === 'Escape')
        finish(true); }, true);
    window.addEventListener('blur', () => finish(true));
    window.addEventListener('pagehide', () => finish(true));
})();
$('bpmRange').addEventListener('input', e => requestSettings({ bpm: Number(e.target.value) }));
function acceptBpm() { const raw = Number($('bpm').value); requestSettings({ bpm: Number.isFinite(raw) && raw > 0 ? clamp(raw, 40, 300) : state.settings.bpm }); }
$('bpm').addEventListener('change', acceptBpm);
$('bpm').addEventListener('keydown', e => { if (e.key === 'Enter') {
    acceptBpm();
    $('bpm').blur();
} });
$('meter').addEventListener('change', e => requestSettings({ meter: e.target.value }));
$('countIn').addEventListener('change', e => requestSettings({ countIn: Number(e.target.value) }));
document.querySelectorAll('[data-note]').forEach(b => b.addEventListener('click', () => chooseLocalNote(Number(b.dataset.note))));
let taps = [], tapReset;
function tapTempo() {
    if (room.role === 'guest' || room.role === 'connecting' || room.recovering)
        return;
    const now = performance.now();
    if (taps.length && now - taps[taps.length - 1] > 2200)
        taps = [];
    taps.push(now);
    if (taps.length > 7)
        taps.shift();
    $('tapBtn').classList.add('tapped');
    clearTimeout(tapReset);
    tapReset = setTimeout(() => $('tapBtn').classList.remove('tapped'), 100);
    if (taps.length >= 2) {
        const intervals = taps.slice(1).map((t, i) => t - taps[i]);
        const avg = intervals.reduce((a, b) => a + b, 0) / intervals.length;
        requestSettings({ bpm: clamp(Math.round(60000 / avg), 40, 300) });
    }
    else
        toast('再點一次測速，連續多點幾次更準確。');
}
$('tapBtn').addEventListener('click', tapTempo);
$('volume').addEventListener('input', e => { state.volume = Number(e.target.value); engine.setVolume(); saveLocal(); renderAudio(); room.sendLocalStatus(); });
$('muteBtn').addEventListener('click', () => { if (room.role === 'guest' && (guestAudioRecoveryRequired || !engine.isReady())) {
    restoreGuestAudio();
    return;
} state.mute = !state.mute; engine.setVolume(); if (!state.mute)
    engine.ensure().then(() => { engine.invalidate(); engine.schedule(); room.sendLocalStatus(); }).catch(e => toast(e.message)); renderAudio(); renderControls(); room.sendLocalStatus(); });
$('tone').addEventListener('change', e => { if (!hasOwn(AUDIO_TONES, e.target.value))
    return; state.tone = e.target.value; engine.cancelPreview(); engine.invalidate(); engine.schedule(); saveLocal(); renderAudio(); });
$('audioPower').addEventListener('change', e => { if (!hasOwn(AUDIO_POWER, e.target.value))
    return; state.audioPower = e.target.value; engine.cancelPreview(); engine.setVolume(); engine.invalidate(); engine.schedule(); saveLocal(); renderAudio(); if (state.audioPower === 'boost')
    toast('已切換加強，請從較低音量開始試聽。'); });
function setLatency(value) { state.latency = Math.round(clamp(Number(value) || 0, -SYNC_CONFIG.manualLimitMs, SYNC_CONFIG.manualLimitMs) / 5) * 5; engine.invalidate(); engine.schedule(); renderAudio(); saveLocal(); }
$('latency').addEventListener('input', e => setLatency(e.target.value));
$('latencyValue').addEventListener('change', e => setLatency(e.target.value));
$('autoLatency').addEventListener('change', e => { state.autoLatency = e.target.checked; engine.resetOutputTiming(); engine.invalidate(); engine.schedule(); saveLocal(); });
$('testAudio').addEventListener('click', () => engine.test().catch(e => toast(e.message)));
function currentTheme() {
    const visible = document.documentElement.dataset.theme;
    return visible === 'dark' || visible === 'light' ? visible : (state.theme === 'dark' ? 'dark' : 'light');
}
function renderThemeControls(theme = state.theme) {
    const dark = theme === 'dark';
    setIcon($('themeBtn'), dark ? 'moon' : 'sun');
    $('themeBtn').setAttribute('aria-checked', String(dark));
    I18N.attr($('themeBtn'), 'title', dark ? '切換淺色模式' : '切換深色模式');
    I18N.set($('themeState'), dark ? '目前使用深色外觀' : '目前使用淺色外觀');
}
function applyTheme() {
    const dark = state.theme === 'dark';
    document.documentElement.dataset.theme = state.theme;
    document.querySelector('meta[name="theme-color"]').content = dark ? '#151514' : '#f6f6f4';
    renderThemeControls(state.theme);
}
$('themeBtn').addEventListener('click', () => {
    state.theme = currentTheme() === 'dark' ? 'light' : 'dark';
    applyTheme();
    saveLocal(true);
});
function toggleFocus() {
    const focused = document.body.classList.toggle('focus-mode');
    const button = $('focusBtn');
    button.setAttribute('aria-pressed', String(focused));
    const label = focused ? '還原節拍器大小' : '放大節拍器區塊';
    I18N.attr(button, 'title', label);
    I18N.attr(button, 'aria-label', label);
    setIcon(button, focused ? 'restore-panel' : 'focus');
    renderSongs();
    window.TempoliveStageView?.layout();
    window.scrollTo({ top: 0, behavior: 'auto' });
}
$('focusBtn').addEventListener('click', toggleFocus);
$('helpBtn').addEventListener('click', () => $('helpDialog').showModal());
$('settingsBtn').addEventListener('click', () => {
    const panel = $('settingsDialog');
    if (panel.open)
        return;
    renderAudio();
    renderThemeControls(currentTheme());
    renderScreenFlashSetting();
    window.TempoliveAudioContinuity?.refreshSetting();
    $('settingsNotice').hidden = true;
    panel.showModal();
    panel.scrollTop = 0;
    $('settingsBtn').setAttribute('aria-expanded', 'true');
});
$('settingsDialog').addEventListener('keydown', event => {
    if (event.key !== 'Tab')
        return;
    const panel = $('settingsDialog');
    const controls = [...panel.querySelectorAll('button:not(:disabled),input:not(:disabled),select:not(:disabled),a[href],[tabindex]:not([tabindex="-1"])')].filter(el => el.getClientRects().length);
    if (!controls.length)
        return;
    const first = controls[0], last = controls[controls.length - 1];
    if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
    }
    else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
    }
});
$('settingsDialog').addEventListener('close', () => {
    if ($('settingsDialog').open)
        return;
    $('settingsBtn').setAttribute('aria-expanded', 'false');
    $('settingsNotice').hidden = true;
    $('settingsBtn').focus({ preventScroll: true });
});
document.querySelectorAll('[data-close]').forEach(b => b.addEventListener('click', () => $(b.dataset.close).close()));
document.querySelectorAll('dialog').forEach(d => d.addEventListener('click', e => { if (e.target === d) {
    const r = d.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)
        d.close();
} }));
document.addEventListener('keydown', e => {
    const target = e.target;
    if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || document.querySelector('dialog[open]') || target?.closest?.('input,select,textarea,[contenteditable=true]'))
        return;
    if (e.code === 'Space') {
        if (target?.closest?.('button'))
            return;
        e.preventDefault();
        togglePlay();
    }
    else if (e.key.toLowerCase() === 't') {
        e.preventDefault();
        tapTempo();
    }
    else if (e.key.toLowerCase() === 'n') {
        e.preventDefault();
        nextSong();
    }
    else if (e.key.toLowerCase() === 'p') {
        e.preventDefault();
        previousSong();
    }
    else if (e.key.toLowerCase() === 'f') {
        e.preventDefault();
        toggleFocus();
    }
    else if ((e.key === 'ArrowUp' || e.key === 'ArrowDown') && room.role !== 'guest') {
        e.preventDefault();
        requestSettings({ bpm: state.settings.bpm + (e.key === 'ArrowUp' ? 1 : -1) * (e.shiftKey ? 5 : 1) });
    }
});
const supportsSink = () => !!((window.AudioContext || window.webkitAudioContext)?.prototype?.setSinkId && navigator.mediaDevices);
async function refreshDevices() {
    if (!navigator.mediaDevices?.enumerateDevices)
        return;
    const selected = $('audioOutput').value, devices = await navigator.mediaDevices.enumerateDevices(), outputs = devices.filter(d => d.kind === 'audiooutput' && d.deviceId && d.deviceId !== 'default');
    $('audioOutput').replaceChildren(I18N.option(TEXT.outputDefault, ''));
    outputs.forEach((d, i) => $('audioOutput').append(I18N.option(() => d.label || I18N.t('音訊裝置 ') + (i + 1), d.deviceId)));
    if (outputs.some(d => d.deviceId === selected))
        $('audioOutput').value = selected;
    else if (selected && engine.ctx?.setSinkId) {
        await engine.ctx.setSinkId('');
        toast('原輸出裝置已中斷，改用系統預設輸出。');
    }
    renderAudio();
}
$('chooseOutput').addEventListener('click', async () => {
    if (!supportsSink()) {
        I18N.set($('outputHint'), '此瀏覽器使用系統的音訊輸出。要用手機外放，請在控制中心選擇手機喇叭或中斷藍牙耳機，調高媒體音量，再點「試聽」。不需要耳機或麥克風權限即可播放。');
        toast('可使用手機喇叭；請確認系統輸出與媒體音量，再點試聽。');
        return;
    }
    try {
        await engine.ensure();
        if (navigator.mediaDevices.selectAudioOutput) {
            const out = await navigator.mediaDevices.selectAudioOutput();
            await engine.ctx.setSinkId(out.deviceId);
            engine.resetOutputTiming();
            await refreshDevices();
            if (![...$('audioOutput').options].some(o => o.value === out.deviceId))
                $('audioOutput').append(I18N.option(() => out.label || I18N.t('已選輸出'), out.deviceId));
            $('audioOutput').value = out.deviceId;
            engine.invalidate();
            renderAudio();
            toast('已切換音訊輸出。');
        }
        else
            $('permissionDialog').showModal();
    }
    catch (e) {
        toast('未切換輸出：請允許裝置權限，或改由系統選擇耳機。');
    }
});
$('grantDevicePermission').addEventListener('click', async () => {
    $('permissionDialog').close();
    let stream;
    try {
        stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        await refreshDevices();
        $('audioOutput').focus();
        toast('已更新裝置清單，請選擇要使用的輸出。');
    }
    catch (e) {
        toast('無法取得裝置清單，請改由系統選擇輸出。');
    }
    finally {
        stream?.getTracks().forEach(t => t.stop());
        engine.configurePlaybackSession();
        engine.restoreOutput();
    }
});
$('audioOutput').addEventListener('change', async () => { try {
    await engine.ensure();
    await engine.ctx.setSinkId($('audioOutput').value);
    engine.resetOutputTiming();
    engine.invalidate();
    engine.schedule();
    renderAudio();
    toast('已切換聲音輸出，請試聽確認。');
}
catch (e) {
    $('audioOutput').value = typeof engine.ctx?.sinkId === 'string' ? engine.ctx.sinkId : '';
    toast('無法切換輸出，原輸出保持不變。');
} });
if (navigator.mediaDevices?.addEventListener)
    navigator.mediaDevices.addEventListener('devicechange', () => refreshDevices().catch(() => { }).finally(() => { engine.resetOutputTiming(); engine.configurePlaybackSession(); window.TempoliveAudioContinuity?.check('devicechange'); }));
let wakeLock = null, wakePending = false;
let guestAudioRecoveryRequired = false;
function armGuestRecoveryOnReturn() {
    if (document.hidden)
        return;
    if (!engine.isReady() && desiredEvent().playing)
        guestAudioRecoveryRequired = true;
    window.TempoliveAudioContinuity?.check('foreground');
    room.handlePageResume();
    renderRecoveryControl();
}
async function requestWake() {
    if (!state.keepAwake || !desiredEvent().playing || document.hidden || wakeLock || wakePending)
        return;
    if (!navigator.wakeLock) {
        I18N.set($('wakeStatus'), ' · 此瀏覽器不支援');
        return;
    }
    wakePending = true;
    try {
        wakeLock = await navigator.wakeLock.request('screen');
        if (!desiredEvent().playing || !state.keepAwake) {
            await releaseWake();
            return;
        }
        I18N.set($('wakeStatus'), ' · 已啟用');
        wakeLock.addEventListener('release', () => { wakeLock = null; I18N.set($('wakeStatus'), ''); });
    }
    catch (e) {
        I18N.set($('wakeStatus'), ' · 未取得權限');
    }
    finally {
        wakePending = false;
    }
}
async function releaseWake() { const lock = wakeLock; wakeLock = null; if (lock)
    try {
        await lock.release();
    }
    catch (e) { } I18N.set($('wakeStatus'), ''); }
$('keepAwake').addEventListener('change', e => { state.keepAwake = e.target.checked; saveLocal(); if (state.keepAwake)
    requestWake();
else
    releaseWake(); });
let lastHiddenAt = 0, lastFocusResumeAt = 0;
document.addEventListener('visibilitychange', () => {
    room.remember();
    engine.schedule();
    if (document.hidden) {
        lastHiddenAt = Date.now();
        if (room.role === 'host' && room.peer?.relay?.type === 'cf' && !room.recovering) {
            room.broadcastSnapshot();
            room.updateRoster(true);
        }
    }
    else {
        lastHiddenAt = 0;
        lastFocusResumeAt = Date.now();
        armGuestRecoveryOnReturn();
        requestWake();
        if (room.role === 'guest' && !room.recovering)
            room.burstSync();
        renderControls();
    }
});
window.addEventListener('focus', () => {
    const nowMs = Date.now();
    const needsRecovery = room.recovering || (['host', 'guest'].includes(room.role) && !room.peer?.wire?.ready);
    if (lastHiddenAt === 0 && !needsRecovery && (nowMs - lastFocusResumeAt < 4000))
        return;
    if (!needsRecovery && (nowMs - lastFocusResumeAt < 4000))
        return;
    lastFocusResumeAt = nowMs;
    armGuestRecoveryOnReturn();
});
window.addEventListener('pageshow', armGuestRecoveryOnReturn);
window.addEventListener('online', () => { $('offlineBanner').hidden = true; });
window.addEventListener('offline', () => { $('offlineBanner').hidden = false; });
window.addEventListener('pagehide', () => { if (window.__TEMPOLIVE_MIGRATING) return; localSaveDirty = true; flushLocal({ quiet: true }); room.remember(); });
document.addEventListener('freeze', () => { if (window.__TEMPOLIVE_MIGRATING) return; localSaveDirty = true; flushLocal({ quiet: true }); room.remember(); });
window.addEventListener('online', () => room.handlePageResume());
document.addEventListener('resume', () => { armGuestRecoveryOnReturn(); engine.schedule(); });
const ROOM_UI_COPY = Object.freeze({ "zh-Hant": { "create": "\u5efa\u7acb\u623f\u9593", "join": "\u52a0\u5165\u623f\u9593", "role": "\u6a02\u5668\uff0f\u89d2\u8272", "choose": "\u8acb\u9078\u64c7", "add": "\u65b0\u589e\u6a02\u5668\uff0f\u89d2\u8272", "code": "\u623f\u9593\u4ee3\u78bc", "codeHint": "4 \u4f4d\u6578\u5b57", "liveEnable": "\u958b\u555f live\u50b3\u8a71", "auto": "\u81ea\u52d5\u64ad\u5831", "test": "\u8a66\u807d", "custom": "\u6a02\u5668\uff0f\u89d2\u8272\u540d\u7a31", "confirm": "\u65b0\u589e" }, "en": { "create": "Create room", "join": "Join room", "role": "Instrument / role", "choose": "Select", "add": "Add instrument or role", "code": "Room code", "codeHint": "4-digit code", "liveEnable": "Enable live talk", "auto": "Auto-read messages", "test": "Test voice", "custom": "Instrument / role name", "confirm": "Add" } });
function roomUiText(key) { return (ROOM_UI_COPY[I18N.lang] || ROOM_UI_COPY['zh-Hant'])[key]; }
let dialogRoomRole = 'host', roomFormBusy = false, roomDialogToken = 0;
function openRoomDialog(role) {
    roomDialogToken++;
    dialogRoomRole = role;
    roomFormBusy = false;
    I18N.set($('roomError'), '');
    $('roomSubmit').disabled = false;
    $('displayName').value = state.name;
    $('joinCode').value = '';
    $('joinCodeField').hidden = role !== 'guest';
    $('joinCode').required = role === 'guest';
    const voiceSetup = document.querySelector('#roomDialog .room-voice-setup');
    if (voiceSetup)
        voiceSetup.hidden = role !== 'host';
    I18N.bind($('roomDialogTitle'), () => roomUiText(dialogRoomRole === 'host' ? 'create' : 'join'));
    I18N.bind($('roomSubmit'), () => roomUiText(dialogRoomRole === 'host' ? 'create' : 'join'));
    if ($('roomLiveEnable')) {
        $('roomLiveEnable').checked = false;
        $('roomLiveEnable').dispatchEvent(new Event('change'));
    }
    $('roomDialog').showModal();
    (role === 'guest' ? $('joinCode') : $('instrumentPicker')).focus({ preventScroll: true });
}
$('createRoom').addEventListener('click', () => openRoomDialog('host'));
$('joinRoom').addEventListener('click', () => openRoomDialog('guest'));
function normalizeCode(value) { return String(value).normalize('NFKC').replace(/[^0-9]/g, '').slice(0, 4); }
$('joinCode').addEventListener('input', e => { e.target.value = normalizeCode(e.target.value); });
$('joinCode').addEventListener('paste', e => { const text = e.clipboardData?.getData('text'); if (text !== undefined) {
    e.preventDefault();
    $('joinCode').value = normalizeCode(text);
} });
$('roomForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    if (roomFormBusy)
        return;
    const name = cleanText($('displayName').value, 16), code = normalizeCode($('joinCode').value);
    if (!name) {
        I18N.set($('roomError'), '請輸入暱稱。');
        return;
    }
    if (dialogRoomRole === 'guest' && !/^[0-9]{4}$/.test(code)) {
        I18N.set($('roomError'), '請輸入正確的四位數字代碼。');
        return;
    }
    if (!navigator.onLine) {
        I18N.set($('roomError'), '目前離線，請先連上網路。');
        return;
    }
    const token = ++roomDialogToken;
    roomFormBusy = true;
    $('roomSubmit').disabled = true;
    I18N.set($('roomSubmit'), '連線中…');
    I18N.set($('roomError'), '正在連接中繼服務…');
    state.name = name;
    saveLocal();
    engine.ensure().catch(() => { renderAudioStatus(); });
    try {
        const ok = await room.enter(dialogRoomRole, name, code);
        if (ok && token === roomDialogToken) {
            $('roomDialog').close();
            toast(dialogRoomRole === 'host' ? '房間已建立，請分享四位數字給團員。' : '已加入房間，開始校時。');
        }
    }
    catch (error) {
        if (token === roomDialogToken && $('roomDialog').open)
            I18N.set($('roomError'), peerErrorMessage(error));
    }
    finally {
        if (token === roomDialogToken) {
            roomFormBusy = false;
            $('roomSubmit').disabled = false;
            I18N.set($('roomSubmit'), dialogRoomRole === 'host' ? '重試建立' : '重試加入');
        }
    }
});
$('roomDialog').addEventListener('close', () => { roomDialogToken++; roomFormBusy = false; if (room.connecting)
    room.cancelAttempt(); });
$('leaveRoom').addEventListener('click', () => { if (room.role === 'host' && !confirm(I18N.t('結束房間將停止所有參與者的節拍，確定結束？')))
    return; room.leave(); });
$('copyCode').addEventListener('click', async () => {
    try {
        if (navigator.clipboard?.writeText)
            await navigator.clipboard.writeText(room.code);
        else {
            const area = document.createElement('textarea');
            area.value = room.code;
            area.style.position = 'fixed';
            area.style.opacity = '0';
            document.body.append(area);
            area.select();
            const copied = document.execCommand('copy');
            area.remove();
            if (!copied)
                throw Error('copy');
        }
        toast('已複製房間代碼：' + room.code);
    }
    catch (e) {
        toast('請手動複製代碼：' + room.code);
    }
});
$('resyncBtn').addEventListener('click', () => room.resync());
window.MetronomeDiagnostics = Object.freeze({ snapshot: () => ({ version: '2.1.7-stage-controls', role: room.role, code: room.code, synced: room.synced, recovering: room.recovering, offsetMs: room.offset, rttMs: room.rtt, settings: clone(room.role === 'guest' ? desiredEvent().settings : state.settings), playing: currentEvent().playing, desiredPlaying: desiredEvent().playing, events: clone(events), audioState: engine.ctx?.state || 'not-created', audioReady: engine.isReady(), audioSession: engine.sessionMode, masterGain: engine.master?.gain.value ?? 0, gameAudioSuppressed: engine.gameOutputSuppressed, gameOutputGain: engine.gameOutputGate?.gain.value ?? 1, audioPower: state.audioPower, screenFlash: state.screenFlash, screenFlashCount: screenFlash.count, tone: state.tone, volume: state.volume, bufferCount: engine.buffers.size, activeVoices: engine.voices.size, scheduledClicks: engine.totalScheduled, droppedClicks: engine.dropped, queued: engine.loops.size, renderer: 'audio-thread-bar-loop', scheduledLoops: engine.totalLoops, localNote: localPlaybackSettings(room.role === 'guest' ? desiredEvent().settings : state.settings).note, holdover: room.recovering, loopCount: engine.loopSources.size, localMute: state.mute, songCount: state.songs.length, relay: room.relayId ? 'WSS (' + room.relayId + ')' : 'WSS', relayId: room.relayId || '', relayLabel: room.relayLabel || '', relays: CONFIG.relays.map(r => r.id), connectionStage: room.progress, localSave: { ...localSaveStatus, pending: localSaveDirty } }) });
applyTheme();
renderScreenFlashSetting();
renderControls();
renderAudio();
renderRoom();
$('offlineBanner').hidden = navigator.onLine;
if (!supportsSink()) {
    $('audioOutput').disabled = true;
    I18N.set($('chooseOutput'), '系統輸出說明');
}
if (storageProblem)
    setTimeout(() => toast('此瀏覽器的儲存資料無法讀取，已使用預設值。請使用歌單匯出備份。'), 300);
requestAnimationFrame(animate);
async function restorePreviousRoom() {
    try {
        const stored = await room.readRemembered();
        const s = stored?.data;
        const invited = new URL(location.href).searchParams.get('room');
        if (invited !== null && (!/^\d{4}$/.test(invited) || invited !== s?.code)) return;
        if (!s || s.version !== 3 || Date.now() - s.savedAt > 6 * 3600000 || Date.now() < s.savedAt || !['host', 'guest'].includes(s.role) || !/^\d{4}$/.test(s.code) || !Array.isArray(s.events) || !s.events.length || s.events.length > 20)
            return;
        if (![s.peerId, s.uid, s.session].every(v => typeof v === 'string' && /^[-a-zA-Z0-9]{1,100}$/.test(v)))
            return;
        s.events = s.events.map(e => { if (!Number.isSafeInteger(e.rev) || ![e.at, e.anchor, e.runAt, e.barBase].every(Number.isFinite) || ![0, 1, 2].includes(e.countIn))
            throw Error('Invalid saved timeline'); return { ...e, title: cleanText(e.title), settings: validSettings(e.settings, true), playing: !!e.playing }; });
        if (!Number.isFinite(s.offset) || Math.abs(s.offset) > 86400000)
            return;
        if (room.role !== 'solo')
            return;
        if ($('roomDialog')?.open && invited === s.code)
            $('roomDialog').close();
        room.enter(s.role, s.name, s.code, s).then(() => { engine.ensure().catch(() => renderRecoveryControl()); }).catch(() => renderRecoveryControl());
    }
    catch (error) {
        console.warn('Room resume unavailable', error);
    }
}
setTimeout(restorePreviousRoom, 0);
;
(() => {
    const openButton = document.getElementById('openRhythmGame');
    const dialog = document.getElementById('rhythmGameDialog');
    const closeButton = document.getElementById('closeRhythmGame');
    const frame = document.getElementById('rhythmGameFrame') || document.getElementById('rhythmGameFrameTemplate')?.content.querySelector('iframe');
    const loading = document.getElementById('rhythmGameLoading');
    const note = document.getElementById('rhythmActiveNotice');
    const volumeInput = document.getElementById('rhythmGameVolume');
    const volumeOutput = document.getElementById('rhythmGameVolumeValue');
    const volumeKey = 'tw.metronome.rhythm-game.volume.v1';
    let gameVolume = 100;
    try {
        const stored = localStorage.getItem(volumeKey);
        if (stored !== null && stored.trim() !== '' && Number.isFinite(Number(stored)))
            gameVolume = Math.max(0, Math.min(100, Math.round(Number(stored))));
    }
    catch (e) { }
    let loaded = false, loadingStarted = false, remoteSnapshot = null;
    const bridge = () => { try {
        return frame.contentWindow?.RhythmGameBridge;
    }
    catch (e) {
        return null;
    } };
    function postToGame(payload) {
        try {
            frame.contentWindow?.postMessage(payload, '*');
        }
        catch (e) { }
    }
    function setGameVolume(value, persist = true) {
        const next = Number(value);
        if (!Number.isFinite(next))
            return;
        gameVolume = Math.max(0, Math.min(100, Math.round(next)));
        volumeInput.value = String(gameVolume);
        volumeOutput.value = gameVolume + '%';
        I18N.set(volumeOutput, gameVolume + '%');
        I18N.attr(volumeInput, 'aria-valuetext', gameVolume === 0 ? '靜音' : gameVolume + '%');
        const b = bridge();
        if (b)
            b.volume(gameVolume);
        else if (loaded)
            postToGame({ type: 'rhythm-game-volume', volume: gameVolume });
        if (persist) {
            try {
                localStorage.setItem(volumeKey, String(gameVolume));
            }
            catch (e) { }
        }
    }
    volumeInput.addEventListener('input', () => setGameVolume(volumeInput.value));
    setGameVolume(gameVolume, false);
    let audioVisit = null, audioEpoch = 0, closing = false, lastAudioTransition = 'idle';
    const transportPlaying = () => !!(currentEvent().playing || desiredEvent().playing);
    function acquireMetronomeAudio(reason) {
        if (!dialog.open || closing)
            return;
        if (audioVisit)
            return;
        audioVisit = { id: ++audioEpoch, wasPlaying: transportPlaying(), wasMuted: state.mute, volume: state.volume, reason };
        lastAudioTransition = 'held';
        engine.setGameOutputSuppressed(true);
        note.hidden = !audioVisit.wasPlaying;
        if (!note.hidden)
            I18N.set(note, '已暫時關閉本機節拍聲。遊戲結束或返回後自動恢復；房間其他人的節拍不受影響。');
    }
    async function releaseMetronomeAudio(reason, silent = Promise.resolve()) {
        const visit = audioVisit;
        if (!visit)
            return;
        audioVisit = null;
        const epoch = ++audioEpoch;
        lastAudioTransition = 'releasing';
        const shouldWake = visit.wasPlaying && transportPlaying() && !state.mute && state.volume > 0 && !room.recovering && !document.hidden;
        let wake = Promise.resolve(), wakeError = null;
        if (shouldWake && !engine.isReady()) {
            try {
                wake = engine.ensure().catch(error => { wakeError = error; });
            }
            catch (error) {
                wakeError = error;
            }
        }
        try {
            await Promise.all([Promise.resolve(silent).catch(() => { }), wake]);
        }
        catch (e) { }
        if (epoch !== audioEpoch || audioVisit)
            return;
        engine.setGameOutputSuppressed(false);
        lastAudioTransition = reason;
        if (shouldWake && transportPlaying() && !room.recovering) {
            engine.schedule();
        }
        if (wakeError) {
            toast('瀏覽器尚未恢復節拍聲，請回主畫面重新啟用聲音。');
        }
        if (dialog.open) {
            note.hidden = !visit.wasPlaying;
            if (!note.hidden)
                I18N.set(note, transportPlaying() && !state.mute && state.volume > 0 && !wakeError ?
                    '遊戲已結束，已恢復本機節拍聲。再玩一次時會自動切換回遊戲聲音。' :
                    '遊戲已結束，保留目前的停止、靜音與音量設定。');
        }
    }
    function settleGameAudio(reason) {
        const b = bridge();
        if (b)
            b.finishAudio?.();
        else
            postToGame({ type: 'rhythm-game-lifecycle', action: 'finishAudio' });
        return releaseMetronomeAudio(reason);
    }
    function gameAudioSignal(action, source) {
        if (source !== frame.contentWindow || !dialog.open || closing)
            return false;
        if (action === 'begin') {
            acquireMetronomeAudio('game-start');
            return true;
        }
        if (action === 'complete') {
            const snapshot = bridge()?.snapshot() || remoteSnapshot;
            if (snapshot && snapshot.state !== 'GAME_OVER')
                return false;
            void settleGameAudio('game-complete');
            return true;
        }
        if (action === 'failed') {
            void settleGameAudio('game-start-failed');
            return true;
        }
        return false;
    }
    window.TempoliveGameAudio = Object.freeze({ signal: gameAudioSignal });
    function theme() {
        const next = document.documentElement.dataset.theme || 'light';
        const b = bridge();
        if (b)
            b.theme(next);
        else if (loaded)
            postToGame({ type: 'rhythm-game-theme', theme: next });
    }
    function open() {
        if (dialog.open)
            return;
        closing = false;
        dialog.showModal();
        openButton.setAttribute('aria-expanded', 'true');
        acquireMetronomeAudio('game-open');
        if (!loadingStarted) {
            loadingStarted = true;
            try {
                const gamePath = /\.pages\.dev$/i.test(location.hostname) ? './rhythm-game' : './rhythm-game.html';
                frame.src = new URL(gamePath, document.baseURI).href;
                if (!frame.isConnected)
                    document.getElementById('rhythmGameFrameTemplate').replaceWith(frame);
                I18N.attr(frame, 'title', '節奏記憶挑戰');
            }
            catch (error) {
                loadingStarted = false;
                I18N.set(loading, '遊戲無法載入，請重新開啟。');
                void releaseMetronomeAudio('load-failed');
            }
        }
        else if (loaded) {
            theme();
            const b = bridge();
            if (b)
                b.show();
            else
                postToGame({ type: 'rhythm-game-lifecycle', action: 'show' });
        }
        closeButton.focus({ preventScroll: true });
    }
    function close() {
        if (!dialog.open)
            return;
        closing = true;
        const b = bridge();
        const silent = b ? b.hide() : undefined;
        if (!b && loaded)
            postToGame({ type: 'rhythm-game-lifecycle', action: 'hide' });
        dialog.close();
        void releaseMetronomeAudio('game-closed', silent);
    }
    openButton.addEventListener('click', open);
    closeButton.addEventListener('click', close);
    dialog.addEventListener('cancel', e => { e.preventDefault(); close(); });
    dialog.addEventListener('click', e => {
        if (e.target !== dialog)
            return;
        const r = dialog.getBoundingClientRect();
        if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)
            close();
    });
    dialog.addEventListener('close', () => {
        if (dialog.open)
            return;
        closing = true;
        const b = bridge();
        const silent = b ? b.hide() : undefined;
        if (!b && loaded)
            postToGame({ type: 'rhythm-game-lifecycle', action: 'hide' });
        void releaseMetronomeAudio('game-closed', silent);
        openButton.setAttribute('aria-expanded', 'false');
        const snapshot = b?.snapshot() || remoteSnapshot;
        if (snapshot) {
            const action = ['START', 'GAME_OVER'].includes(snapshot.state) ? '節奏小遊戲' : '繼續節奏挑戰';
            I18N.attr(openButton, 'title', action + (snapshot.highScore > 0 ? '｜最高 ' + snapshot.highScore + ' 分' : '') + "");
            I18N.attr(openButton, 'aria-label', action + "");
        }
        openButton.focus({ preventScroll: true });
    });
    frame.addEventListener('load', () => {
        if (!loadingStarted)
            return;
        const b = bridge();
        loaded = true;
        loading.hidden = true;
        setGameVolume(gameVolume, false);
        theme();
        if (dialog.open) {
            if (b)
                b.show();
            else
                postToGame({ type: 'rhythm-game-lifecycle', action: 'show' });
        }
        else {
            if (b)
                b.hide();
            else
                postToGame({ type: 'rhythm-game-lifecycle', action: 'hide' });
        }
    });
    window.addEventListener('message', event => {
        if (event.source !== frame.contentWindow)
            return;
        if (location.origin !== 'null' && event.origin !== location.origin)
            return;
        if (event.data?.type === 'rhythm-game-close')
            close();
        else if (event.data?.type === 'rhythm-game-audio')
            gameAudioSignal(event.data.action, event.source);
        else if (event.data?.type === 'rhythm-game-ready' || event.data?.type === 'rhythm-game-state')
            remoteSnapshot = { state: event.data.state, highScore: event.data.highScore };
    });
    new MutationObserver(theme).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    window.addEventListener('pagehide', () => { closing = true; audioVisit = null; audioEpoch++; engine.setGameOutputSuppressed(false); bridge()?.hide(); });
    window.MetronomeGameDiagnostics = Object.freeze({ snapshot: () => ({ integrationVersion: '1.17.1-game-audio-switch', metronomeBase: '1.17.1', loaded, open: dialog.open, gameVolume, localAudioHeld: engine.gameOutputSuppressed, previouslyPlaying: audioVisit?.wasPlaying ?? false, audioTransition: lastAudioTransition, game: bridge()?.snapshot() || null }) });
})();
(() => {
    const VERSION = document.querySelector('meta[name="tempolive-version"]')?.content || '2.6.0';
    const STORAGE_KEY = 'tempolive.whatsnew.version.v1';
    const dialog = $('whatsNewDialog');
    if (!dialog)
        return;
    let shownThisLoad = false;
    function readSeen() {
        try {
            const value = localStorage.getItem(STORAGE_KEY);
            if (value !== null)
                return value;
        }
        catch (_) {
            try {
                return sessionStorage.getItem(STORAGE_KEY) || '';
            }
            catch (__) {
                return VERSION;
            }
        }
        try {
            return sessionStorage.getItem(STORAGE_KEY) || '';
        }
        catch (_) {
            return '';
        }
    }
    function markSeen() {
        shownThisLoad = true;
        try {
            localStorage.setItem(STORAGE_KEY, VERSION);
        }
        catch (_) { }
        try {
            sessionStorage.setItem(STORAGE_KEY, VERSION);
        }
        catch (_) { }
    }
    function openWhatsNew(force = false) {
        if (dialog.open || (!force && (shownThisLoad || readSeen() === VERSION)))
            return false;
        markSeen();
        dialog.showModal();
        $('whatsNewConfirm')?.focus({ preventScroll: true });
        return true;
    }
    $('whatsNewConfirm')?.addEventListener('click', () => {
        markSeen();
        dialog.close();
    });
    $('whatsNewClose')?.addEventListener('click', () => markSeen());
    dialog.addEventListener('cancel', () => markSeen());
    dialog.addEventListener('close', () => markSeen());
    window.TempoliveWhatsNew = Object.freeze({ version: VERSION, open: () => openWhatsNew(true), markSeen });
    function tryOpenWhatsNew() {
        if (shownThisLoad || readSeen() === VERSION)
            return;
        if (document.hidden || document.querySelector('dialog[open]') || document.body.classList.contains('tour-active') || room.role !== 'solo' || window.TempoliveMigrate?.isActive?.())
            return;
        openWhatsNew(false);
    }
    if (readSeen() !== VERSION) {
        setTimeout(tryOpenWhatsNew, 420);
        document.addEventListener('visibilitychange', () => {
            if (!document.hidden && !shownThisLoad && readSeen() !== VERSION)
                setTimeout(tryOpenWhatsNew, 300);
        });
    }
})();
;
