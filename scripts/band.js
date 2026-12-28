'use strict';
(() => {
    'use strict';
    const C = Object.freeze({ version: 1, storageKey: 'tempolive.band.v1', ttl: 20000, receiptLife: 120000, maxHistory: 20, maxQueue: 4, minSendGap: 700, maxCustom: 12,
        instruments: ['鋼琴', '鍵盤', '木吉他', '電吉他', '貝斯', '鼓', '主領', '歌唱', '音控'],
        phrases: [{ id: 'fast', label: '太快', say: '慢一點', hint: '請慢一點' }, { id: 'slow', label: '太慢', say: '快一點', hint: '請快一點' }, { id: 'more', label: '多一點', say: '多一點', hint: '' }, { id: 'less', label: '少一點', say: '少一點', hint: '' }, { id: 'monitor-up', label: '監聽大', say: '監聽大一點', hint: '監聽大一點' }, { id: 'monitor-down', label: '監聽小', say: '監聽小一點', hint: '監聽小一點' }, { id: 'help', label: '要幫忙', say: '需要幫忙', hint: '' }] });
    const $b = id => document.getElementById(id), now = () => hostNow(), uid = () => id();
    const text = (v, n = 40) => String(v ?? '').normalize('NFKC').replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, '').trim().slice(0, n);
    const isId = v => typeof v === 'string' && /^[-a-zA-Z0-9]{1,80}$/.test(v);
    const MANDARIN_RATE = Object.freeze({ normal: 1.2, min: .9, max: 1.5, step: .05 });
    function mandarinVoice(voice) {
        const lang = String(voice?.lang || '').replace(/_/g, '-');
        return /^(?:zh|cmn)(?:-|$)/i.test(lang) && !/(?:^|-)(?:HK|MO|yue)(?:-|$)/i.test(lang) &&
            !/(?:cantonese|yue|espeak|festival|flite)/i.test(String(voice?.name || ''));
    }
    function pickMandarinVoice(voices, uri = '') {
        const usable = voices.filter(mandarinVoice), chosen = usable.find(v => v.voiceURI === uri);
        if (chosen)
            return chosen;
        const rank = v => { const lang = String(v.lang).replace(/_/g, '-'); return (/(?:^|-)TW(?:-|$)/i.test(lang) ? 100 : /Hant/i.test(lang) ? 70 : /^(?:zh|cmn)-(?:CN|Hans)/i.test(lang) ? 40 : 20) + (v.localService ? 8 : 0) + (/enhanced|premium|natural|\u589e\u5f37|\u512a\u8cea/i.test(v.name) ? 4 : 0); };
        return [...usable].sort((a, b) => rank(b) - rank(a))[0] || null;
    }
    const LIVE_SESSION_KEY = 'tempolive.band.live.v1';
    const prefs = { autoSpeakVersion: 2, zhVoiceRate: 1.2, instrument: '', customInstruments: [], customPhrases: [], autoSpeak: false, volume: 100, voiceURI: '', voiceEnURI: '' };
    try {
        const s = JSON.parse(localStorage.getItem(C.storageKey) || 'null');
        if (s) {
            prefs.instrument = text(s.instrument, 16);
            prefs.customInstruments = Array.isArray(s.customInstruments) ? [...new Set(s.customInstruments.map(x => text(x, 16)).filter(x => x && !C.instruments.includes(x)))].slice(0, 12) : [];
            prefs.customPhrases = Array.isArray(s.customPhrases) ? [...new Set(s.customPhrases.map(x => text(x)).filter(Boolean))].slice(0, 12) : [];
            prefs.autoSpeak = s.autoSpeakVersion === 2 ? s.autoSpeak === true : false;
            prefs.volume = Number.isFinite(s.volume) ? Math.min(100, Math.max(0, s.volume)) : 100;
            prefs.zhVoiceRate = Number.isFinite(s.zhVoiceRate) && s.zhVoiceRate >= .9 && s.zhVoiceRate <= 1.5 ? s.zhVoiceRate : 1.2;
            prefs.voiceURI = text(s.voiceURI, 240);
            prefs.voiceEnURI = text(s.voiceEnURI, 240);
            ;
        }
    }
    catch (e) { }
    let storageError = false;
    function save() { try {
        prefs.autoSpeakVersion = 2;
        localStorage.setItem(C.storageKey, JSON.stringify(prefs));
    }
    catch (e) {
        storageError = true;
    } }
    let liveEnabled = false;
    let pendingHostLive = false;
    function saveLiveSession(sid = room.session) {
        try {
            if (sid && liveEnabled)
                sessionStorage.setItem(LIVE_SESSION_KEY, JSON.stringify({ session: sid, enabled: true }));
            else
                sessionStorage.removeItem(LIVE_SESSION_KEY);
        }
        catch (_) { }
    }
    function loadLiveSession(sid) {
        try {
            const s = JSON.parse(sessionStorage.getItem(LIVE_SESSION_KEY) || 'null');
            return !!(s && sid && s.session === sid && s.enabled === true);
        }
        catch (_) {
            return false;
        }
    }
    const statusText = { pending: '等待送達', accepted: '主持人已接收', received: '已送達', queued: '已送達，等待播報', speaking: '正在播報', played: '裝置已完成播報', confirmed: '對方已確認', blocked: '已送達，語音未啟用', muted: '已送達，語音音量為零', disabled: '已送達，自動播報關閉', failed: '已送達，播報失敗', expired: '已送達，已逾播報時限', busy: '已送達，語音佇列已滿', unsupported: '對方需更新版本', offline: '對方離線／尚未確認送達', noack: '逾時未確認送達', interrupted: '裝置無法同時播放語音', rejected: '未送出' };
    let route = '', lastRender = '', targetSig = '', historySig = '', phraseSig = '', instrumentSig = '', lastStatusAt = 0, toastTimer;
    let selectedTarget = '', selectedPhrase = '', selectedInstrument = prefs.instrument, sendLock = 0, activeAlert = null, alertShownAt = 0, alertHideTimer = 0;
    let composerStep = 'targets', sending = false, focusEpoch = 0, customComposing = false, lastCompositionEnd = -Infinity;
    let session = '', inbox = [], outbox = [], ledger = new Map(), seen = new Map(), rate = new Map(), requests = new Map(), recipientIds = [];
    const currentId = () => room.peer?.id || '';
    const online = () => ['host', 'guest'].includes(room.role) && !room.recovering && !room.connecting && room.signalOnline && (room.role === 'host' || (room.connection?.open && room.synced));
    const allInstruments = () => [...C.instruments, ...prefs.customInstruments.filter(x => !C.instruments.includes(x))];
    const shortRole = name => name === '鼓' ? '鼓手' : name;
    const getPeople = () => Array.isArray(room.roster) ? room.roster.filter(p => isId(p.id)) : [];
    const self = () => getPeople().find(p => p.id === currentId()) || { id: currentId(), name: room.name || prefs.instrument, instrument: room.name || prefs.instrument };
    function messagePhrase(m, language = I18N.lang) { const preset = C.phrases.find(p => p.id === m.phraseId); return preset ? I18N.t(preset.say, language) : m.text; }
    function speakLabel(label, language, instrument) { if (language === 'zh-Hant')
        return shortRole(label); const name = I18N.person({ name: label, instrument }, language); return name.replace(/^Drums(?= |$)/, 'Drummer'); }
    function voiceLanguage(language = I18N.lang) { return language === 'en' ? 'en-US' : 'zh-TW'; }
    function voiceMatches(voice, language = I18N.lang) { return language === 'en' ? nativeVoiceAllowed(voice, language) : mandarinVoice(voice); }
    const safeMessage = m => m && isId(m.id) && isId(m.senderId) && typeof m.senderLabel === 'string' && typeof m.targetLabel === 'string' && typeof m.text === 'string' && m.text.length <= 40 && Array.isArray(m.targetIds) && m.targetIds.length <= CONFIG.maxPeople && m.targetIds.every(isId) && Number.isFinite(m.createdAt) && Number.isFinite(m.expiresAt) && m.expiresAt - m.createdAt <= C.ttl + 100;
    function notify(message) { if ($b('bandDialog').open) {
        I18N.set($b('bandInlineNotice'), message);
        $b('bandInlineNotice').hidden = false;
        clearTimeout(toastTimer);
        toastTimer = setTimeout(() => $b('bandInlineNotice').hidden = true, 5000);
    }
    else
        toast(message); }
    function spoken(m) {
        if (I18N.lang === 'en')
            return nativeSpoken(m, I18N.lang);
        if (I18N.lang !== 'en') {
            const end = /[.!?。！？]$/.test(m.text) ? '' : '。';
            return shortRole(m.senderLabel) + '說：' + m.targetLabel + '，' + m.text + end;
        }
        const target = ['所有人', '全部人'].includes(m.targetLabel) ? 'Everyone' : I18N.person({ name: m.targetLabel, instrument: m.targetInstrument });
        return speakLabel(m.senderLabel, 'en', m.senderInstrument) + ' says: ' + target + ', ' + (messagePhrase(m, 'en').startsWith('I ') ? messagePhrase(m, 'en') : messagePhrase(m, 'en').replace(/^./, c => c.toLowerCase())) + '.';
    }
    function localMessage(m) { return { id: m.id, senderId: m.senderId, senderLabel: text(m.senderLabel, 24), targetLabel: text(m.targetLabel, 24), text: text(m.text), targetIds: [...m.targetIds], createdAt: m.createdAt, expiresAt: m.expiresAt, phraseId: C.phrases.some(p => p.id === m.phraseId) ? m.phraseId : 'custom', senderInstrument: text(m.senderInstrument || '', 16), targetInstrument: text(m.targetInstrument || '', 16) }; }
    function sendToHost(type, more) { if (room.role === 'guest' && room.connection?.open && !room.recovering)
        room.send(room.connection, room.packet(type, more)); }
    function deliver(id, type, data) { if (id === currentId()) {
        receivePacket({ type, ...data });
        return;
    } const entry = room.clients.get(id); if (entry?.hello && entry.conn.open)
        room.send(entry.conn, room.packet(type, data)); }
    function announceStatus() { const t = performance.now(); if (t - lastStatusAt < 150)
        return; lastStatusAt = t; if (room.role === 'guest')
        room.sendLocalStatus();
    else if (room.role === 'host')
        room.updateRoster(); }
    const LIVE_VOICE_REVISION = '2.5.0-english-native';
    const NATIVE_RATE = 1;
    function nativeVoiceAllowed(v, language) {
        const tag = String(v?.lang || '').replace(/_/g, '-');
        if (!new RegExp('^' + language + '(?:-|$)', 'i').test(tag))
            return false;
        return !/(?:espeak|festival|flite|formant|\b(?:albert|bad news|bahh|bells|boing|bubbles|cellos|deranged|good news|hysterical|jester|organ|trinoids|whisper|zarvox|wobble)\b)/i.test(String(v.name || '') + ' ' + String(v.voiceURI || ''));
    }
    function pickNativeVoice(voices, language, uri = '') {
        const available = voices.filter(v => nativeVoiceAllowed(v, language));
        const chosen = available.find(v => v.voiceURI === uri);
        if (chosen)
            return chosen;
        const locale = 'en-us';
        const score = v => {
            const name = String(v.name || '') + ' ' + String(v.voiceURI || '');
            return (v.localService ? 100 : 0) + (/premium|enhanced|natural|neural/i.test(name) ? 50 : 0) +
                (String(v.lang).replace(/_/g, '-').toLowerCase() === locale ? 30 : 0) +
                (v.default ? 5 : 0) + (/\b(?:Samantha|Anna)\b/i.test(name) ? 2 : 0);
        };
        return [...available].sort((a, b) => score(b) - score(a))[0] || null;
    }
    const NATIVE_TEST = Object.freeze({ en: 'Voice alerts are on. Please follow the beat.' });
    const NATIVE_PHRASES = Object.freeze({
        en: Object.freeze({ fast: 'please slow down', slow: 'please speed up', more: 'a little more, please', less: 'a little less, please', 'monitor-up': 'please turn up the monitor', 'monitor-down': 'please turn down the monitor', help: 'I need help' })
    });
    const NATIVE_ROLES = Object.freeze({
        en: ['pianist', 'keyboard player', 'acoustic guitarist', 'electric guitarist', 'bass player', 'drummer', 'worship leader', 'vocalist', 'sound engineer']
    });
    function nativeRole(label, explicit, language, from = false) {
        const raw = String(label || '').trim(), suffix = raw.match(/\s+(\d+)$/)?.[1] || '';
        let index = -1;
        for (const candidate of [explicit, label]) {
            const clean = String(candidate || '').trim().replace(/\s*\d+$/, '').replace(/\u624b$/, '');
            index = C.instruments.findIndex(x => x === clean || x === candidate);
            if (index >= 0)
                break;
        }
        if (index >= 0) {
            const role = (NATIVE_ROLES[language])[index] + (suffix ? ' ' + suffix : '');
            return language === 'en' && from ? 'the ' + role : role;
        }
        const guest = raw.match(/^(?:\u8a2a\u5ba2|guest|gast)\s*(\d*)$/i);
        const person = guest ? ('guest') + (guest[1] ? ' ' + guest[1] : '') : (I18N.person({ name: raw, instrument: explicit }, language) || ('band member'));
        return person;
    }
    function nativeSpoken(m, language) {
        const preset = C.phrases.find(p => p.id === m.phraseId) || C.phrases.find(p => p.say === m.text);
        const phrase = preset ? NATIVE_PHRASES[language][preset.id] : String(m.text || '').trim();
        const all = ['\u6240\u6709\u4eba', '\u5168\u90e8\u4eba'].includes(m.targetLabel);
        const target = all ? ('Everyone') : nativeRole(m.targetLabel, m.targetInstrument, language);
        const sender = nativeRole(m.senderLabel, m.senderInstrument, language, true);
        const targetText = target.replace(/^./, c => c.toLocaleUpperCase(language));
        const ending = /[.!?\u3002\uff01\uff1f]$/.test(phrase) ? '' : '.';
        return ('Message from ') + sender + '. ' + targetText + ', ' + phrase + ending;
    }
    const NATIVE_ERRORS = Object.freeze({
        en: { unavailable: 'This browser does not provide system speech. Your text messages are still available.', missing: 'No usable English voice is available. Select or install an English system voice, then tap Enable / Test.', empty: 'The voice message is empty.', start: 'Speech did not start. Tap Enable / Test and check the selected English voice.', blocked: 'Tap Enable / Test to allow speech playback.', failed: 'English speech failed. Try another English voice. Your text message remains available.', timeout: 'Speech timed out. Please test the selected voice again.', conflict: 'System speech conflicted with the local metronome. Only this voice alert was stopped; your text message remains visible.' }
    });
    class Speaker {
        constructor() { this.armed = false; this.problem = ''; this.voices = []; this.queue = []; this.active = null; this.counter = 0; this.refresh(); if (window.speechSynthesis?.addEventListener)
            window.speechSynthesis.addEventListener('voiceschanged', () => this.refresh()); }
        refresh() { try {
            this.voices = window.speechSynthesis?.getVoices() || [];
        }
        catch (e) {
            this.voices = [];
        } renderVoices(); }
        available(language = I18N.lang) { return !!(window.speechSynthesis && window.SpeechSynthesisUtterance); }
        voice(language = I18N.lang) { if (language === 'zh-Hant')
            return pickMandarinVoice(this.voices, prefs.voiceURI); return pickNativeVoice(this.voices, language, prefs.voiceEnURI); }
        status() { if (!this.available())
            return '不支援語音'; if (!prefs.autoSpeak)
            return '僅顯示文字'; if (!prefs.volume)
            return '語音靜音'; if (this.problem)
            return '需要重新試聽'; return this.armed ? '語音已啟用' : '待啟用語音'; }
        arm() {
            if (this.active)
                return;
            this.refresh();
            this.problem = '';
            const language = I18N.lang;
            if (language === 'zh-Hant') {
                engine.ensure().catch(() => renderRecoveryControl());
                this.enqueue({ test: true, text: '\u8a9e\u97f3\u63d0\u9192\u5df2\u555f\u7528\u3002\u8acb\u8ddf\u4e0a\u76ee\u524d\u7bc0\u62cd\u3002', language, speechRate: prefs.zhVoiceRate, expiresAt: now() + C.ttl }, true);
                return;
            }
            engine.ensure().catch(() => renderRecoveryControl());
            this.enqueue({ test: true, text: NATIVE_TEST[language], language, expiresAt: now() + C.ttl }, true);
        }
        enqueue(item, manual = false) {
            if (!this.available(item.language || I18N.lang)) {
                this.reject(item, 'failed', '此瀏覽器不支援語音合成，仍可接收文字。');
                return;
            }
            if (prefs.volume === 0) {
                this.reject(item, 'muted', '語音音量目前為零。');
                return;
            }
            if (!manual && !prefs.autoSpeak) {
                this.reject(item, 'disabled');
                return;
            }
            if (!manual && !this.armed) {
                this.reject(item, 'blocked');
                return;
            }
            if (!manual && now() > item.expiresAt) {
                this.reject(item, 'expired');
                return;
            }
            if (this.queue.length >= C.maxQueue) {
                this.reject(item, 'busy');
                return;
            }
            this.queue.push({ ...item, manual, language: item.language || I18N.lang, speechRate: item.speechRate ?? prefs.zhVoiceRate });
            if (item.id)
                receipt(item.id, 'queued');
            this.pump();
        }
        reject(item, state, message = '') { if (item.id)
            receipt(item.id, state); if (item.test || message) {
            this.problem = message || '語音無法播放';
            notify(this.problem);
        } renderVoiceState(); announceStatus(); }
        pumpMandarin(item) {
            const synth = window.speechSynthesis;
            if (!synth || !window.SpeechSynthesisUtterance) {
                this.reject(item, 'failed', '此瀏覽器不支援系統語音，仍可接收並閱讀完整文字訊息。');
                setTimeout(() => this.pump(), 70);
                return;
            }
            this.refresh();
            const voice = this.voice('zh-Hant'), message = String(item.text || '').trim();
            if (!message || (this.voices.length && !voice)) {
                this.reject(item, 'failed', '\u88dd\u7f6e\u672a\u63d0\u4f9b\u53ef\u7528\u7684\u570b\u8a9e\u8072\u97f3\uff0c\u8acb\u5b89\u88dd\u6216\u9078\u64c7\u570b\u8a9e\u5f8c\u518d\u8a66\u807d\u3002');
                setTimeout(() => this.pump(), 70);
                return;
            }
            const utter = new SpeechSynthesisUtterance(message);
            utter.lang = voice?.lang || 'zh-TW';
            if (voice)
                utter.voice = voice;
            utter.rate = Math.min(MANDARIN_RATE.max, Math.max(MANDARIN_RATE.min, Number(item.speechRate) || MANDARIN_RATE.normal));
            utter.pitch = 1;
            utter.volume = prefs.volume / 100;
            const context = engine.ctx, job = { item, utter, mandarin: true, safe: false, started: false, done: false, timer: null, guardTimer: null, listener: null, context, finish: null };
            this.active = job;
            this.lastMandarin = { text: message, rate: utter.rate, language: utter.lang, voice: voice?.name || 'system-default', result: 'requested' };
            const finish = (status, reason = '') => {
                if (job.done || this.active !== job)
                    return;
                job.done = true;
                clearTimeout(job.timer);
                clearTimeout(job.guardTimer);
                context?.removeEventListener?.('statechange', job.listener);
                this.active = null;
                this.lastMandarin = { ...this.lastMandarin, result: status };
                if (status === 'played') {
                    this.armed = true;
                    this.problem = '';
                }
                else if (['failed', 'interrupted', 'blocked'].includes(status)) {
                    this.armed = false;
                    if (reason)
                        this.problem = reason;
                }
                if (['failed', 'interrupted'].includes(status)) {
                    const blocked = this.queue.filter(next => next.language === 'zh-Hant');
                    this.queue = this.queue.filter(next => next.language !== 'zh-Hant');
                    for (const next of blocked)
                        if (next.id)
                            receipt(next.id, 'blocked');
                }
                if (item.id)
                    receipt(item.id, status);
                if (item.test && reason)
                    notify(reason);
                renderVoiceState();
                announceStatus();
                setTimeout(() => this.pump(), 70);
            };
            job.finish = finish;
            function stopNative() { try {
                synth.cancel();
            }
            catch (_) { } }
            const guard = () => {
                if (job.done)
                    return;
                const wants = desiredEvent().playing && !state.mute && state.volume > 0 && !engine.gameOutputSuppressed;
                if (!wants || !context || context.state === 'running') {
                    clearTimeout(job.guardTimer);
                    job.guardTimer = null;
                    return;
                }
                if (job.guardTimer)
                    return;
                job.guardTimer = setTimeout(() => {
                    job.guardTimer = null;
                    if (job.done || context.state === 'running' || !desiredEvent().playing || state.mute)
                        return;
                    finish('interrupted', '\u7cfb\u7d71\u8a9e\u97f3\u8207\u672c\u6a5f\u7bc0\u62cd\u767c\u751f\u97f3\u8a0a\u885d\u7a81\uff0c\u5df2\u505c\u6b62\u672c\u6b21\u8a9e\u97f3\u4e26\u4fdd\u7559\u6587\u5b57\u3002\u5176\u4ed6\u5718\u54e1\u4e0d\u53d7\u5f71\u97ff\u3002');
                    stopNative();
                    window.TempoliveAudioContinuity?.check('speech-focus-released');
                }, 300);
            };
            job.listener = guard;
            context?.addEventListener?.('statechange', guard);
            utter.onstart = () => {
                if (job.done)
                    return;
                job.started = true;
                this.armed = true;
                this.problem = '';
                clearTimeout(job.timer);
                this.lastMandarin = { ...this.lastMandarin, result: 'speaking' };
                if (item.id)
                    receipt(item.id, 'speaking');
                renderVoiceState();
                announceStatus();
                guard();
                job.timer = setTimeout(() => { finish('failed', '\u7cfb\u7d71\u8a9e\u97f3\u64ad\u653e\u903e\u6642\uff0c\u8acb\u91cd\u65b0\u8a66\u807d\u3002'); stopNative(); }, Math.min(45000, Math.max(12000, message.length * 450 / utter.rate)));
            };
            utter.onend = () => finish(job.started ? 'played' : 'failed', job.started ? '' : '\u7cfb\u7d71\u672a\u78ba\u8a8d\u958b\u59cb\u64ad\u5831\uff0c\u8acb\u91cd\u65b0\u8a66\u807d\u3002');
            utter.onerror = e => finish('failed', e.error === 'not-allowed' ? '\u8acb\u5148\u6309\u300c\u555f\u7528\uff0f\u8a66\u807d\u300d\uff0c\u5141\u8a31\u7cfb\u7d71\u8a9e\u97f3\u64ad\u653e\u3002' : '\u7cfb\u7d71\u570b\u8a9e\u64ad\u5831\u5931\u6557\uff0c\u8acb\u9078\u64c7\u5176\u4ed6\u570b\u8a9e\u8072\u97f3\u5f8c\u518d\u8a66\u807d\u3002');
            job.timer = setTimeout(() => { finish('failed', '\u7cfb\u7d71\u8a9e\u97f3\u5c1a\u672a\u958b\u59cb\uff0c\u8acb\u91cd\u65b0\u555f\u7528\u6216\u9078\u64c7\u570b\u8a9e\u8072\u97f3\u3002'); stopNative(); }, 6500);
            try {
                if (synth.paused)
                    synth.resume();
                synth.speak(utter);
            }
            catch (_) {
                finish('failed', '\u7121\u6cd5\u555f\u7528\u7cfb\u7d71\u570b\u8a9e\uff0c\u4ecd\u53ef\u95b1\u8b80\u6587\u5b57\u8a0a\u606f\u3002');
            }
        }
        pumpNative(item) {
            const language = item.language, words = NATIVE_ERRORS[language], synth = window.speechSynthesis;
            const reject = reason => { this.armed = false; this.reject(item, 'failed', reason); setTimeout(() => this.pump(), 70); };
            if (!synth || !window.SpeechSynthesisUtterance) {
                reject(words.unavailable);
                return;
            }
            this.refresh();
            const voice = this.voice(language), message = String(item.text || '').trim();
            if (!message) {
                reject(words.empty);
                return;
            }
            if (this.voices.length && !voice) {
                reject(words.missing);
                return;
            }
            const utter = new SpeechSynthesisUtterance(message);
            utter.lang = voice?.lang || voiceLanguage(language);
            if (voice)
                utter.voice = voice;
            utter.rate = NATIVE_RATE;
            utter.pitch = 1;
            utter.volume = prefs.volume / 100;
            const context = engine.ctx, job = { item, utter, native: true, safe: false, started: false, done: false, timer: null, guardTimer: null, listener: null, context, finish: null };
            this.active = job;
            this.lastNative = { revision: LIVE_VOICE_REVISION, text: message, language, locale: utter.lang, voice: voice?.name || 'system-default', voiceURI: voice?.voiceURI || '', local: voice?.localService ?? null, rate: utter.rate, pitch: utter.pitch, result: 'requested' };
            const finish = (status, reason = '') => {
                if (job.done || this.active !== job)
                    return;
                job.done = true;
                clearTimeout(job.timer);
                clearTimeout(job.guardTimer);
                context?.removeEventListener?.('statechange', job.listener);
                this.active = null;
                this.lastNative = { ...this.lastNative, result: status };
                if (status === 'played') {
                    this.armed = true;
                    this.problem = '';
                }
                else if (['failed', 'interrupted', 'blocked'].includes(status)) {
                    this.armed = false;
                    if (reason)
                        this.problem = reason;
                }
                if (['failed', 'interrupted'].includes(status)) {
                    const blocked = this.queue.filter(next => next.language === language);
                    this.queue = this.queue.filter(next => next.language !== language);
                    for (const next of blocked)
                        if (next.id)
                            receipt(next.id, 'blocked');
                }
                if (item.id)
                    receipt(item.id, status);
                if (item.test && reason)
                    notify(reason);
                renderVoiceState();
                announceStatus();
                setTimeout(() => this.pump(), 70);
            };
            job.finish = finish;
            const stopNative = () => { try {
                synth.cancel();
            }
            catch (_) { } };
            const guard = () => {
                if (job.done)
                    return;
                const wants = desiredEvent().playing && !state.mute && state.volume > 0 && !engine.gameOutputSuppressed;
                if (!wants || !context || context.state === 'running') {
                    clearTimeout(job.guardTimer);
                    job.guardTimer = null;
                    return;
                }
                if (job.guardTimer)
                    return;
                job.guardTimer = setTimeout(() => {
                    job.guardTimer = null;
                    if (job.done || context.state === 'running' || !desiredEvent().playing || state.mute)
                        return;
                    finish('interrupted', words.conflict);
                    stopNative();
                    window.TempoliveAudioContinuity?.check('speech-focus-released');
                }, 300);
            };
            job.listener = guard;
            context?.addEventListener?.('statechange', guard);
            utter.onstart = () => {
                if (job.done)
                    return;
                job.started = true;
                this.armed = true;
                this.problem = '';
                clearTimeout(job.timer);
                this.lastNative = { ...this.lastNative, result: 'speaking' };
                if (item.id)
                    receipt(item.id, 'speaking');
                renderVoiceState();
                announceStatus();
                guard();
                job.timer = setTimeout(() => { finish('failed', words.timeout); stopNative(); }, Math.min(45000, Math.max(12000, message.length * 200)));
            };
            utter.onend = () => finish(job.started ? 'played' : 'failed', job.started ? '' : words.start);
            utter.onerror = e => finish('failed', e.error === 'not-allowed' ? words.blocked : words.failed);
            job.timer = setTimeout(() => { finish('failed', words.start); stopNative(); }, 8000);
            try {
                if (synth.paused)
                    synth.resume();
                synth.speak(utter);
            }
            catch (_) {
                finish('failed', words.failed);
            }
        }
        pump() {
            if (this.active || !this.queue.length)
                return;
            const item = this.queue.shift();
            if (!item.test && !item.manual && now() > item.expiresAt) {
                this.reject(item, 'expired');
                this.pump();
                return;
            }
            if (item.language === 'zh-Hant') {
                this.pumpMandarin(item);
                return;
            }
            if (item.language === 'en') {
                this.pumpNative(item);
                return;
            }
            this.reject(item, 'failed');
            setTimeout(() => this.pump(), 70);
        }
        cancel(reason = 'blocked') {
            const jobs = this.queue.splice(0);
            jobs.forEach(item => { if (item.id)
                receipt(item.id, reason); });
            if (this.active) {
                const active = this.active;
                active.finish(reason);
                if (active.safe) {
                    for (const source of active.sources)
                        try {
                            source.stop();
                        }
                        catch (_) { }
                }
                else
                    try {
                        window.speechSynthesis.cancel();
                    }
                    catch (_) { }
            }
        }
    }
    let speaker;
    speaker = new Speaker();
    function renderVoices() {
        if (typeof speaker === 'undefined')
            return;
        const select = $b('bandVoiceSelect'), previous = I18N.lang === 'en' ? prefs.voiceEnURI : prefs.voiceURI, voices = speaker.voices.filter(v => voiceMatches(v));
        select.replaceChildren(I18N.option(I18N.lang === 'en' ? 'Automatic English voice' : '自動選擇中文聲音', ''));
        for (const v of voices)
            select.append(I18N.option(() => v.name + ' · ' + v.lang + I18N.t(v.localService ? '（本機）' : '（可能需網路）'), v.voiceURI));
        select.value = voices.some(v => v.voiceURI === previous) ? previous : '';
        if (I18N.lang === 'en') {
            renderVoiceState();
            return;
        }
        const hint = speaker.available() ? (voices.length ? '中文語音使用系統輸出；不會跟隨網頁另外指定的音效卡。請先試聽確認。' : '裝置尚未列出中文語音；可先試聽，必要時安裝系統中文語音。') : '此瀏覽器不支援語音，仍可顯示收到的文字。';
        I18N.set($b('bandVoiceHint'), hint + ' 不使用麥克風。雲端語音可能由裝置服務處理文字；本機語音優先。');
    }
    function renderVoiceState() {
        I18N.set($b('bandVoiceStatus'), speaker.status() + (speaker.problem ? ' · ' + speaker.problem : ''));
        I18N.set($b('roomVoiceStatus'), speaker.status() + (speaker.problem ? ' ' + speaker.problem : ''));
        $b('roomVoiceStatus').hidden = !speaker.problem;
        $b('bandAutoSpeak').checked = prefs.autoSpeak;
        $b('roomAutoSpeak').checked = prefs.autoSpeak;
        $b('bandVoiceVolume').value = prefs.volume;
        I18N.set($b('bandVoiceVolumeValue'), prefs.volume + '%');
        $b('bandMandarinRateRow').hidden = I18N.lang !== 'zh-Hant';
        $b('bandMandarinRate').value = String(prefs.zhVoiceRate);
        $b('bandMandarinRateValue').textContent = prefs.zhVoiceRate.toFixed(2).replace(/0$/, '') + '\u00d7';
        I18N.bind($b('bandVoiceHint'), () => {
            if (I18N.lang === 'en') {
                const voice = speaker.voice('en');
                return 'English is spoken as a complete message at normal speed. Voice: ' + (voice ? voice.name + ' / ' + voice.lang : 'system default en-US') + '. Old recordings are disabled. Uses system audio output; a non-local voice may send text to the device speech service. Test with your actual headphones.';
            }
            const voice = speaker.voice('zh-Hant');
            return '\u4e2d\u6587\u6539\u7528\u88dd\u7f6e\u570b\u8a9e\u6574\u53e5\u64ad\u5831\uff0c\u512a\u5148\u53f0\u7063\u570b\u8a9e\uff0c\u4e0d\u4f7f\u7528\u820a\u4e2d\u6587\u97f3\u6a94\u3002' +
                '\u76ee\u524d\uff1a' + (voice ? voice.name + ' / ' + voice.lang : '\u7cfb\u7d71\u9810\u8a2d zh-TW') + '\u3002\u8a9e\u97f3\u8d70\u7cfb\u7d71\u8f38\u51fa\uff1b\u5075\u6e2c\u5230\u8207\u7bc0\u62cd\u885d\u7a81\u6642\u505c\u6b62\u672c\u6b21\u8a9e\u97f3\u4e26\u4fdd\u7559\u6587\u5b57\u3002\u975e\u672c\u6a5f\u8072\u97f3\u53ef\u80fd\u7531\u88dd\u7f6e\u670d\u52d9\u8655\u7406\u6587\u5b57\u3002';
        });
        if (activeAlert)
            paintAlert(activeAlert);
    }
    function decorateRoster(base, owner) {
        const source = [{ id: owner.peer?.id || '', instrument: owner.name, name: owner.name, role: 'host', audio: owner.localAudioStatus(), bandVersion: 1, voiceState: speaker.status() }, ...[...owner.clients.values()].filter(e => e.hello).map(e => ({ id: e.conn.peer, instrument: e.name, name: e.name, role: 'guest', audio: e.audio, bandVersion: e.bandVersion || 0, voiceState: e.bandVoice || '待啟用語音' }))];
        const counts = new Map(), position = new Map();
        for (const p of source)
            counts.set(p.instrument, (counts.get(p.instrument) || 0) + 1);
        for (const p of source) {
            const n = (position.get(p.instrument) || 0) + 1;
            position.set(p.instrument, n);
            if (counts.get(p.instrument) > 1)
                p.name = p.instrument + ' ' + n;
        }
        return source;
    }
    function hostSubmit(senderId, request) {
        if (room.role !== 'host' || room.recovering)
            return;
        const people = room.makeRoster(), sender = people.find(p => p.id === senderId), mid = request?.id;
        if (!sender || !isId(mid))
            return;
        const key = senderId + ':' + mid;
        const existing = ledger.get(key);
        if (existing) {
            statusToSender(existing);
            return;
        }
        const decline = reason => deliver(senderId, 'band-reject', { id: mid, reason });
        if ([...ledger.values()].some(r => r.data.id === mid && r.senderId !== senderId)) {
            decline('訊息識別碼重複，請重新傳送。');
            return;
        }
        if (!Number.isFinite(request.createdAt) || Math.abs(now() - request.createdAt) > C.ttl || now() - request.createdAt < -5000) {
            decline('訊息已過時，請重新傳送。');
            return;
        }
        if (now() - (rate.get(senderId) || 0) < C.minSendGap) {
            decline('傳送太密集，請稍等一下。');
            return;
        }
        const preset = C.phrases.find(p => p.id === request.phrase), message = preset?.say || (request.phrase === 'custom' ? text(request.text) : '');
        if (!message) {
            decline('請先選擇或輸入訊息。');
            return;
        }
        let targets = request.target === 'all' ? people.filter(p => p.id !== senderId) : people.filter(p => p.id === request.target && p.id !== senderId);
        if (!targets.length) {
            decline('對方已離開，或尚無其他團員。');
            return;
        }
        rate.set(senderId, now());
        const data = { id: mid, senderId, senderLabel: text(sender.name, 24), targetLabel: request.target === 'all' ? '所有人' : text(targets[0].name, 24), targetIds: targets.map(p => p.id), text: message, phraseId: preset?.id || 'custom', senderInstrument: text(sender.instrument || sender.name, 16), targetInstrument: request.target === 'all' ? '' : text(targets[0].instrument || targets[0].name, 16), createdAt: now(), expiresAt: now() + C.ttl };
        const record = { data, senderId, createdAt: now(), lastAttempt: now(), attempts: 1, targets: targets.map(p => ({ id: p.id, name: p.name, state: p.bandVersion >= 1 ? 'pending' : 'unsupported' })) };
        ledger.set(key, record);
        statusToSender(record);
        if (request.target === 'all' && record.targets.some(t => t.state !== 'unsupported'))
            room.broadcast(room.packet('band-delivery', { message: data }));
        else
            for (const target of record.targets)
                if (target.state !== 'unsupported')
                    deliver(target.id, 'band-delivery', { message: data });
    }
    function statusToSender(record) { deliver(record.senderId, 'band-status', { id: record.data.id, message: record.data, targets: record.targets.map(x => ({ ...x })) }); }
    function hostReceipt(recipientId, packet) {
        if (room.role !== 'host' || !isId(packet?.id) || !isId(packet.senderId) || !Object.hasOwn(statusText, packet.status))
            return;
        if (!['received', 'queued', 'speaking', 'played', 'confirmed', 'blocked', 'muted', 'disabled', 'failed', 'expired', 'busy', 'interrupted'].includes(packet.status))
            return;
        const record = ledger.get(packet.senderId + ':' + packet.id);
        if (!record || now() - record.createdAt > C.receiptLife)
            return;
        const target = record.targets.find(t => t.id === recipientId);
        if (!target)
            return;
        if (target.state === 'confirmed')
            return;
        if (packet.status === 'received' && !['pending', 'noack', 'offline'].includes(target.state))
            return;
        target.state = packet.status;
    }
    function acknowledgeArrival(item) {
        const packet = { id: item.id, senderId: item.senderId, status: 'received' };
        if (room.role === 'host')
            hostReceipt(currentId(), packet);
        else
            sendToHost('band-receipt', packet);
    }
    function receipt(messageId, status) {
        const item = inbox.find(m => m.id === messageId);
        if (!item)
            return;
        item.status = status;
        if (status === 'received')
            acknowledgeArrival(item);
        if (activeAlert?.id === item.id)
            paintAlert(item);
    }
    function receivePacket(packet) {
        if (packet.type === 'band-delivery') {
            const m = packet.message;
            if (!safeMessage(m) || !m.targetIds.includes(currentId()) || m.senderId === currentId())
                return;
            const key = m.senderId + ':' + m.id;
            if (seen.has(key)) {
                const old = inbox.find(x => x.senderId === m.senderId && x.id === m.id);
                if (old)
                    acknowledgeArrival(old);
                return;
            }
            if (Math.abs(now() - m.createdAt) > C.receiptLife || m.createdAt > now() + 5000)
                return;
            seen.set(key, now());
            const item = { ...localMessage(m), status: 'received', confirmed: false, kind: 'received' };
            inbox.unshift(item);
            inbox = inbox.slice(0, C.maxHistory);
            receipt(item.id, 'received');
            showAlert(item);
            if (now() > item.expiresAt) {
                receipt(item.id, 'expired');
                return;
            }
            speaker.enqueue({ id: item.id, text: spoken(item), language: I18N.lang, expiresAt: item.expiresAt });
        }
        else if (packet.type === 'band-status') {
            const row = outbox.find(x => x.id === packet.id);
            if (!row || !safeMessage(packet.message) || packet.message.senderId !== currentId() || !Array.isArray(packet.targets) || packet.targets.length > CONFIG.maxPeople)
                return;
            row.accepted = true;
            row.message = localMessage(packet.message);
            row.targets = packet.targets.filter(t => isId(t.id) && Object.hasOwn(statusText, t.state)).map(t => ({ id: t.id, name: text(t.name, 24), state: t.state }));
            row.status = 'accepted';
            requests.delete(row.id);
        }
        else if (packet.type === 'band-reject') {
            const row = outbox.find(x => x.id === packet.id);
            if (row) {
                row.status = 'rejected';
                row.error = text(packet.reason, 100);
                requests.delete(row.id);
                notify(row.error);
            }
        }
    }
    function canCommunicate() { return online() && (room.role === 'host' || getPeople().some(p => p.role === 'host' && p.bandVersion >= 1)); }
    function drawerVisible() { return $b('bandDialog').open; }
    function setComposerStep(step, focus = false) {
        composerStep = step;
        $b('bandTargetStep').hidden = step !== 'targets';
        $b('bandPhraseStep').hidden = step !== 'phrases';
        I18N.set($b('bandStepStatus'), step === 'targets' ? '1 / 2' : '2 / 2');
        I18N.attr($b('bandStepStatus'), 'aria-label', step === 'targets' ? '第一步，共兩步' : '第二步，共兩步');
        updateSelection();
        updatePreview();
        if (focus) {
            $b('bandDrawerBody').scrollTop = 0;
            const epoch = ++focusEpoch;
            requestAnimationFrame(() => { if (epoch !== focusEpoch || !drawerVisible() || composerStep !== step)
                return; $b(step === 'targets' ? 'bandTargetTitle' : 'bandPhraseTitle').focus({ preventScroll: true }); });
        }
    }
    function resetComposer() {
        focusEpoch++;
        selectedTarget = '';
        selectedPhrase = '';
        composerStep = 'targets';
        sending = false;
        $b('bandCustomText').value = '';
        $b('bandCustomBox').hidden = true;
        $b('bandOptions').open = false;
        $b('bandInlineNotice').hidden = true;
        clearTimeout(toastTimer);
        setComposerStep('targets');
    }
    function chooseTarget(id) {
        if (!drawerVisible() || !canCommunicate() || sending)
            return;
        const other = getPeople().find(p => p.id === id && p.id !== currentId() && p.bandVersion >= 1);
        if (id !== 'all' && !other) {
            notify('對方已離開，請重新選擇。');
            return;
        }
        if (id === 'all' && !getPeople().some(p => p.id !== currentId() && p.bandVersion >= 1))
            return;
        selectedTarget = id;
        selectedPhrase = '';
        $b('bandCustomBox').hidden = true;
        $b('bandInlineNotice').hidden = true;
        setComposerStep('phrases', true);
    }
    function choosePhrase(id, event) {
        if (!drawerVisible() || composerStep !== 'phrases' || sending || event?.detail > 1)
            return;
        selectedPhrase = id;
        $b('bandCustomBox').hidden = id !== 'custom';
        updateSelection();
        updatePreview();
        if (id === 'custom') {
            $b('bandCustomText').focus();
            return;
        }
        makeRequest();
    }
    function makeRequest() {
        if (!drawerVisible() || composerStep !== 'phrases' || sending)
            return false;
        if (!canCommunicate()) {
            notify('房間尚未連線完成，請待連線恢復後再選擇短句。');
            return false;
        }
        const people = getPeople(), target = people.find(p => p.id === selectedTarget && p.id !== currentId());
        const validTarget = selectedTarget === 'all' ? people.some(p => p.id !== currentId() && p.bandVersion >= 1) : target?.bandVersion >= 1;
        if (!validTarget) {
            selectedTarget = '';
            selectedPhrase = '';
            setComposerStep('targets', true);
            notify('對方已離開，請重新選擇傳送對象。');
            return false;
        }
        let phrase = selectedPhrase, content = '';
        if (phrase === 'custom')
            content = text($b('bandCustomText').value);
        else if (phrase.startsWith('saved:')) {
            content = prefs.customPhrases[Number(phrase.slice(6))] || '';
            phrase = 'custom';
        }
        if (!C.phrases.some(p => p.id === phrase) && !(phrase === 'custom' && content)) {
            notify('請先選擇短句，或寫下自訂訊息。');
            return false;
        }
        if (performance.now() < sendLock) {
            notify('上一則剛送出，請稍後再選一次。');
            return false;
        }
        sending = true;
        sendLock = performance.now() + C.minSendGap;
        updatePreview();
        if (selectedPhrase === 'custom' && $b('bandSavePhrase').checked && content && !prefs.customPhrases.includes(content)) {
            prefs.customPhrases = [...prefs.customPhrases, content].slice(-C.maxCustom);
            save();
            renderPhrases();
        }
        const data = { id: uid(), target: selectedTarget, phrase, text: content, createdAt: now() };
        const phraseText = C.phrases.find(p => p.id === phrase)?.say || content;
        const row = { id: data.id, kind: 'sent', createdAt: now(), status: 'pending', accepted: false, message: { senderLabel: self().name, targetLabel: selectedTarget === 'all' ? '所有人' : target.name, text: phraseText }, targets: [] };
        outbox.unshift(row);
        outbox = outbox.slice(0, C.maxHistory);
        requests.set(data.id, { data, attempts: 1, at: now() });
        try {
            if (room.role === 'host')
                hostSubmit(currentId(), data);
            else
                sendToHost('band-send', { request: data });
            if (row.status === 'rejected')
                return false;
            $b('bandDialog').close();
            return true;
        }
        catch (e) {
            requests.delete(data.id);
            row.status = 'rejected';
            notify('傳話未能送出，請確認房間連線後再試。');
            return false;
        }
        finally {
            sending = false;
            setTimeout(updatePreview, C.minSendGap + 10);
        }
    }
    function replay(item) { if (!item)
        return; showAlert(item); speaker.refresh(); speaker.problem = ''; speaker.enqueue({ id: item.id, text: spoken(item), language: I18N.lang, expiresAt: now() + C.ttl }, true); }
    function showAlert(item, restartTimer = true) {
        if (restartTimer) {
            clearTimeout(alertHideTimer);
            alertShownAt = performance.now();
            alertHideTimer = setTimeout(hideAlert, 3000);
        }
        activeAlert = item;
        paintAlert(item);
        const alert = $b('bandAlert');
        const modal = [...document.querySelectorAll('dialog[open]')].at(-1), parent = modal || document.body;
        if (alert.parentElement !== parent) {
            try {
                if (alert.matches(':popover-open'))
                    alert.hidePopover();
            }
            catch (e) { }
            parent.append(alert);
        }
        if (alert.showPopover) {
            try {
                if (!alert.matches(':popover-open'))
                    alert.showPopover();
            }
            catch (e) {
                alert.classList.add('band-alert-fallback');
            }
        }
        else
            alert.classList.add('band-alert-fallback');
    }
    function hideAlert() { clearTimeout(alertHideTimer); alertHideTimer = 0; const alert = $b('bandAlert'); try {
        if (alert.matches(':popover-open'))
            alert.hidePopover();
    }
    catch (e) { } alert.classList.remove('band-alert-fallback'); activeAlert = null; }
    function paintAlert(item) {
        I18N.bind($b('bandAlertFrom'), () => I18N.person({ name: item.senderLabel, instrument: item.senderInstrument }) + I18N.t(' 傳給 ') + (['全部人', '所有人'].includes(item.targetLabel) ? I18N.t(item.targetLabel) : I18N.person({ name: item.targetLabel, instrument: item.targetInstrument })));
        I18N.bind($b('bandAlertText'), () => messagePhrase(item));
        const hints = { blocked: '語音尚未啟用，可點「再播一次」。', muted: '語音音量為零，請從 live傳話裡的語音設定調整。', disabled: '自動播報已關閉，可點「再播一次」。', failed: '語音未能播出，可再試一次。', expired: '此則訊息已過時，不會自動補播。', busy: '目前播報較多，可點「再播一次」。', interrupted: '此裝置的語音播報已中斷，請先確認聲音輸出。' };
        const hint = hints[item.status] || '';
        I18N.set($b('bandAlertHint'), hint);
        $b('bandAlertHint').hidden = !hint;
    }
    function renderTargets() {
        const people = getPeople(), me = currentId(), others = people.filter(p => p.id !== me), sig = JSON.stringify(others.map(p => [p.id, p.name, p.role, p.bandVersion]));
        if (sig === targetSig) {
            updatePreview();
            return;
        }
        targetSig = sig;
        const lost = selectedTarget && selectedTarget !== 'all' && !others.some(p => p.id === selectedTarget && p.bandVersion >= 1);
        if (lost) {
            selectedTarget = '';
            selectedPhrase = '';
            setComposerStep('targets', drawerVisible());
            if (drawerVisible())
                notify('對方已離開，請重新選擇對象。');
        }
        const node = $b('bandTargets');
        node.replaceChildren();
        const add = (id, label, sub, supported) => {
            const b = document.createElement('button');
            b.type = 'button';
            b.className = 'band-tile';
            b.dataset.target = id;
            b.dataset.supported = supported ? 'true' : 'false';
            b.setAttribute('aria-pressed', String(selectedTarget === id));
            const title = document.createElement('span');
            I18N.bind(title, () => id === 'all' ? I18N.t(label) : I18N.person(others.find(p => p.id === id) || { name: label }));
            const hint = document.createElement('small');
            I18N.set(hint, sub);
            b.append(title, hint);
            b.addEventListener('click', () => chooseTarget(id));
            node.append(b);
        };
        add('all', '全部人', others.length + ' 位團員', others.some(p => p.bandVersion >= 1));
        for (const person of others)
            add(person.id, person.name, person.bandVersion >= 1 ? (person.role === 'host' ? '主持人' : '房間成員') : '需更新版本', person.bandVersion >= 1);
        I18N.set($b('bandTargetHint'), others.length ? '同樣的樂器會以編號區分；全部人不包含自己。' : '等待其他樂器加入房間。');
        updatePreview();
    }
    function updateSelection() { document.querySelectorAll('[data-target]').forEach(e => e.setAttribute('aria-pressed', String(e.dataset.target === selectedTarget))); document.querySelectorAll('[data-phrase]').forEach(e => e.setAttribute('aria-pressed', String(e.dataset.phrase === selectedPhrase))); }
    function renderPhrases() {
        const sig = JSON.stringify(prefs.customPhrases);
        if (sig === phraseSig)
            return;
        phraseSig = sig;
        const root = $b('bandPhrases');
        root.replaceChildren();
        const add = (id, label, hint = '') => { const b = document.createElement('button'); b.type = 'button'; b.className = 'band-tile'; b.dataset.phrase = id; b.setAttribute('aria-pressed', String(selectedPhrase === id)); const title = document.createElement('span'); I18N.bind(title, () => id.startsWith('saved:') ? label : I18N.t(label)); b.append(title); if (hint) {
            const sub = document.createElement('small');
            I18N.set(sub, hint);
            b.append(sub);
        } b.addEventListener('click', event => choosePhrase(id, event)); root.append(b); };
        for (const p of C.phrases)
            add(p.id, p.label, p.hint);
        prefs.customPhrases.forEach((value, i) => add('saved:' + i, value, '常用短句'));
        add('custom', '自訂訊息', '寫下想說的話');
        const list = $b('bandSavedPhrases');
        list.replaceChildren();
        prefs.customPhrases.forEach((value, index) => { const row = document.createElement('div'); row.className = 'band-saved-row'; const title = document.createElement('span'); I18N.bind(title, () => value); const remove = document.createElement('button'); remove.type = 'button'; I18N.set(remove, '移除'); I18N.bindAttr(remove, 'aria-label', () => I18N.t('移除常用短句：') + value); remove.addEventListener('click', () => { prefs.customPhrases.splice(index, 1); if (selectedPhrase.startsWith('saved:'))
            selectedPhrase = ''; save(); renderPhrases(); updatePreview(); }); row.append(title, remove); list.append(row); });
        updatePreview();
    }
    function updatePreview() {
        const ready = canCommunicate(), people = getPeople(), person = people.find(p => p.id === selectedTarget && p.id !== currentId());
        const validTarget = selectedTarget === 'all' ? people.some(p => p.id !== currentId() && p.bandVersion >= 1) : person?.bandVersion >= 1;
        const enabled = ready && !!validTarget && !sending && performance.now() >= sendLock;
        I18N.bind($b('bandSelectedTarget'), () => selectedTarget === 'all' ? I18N.t('全部人') : I18N.person(person));
        for (const b of $b('bandTargets').querySelectorAll('button'))
            b.disabled = !ready || sending || b.dataset.supported !== 'true';
        for (const b of $b('bandPhrases').querySelectorAll('button'))
            b.disabled = !enabled;
        const draft = text($b('bandCustomText').value);
        I18N.bind($b('bandDraftText'), () => draft || I18N.t('先寫下想說的話'));
        $b('bandDraftChoice').disabled = !enabled || !draft || selectedPhrase !== 'custom';
        $b('bandBack').disabled = sending;
    }
    function renderInstruments() {
        const instruments = allInstruments();
        if (!instruments.includes(selectedInstrument))
            selectedInstrument = '';
        const sig = JSON.stringify([instruments, selectedInstrument]);
        if (sig === instrumentSig)
            return;
        instrumentSig = sig;
        const picker = $b('instrumentPicker');
        picker.replaceChildren();
        const placeholder = document.createElement('option');
        placeholder.value = '';
        placeholder.disabled = true;
        I18N.bind(placeholder, () => roomUiText('choose'));
        picker.append(placeholder);
        for (const value of instruments) {
            const option = document.createElement('option');
            option.value = value;
            I18N.bind(option, () => I18N.instrument(value));
            picker.append(option);
        }
        picker.value = selectedInstrument;
        $b('displayName').value = selectedInstrument;
    }
    function syncRoom() {
        const joined = ['host', 'guest'].includes(room.role), isHost = room.role === 'host', nextSession = joined ? room.session : '';
        if (nextSession !== session) {
            const previous = session;
            session = nextSession;
            if (previous) {
                speaker.cancel('blocked');
                inbox = [];
                outbox = [];
                ledger.clear();
                seen.clear();
                rate.clear();
                requests.clear();
                hideAlert();
                if (drawerVisible())
                    $b('bandDialog').close();
            }
            if (room.role === 'connecting' && pendingHostLive) {
                liveEnabled = true;
            }
            else if (!joined || !isHost) {
                pendingHostLive = false;
                liveEnabled = false;
                saveLiveSession('');
            }
            else if (pendingHostLive) {
                liveEnabled = true;
                pendingHostLive = false;
                saveLiveSession(nextSession);
            }
            else if (!$b('roomDialog').open && loadLiveSession(nextSession)) {
                liveEnabled = true;
            }
            else {
                saveLiveSession(nextSession);
            }
            selectedTarget = '';
            selectedPhrase = '';
            targetSig = '';
            resetComposer();
        }
        if (!isHost && liveEnabled) {
            liveEnabled = false;
            saveLiveSession('');
        }
        const liveActive = isHost && liveEnabled;
        document.body.classList.toggle('band-in-room', liveActive);
        $b('bandQuickOpen').hidden = !liveActive;
        if ($b('roomLiveTalkRow'))
            $b('roomLiveTalkRow').hidden = !isHost;
        if ($b('roomLiveTalkToggle')) {
            $b('roomLiveTalkToggle').checked = liveActive;
            $b('roomLiveTalkToggle').disabled = !isHost;
        }
        if ($b('roomOpenLiveTalk'))
            $b('roomOpenLiveTalk').hidden = !liveActive;
        if (!liveActive && drawerVisible())
            $b('bandDialog').close();
        I18N.bind($b('bandSelf'), () => joined ? I18N.person(self()) + I18N.t(' · 房間 ') + room.code : '');
        $b('bandConnectNote').hidden = canCommunicate();
        I18N.set($b('bandConnectNote'), joined ? '房間正在連線／校時，完成後即可傳話。' : '先從主畫面建立或加入房間。');
        if (online() && room.role === 'guest' && !getPeople().some(p => p.role === 'host' && p.bandVersion >= 1))
            I18N.set($b('bandConnectNote'), '主持人尚未啟用傳話功能，請全體更新後重新建立房間。');
        renderTargets();
        updatePreview();
    }
    function openPanel() {
        if (room.role !== 'host') {
            notify(room.role === 'guest' ? '僅主持人可開啟 live傳話。' : '請先建立房間，才能使用 live傳話。');
            return;
        }
        if (!liveEnabled) {
            liveEnabled = true;
            saveLiveSession();
        }
        if (drawerVisible())
            return;
        resetComposer();
        targetSig = '';
        syncRoom();
        renderVoiceState();
        renderPhrases();
        $b('bandDialog').showModal();
        $b('bandDrawerBody').scrollTop = 0;
        document.body.classList.add('band-drawer-open');
        $b('bandQuickOpen').setAttribute('aria-expanded', 'true');
    }
    function tick() {
        if (room.recovering && speaker.active && !speaker.active.safe && !speaker.active.mandarin)
            speaker.cancel('blocked');
        const time = now();
        if (online()) {
            for (const [mid, r] of requests) {
                if (time - r.data.createdAt > C.ttl) {
                    requests.delete(mid);
                    const row = outbox.find(x => x.id === mid);
                    if (row && !row.accepted) {
                        row.status = 'noack';
                        notify('live傳話未能送出，請確認連線後再試。');
                    }
                }
                else if (r.attempts < 3 && time - r.at > 1400) {
                    r.at = time;
                    r.attempts++;
                    if (room.role === 'host')
                        hostSubmit(currentId(), r.data);
                    else
                        sendToHost('band-send', { request: r.data });
                }
            }
            if (room.role === 'host')
                for (const [key, r] of ledger) {
                    if (time - r.createdAt > C.receiptLife) {
                        ledger.delete(key);
                        continue;
                    }
                    if (r.attempts < 3 && time - r.lastAttempt > 1400 && time < r.data.expiresAt) {
                        r.lastAttempt = time;
                        r.attempts++;
                        for (const t of r.targets)
                            if (t.state === 'pending')
                                deliver(t.id, 'band-delivery', { message: r.data });
                    }
                    if (time >= r.data.expiresAt) {
                        let changed = false;
                        for (const t of r.targets)
                            if (t.state === 'pending') {
                                t.state = 'noack';
                                changed = true;
                            }
                    }
                }
        }
        for (const [key, t] of seen)
            if (time - t > C.receiptLife)
                seen.delete(key);
        if (activeAlert && performance.now() - alertShownAt >= 3000)
            hideAlert();
        updatePreview();
    }
    const originalSend = Room.prototype.send;
    Room.prototype.send = function (conn, data) { if (data?.type === 'hello' || data?.type === 'status')
        data = { ...data, band: { version: 1, voice: speaker.status() } }; return originalSend.call(this, conn, data); };
    const originalRoster = Room.prototype.makeRoster;
    Room.prototype.makeRoster = function () { return decorateRoster(originalRoster.call(this), this); };
    const originalAccept = Room.prototype.accept;
    Room.prototype.accept = function (conn, generation) {
        conn.on('data', data => {
            const entry = this.clients.get(conn.peer);
            if (generation !== this.generation || this.role !== 'host' || !entry || !data || data.app !== 'tw-beat' || data.v !== 2)
                return;
            if (data.type === 'hello' || (entry.hello && data.session === this.session && data.type === 'status')) {
                entry.bandVersion = data.band?.version === 1 ? 1 : 0;
                entry.bandVoice = text(data.band?.voice, 30) || '待啟用語音';
            }
            if (!entry.hello || entry.bandVersion !== 1 || data.session !== this.session)
                return;
            if (data.type === 'band-send')
                deliver(conn.peer, 'band-reject', { id: isId(data.request?.id) ? data.request.id : '', reason: '僅主持人可開啟 live傳話。' });
            else if (data.type === 'band-receipt')
                hostReceipt(conn.peer, data);
        });
        return originalAccept.call(this, conn, generation);
    };
    const originalReceive = Room.prototype.receiveGuest;
    Room.prototype.receiveGuest = function (data) { const result = originalReceive.call(this, data); if (this.role === 'guest' && data?.session === this.session && data.app === 'tw-beat' && data.v === 2 && ['band-delivery', 'band-status', 'band-reject'].includes(data.type))
        receivePacket(data); return result; };
    const originalRenderRoom = renderRoom;
    renderRoom = function () { const result = originalRenderRoom(); syncRoom(); return result; };
    for (const [id, key] of Object.entries({ instrumentPickerLabel: 'role', roomCodeLabel: 'code', roomLiveEnableLabel: 'liveEnable', roomAutoSpeakLabel: 'auto', roomVoiceTest: 'test', roomCustomLabel: 'custom', addInstrumentConfirm: 'confirm' }))
        I18N.bind($b(id), () => roomUiText(key));
    I18N.bindAttr($b('joinCode'), 'placeholder', () => roomUiText('codeHint'));
    I18N.bindAttr($b('roomInstrumentAdd'), 'aria-label', () => roomUiText('add'));
    I18N.bindAttr($b('roomInstrumentAdd'), 'title', () => roomUiText('add'));
    $b('instrumentPicker').addEventListener('change', () => {
        const value = $b('instrumentPicker').value;
        if (!allInstruments().includes(value))
            return;
        selectedInstrument = value;
        prefs.instrument = value;
        save();
        instrumentSig = '';
        renderInstruments();
        I18N.set($b('roomError'), '');
    });
    $b('roomInstrumentAdd').addEventListener('click', () => { $b('instrumentAddBox').hidden = false; $b('customInstrument').focus(); });
    for (const name of ['createRoom', 'joinRoom'])
        $b(name).addEventListener('click', () => {
            selectedInstrument = prefs.instrument;
            instrumentSig = '';
            renderInstruments();
            $b('instrumentAddBox').hidden = true;
            const voiceSetup = document.querySelector('#roomDialog .room-voice-setup');
            if (voiceSetup)
                voiceSetup.hidden = name !== 'createRoom';
            liveEnabled = false;
            $b('roomLiveEnable').checked = false;
            $b('roomVoiceSubrow').hidden = true;
            renderVoiceState();
        });
    $b('roomLiveEnable').addEventListener('change', e => {
        liveEnabled = e.target.checked;
        $b('roomVoiceSubrow').hidden = !liveEnabled;
        if (!liveEnabled)
            $b('roomVoiceStatus').hidden = true;
    });
    $b('roomLiveTalkToggle')?.addEventListener('change', e => {
        if (room.role !== 'host') {
            e.target.checked = false;
            liveEnabled = false;
            saveLiveSession('');
            syncRoom();
            return;
        }
        liveEnabled = e.target.checked;
        saveLiveSession();
        syncRoom();
    });
    $b('roomOpenLiveTalk')?.addEventListener('click', openPanel);
    $b('roomForm').addEventListener('submit', event => {
        if (!selectedInstrument || !allInstruments().includes(selectedInstrument)) {
            event.preventDefault();
            event.stopImmediatePropagation();
            I18N.set($b('roomError'), '請先選擇你的樂器或角色。');
            return;
        }
        $b('displayName').value = selectedInstrument;
        prefs.instrument = selectedInstrument;
        liveEnabled = dialogRoomRole === 'host' && !!$b('roomLiveEnable').checked;
        pendingHostLive = liveEnabled;
        save();
        if (liveEnabled && prefs.autoSpeak && !speaker.armed)
            speaker.arm();
    }, true);
    $b('addInstrumentConfirm').addEventListener('click', () => { const value = text($b('customInstrument').value, 16); if (!value || ['全部人', '所有人', '新增樂器'].includes(value)) {
        I18N.set($b('instrumentAddError'), '請輸入 1–16 字的樂器或角色名稱。');
        return;
    } if (!allInstruments().includes(value)) {
        if (prefs.customInstruments.length >= 12) {
            I18N.set($b('instrumentAddError'), '最多新增 12 個樂器。');
            return;
        }
        prefs.customInstruments.push(value);
    } selectedInstrument = value; prefs.instrument = value; save(); $b('customInstrument').value = ''; I18N.set($b('instrumentAddError'), ''); $b('instrumentAddBox').hidden = true; instrumentSig = ''; renderInstruments(); });
    $b('customInstrument').addEventListener('keydown', e => { if (e.key === 'Enter') {
        e.preventDefault();
        $b('addInstrumentConfirm').click();
    } });
    $b('bandQuickOpen').addEventListener('click', openPanel);
    $b('bandDialog').querySelector('[data-band-close]').addEventListener('click', () => $b('bandDialog').close());
    $b('bandDialog').addEventListener('close', () => {
        if (drawerVisible())
            return;
        resetComposer();
        document.body.classList.remove('band-drawer-open');
        $b('bandQuickOpen').setAttribute('aria-expanded', 'false');
        if (!$b('bandQuickOpen').hidden)
            $b('bandQuickOpen').focus({ preventScroll: true });
    });
    $b('bandDialog').addEventListener('click', e => { if (e.target === $b('bandDialog')) {
        const r = e.target.getBoundingClientRect();
        if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)
            e.target.close();
    } });
    $b('bandDialog').addEventListener('keydown', e => { if (e.key !== 'Tab')
        return; const controls = [...e.currentTarget.querySelectorAll('button:not(:disabled),input:not(:disabled),select:not(:disabled),summary')].filter(el => { if (!el.getClientRects().length)
        return false; for (let p = el.parentElement; p && p !== e.currentTarget; p = p.parentElement)
        if (p.tagName === 'DETAILS' && !p.open && !p.querySelector('summary')?.contains(el))
            return false; return true; }); if (!controls.length)
        return; const first = controls[0], last = controls.at(-1); if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
    }
    else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
    } });
    $b('bandCustomText').addEventListener('input', updatePreview);
    $b('bandBack').addEventListener('click', () => { selectedTarget = ''; selectedPhrase = ''; $b('bandCustomBox').hidden = true; setComposerStep('targets', true); });
    $b('bandCustomText').addEventListener('compositionstart', () => { customComposing = true; });
    $b('bandCustomText').addEventListener('compositionend', () => { customComposing = false; lastCompositionEnd = performance.now(); updatePreview(); });
    $b('bandCustomText').addEventListener('keydown', event => { if (event.key === 'Enter' && (event.isComposing || customComposing || event.keyCode === 229 || performance.now() - lastCompositionEnd < 80))
        event.preventDefault(); });
    $b('bandCustomBox').addEventListener('submit', event => { event.preventDefault(); if (customComposing || performance.now() - lastCompositionEnd < 80)
        return; selectedPhrase = 'custom'; makeRequest(); });
    for (const id of ['bandEnableVoice', 'roomVoiceTest'])
        $b(id).addEventListener('click', () => speaker.arm());
    for (const id of ['bandAutoSpeak', 'roomAutoSpeak'])
        $b(id).addEventListener('change', e => { prefs.autoSpeak = e.target.checked; save(); if (!prefs.autoSpeak)
            speaker.cancel('disabled'); renderVoiceState(); announceStatus(); });
    $b('bandVoiceVolume').addEventListener('input', e => { prefs.volume = Number(e.target.value); save(); if (!prefs.volume)
        speaker.cancel('muted'); renderVoiceState(); announceStatus(); });
    $b('bandMandarinRate').addEventListener('input', e => { const n = Number(e.target.value); if (!Number.isFinite(n))
        return; prefs.zhVoiceRate = Math.round(Math.max(.9, Math.min(1.5, n)) * 20) / 20; save(); renderVoiceState(); });
    $b('bandVoiceSelect').addEventListener('change', e => { if (I18N.lang === 'en')
        prefs.voiceEnURI = e.target.value;
    else
        prefs.voiceURI = e.target.value; save(); speaker.armed = false; speaker.problem = ''; renderVoiceState(); announceStatus(); });
    $b('bandAlertClose').addEventListener('click', hideAlert);
    $b('bandAlertReplay').addEventListener('click', () => replay(activeAlert));
    document.addEventListener('visibilitychange', () => { if (document.hidden && speaker.active && !speaker.active.safe && !speaker.active.mandarin)
        speaker.cancel('blocked'); });
    window.addEventListener('pagehide', event => { if (!event.persisted)
        speaker.cancel('blocked'); hideAlert(); });
    new MutationObserver(changes => { if (activeAlert && changes.some(m => m.target.tagName === 'DIALOG'))
        showAlert(activeAlert, false); }).observe(document.body, { subtree: true, attributes: true, attributeFilter: ['open'] });
    window.TempoliveBand = Object.freeze({ version: '1.14-live-drawer', snapshot: () => ({ session, liveEnabled, online: online(), drawerOpen: drawerVisible(), alertVisible: !!activeAlert, alertAutoHideMs: 3000, composerStep, selectedTarget, sending, instrument: prefs.instrument, self: currentId(), people: getPeople().map(p => ({ ...p })), volume: prefs.volume, voiceState: speaker.status(), autoSpeak: prefs.autoSpeak, queue: speaker.queue.length, speaking: !!speaker.active, received: inbox.map(m => ({ ...m })), sent: outbox.map(m => ({ ...m, targets: m.targets.map(t => ({ ...t })) })), localStorageAvailable: !storageError, customInstruments: [...prefs.customInstruments], customPhrases: [...prefs.customPhrases] }), open: openPanel, cancelLocalSpeech: () => speaker.cancel('interrupted'), cancelNativeSpeech: () => { if (speaker.active && !speaker.active.safe && !speaker.active.mandarin && !speaker.active.native)
            speaker.cancel('interrupted'); }, speechMode: () => ({ safe: !!speaker.active?.safe, revision: LIVE_VOICE_REVISION, mode: I18N.lang === 'zh-Hant' ? 'system-mandarin' : 'system-' + I18N.lang, rate: I18N.lang === 'zh-Hant' ? prefs.zhVoiceRate : NATIVE_RATE, lastMandarin: speaker.lastMandarin ? { ...speaker.lastMandarin } : null, lastNative: speaker.lastNative ? { ...speaker.lastNative } : null, selectedVoice: speaker.voice()?.name || null, selectedLocale: speaker.voice()?.lang || voiceLanguage(), loaded: false, bank: { disabled: true, reason: 'Legacy recordings are never played' } }) });
    I18N.onChange(() => { renderVoices(); renderVoiceState(); });
    renderInstruments();
    renderPhrases();
    renderVoices();
    renderVoiceState();
    syncRoom();
    setInterval(tick, 500);
})();
;
;
