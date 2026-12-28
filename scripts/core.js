'use strict';
const CLOUDFLARE_RELAY_URL = 'wss://tempolive-relay.scholar-f9ffcebc455a.workers.dev';
const CF_OVERRIDE_URL = typeof window !== 'undefined' && /^(wss:\/\/|ws:\/\/(?:127\.0\.0\.1|localhost)(?::\d+)?)/i.test(String(window.TEMPOLIVE_CF_RELAY_URL || '').trim())
    ? String(window.TEMPOLIVE_CF_RELAY_URL).trim().replace(/\/+$/, '')
    : '';
const EFFECTIVE_CF_RELAY_URL = CF_OVERRIDE_URL || CLOUDFLARE_RELAY_URL.trim().replace(/\/+$/, '');
const RELAY_NODES = Object.freeze([
    ...(EFFECTIVE_CF_RELAY_URL ? [Object.freeze({ id: 'cf', label: 'Cloudflare', type: 'cf', url: EFFECTIVE_CF_RELAY_URL, namespace: 'tw-metronome-202609-v2', primary: true, shard: false })] : []),
    Object.freeze({ id: 'shiftr', label: 'shiftr.io', url: 'wss://public.cloud.shiftr.io', username: 'public', password: 'public', namespace: 'tw-metronome-202609-v2' }),
    Object.freeze({ id: 'emqx', label: 'EMQX', url: 'wss://broker.emqx.io:8084/mqtt', username: '', password: '', namespace: 'tw-metronome-202609-v2' }),
    Object.freeze({ id: 'hivemq', label: 'HiveMQ', url: 'wss://broker.hivemq.com:8884/mqtt', username: '', password: '', namespace: 'tw-metronome-202609-v2' }),
    Object.freeze({ id: 'mosquitto', label: 'Mosquitto', url: 'wss://test.mosquitto.org:8081', username: '', password: '', namespace: 'tw-metronome-202609-v2', shard: false })
]);
const CONFIG = Object.freeze({
    version: 1, storageKey: 'tw.metronome.v1', minBpm: 40, maxBpm: 300,
    meters: ['2/4', '3/4', '4/4', '5/4', '6/8', '7/8', '12/8'], maxSongs: 200,
    roomPrefix: 'tw-beat-v2-', roomLead: 1600, maxPeople: 50, syncRefreshMs: 60000,
    relays: RELAY_NODES,
    relay: Object.freeze({ ...RELAY_NODES[0], connectTimeout: 6000, requestTimeout: 6500, probeTimeout: 4200, enterTimeout: 42000, maxReconnects: 2 })
});
const SYNC_CONFIG = Object.freeze({ version: 1, windowMs: 45000, maxSamples: 48,
    pingMs: 1000, steadyPingMs: 4200, cfSteadyPingMs: 5200, maxSteadyPingMs: 7000,
    burstMs: 90000, cfBurstMs: 120000, largeBurstMs: 120000,
    largeRoomThreshold: 15, memberFreshMs: 10000,
    statusKeepaliveMs: 15000, rosterKeepaliveMs: 25000, hostSnapshotMs: 5000,
    slewMsPerSecond: 8, retimeThresholdMs: 1,
    minLeadMs: 650, maxLeadMs: 7000, outputCapMs: 2000,
    outputSampleMs: 150, clockGuardMs: 70, manualLimitMs: 1000 });
const syncMedian = values => { const a = [...values].sort((a, b) => a - b); return a.length ? (a[Math.floor((a.length - 1) / 2)] + a[Math.floor(a.length / 2)]) / 2 : 0; };
function syncText(key) {
    const en = { change: 'Change at the shared time', waiting: 'Preparing the metronome...', cancel: 'Cancel start', timeout: 'Some members are not ready. Enable audio on their devices, then press Start again.', cancelled: 'Start cancelled.', heading: 'Sync and latency compensation', refresh: 'Recalibrate', note: 'Output timing is a browser estimate, not a measurement of headphone sound. Use the local time correction above for any remaining mismatch.', solo: 'Not in a room', host: 'Host clock', sampling: 'Sampling clock offset', tracking: 'Clock tracking', adjusting: 'Clock correction in progress', unstable: 'High timing uncertainty', output: 'Output timing', timestamp: 'Output timestamp', estimate: 'System estimate', partial: 'Partial estimate only', unavailable: 'No output estimate', off: 'Automatic output correction is off', network: 'Network', buffer: 'Command buffer', pending: 'Room changes apply together after the command buffer; solo controls stay immediate.', refreshed: 'Timing samples refreshed. Check the actual sound on your output device.' };
    const zh = { change: '\u8b8a\u66f4\u5c07\u65bc\u5171\u540c\u6642\u9593\u5957\u7528', waiting: '\u6b63\u5728\u555f\u7528\u7bc0\u62cd\u5668\u2026', cancel: '\u53d6\u6d88\u958b\u59cb', timeout: '\u90e8\u5206\u5718\u54e1\u5c1a\u672a\u5c31\u7dd2\uff0c\u8acb\u5148\u555f\u7528\u5404\u81ea\u88dd\u7f6e\u7684\u8072\u97f3\uff0c\u518d\u6309\u958b\u59cb\u3002', cancelled: '\u5df2\u53d6\u6d88\u958b\u59cb\u3002', heading: '\u540c\u6b65\u8207\u5ef6\u9072\u88dc\u511f', refresh: '\u91cd\u65b0\u6821\u6b63', note: '\u8f38\u51fa\u6642\u9593\u662f\u700f\u89bd\u5668\u4f30\u8a08\uff0c\u4e0d\u662f\u8033\u6a5f\u5be6\u969b\u767c\u8072\u7684\u91cf\u6e2c\u3002\u4ecd\u6709\u5dee\u7570\u6642\uff0c\u53ef\u7528\u4e0a\u65b9\u672c\u6a5f\u6642\u9593\u6821\u6b63\u5fae\u8abf\u3002', solo: '\u672a\u52a0\u5165\u623f\u9593', host: '\u4e3b\u6301\u4eba\u6642\u9418', sampling: '\u6821\u6642\u53d6\u6a23\u4e2d', tracking: '\u6301\u7e8c\u6821\u6642\u4e2d', adjusting: '\u6b63\u5728\u4fee\u6b63\u6642\u9593\u5dee', unstable: '\u6821\u6642\u4e0d\u78ba\u5b9a\u6027\u8f03\u9ad8', output: '\u97f3\u8a0a\u8f38\u51fa', timestamp: '\u8f38\u51fa\u6642\u9593\u6233', estimate: '\u7cfb\u7d71\u4f30\u8a08', partial: '\u50c5\u53d6\u5f97\u90e8\u5206\u4f30\u8a08', unavailable: '\u5c1a\u672a\u53d6\u5f97\u8f38\u51fa\u8cc7\u6599', off: '\u81ea\u52d5\u8f38\u51fa\u6821\u6b63\u5df2\u95dc\u9589', network: '\u7db2\u8def', buffer: '\u6307\u4ee4\u7de9\u885d', pending: '\u623f\u9593\u5167\u7684\u8abf\u6574\u6703\u7d93\u6307\u4ee4\u7de9\u885d\u5f8c\u540c\u6642\u751f\u6548\uff1b\u55ae\u4eba\u64cd\u4f5c\u4ecd\u7acb\u5373\u751f\u6548\u3002', refreshed: '\u5df2\u91cd\u65b0\u53d6\u6a23\u6642\u9593\u8cc7\u6599\uff0c\u8acb\u4ee5\u8f38\u51fa\u88dd\u7f6e\u7684\u5be6\u969b\u8072\u97f3\u78ba\u8a8d\u3002' };
    return (I18N.lang === 'en' ? en : zh)[key] || key;
}
const TEXT = Object.freeze({
    free: '自由練習', solo: '單人模式', host: '主持人', guest: '參與者',
    start: '開始節拍', stop: '停止播放', muted: '本機靜音', unmute: '恢復收聽',
    notStarted: '尚未開始', playing: '播放中', waiting: '等待開始', countIn: '預備拍',
    ready: '已就緒', syncing: '校時中', audioOff: '待啟用聲音', silent: '已靜音',
    sample1: '歌曲 1', sample2: '歌曲 2', sample3: '歌曲 3',
    sample: '範例', saved: '已儲存歌曲', nextBar: '變更將於小節交界套用',
    readyHint: '準備好了，從第一拍開始。',
    outputDefault: '系統預設（喇叭／耳機）',
    peerFailed: '無法連上中繼服務。請嘗試更換 Wi-Fi 或手機熱點，再按重試。公開服務也可能暫時無法使用。',
    lost: '與主持人的連線中斷，已停止播放。請重新加入房間。',
    strong: '重音', normal: '一般', rest: '靜音'
});
const $ = id => document.getElementById(id);
const clamp = (v, min, max) => Math.min(max, Math.max(min, v));
const wallNow = () => performance.timeOrigin + performance.now();
const clone = x => JSON.parse(JSON.stringify(x));
const cleanText = (v, n = 40) => String(v ?? '').replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, n);
function id() { return crypto.randomUUID ? crypto.randomUUID() : [...crypto.getRandomValues(new Uint32Array(3))].map(x => x.toString(16)).join(''); }
function legacyDefaultAccents(meter) { const [n, d] = meter.split('/').map(Number); return Array.from({ length: n }, (_, i) => i === 0 || (d === 8 && n % 3 === 0 && i % 3 === 0) ? 2 : 1); }
function defaultAccents(meter) { const n = Number(meter.split('/')[0]); return Array.from({ length: n }, () => 1); }
function isLegacyDefaultAccents(meter, accents) {
    const legacy = legacyDefaultAccents(meter);
    return Array.isArray(accents) && accents.length === legacy.length && accents.every((v, i) => v === legacy[i]);
}
function validSettings(x, strict = false) {
    if (!x || typeof x !== 'object')
        throw Error('Invalid settings');
    const bpm = Number(x.bpm), note = Number(x.note), countIn = Number(x.countIn ?? 0);
    if (!Number.isFinite(bpm) || !CONFIG.meters.includes(x.meter) || ![4, 8, 16].includes(note) || ![0, 1, 2].includes(countIn) || (strict && (bpm < 40 || bpm > 300)))
        throw Error('Invalid rhythm');
    const n = Number(x.meter.split('/')[0]);
    const accents = Array.isArray(x.accents) && x.accents.length === n && x.accents.every(v => [0, 1, 2].includes(v)) ? [...x.accents] : defaultAccents(x.meter);
    return { bpm: clamp(Math.round(bpm), 40, 300), meter: x.meter, note, countIn, accents };
}
const DEFAULT_SETTINGS = { bpm: 120, meter: '4/4', note: 4, countIn: 0, accents: [1, 1, 1, 1] };
const SAMPLE_SONGS = [
    { id: 'sample-1', name: TEXT.sample1, sample: true, settings: { ...DEFAULT_SETTINGS, note: 8 } },
    { id: 'sample-2', name: TEXT.sample2, sample: true, settings: { ...DEFAULT_SETTINGS, bpm: 72 } },
    { id: 'sample-3', name: TEXT.sample3, sample: true, settings: { bpm: 96, meter: '4/4', note: 8, countIn: 0, accents: [1, 1, 1, 1] } }
];
const ACCENT_CARRY_LIMIT = Math.max(...CONFIG.meters.map(m => Number(m.split('/')[0])));
function isAccentList(value) {
    return Array.isArray(value) && value.length > 0 && value.length <= ACCENT_CARRY_LIMIT && value.every(level => level === 0 || level === 1 || level === 2);
}
function accentCarryFrom(accents) {
    const beats = isAccentList(accents) ? [...accents] : [1, 1, 1, 1];
    return { uniform: beats.every(level => level === beats[0]) ? beats[0] : null, beats };
}
function fitAccentCarry(meter, carry) {
    if (!CONFIG.meters.includes(meter))
        throw Error('Invalid meter');
    const count = Number(meter.split('/')[0]);
    return Array.from({ length: count }, (_, i) => carry.uniform !== null ? carry.uniform : (carry.beats[i] ?? 1));
}
function restoreAccentCarry(value, settings) {
    const fallback = accentCarryFrom(settings.accents);
    if (!value || typeof value !== 'object' || !isAccentList(value.beats) || ![null, 0, 1, 2].includes(value.uniform))
        return fallback;
    const candidate = { uniform: value.uniform, beats: [...value.beats] };
    const visible = fitAccentCarry(settings.meter, candidate);
    return visible.every((level, i) => level === settings.accents[i]) ? candidate : fallback;
}
function liveAccentsFor(meter) { return fitAccentCarry(meter, state.accentCarry); }
function rememberLiveAccents(accents) {
    if (!isAccentList(accents))
        return;
    const explicit = accentCarryFrom(accents);
    if (explicit.uniform !== null) {
        state.accentCarry = explicit;
        return;
    }
    const before = state.accentCarry;
    const count = Math.max(before.beats.length, accents.length);
    const beats = Array.from({ length: count }, (_, i) => before.uniform !== null ? before.uniform : (before.beats[i] ?? 1));
    accents.forEach((level, i) => { beats[i] = level; });
    state.accentCarry = { uniform: null, beats };
}
let storageProblem = false;
const AUDIO_TONES = Object.freeze({
    wood: { label: '木塊', ms: 70, description: '溫潤的木質敲擊，起音清楚、聲尾短促。' },
    digital: { label: '清晰電子', ms: 65, description: '清晰俐落的電子音，強弱拍以高低音區分。' },
    cowbell: { label: '牛鈴', ms: 105, description: '厚實的金屬共鳴，拍點明確、辨識度高。' },
    bell: { label: '短鈴', ms: 120, description: '明亮的短鈴聲，帶金屬層次，不使用長混響。' },
    marimba: { label: '馬林巴', ms: 110, description: '圓潤的木質共鳴，有音高與敲擊層次。' }
});
const AUDIO_POWER = Object.freeze({
    standard: { label: '標準', gain: 1.0, length: 1.0, hold: .06, decay: 4.0, normal: .84, sub: .68, description: '較自然的強弱與衰減，適合安靜練習。' },
    boost: { label: '加強', gain: 1.55, length: 1.35, hold: .19, decay: 1.85, normal: .97, sub: .86, description: '較高的發聲密度，弱拍與細分音更明顯。' }
});
const hasOwn = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
const initial = { settings: clone(DEFAULT_SETTINGS), accentCarry: accentCarryFrom(DEFAULT_SETTINGS.accents), songs: clone(SAMPLE_SONGS), activeId: null, volume: 70, mute: false, tone: 'marimba', audioPower: 'boost', audioUiVersion: 14, accentDefaultVersion: 2, latency: 0, autoLatency: true, keepAwake: true, continueAudio: true, localNote: 0, theme: 'light', screenFlash: false, name: '' };
let state = clone(initial);
try {
    const saved = JSON.parse(localStorage.getItem(CONFIG.storageKey) || 'null');
    if (saved && saved.version === 1) {
        state.settings = validSettings(saved.settings);
        state.accentCarry = restoreAccentCarry(saved.accentCarry, state.settings);
        if (Array.isArray(saved.songs) && saved.songs.length <= CONFIG.maxSongs) {
            const legacySamples = { '\u958b\u5834\u8b9a\u7f8e': TEXT.sample1, '\u5b89\u975c\u656c\u62dc': TEXT.sample2, '\u56de\u61c9\u8a69\u6b4c': TEXT.sample3 };
            state.songs = saved.songs.map(s => {
                const rawName = cleanText(s.name) || TEXT.free;
                const name = s.sample && Object.prototype.hasOwnProperty.call(legacySamples, rawName) ? legacySamples[rawName] : rawName;
                return { id: cleanText(s.id, 64) || id(), name, sample: !!s.sample, settings: validSettings(s.settings) };
            });
        }
        if (saved.accentDefaultVersion !== 2) {
            if (isLegacyDefaultAccents(state.settings.meter, state.settings.accents)) {
                state.settings.accents = defaultAccents(state.settings.meter);
                state.accentCarry = accentCarryFrom(state.settings.accents);
            }
            state.songs = state.songs.map(s => (s.sample && isLegacyDefaultAccents(s.settings.meter, s.settings.accents)
                ? { ...s, settings: { ...s.settings, accents: defaultAccents(s.settings.meter) } }
                : s));
        }
        state.activeId = state.songs.some(s => s.id === saved.activeId) ? saved.activeId : null;
        state.volume = clamp(Number(saved.volume) || 0, 0, 100);
        state.tone = saved.audioUiVersion === 14 && hasOwn(AUDIO_TONES, saved.tone) ? saved.tone : 'marimba';
        state.audioPower = saved.audioPower === 'standard' ? 'standard' : 'boost';
        state.latency = clamp(Number(saved.latency) || 0, -SYNC_CONFIG.manualLimitMs, SYNC_CONFIG.manualLimitMs);
        state.autoLatency = saved.autoLatency !== false;
        state.keepAwake = saved.keepAwake !== false;
        state.continueAudio = saved.continueAudio !== false;
        state.localNote = [4, 8, 16].includes(saved.localNote) ? saved.localNote : 0;
        state.theme = saved.theme === 'dark' ? 'dark' : 'light';
        state.screenFlash = saved.screenFlash === true;
        state.name = cleanText(saved.name, 16);
    }
}
catch (e) {
    storageProblem = true;
}
let saveTimer, localSaveDirty = false, localSaveFailureNotified = false;
const localSaveStatus = { ok: null, lastSavedAt: null, error: '' };
function flushLocal({ quiet = false } = {}) {
    clearTimeout(saveTimer);
    saveTimer = undefined;
    if (window.__TEMPOLIVE_MIGRATING)
        return true;
    if (!localSaveDirty)
        return localSaveStatus.ok !== false;
    try {
        localStorage.setItem(CONFIG.storageKey, JSON.stringify({ ...state, version: 1, mute: false }));
        localSaveDirty = false;
        localSaveFailureNotified = false;
        localSaveStatus.ok = true;
        localSaveStatus.lastSavedAt = Date.now();
        localSaveStatus.error = '';
        return true;
    }
    catch (error) {
        localSaveStatus.ok = false;
        localSaveStatus.error = error?.name || 'StorageError';
        if (!quiet && !localSaveFailureNotified) {
            localSaveFailureNotified = true;
            toast('\u700f\u89bd\u5668\u672a\u80fd\u4fdd\u5b58\u8cc7\u6599\uff0c\u8acb\u4f7f\u7528\u300c\u532f\u51fa\u6b4c\u55ae\u300d\u5099\u4efd\u3002');
        }
        return false;
    }
}
function saveLocal(immediate = false) {
    localSaveDirty = true;
    clearTimeout(saveTimer);
    if (immediate)
        return flushLocal();
    saveTimer = setTimeout(() => flushLocal(), 180);
}
document.addEventListener('visibilitychange', () => {
    if (document.hidden)
        flushLocal({ quiet: true });
    else if (localSaveDirty)
        flushLocal();
});
document.addEventListener('freeze', () => flushLocal({ quiet: true }));
let toastTimer;
function toast(message, action = null) {
    const toastEl = $('toast');
    if ($('settingsDialog').open) {
        toastEl.classList.remove('visible', 'has-action');
        toastEl.replaceChildren();
        I18N.set($('settingsNotice'), message);
        $('settingsNotice').hidden = false;
        clearTimeout(toastTimer);
        toastTimer = setTimeout(() => $('settingsNotice').hidden = true, 4600);
        return;
    }
    $('settingsNotice').hidden = true;
    toastEl.replaceChildren();
    if (action && typeof action.onClick === 'function') {
        const textSpan = document.createElement('span');
        I18N.set(textSpan, message);
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'toast-action';
        I18N.set(btn, action.label || '復原');
        btn.addEventListener('click', () => {
            clearTimeout(toastTimer);
            toastEl.classList.remove('visible', 'has-action');
            action.onClick();
        }, { once: true });
        toastEl.append(textSpan, btn);
        toastEl.classList.add('has-action');
    }
    else {
        toastEl.classList.remove('has-action');
        I18N.set(toastEl, message);
    }
    toastEl.classList.add('visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
        toastEl.classList.remove('visible', 'has-action');
    }, action ? 5500 : 4600);
}
function setIcon(el, name) { const use = el.querySelector('use'); if (use)
    use.setAttribute('href', '#i-' + name); }
function titleNow() { return state.songs.find(s => s.id === state.activeId)?.name || TEXT.free; }
function metrics(settings) { const [n, d] = settings.meter.split('/').map(Number), beatQ = 4 / d, noteQ = 4 / settings.note, stepQ = Math.min(beatQ, noteQ); return { n, d, beatQ, noteQ, stepQ, stepMs: 60000 / settings.bpm * stepQ, barMs: 60000 / settings.bpm * n * beatQ, ticks: Math.round(n * beatQ / stepQ) }; }
let rev = 1;
let events = [{ rev: 1, at: 0, anchor: 0, playing: false, settings: clone(state.settings), title: titleNow(), countIn: 0, barBase: 0, runAt: 0 }];
function currentEvent(t = hostNow()) { let e = events[0]; for (const ev of events) {
    if (ev.at <= t)
        e = ev;
    else
        break;
} return e; }
function desiredEvent() { return events[events.length - 1]; }
function hostNow() { return wallNow() + (room.role === 'guest' ? room.offset : 0); }
const AUDIO_CONFIG = Object.freeze({ maxGain: 1, volumeExponent: 1, limiterKnee: .82, limiterCeiling: .97, resumeTimeout: 3000, bufferPeak: .92, maxBuffers: 128, editGuardSeconds: .012 });
function audioDeadline(promise, message) {
    let timer;
    return Promise.race([Promise.resolve(promise), new Promise((_, reject) => { timer = setTimeout(() => reject(Error(message)), AUDIO_CONFIG.resumeTimeout); })]).finally(() => clearTimeout(timer));
}
function createCarrierWavBlobUrl() {
    const sampleRate = 8000, seconds = 30, samples = sampleRate * seconds, dataSize = samples * 2;
    const buffer = new ArrayBuffer(44 + dataSize), view = new DataView(buffer);
    const writeStr = (offset, str) => { for (let i = 0; i < str.length; i++) view.setUint8(offset + i, str.charCodeAt(i)); };
    writeStr(0, 'RIFF');
    view.setUint32(4, 36 + dataSize, true);
    writeStr(8, 'WAVE');
    writeStr(12, 'fmt ');
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true);
    view.setUint16(22, 1, true);
    view.setUint32(24, sampleRate, true);
    view.setUint32(28, sampleRate * 2, true);
    view.setUint16(32, 2, true);
    view.setUint16(34, 16, true);
    writeStr(36, 'data');
    view.setUint32(40, dataSize, true);
    const step = 2 * Math.PI * 15 / sampleRate, amp = 0.0015 * 32767;
    for (let i = 0; i < samples; i++)
        view.setInt16(44 + i * 2, Math.round(Math.sin(step * i) * amp), true);
    return URL.createObjectURL(new Blob([buffer], { type: 'audio/wav' }));
}
class AudioEngine {
    constructor() {
        this.gameOutputSuppressed = false;
        this.gameOutputGate = null;
        this.loops = new Map();
        this.loopSources = new Set();
        this.barBuffers = new Map();
        this.renderFloor = 0;
        this.totalLoops = 0;
        this.scheduling = false;
        this.ctx = null;
        this.master = null;
        this.limiter = null;
        this.entries = new Map();
        this.voices = new Set();
        this.worker = null;
        this.totalScheduled = 0;
        this.dropped = 0;
        this.noise = null;
        this.presence = null;
        this.buffers = new Map();
        this.previewVoices = [];
        this.levelNoticeShown = false;
        this.sessionMode = 'system';
        this.mediaGate = null;
        this.mediaGateContext = null;
        this.mediaGateDestination = null;
        this.mediaGateSource = null;
        this.mediaGateUrl = '';
        this.mediaGateMode = 'idle';
        this.mediaGateNeeded = false;
        this.gateHoldUntil = 0;
        this.gatePlayPromise = null;
        this.resumePromise = null;
        this.recoverPromise = null;
    }
    configurePlaybackSession() {
        try {
            if (navigator.audioSession) {
                if (navigator.audioSession.type !== 'playback')
                    navigator.audioSession.type = 'playback';
                if (navigator.audioSession.type === 'playback') {
                    this.sessionMode = 'playback';
                    this.mediaGateNeeded = false;
                    return;
                }
            }
        }
        catch (e) { }
        const appleMobile = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
        this.mediaGateNeeded = appleMobile && this.mediaGateMode !== 'unavailable';
        this.sessionMode = appleMobile ? 'legacy-media' : 'system';
    }
    disposeMediaGate() {
        const audio = this.mediaGate, source = this.mediaGateSource, destination = this.mediaGateDestination;
        this.mediaGate = null;
        this.mediaGateContext = null;
        this.mediaGateSource = null;
        this.mediaGateDestination = null;
        this.gatePlayPromise = null;
        this.mediaGateMode = 'idle';
        if (audio) {
            try {
                audio.pause();
                audio.srcObject = null;
                audio.removeAttribute('src');
                audio.load();
            }
            catch (_) { }
            audio.remove();
        }
        if (source) {
            try {
                source.stop();
            }
            catch (_) { }
            try {
                source.disconnect();
            }
            catch (_) { }
        }
        if (destination) {
            for (const track of destination.stream.getTracks())
                track.stop();
            try {
                destination.disconnect();
            }
            catch (_) { }
        }
    }
    createMediaGate() {
        const ctx = this.ctx;
        if (this.mediaGate && this.mediaGate.isConnected && this.mediaGateMode === 'blob-wav-loop') {
            this.mediaGateContext = ctx;
            return this.mediaGate;
        }
        this.disposeMediaGate();
        const audio = document.createElement('audio');
        if (!ctx || ctx.state === 'closed' || typeof Blob !== 'function' || typeof URL?.createObjectURL !== 'function') {
            this.mediaGateMode = 'unavailable';
            this.mediaGateNeeded = false;
            return null;
        }
        try {
            if (!this.mediaGateUrl)
                this.mediaGateUrl = createCarrierWavBlobUrl();
            audio.id = 'mobilePlaybackGate';
            audio.hidden = true;
            audio.setAttribute('aria-hidden', 'true');
            audio.setAttribute('playsinline', '');
            audio.setAttribute('webkit-playsinline', '');
            audio.preload = 'auto';
            audio.loop = true;
            audio.muted = false;
            audio.volume = 1;
            audio.disableRemotePlayback = true;
            audio.src = this.mediaGateUrl;
            this.mediaGate = audio;
            this.mediaGateContext = ctx;
            this.mediaGateMode = 'blob-wav-loop';
            document.body.append(audio);
            window.TempoliveAudioContinuity?.bindGate(audio);
            audio.addEventListener('pause', () => { if (this.mediaGate === audio && (desiredEvent().playing || room.role === 'guest'))
                renderAudioStatus(); });
            audio.addEventListener('playing', () => { if (this.mediaGate === audio) {
                renderAudioStatus();
                this.schedule();
            } });
            return audio;
        }
        catch (error) {
            try {
                audio.pause();
                audio.removeAttribute('src');
                audio.remove();
            }
            catch (_) { }
            this.mediaGate = null;
            this.mediaGateContext = null;
            this.mediaGateDestination = null;
            this.mediaGateSource = null;
            this.mediaGateMode = 'unavailable';
            this.mediaGateNeeded = false;
            return null;
        }
    }
    openMediaGate() {
        const required = this.mediaGateNeeded, controls = window.TempoliveMediaControls;
        const mobile = /Android|iPad|iPhone|iPod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
        if (!required && !mobile && !controls?.usesCarrier())
            return Promise.resolve();
        const gate = this.createMediaGate();
        if (!gate)
            return Promise.resolve();
        this.gateHoldUntil = wallNow() + 1500;
        if (this.gatePlayPromise)
            return this.gatePlayPromise;
        if (!this.mediaGate.paused)
            return Promise.resolve();
        let play;
        try {
            play = this.mediaGate.play();
        }
        catch (e) {
            return Promise.reject(e);
        }
        const pending = audioDeadline(play, '\u8acb\u518d\u9ede\u4e00\u6b21\u300c\u555f\u7528\u672c\u6a5f\u8072\u97f3\u300d\uff0c\u5141\u8a31\u624b\u6a5f\u64ad\u653e\u3002');
        this.gatePlayPromise = pending;
        const clear = () => { if (this.gatePlayPromise === pending)
            this.gatePlayPromise = null; };
        pending.then(clear, clear);
        return pending;
    }
    isReady() { return !!(this.ctx && this.ctx.state === 'running' && (!this.mediaGateNeeded || (this.mediaGate && !this.mediaGate.paused))); }
    closeIdleMediaGate() {
        if (!this.mediaGate || this.mediaGate.paused || wallNow() < this.gateHoldUntil)
            return;
        if (room.role === 'guest' || room.role === 'connecting' || desiredEvent().playing || currentEvent().playing || this.voices.size || window.TempoliveBand?.snapshot()?.speaking)
            return;
        this.mediaGate.pause();
    }
    stopMediaGate() { this.gateHoldUntil = 0; this.mediaGate?.pause(); }
    restoreOutput() {
        if (!this.ctx || document.hidden)
            return;
        this.configurePlaybackSession();
        if (desiredEvent().playing || room.role === 'guest')
            this.ensure().then(() => { this.invalidate(); this.schedule(); room.sendLocalStatus(); }).catch(() => renderAudioStatus());
    }
    connectOutput() {
        this.limiter = this.ctx.createWaveShaper();
        const curve = new Float32Array(16385), knee = AUDIO_CONFIG.limiterKnee, span = AUDIO_CONFIG.limiterCeiling - knee;
        for (let i = 0; i < curve.length; i++) {
            const x = i * 2 / (curve.length - 1) - 1, abs = Math.abs(x);
            curve[i] = abs <= knee ? x : Math.sign(x) * (knee + span * Math.tanh((abs - knee) / span));
        }
        this.limiter.curve = curve;
        this.limiter.oversample = 'none';
        this.presence = this.ctx.createGain();
        this.presence.gain.value = AUDIO_POWER[state.audioPower].gain;
        this.presence.connect(this.limiter);
        this.limiter.connect(this.master);
        this.gameOutputGate = this.ctx.createGain();
        this.gameOutputGate.gain.value = this.gameOutputSuppressed ? 0 : 1;
        this.master.connect(this.gameOutputGate);
        this.gameOutputGate.connect(this.ctx.destination);
    }
    createContext() {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC)
            throw Error('此瀏覽器不支援 Web Audio。');
        const selectedSink = $('audioOutput')?.value || '';
        let ctx;
        try {
            ctx = new AC({ latencyHint: 'interactive', ...(selectedSink ? { sinkId: selectedSink } : {}) });
        }
        catch (error) {
            if (!selectedSink)
                throw error;
            ctx = new AC({ latencyHint: 'interactive' });
            if ($('audioOutput'))
                $('audioOutput').value = '';
        }
        this.ctx = ctx;
        this.resetOutputTiming();
        this.master = ctx.createGain();
        this.master.gain.value = 0;
        this.connectOutput();
        this.setVolume();
        ctx.addEventListener('statechange', () => { if (this.ctx !== ctx)
            return; if (ctx.state !== 'running') {
            this.stopAll();
            this.resetOutputTiming();
        } renderAudioStatus(); room.sendLocalStatus(); if (ctx.state === 'running')
            this.schedule(); });
        window.TempoliveAudioContinuity?.bindContext(ctx);
        ctx.addEventListener('sinkchange', () => { this.resetOutputTiming(); this.invalidate(); this.schedule(); room.sendLocalStatus(); });
        if (!this.worker) {
            try {
                const url = URL.createObjectURL(new Blob(['setInterval(function(){postMessage(1)},25)'], { type: 'application/javascript' }));
                this.worker = new Worker(url);
                this.worker.onmessage = () => this.schedule();
                URL.revokeObjectURL(url);
            }
            catch (e) {
                this.worker = setInterval(() => this.schedule(), 25);
            }
        }
    }
    async ensure() {
        this.configurePlaybackSession();
        if (!this.ctx || this.ctx.state === 'closed')
            this.createContext();
        const mediaReady = this.mediaGateNeeded ? this.openMediaGate() : this.openMediaGate().catch(() => { });
        if (this.ctx.state !== 'running' && !this.resumePromise) {
            const pending = audioDeadline(this.ctx.resume(), '\u700f\u89bd\u5668\u5c1a\u672a\u5141\u8a31\u64ad\u653e\uff0c\u8acb\u518d\u9ede\u4e00\u6b21\u958b\u59cb\u6216\u300c\u555f\u7528\u672c\u6a5f\u8072\u97f3\u300d\u3002');
            this.resumePromise = pending;
            const clear = () => { if (this.resumePromise === pending)
                this.resumePromise = null; };
            pending.then(clear, clear);
        }
        try {
            await Promise.all([mediaReady, this.resumePromise || Promise.resolve()]);
        }
        catch (e) {
            renderAudioStatus();
            throw e;
        }
        if (!this.isReady())
            throw Error('\u8acb\u518d\u9ede\u4e00\u6b21\u555f\u7528\u8072\u97f3\u3002');
        this.setVolume();
        this.warnOutputLevel();
        renderAudioStatus();
        return this.ctx;
    }
    recover() {
        if (this.recoverPromise)
            return this.recoverPromise;
        this.configurePlaybackSession();
        window.TempoliveBand?.cancelLocalSpeech?.();
        this.stopAll();
        this.cancelPreview();
        this.entries.clear();
        const old = this.ctx;
        this.disposeMediaGate();
        if (old) {
            this.ctx = null;
            this.master = null;
            this.limiter = null;
            this.presence = null;
            this.buffers.clear();
            this.barBuffers.clear();
            this.resumePromise = null;
            this.gatePlayPromise = null;
            try {
                old.close().catch(() => { });
            }
            catch (e) { }
        }
        const pending = this.ensure().then(ctx => { this.invalidate(); this.schedule(); room.sendLocalStatus(); return ctx; });
        this.recoverPromise = pending;
        const clear = () => { if (this.recoverPromise === pending)
            this.recoverPromise = null; };
        pending.then(clear, clear);
        return pending;
    }
    setGameOutputSuppressed(suppressed) {
        this.gameOutputSuppressed = !!suppressed;
        if (this.gameOutputSuppressed)
            window.TempoliveAudioContinuity?.cancel('game');
        if (!this.gameOutputGate || !this.ctx || this.ctx.state === 'closed')
            return;
        const gain = this.gameOutputGate.gain, time = this.ctx.currentTime, target = this.gameOutputSuppressed ? 0 : 1;
        const value = gain.value;
        gain.cancelScheduledValues(time);
        if (this.ctx.state === 'running') {
            gain.setValueAtTime(value, time);
            gain.linearRampToValueAtTime(target, time + .008);
        }
        else
            gain.setValueAtTime(target, time);
    }
    setVolume() {
        if (this.master)
            this.master.gain.setTargetAtTime(state.mute ? 0 : Math.pow(state.volume / 100, AUDIO_CONFIG.volumeExponent), this.ctx.currentTime, .012);
        if (this.presence)
            this.presence.gain.setTargetAtTime(AUDIO_POWER[state.audioPower].gain, this.ctx.currentTime, .02);
    }
    warnOutputLevel() {
        if (this.levelNoticeShown || state.mute || state.volume < 60)
            return;
        this.levelNoticeShown = true;
        toast('新版發聲更強；耳機請先降低音量，再逐步調整。');
    }
    resetOutputTiming() { this.outputClock = null; this.lastOutputSample = -Infinity; this.lastSchedulePerf = 0; }
    sampleOutputTiming(force = false) {
        const ctx = this.ctx;
        if (!ctx)
            return null;
        const p = performance.now();
        if (!force && this.outputClock?.context === ctx && p - (this.lastOutputSample || 0) < SYNC_CONFIG.outputSampleMs)
            return this.outputClock;
        this.lastOutputSample = p;
        const seconds = value => Number.isFinite(value) && value > 0 && value <= SYNC_CONFIG.outputCapMs / 1000 ? value : 0;
        const base = seconds(ctx.baseLatency), output = seconds(ctx.outputLatency);
        const reported = Math.min(SYNC_CONFIG.outputCapMs, (base + output) * 1000);
        let intercept = ctx.currentTime - p / 1000 - reported / 1000;
        let kind = output ? 'estimate' : base ? 'partial' : 'unavailable';
        if (ctx.state === 'running' && typeof ctx.getOutputTimestamp === 'function') {
            try {
                const t = ctx.getOutputTimestamp(), age = p - t.performanceTime;
                const queue = ctx.currentTime - (t.contextTime + age / 1000);
                if (Number.isFinite(t.contextTime) && Number.isFinite(t.performanceTime) && t.contextTime > 0 && t.performanceTime > 0 && age >= -50 && age < 2500 && queue >= -.025 && queue <= SYNC_CONFIG.outputCapMs / 1000) {
                    intercept = t.contextTime - t.performanceTime / 1000;
                    kind = 'timestamp';
                }
            }
            catch (_) { }
        }
        const old = this.outputClock;
        if (old?.context === ctx && old.kind === kind && Math.abs(intercept - old.intercept) < .05) {
            intercept = old.intercept + clamp(intercept - old.intercept, -.002, .002);
        }
        const mapLead = Math.max(0, (ctx.currentTime - (p / 1000 + intercept)) * 1000);
        const budget = Math.min(SYNC_CONFIG.outputCapMs, Math.max(reported, mapLead));
        this.outputClock = { context: ctx, intercept, kind, reportedMs: reported, budgetMs: budget, at: p };
        if (state.autoLatency && old?.context === ctx && Math.abs(old.intercept - intercept) > .00075)
            this.invalidate();
        return this.outputClock;
    }
    latencyMs() { return this.ctx && state.autoLatency ? (this.sampleOutputTiming()?.budgetMs || 0) : 0; }
    requiredLeadMs() { return Math.max(0, this.latencyMs() - state.latency) + Math.max(90, this.schedulerMarginMs || 90); }
    audioTime(nominal) {
        const targetPerf = nominal - (room.role === 'guest' ? room.offset : 0) - performance.timeOrigin + state.latency;
        if (state.autoLatency) {
            const c = this.sampleOutputTiming();
            if (c)
                return targetPerf / 1000 + c.intercept;
        }
        return this.ctx.currentTime + (targetPerf - performance.now()) / 1000;
    }
    clickBuffer(tone, accent, spacingMs) {
        const profile = AUDIO_POWER[state.audioPower], spec = AUDIO_TONES[tone], rate = this.ctx.sampleRate;
        const safeSpacing = Number.isFinite(spacingMs) && spacingMs > 0 ? spacingMs : 500;
        const durationMs = Math.max(12, Math.min(Math.round(spec.ms * profile.length), Math.floor(safeSpacing * .84)));
        const key = [tone, state.audioPower, accent ? 1 : 0, durationMs, rate].join(':');
        if (this.buffers.has(key))
            return this.buffers.get(key);
        const count = Math.max(16, Math.ceil(rate * durationMs / 1000)), buffer = this.ctx.createBuffer(1, count, rate), data = buffer.getChannelData(0), window = new Float32Array(count);
        const duration = (count - 1) / rate, hold = duration * profile.hold, release = Math.max(.002, duration - hold), tau = 2 * Math.PI;
        const attack = Math.min(.0015, duration * .06), tail = Math.min(.009, duration * .18);
        let sum = 0, weight = 0;
        const sin = (f, t, p = 0) => f < rate * .43 ? Math.sin(tau * f * t + p) : 0;
        const swept = (f, t) => { const bend = Math.log(.67) / .035, first = Math.min(t, .035); return tau * (f * (Math.exp(bend * first) - 1) / bend + Math.max(0, t - .035) * f * .67); };
        for (let i = 0; i < count; i++) {
            const t = i / rate;
            const hit = accent ? 1.18 : 1;
            let x = 0;
            switch (tone) {
                case 'wood': {
                    const phase = swept(accent ? 1480 : 960, t);
                    x = Math.sin(phase) + .17 * Math.sin(phase * 2.73) * Math.exp(-t / .018);
                    break;
                }
                case 'digital': {
                    const f = accent ? 1760 : 1175;
                    x = sin(f, t) + .08 * sin(f * 2, t);
                    break;
                }
                case 'cowbell': {
                    const f = accent ? 930 : 780, g = f * 1.484;
                    const square = h => sin(h, t) + sin(h * 3, t) / 3 + sin(h * 5, t) / 5 + sin(h * 7, t) / 7;
                    x = .68 * square(f) + .62 * square(g) * Math.exp(-t / .13);
                    break;
                }
                case 'bell': {
                    const f = accent ? 1960 : 1480;
                    x = sin(f, t) + .43 * sin(f * 2.756, t) * Math.exp(-t / .064) + .20 * sin(f * 1.498, t) * Math.exp(-t / .09) + .08 * sin(f * 4.07, t) * Math.exp(-t / .019);
                    break;
                }
                case 'marimba': {
                    const f = accent ? 1046.5 : 784;
                    x = sin(f, t) + .40 * sin(f * 3.93, t) * Math.exp(-t / .032) + .09 * sin(f * 9.4, t) * Math.exp(-t / .009);
                    break;
                }
            }
            const body = t <= hold ? 1 : Math.exp(-profile.decay * (t - hold) / release);
            const fadeIn = t < attack ? Math.sin(t / attack * Math.PI / 2) ** 2 : 1;
            const remaining = duration - t, fadeOut = remaining < tail ? Math.sin(Math.max(0, remaining) / tail * Math.PI / 2) ** 2 : 1;
            const w = fadeIn * fadeOut;
            window[i] = w;
            data[i] = x * body * w;
            sum += data[i];
            weight += w;
        }
        const dc = weight ? sum / weight : 0;
        let peak = 0;
        for (let i = 0; i < count; i++) {
            data[i] -= dc * window[i];
            peak = Math.max(peak, Math.abs(data[i]));
        }
        const gain = peak > AUDIO_CONFIG.bufferPeak / 10000 ? AUDIO_CONFIG.bufferPeak / peak : 1;
        for (let i = 0; i < count; i++)
            data[i] *= gain;
        data[0] = 0;
        data[count - 1] = 0;
        if (this.buffers.size >= AUDIO_CONFIG.maxBuffers)
            this.buffers.delete(this.buffers.keys().next().value);
        this.buffers.set(key, buffer);
        return buffer;
    }
    makeClick(when, level = 1, sub = false, spacingMs = 500) {
        if (level === 0)
            return { cancel: () => { }, when, end: when };
        const ctx = this.ctx, source = ctx.createBufferSource(), gain = ctx.createGain(), profile = AUDIO_POWER[state.audioPower];
        source.buffer = this.clickBuffer(state.tone, level === 2, spacingMs);
        gain.gain.value = (level === 2 ? 1 : profile.normal) * (sub ? profile.sub : 1);
        source.connect(gain);
        gain.connect(this.presence);
        const end = when + source.buffer.duration;
        let cleaned = false, voice;
        const cleanup = () => { if (cleaned)
            return; cleaned = true; source.disconnect(); gain.disconnect(); this.voices.delete(voice); };
        source.onended = cleanup;
        voice = { cancel: () => { try {
                source.stop();
            }
            catch (e) { } cleanup(); }, when, end };
        this.voices.add(voice);
        source.start(when);
        return voice;
    }
    cancelPreview() { for (const voice of this.previewVoices)
        voice.cancel(); this.previewVoices = []; }
    barBuffer(settings, pre = false) {
        const ctx = this.ctx, m = metrics(settings), rate = ctx.sampleRate;
        const key = [state.tone, state.audioPower, settings.bpm, settings.meter, settings.note, settings.accents.join(''), pre, rate].join(':');
        if (this.barBuffers.has(key))
            return this.barBuffers.get(key);
        const length = Math.max(1, Math.round(m.barMs * rate / 1000)), buffer = ctx.createBuffer(1, length, rate), out = buffer.getChannelData(0);
        const profile = AUDIO_POWER[state.audioPower];
        for (let tick = 0; tick < m.ticks; tick++) {
            const pos = tick * m.stepQ, beat = Math.min(m.n - 1, Math.floor((pos + 1e-6) / m.beatQ));
            const onBeat = Math.abs(pos / m.beatQ - Math.round(pos / m.beatQ)) < 1e-5;
            const onNote = pre ? onBeat : Math.abs(pos / m.noteQ - Math.round(pos / m.noteQ)) < 1e-5;
            const level = pre ? (beat === 0 ? 2 : 1) : settings.accents[beat];
            if (!onNote || !level)
                continue;
            const pcm = this.clickBuffer(state.tone, onBeat && level === 2, 60000 / settings.bpm * (pre ? m.beatQ : m.noteQ)).getChannelData(0);
            const gain = (onBeat && level === 2 ? 1 : profile.normal) * (onBeat ? 1 : profile.sub);
            const offset = Math.round(tick * m.stepMs * rate / 1000);
            for (let i = 0; i < pcm.length; i++)
                out[(offset + i) % length] += pcm[i] * gain;
        }
        if (this.barBuffers.size >= 16)
            this.barBuffers.delete(this.barBuffers.keys().next().value);
        this.barBuffers.set(key, buffer);
        return buffer;
    }
    retireLoop(loop, at) {
        if (loop.finished)
            return;
        const stop = Math.min(loop.stopAt, at);
        loop.stopAt = stop;
        try {
            const now = this.ctx.currentTime;
            if (stop > loop.when && stop > now + .004) {
                loop.gain.gain.cancelScheduledValues(Math.max(now, stop - .003));
                loop.gain.gain.setValueAtTime(1, Math.max(loop.when, now, stop - .003));
                loop.gain.gain.linearRampToValueAtTime(0, stop);
            }
            loop.source.stop(Math.max(now, stop));
        }
        catch (_) { }
    }
    invalidate(from = -Infinity) {
        if (!this.ctx)
            return;
        const ctx = this.ctx, cut = Number.isFinite(from) ? Math.max(ctx.currentTime + .006, this.audioTime(from)) : ctx.currentTime + .006;
        for (const loop of this.loopSources)
            if (loop.stopAt > cut)
                this.retireLoop(loop, cut);
        for (const [key, loop] of this.loops)
            if (loop.stopAt <= cut || loop.when >= cut)
                this.loops.delete(key);
        this.renderFloor = cut;
        this.entries.clear();
    }
    stopAll() {
        for (const loop of [...this.loopSources])
            this.retireLoop(loop, this.ctx?.currentTime || 0);
        this.loops.clear();
        this.renderFloor = 0;
        for (const voice of [...this.voices])
            voice.cancel();
        this.previewVoices = [];
        this.entries.clear();
    }
    schedule() {
        if (this.scheduling)
            return;
        this.scheduling = true;
        try {
            this.closeIdleMediaGate();
            if (desiredEvent().playing || currentEvent().playing)
                this.cancelPreview();
            if (!this.isReady() || (room.role === 'guest' && !room.synced) || room.role === 'connecting')
                return;
            room.advanceClock();
            this.sampleOutputTiming();
            const ctx = this.ctx, audioNow = ctx.currentTime, now = hostNow();
            const floor = Math.max(audioNow + .003, this.renderFloor || 0);
            for (let ei = 0; ei < events.length; ei++) {
                const ev = events[ei], limit = events[ei + 1]?.at ?? Infinity;
                if (!ev.playing || limit <= now - 100)
                    continue;
                const settings = localPlaybackSettings(ev.settings), m = metrics(settings);
                const preEnd = ev.anchor + ev.countIn * m.barMs;
                const parts = ev.countIn ? [[ev.at, Math.min(limit, preEnd), true], [Math.max(ev.at, preEnd), limit, false]] : [[ev.at, limit, false]];
                for (const [begin, end, pre] of parts) {
                    if (end <= begin || end <= now - 100)
                        continue;
                    const key = ev.rev + ':' + Number(pre) + ':' + settings.note;
                    if (this.loops.has(key))
                        continue;
                    const start = Math.max(floor, this.audioTime(begin)), stop = Number.isFinite(end) ? this.audioTime(end) : Infinity;
                    if (stop <= start + .001)
                        continue;
                    const buffer = this.barBuffer(settings, pre), cycle = m.barMs / 1000;
                    const offset = ((start - this.audioTime(ev.anchor)) % cycle + cycle) % cycle;
                    const source = ctx.createBufferSource(), gain = ctx.createGain();
                    source.buffer = buffer;
                    source.loop = true;
                    source.loopStart = 0;
                    source.loopEnd = buffer.duration;
                    source.playbackRate.value = buffer.duration / cycle;
                    source.connect(gain);
                    gain.connect(this.presence);
                    gain.gain.setValueAtTime(0, start);
                    gain.gain.linearRampToValueAtTime(1, start + .002);
                    const loop = { source, gain, key, when: start, stopAt: stop, finished: false, nominal: begin, anchor: ev.anchor, cycleMs: m.barMs, note: settings.note };
                    source.onended = () => { loop.finished = true; this.loopSources.delete(loop); if (this.loops.get(key) === loop)
                        this.loops.delete(key); try {
                        source.disconnect();
                        gain.disconnect();
                    }
                    catch (_) { } };
                    source.start(start, offset * buffer.duration / cycle);
                    if (Number.isFinite(stop))
                        source.stop(stop);
                    this.loops.set(key, loop);
                    this.loopSources.add(loop);
                    this.totalLoops++;
                }
            }
        }
        finally {
            this.scheduling = false;
        }
    }
    async test() {
        await this.ensure();
        if (state.mute || state.volume === 0) {
            toast('本機目前靜音，請先開啟音量。');
            return;
        }
        if (desiredEvent().playing || currentEvent().playing) {
            toast('正在播放目前音色；停止節拍後可單獨試聽，不會叠加額外拍點。');
            return;
        }
        this.cancelPreview();
        const at = this.ctx.currentTime + .05;
        this.previewVoices = [this.makeClick(at, 2, false, 320), this.makeClick(at + .32, 1, false, 320), this.makeClick(at + .64, 1, false, 320)];
    }
}
const engine = new AudioEngine();
const LOCAL_COPY = {
    'zh-Hant': { restore: '\u6062\u5fa9\u64ad\u653e', working: '\u6062\u5fa9\u4e2d\u2026', note: '\u672c\u6a5f\u97f3\u7b26', noteHint: '\u53ea\u8abf\u6574\u4f60\u807d\u5230\u7684\u7d30\u5206\uff0c\u4e0d\u6539\u8b8a\u5168\u5718\u901f\u5ea6\u8207\u5c0f\u7bc0\u3002', hold: '\u9023\u7dda\u66ab\u6642\u4e2d\u65b7\uff1a\u7e7c\u7e8c\u6700\u5f8c\u540c\u6b65\u7684\u7bc0\u62cd\uff0c\u91cd\u9023\u5f8c\u66f4\u65b0\u3002', paused: '\u4e3b\u6301\u4eba\u5df2\u66ab\u505c\uff1b\u672c\u6a5f\u8072\u97f3\u5df2\u5099\u59a5\u3002', ready: '\u5df2\u6062\u5fa9\u672c\u6a5f\u8072\u97f3\uff0c\u4e0d\u5f71\u97ff\u5176\u4ed6\u5718\u54e1\u3002', needs: '\u672c\u6a5f\u97f3\u8a0a\u5df2\u4e2d\u65b7\uff0c\u8acb\u6309\u6062\u5fa9\u64ad\u653e\u3002', zero: '\u97f3\u91cf\u70ba 0\uff0c\u8acb\u8abf\u9ad8\u672c\u6a5f\u97f3\u91cf\u3002', system: '\u7cfb\u7d71\u4ecd\u4f54\u7528\u97f3\u8a0a\uff0c\u8acb\u7d50\u675f\u901a\u8a71\u6216\u5176\u4ed6\u97f3\u6e90\u5f8c\u518d\u6309\u6062\u5fa9\u64ad\u653e\u3002' },
    en: { restore: 'Restore playback', working: 'Restoring...', note: 'My subdivision', noteHint: 'Changes only your clicks, not the shared tempo or bar.', hold: 'Connection interrupted: keeping the last synchronized beat while reconnecting.', paused: 'The host has paused. Your audio is ready.', ready: 'Local audio restored. Other members are unchanged.', needs: 'Local audio interrupted. Choose Restore playback.', zero: 'Volume is zero. Raise your local volume.', system: 'Audio is still blocked by the system. End the call or other audio and try Restore playback again.' }
};
const localText = key => (LOCAL_COPY[I18N.lang] || LOCAL_COPY['zh-Hant'])[key];
function localPlaybackSettings(settings) { return ['host', 'guest'].includes(room.role) && [4, 8, 16].includes(state.localNote) ? { ...settings, note: state.localNote } : settings; }
function chooseLocalNote(note) {
    if (![4, 8, 16].includes(note) || room.role === 'connecting')
        return;
    if (['host', 'guest'].includes(room.role)) {
        state.localNote = note;
        engine.invalidate();
        engine.schedule();
        saveLocal();
        renderControls();
    }
    else
        requestSettings({ note });
}
let localRestoreBusy = false;
function renderRecoveryControl() { window.TempoliveRecoveryUI?.refresh(); }
async function recoverLocalPlayback({ allowSoloStart = true, report = true } = {}) {
    if (localRestoreBusy || engine.gameOutputSuppressed)
        return { outcome: 'busy' };
    if (!allowSoloStart && (!desiredEvent().playing || state.mute || state.volume === 0))
        return { outcome: 'not-requested' };
    localRestoreBusy = true;
    renderRecoveryControl();
    const generation = room.generation, wasPlaying = desiredEvent().playing;
    window.TempoliveAudioContinuity?.cancel('manual-recovery');
    try {
        await engine.recover();
        if (generation !== room.generation)
            return { outcome: 'cancelled' };
        if (!allowSoloStart && (!desiredEvent().playing || state.mute || state.volume === 0))
            return { outcome: 'not-requested' };
        state.mute = false;
        guestAudioRecoveryRequired = false;
        engine.setVolume();
        engine.schedule();
        room.kickRecovery();
        requestWake();
        renderAudio();
        renderControls();
        if (allowSoloStart && room.role === 'solo' && !wasPlaying)
            await startPlayback();
        if (report)
            toast(!state.volume ? localText('zero') : !desiredEvent().playing && room.role !== 'solo' ? localText('paused') : localText('ready'));
        return { outcome: 'restored' };
    }
    catch (_) {
        guestAudioRecoveryRequired = true;
        if (report)
            toast(localText('system'));
        return { outcome: 'error' };
    }
    finally {
        localRestoreBusy = false;
        renderRecoveryControl();
    }
}
let changeTimer;
function localLead() { return Math.max(220, engine.requiredLeadMs()); }
function hostLead() {
    let lead = Math.max(SYNC_CONFIG.minLeadMs, engine.requiredLeadMs() + 150);
    for (const member of room.clients.values()) {
        if (!member.hello || !member.conn.open || wallNow() - member.lastSeen > SYNC_CONFIG.memberFreshMs || member.timing && (!member.timing.ready || !member.timing.synced))
            continue;
        const t = member.timing, network = Math.max(member.rtt || 0, t?.rttTailMs || 0);
        const output = t?.leadMs ?? Math.max(550, engine.requiredLeadMs());
        lead = Math.max(lead, network * 1.5 + output + Math.min(300, t?.spreadMs || 0) + 180);
    }
    return clamp(Math.ceil(lead), SYNC_CONFIG.minLeadMs, SYNC_CONFIG.maxLeadMs);
}
function applyEvents(next) {
    let changedAt = Infinity;
    for (const old of events) {
        if (!next.some(n => n.rev === old.rev))
            changedAt = Math.min(changedAt, old.at);
    }
    for (const n of next) {
        if (!events.some(old => old.rev === n.rev))
            changedAt = Math.min(changedAt, n.at);
    }
    if (changedAt !== Infinity)
        engine.invalidate(changedAt);
    if (next.at(-1)?.playing && !desiredEvent().playing)
        window.TempoliveBand?.cancelNativeSpeech?.();
    events = next;
    engine.schedule();
    renderControls();
    requestWake();
}
function keepHistory(next, now = hostNow()) {
    next.sort((a, b) => a.at - b.at || a.rev - b.rev);
    let cut = 0;
    for (let i = 0; i < next.length; i++)
        if (next[i].at <= now - 4000)
            cut = i;
    return next.slice(cut).slice(-20);
}
function publish(next) { applyEvents(keepHistory(next)); room.remember(); if (room.role === 'host') {
    room.broadcastSnapshot();
    room.repeatSnapshot();
} }
function requestSettings(patch, { songChange = false, immediate = false, keepAccents = false } = {}) {
    if (room.role === 'guest' || room.role === 'connecting' || room.recovering)
        return;
    const meter = patch.meter ?? state.settings.meter;
    const accents = keepAccents ? liveAccentsFor(meter) : (patch.accents ?? (meter !== state.settings.meter ? liveAccentsFor(meter) : state.settings.accents));
    const nextSettings = validSettings({ ...state.settings, ...patch, accents });
    if (!keepAccents && hasOwn(patch, 'accents'))
        rememberLiveAccents(nextSettings.accents);
    state.settings = nextSettings;
    renderControls();
    saveLocal();
    clearTimeout(changeTimer);
    const keys = Object.keys(patch);
    const liveEdit = !songChange && !immediate && keys.length > 0 && keys.every(key => key === 'bpm' || key === 'accents' || key === 'note');
    if (liveEdit) {
        commitLiveSettings(patch);
        return;
    }
    const run = () => commitSettings(songChange);
    if (immediate)
        run();
    else
        changeTimer = setTimeout(run, 75);
}
function commitLiveSettings(patch) {
    if (room.role === 'guest' || room.role === 'connecting' || room.recovering)
        return;
    if (room.role === 'host' && room.clients.size) {
        commitRoomLiveSettings(patch);
        return;
    }
    const now = hostNow(), old = currentEvent(now), future = events.filter(e => e.at > now);
    const updateSettings = (previous) => {
        const next = clone(previous);
        if (hasOwn(patch, 'bpm'))
            next.bpm = state.settings.bpm;
        if (hasOwn(patch, 'accents') && previous.meter === state.settings.meter)
            next.accents = [...state.settings.accents];
        if (hasOwn(patch, 'note'))
            next.note = state.settings.note;
        return validSettings(next);
    };
    const settings = updateSettings(old.settings);
    const renderLead = engine.ctx?.state === 'running' ? Math.max(0, (engine.ctx.currentTime + AUDIO_CONFIG.editGuardSeconds - engine.audioTime(now)) * 1000) : 0;
    const pivot = now + renderLead;
    const anchor = old.playing ? pivot - (pivot - old.anchor) * old.settings.bpm / settings.bpm : now;
    const runAt = old.playing && now < old.runAt ? anchor + old.countIn * metrics(settings).barMs : old.runAt;
    const current = { ...old, rev: ++rev, at: now, anchor, runAt, settings, phaseId: hasOwn(patch, 'note') ? rev : (old.phaseId || old.rev) };
    const queued = future.map(ev => {
        const nextSettings = updateSettings(ev.settings);
        const nextAnchor = ev.at - (ev.at - ev.anchor) * ev.settings.bpm / nextSettings.bpm;
        return { ...ev, rev: ++rev, settings: nextSettings, anchor: nextAnchor, phaseId: hasOwn(patch, 'note') ? rev : ev.phaseId,
            runAt: ev.countIn ? nextAnchor + ev.countIn * metrics(nextSettings).barMs : ev.runAt };
    });
    publish([...events.filter(e => e.at <= now), current, ...queued]);
}
function commitRoomLiveSettings(patch) {
    const now = hostNow(), lead = hostLead();
    const slot = Math.max(100, Math.ceil(lead / 8)), at = Math.ceil((now + lead) / slot) * slot;
    const old = currentEvent(at);
    const update = previous => validSettings({ ...previous,
        ...(hasOwn(patch, 'bpm') ? { bpm: state.settings.bpm } : {}),
        ...(hasOwn(patch, 'note') ? { note: state.settings.note } : {}),
        ...(hasOwn(patch, 'accents') && previous.meter === state.settings.meter ? { accents: [...state.settings.accents] } : {}) });
    const settings = update(old.settings);
    const anchor = old.playing ? at - (at - old.anchor) * old.settings.bpm / settings.bpm : at;
    const next = { ...old, rev: ++rev, at, anchor, settings, syncEdit: true,
        runAt: old.playing && at < old.runAt ? anchor + old.countIn * metrics(settings).barMs : old.runAt,
        phaseId: hasOwn(patch, 'note') ? rev : (old.phaseId || old.rev) };
    const future = events.filter(e => e.at > at).map(ev => {
        const s = update(ev.settings), anchor = ev.at - (ev.at - ev.anchor) * ev.settings.bpm / s.bpm;
        return { ...ev, rev: ++rev, anchor, settings: s, phaseId: hasOwn(patch, 'note') ? rev : ev.phaseId,
            runAt: ev.countIn ? anchor + ev.countIn * metrics(s).barMs : ev.runAt };
    });
    publish([...events.filter(e => e.at < at), next, ...future]);
}
function commitSettings(songChange = false) {
    if (room.role === 'guest' || room.role === 'connecting' || room.recovering)
        return;
    const now = hostNow(), old = currentEvent(now), last = desiredEvent(), lead = room.role === 'host' ? hostLead() : localLead();
    let at = now + 12, playing = last.playing, anchor = at, countIn = 0, barBase = 0, runAt = at;
    if (playing) {
        if (!old.playing) {
            at = Math.max(last.at, now + lead);
            anchor = at;
            countIn = state.settings.countIn;
            runAt = at + metrics(state.settings).barMs * countIn;
        }
        else {
            const m = metrics(old.settings), boundaryMs = songChange ? m.barMs : 60000 / old.settings.bpm * m.beatQ;
            at = old.anchor + Math.ceil((now + lead - old.anchor) / boundaryMs) * boundaryMs;
            anchor = at;
            barBase = songChange ? 0 : Math.max(0, old.barBase + Math.floor((at - old.anchor) / m.barMs) - old.countIn);
            runAt = songChange ? at : old.runAt;
        }
    }
    const e = { rev: ++rev, at, anchor, playing, settings: clone(state.settings), title: titleNow(), countIn, barBase, runAt };
    publish([...events.filter(x => x.at < at), e]);
}
async function togglePlay() {
    if (room.role === 'guest') {
        if (guestAudioRecoveryRequired || !engine.isReady()) {
            await restoreGuestAudio();
            return;
        }
        if (state.mute) {
            try {
                await engine.ensure();
            }
            catch (e) {
                toast(e.message);
                return;
            }
            state.mute = false;
            engine.invalidate();
            engine.schedule();
        }
        else
            state.mute = true;
        engine.setVolume();
        renderAudio();
        renderControls();
        room.sendLocalStatus();
        return;
    }
    if (room.role === 'connecting')
        return;
    if (room.startPending) {
        room.cancelStart();
        renderControls();
        return;
    }
    clearTimeout(changeTimer);
    if (desiredEvent().playing) {
        stopTransport();
        return;
    }
    return startPlayback();
}
async function startPlayback({ fromMediaSession = false } = {}) {
    if (room.role === 'guest' || room.role === 'connecting' || (document.hidden && !fromMediaSession) || engine.gameOutputSuppressed)
        return;
    if (room.startPending)
        return;
    if (desiredEvent().playing) {
        if (!engine.isReady())
            try {
                await engine.ensure();
                engine.schedule();
            }
            catch (_) {
                toast(localText('needs'));
            }
        return;
    }
    clearTimeout(changeTimer);
    window.TempoliveBand?.cancelNativeSpeech?.();
    const generation = room.generation, token = ++room.startToken, role = room.role;
    room.startPending = true;
    renderControls();
    try {
        const audio = engine.ensure();
        if (role === 'host')
            audio.catch(() => { toast(localText('needs')); renderRecoveryControl(); });
        else
            await audio;
        if (token !== room.startToken || generation !== room.generation || room.role !== role)
            return;
        if (engine.gameOutputSuppressed)
            return;
        const at = hostNow() + (role === 'host' ? hostLead() : localLead());
        const e = { rev: ++rev, at, anchor: at, playing: true, settings: clone(state.settings), title: titleNow(), countIn: state.settings.countIn, barBase: 0, runAt: at + metrics(state.settings).barMs * state.settings.countIn };
        publish([...events.filter(x => x.at < at), e]);
    }
    catch (e) {
        if (token === room.startToken)
            toast(e.message);
    }
    finally {
        if (token === room.startToken) {
            room.startPending = false;
            renderControls();
        }
    }
}
async function restoreGuestAudio() { return recoverLocalPlayback(); }
function stopTransport() {
    room.cancelStart();
    window.TempoliveAudioContinuity?.cancel('stopped');
    clearTimeout(changeTimer);
    const now = hostNow(), at = now + (room.role === 'host' && room.clients.size ? hostLead() : 0);
    publish([...events.filter(x => x.at < at), { rev: ++rev, at, anchor: at, playing: false, settings: clone(state.settings), title: titleNow(), countIn: 0, barBase: 0, runAt: at }]);
    if (room.role !== 'host')
        engine.stopAll();
    clearScreenFlash();
    releaseWake();
}
function resetStopped(settings = state.settings) {
    window.TempoliveAudioContinuity?.cancel('reset');
    clearTimeout(changeTimer);
    engine.stopAll();
    clearScreenFlash();
    events = [{ rev: ++rev, at: 0, anchor: 0, playing: false, settings: clone(settings), title: titleNow(), countIn: 0, barBase: 0, runAt: 0 }];
    renderControls();
    releaseWake();
}
