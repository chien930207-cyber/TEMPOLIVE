/* TEMPOLIVE cross-origin data migration receiver.
 * Safely merges saved setlists, Live talk preferences, rhythm game records,
 * and UI settings from the legacy GitHub Pages origin via postMessage,
 * compressed URL hash, portable transfer code, or .json backup file.
 */
(function (root) {
  'use strict';

  const doc = root.document;
  if (!doc) return;

  const APP_ID = 'tempolive-migration';
  const VERSION = 1;
  const CODE_PREFIX = 'TL-MIGRATE-V1:';
  const PROD_SOURCE_ORIGIN = 'https://chien930207-cyber.github.io';
  const DONE_SESSION_KEY = 'tempolive-migrate-done';
  const MAX_SONGS = 200;
  const MAX_CUSTOM = 12;
  const VALID_METERS = new Set(['2/4', '3/4', '4/4', '5/4', '6/8', '7/8', '12/8']);
  const VALID_TONES = new Set(['wood', 'digital', 'cowbell', 'bell', 'marimba']);
  const DEFAULT_INSTRUMENTS = new Set(['鋼琴', '鍵盤', '木吉他', '電吉他', '貝斯', '鼓', '主領', '歌唱', '音控']);
  const LEGACY_SAMPLE_NAMES = {
    '開場讚美': '歌曲 1',
    '安靜敬拜': '歌曲 2',
    '回應詩歌': '歌曲 3'
  };
  const SAMPLE_NAMES = new Set(['歌曲 1', '歌曲 2', '歌曲 3', ...Object.keys(LEGACY_SAMPLE_NAMES)]);

  const ALLOWED_KEYS = new Set([
    'tw.metronome.v1',
    'tempolive.band.v1',
    'tempolive.ui-language.v1',
    'tw.metronome.rhythm-game.volume.v1',
    'tempolive.whatsnew.version.v1',
    'rhythmMasterHighScoreV2',
    'rhythmMasterOffsetMsV1'
  ]);

  const STRINGS = {
    'zh-Hant': {
      modalTitle: '匯入舊網址的歌單與設定',
      modalDesc: '貼上在舊網址複製的「搬家代碼」，或選擇下載的 .json 紀錄檔；系統會安全合併現有資料，不會覆蓋較高遊戲分數。',
      pasteBtn: '一鍵從剪貼簿貼上並匯入',
      divider: '— 或手動貼上代碼／選擇檔案 —',
      placeholder: '在此貼上 TL-MIGRATE-V1:... 搬家代碼',
      codeLabel: '搬家代碼',
      submitCode: '匯入貼上的代碼',
      fileBtn: '選擇紀錄檔（.json）匯入',
      cancelRoute: '先回到 TEMPOLIVE',
      cancel: '取消',
      importingTitle: '正在匯入歌單與設定…',
      importingMsg: '請稍候，正在本機安全合併至目前瀏覽器。',
      failTitle: '匯入失敗',
      failMsg: '請確認貼上的是完整的搬家代碼，或選擇 TEMPOLIVE 匯出的 .json 檔案。',
      emptyClip: '剪貼簿目前是空的，請先回舊網址點「複製搬家代碼」。',
      manualPasteHint: '請長按上方輸入框點「貼上」，再按「匯入貼上的代碼」。',
      emptyInput: '請先在輸入框貼上搬家代碼。',
      fileErr: '無法讀取檔案：',
      retry: '請重試',
      recvTitle: '正在接收舊網址的歌單與設定…',
      recvMsg: '請保持這個視窗開啟，完成後會自動回到 TEMPOLIVE。',
      fallbackTitle: '改用搬家代碼或紀錄檔匯入',
      fallbackMsg: '沒有自動收到舊網址資料（iOS 主畫面 App 或隱私設定會隔離跨網域視窗）。請貼上搬家代碼或選擇 .json 檔案匯入。',
      errTitle: '搬移紀錄時發生錯誤',
      errMsg: '請改用搬家代碼或下載的 .json 檔案重新匯入，原本在舊網址的資料仍完整保留。',
      hashTitle: '正在匯入搬家紀錄…',
      hashMsg: '請稍候，正在安全合併至目前瀏覽器。',
      hashFailTitle: '網址匯入失敗',
      hashFailMsg: '請改用搬家代碼或下載的 .json 檔案匯入，舊網址的紀錄不會遺失。',
      donePrefix: '✅ 已從舊網址成功匯入紀錄 ',
      prefsFallback: '（含個人設定與偏好）',
      songs: n => n + ' 首歌曲',
      latency: ms => '耳機同步 ' + (ms > 0 ? '+' : '') + ms + ' ms',
      gameOffset: ms => '遊戲耳機校正 ' + (ms > 0 ? '+' : '') + ms + ' ms',
      phrases: n => n + ' 則自訂短句',
      instruments: n => n + ' 個自訂樂器',
      highScore: n => '小遊戲最高 ' + n + ' 分',
      sep: '、',
      openParen: '（',
      closeParen: '）',
      gotIt: '知道了',
      invalidFmt: '無效的 TEMPOLIVE 搬家紀錄格式',
      noDecomp: '此瀏覽器不支援解壓縮搬家代碼，請改用 .json 檔案匯入',
      emptyRaw: '請先貼上搬家代碼或選擇 .json 檔案',
      closeAria: '關閉'
    },
    en: {
      modalTitle: 'Import data from old URL',
      modalDesc: 'Paste the transfer code copied from the old URL or choose a downloaded .json file. Your data is safely merged without overwriting higher game scores.',
      pasteBtn: 'Paste from clipboard & import',
      divider: '— Or paste code manually / choose file —',
      placeholder: 'Paste TL-MIGRATE-V1:... transfer code here',
      codeLabel: 'Transfer code',
      submitCode: 'Import pasted code',
      fileBtn: 'Choose backup file (.json)',
      cancelRoute: 'Return to TEMPOLIVE',
      cancel: 'Cancel',
      importingTitle: 'Importing your setlist & settings…',
      importingMsg: 'Please wait while your records are safely merged locally.',
      failTitle: 'Import failed',
      failMsg: 'Make sure you pasted the complete transfer code or selected a TEMPOLIVE .json file.',
      emptyClip: 'Your clipboard is empty. Copy the transfer code on the old URL first.',
      manualPasteHint: 'Tap and hold the box above to paste, then select Import pasted code.',
      emptyInput: 'Please paste a transfer code into the box first.',
      fileErr: 'Could not read file: ',
      retry: 'Please try again',
      recvTitle: 'Receiving data from old URL…',
      recvMsg: 'Keep this window open. You will return to TEMPOLIVE automatically when done.',
      fallbackTitle: 'Import via transfer code or file',
      fallbackMsg: 'Could not receive data automatically (iOS Home Screen apps or privacy settings isolate cross-origin windows). Paste a transfer code or pick a .json file instead.',
      errTitle: 'Error transferring data',
      errMsg: 'Please retry using a transfer code or downloaded .json file. Your original data on the old URL remains untouched.',
      hashTitle: 'Importing transferred data…',
      hashMsg: 'Please wait while your records are safely merged locally.',
      hashFailTitle: 'URL import failed',
      hashFailMsg: 'Please use a transfer code or .json file instead. Your data on the old URL is safe.',
      donePrefix: '✅ Imported records from the old URL ',
      prefsFallback: '(settings & preferences)',
      songs: n => n + (n === 1 ? ' song' : ' songs'),
      latency: ms => 'headphone sync ' + (ms > 0 ? '+' : '') + ms + ' ms',
      gameOffset: ms => 'game offset ' + (ms > 0 ? '+' : '') + ms + ' ms',
      phrases: n => n + (n === 1 ? ' custom phrase' : ' custom phrases'),
      instruments: n => n + (n === 1 ? ' custom instrument' : ' custom instruments'),
      highScore: n => 'game best ' + n + ' pts',
      sep: ', ',
      openParen: '(',
      closeParen: ')',
      gotIt: 'Got it',
      invalidFmt: 'Invalid TEMPOLIVE migration format',
      noDecomp: 'This browser cannot decompress transfer codes. Please import a .json file instead.',
      emptyRaw: 'Please paste a transfer code or select a .json file first.',
      closeAria: 'Close'
    }
  };

  function getLang() {
    if (root.I18N?.lang === 'en') return 'en';
    try {
      if (root.localStorage.getItem('tempolive.ui-language.v1') === 'en') return 'en';
    } catch (_) {}
    return 'zh-Hant';
  }
  function T(key) { return (STRINGS[getLang()] || STRINGS['zh-Hant'])[key]; }

  function isLocalHost(hostname) {
    return hostname === '127.0.0.1' || hostname === 'localhost' || hostname === '[::1]';
  }

  function isAllowedOrigin(origin) {
    if (typeof origin !== 'string' || !origin) return false;
    if (origin === PROD_SOURCE_ORIGIN) return true;
    if (isLocalHost(root.location.hostname)) {
      try {
        const u = new URL(origin);
        return u.protocol === 'http:' && (u.hostname === '127.0.0.1' || u.hostname === 'localhost');
      } catch (_) {
        return false;
      }
    }
    return false;
  }

  function ownsKey(k) {
    return typeof k === 'string' && ALLOWED_KEYS.has(k);
  }

  function isActive() {
    try {
      const params = new URLSearchParams(root.location.search);
      const hash = root.location.hash || '';
      return params.has('migrate') || hash.startsWith('#tl-migrate=') || hash.startsWith('#tl-migrate-raw=') || !!doc.getElementById('tlMigrateOverlay');
    } catch (_) {
      return false;
    }
  }

  function safeParse(str) {
    if (typeof str !== 'string' || !str) return null;
    try { return JSON.parse(str); } catch (_) { return null; }
  }

  function clamp(v, min, max) {
    return Math.min(max, Math.max(min, v));
  }

  function cleanText(v, max = 40) {
    return String(v ?? '').replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, max);
  }

  function cleanBandText(v, max = 40) {
    return String(v ?? '')
      .normalize('NFKC')
      .replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, '')
      .trim()
      .slice(0, max);
  }

  function makeId() {
    try {
      if (root.crypto?.randomUUID) return root.crypto.randomUUID();
      if (root.crypto?.getRandomValues) {
        return [...root.crypto.getRandomValues(new Uint32Array(3))].map(x => x.toString(16)).join('');
      }
    } catch (_) {}
    return 'mig-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8);
  }

  function sanitizeSettings(x) {
    if (!x || typeof x !== 'object') return null;
    const bpm = Number(x.bpm);
    const meter = String(x.meter || '4/4');
    const note = Number(x.note);
    const countIn = Number(x.countIn ?? 0);
    if (!Number.isFinite(bpm) || !VALID_METERS.has(meter) || ![4, 8, 16].includes(note) || ![0, 1, 2].includes(countIn)) {
      return null;
    }
    const beats = Number(meter.split('/')[0]);
    const accents = Array.isArray(x.accents) && x.accents.length === beats && x.accents.every(v => v === 0 || v === 1 || v === 2)
      ? [...x.accents]
      : Array.from({ length: beats }, () => 1);
    return {
      bpm: clamp(Math.round(bpm), 40, 300),
      meter,
      note,
      countIn,
      accents
    };
  }

  function sanitizeSongs(list) {
    if (!Array.isArray(list)) return [];
    const out = [];
    for (const raw of list) {
      if (!raw || typeof raw !== 'object') continue;
      const settings = sanitizeSettings(raw.settings);
      if (!settings) continue;
      const rawName = cleanText(raw.name, 40) || '歌曲 1';
      const isSample = !!raw.sample;
      const name = isSample && Object.prototype.hasOwnProperty.call(LEGACY_SAMPLE_NAMES, rawName)
        ? LEGACY_SAMPLE_NAMES[rawName]
        : rawName;
      out.push({
        id: cleanText(raw.id, 64) || makeId(),
        name,
        sample: isSample,
        settings
      });
      if (out.length >= MAX_SONGS) break;
    }
    return out;
  }

  function songSignature(s) {
    return [
      String(s.name || '').trim().toLowerCase(),
      s.settings.bpm,
      s.settings.meter,
      s.settings.note
    ].join('|');
  }

  function isOnlySamples(songs) {
    if (!Array.isArray(songs) || songs.length === 0) return true;
    return songs.every(s => s && (s.sample === true || SAMPLE_NAMES.has(String(s.name || '').trim())));
  }

  function mergeMetronomeState(existingRaw, incomingRaw) {
    const existing = safeParse(existingRaw);
    const incoming = safeParse(incomingRaw);
    if (!incoming || typeof incoming !== 'object') {
      return { value: null, songsMerged: 0, customSongs: 0 };
    }

    const base = existing && typeof existing === 'object' && existing.version === 1 ? { ...existing } : {
      version: 1,
      settings: sanitizeSettings(incoming.settings) || { bpm: 120, meter: '4/4', note: 4, countIn: 0, accents: [1, 1, 1, 1] },
      songs: [],
      activeId: null,
      volume: 70,
      mute: false,
      tone: 'marimba',
      audioPower: 'boost',
      audioUiVersion: 14,
      accentDefaultVersion: 2,
      latency: 0,
      autoLatency: true,
      keepAwake: true,
      continueAudio: true,
      localNote: 0,
      theme: 'light',
      screenFlash: false,
      name: ''
    };

    const existingSongs = sanitizeSongs(base.songs);
    const incomingSongs = sanitizeSongs(incoming.songs);
    const exOnlySamples = isOnlySamples(existingSongs);
    const inOnlySamples = isOnlySamples(incomingSongs);

    let mergedSongs = existingSongs;
    if (!incomingSongs.length) {
      mergedSongs = existingSongs;
    } else if (exOnlySamples && !inOnlySamples) {
      // Fresh new site + custom legacy setlist: keep legacy order intact.
      mergedSongs = incomingSongs.slice(0, MAX_SONGS);
    } else if (existingSongs.length === 0) {
      mergedSongs = incomingSongs.slice(0, MAX_SONGS);
    } else if (!exOnlySamples && inOnlySamples) {
      mergedSongs = existingSongs.slice(0, MAX_SONGS);
    } else {
      const seen = new Set(existingSongs.map(songSignature));
      mergedSongs = [...existingSongs];
      for (const s of incomingSongs) {
        const sig = songSignature(s);
        if (seen.has(sig)) continue;
        seen.add(sig);
        if (mergedSongs.length < MAX_SONGS) mergedSongs.push(s);
      }
    }

    const hasExistingCustom = !exOnlySamples;
    const incomingSettings = sanitizeSettings(incoming.settings);
    const nextSettings = (!hasExistingCustom && incomingSettings) ? incomingSettings : (sanitizeSettings(base.settings) || incomingSettings || { bpm: 120, meter: '4/4', note: 4, countIn: 0, accents: [1, 1, 1, 1] });
    const incomingActive = cleanText(incoming.activeId, 64);
    const nextActiveId = mergedSongs.some(s => s.id === base.activeId)
      ? base.activeId
      : (mergedSongs.some(s => s.id === incomingActive) ? incomingActive : null);

    const isDefault = !existing || existing.version !== 1;
    const adoptPref = (isDefault || !hasExistingCustom);
    const next = {
      ...base,
      version: 1,
      mute: false,
      settings: nextSettings,
      accentCarry: (!hasExistingCustom && incoming.accentCarry) ? incoming.accentCarry : (base.accentCarry || incoming.accentCarry),
      songs: mergedSongs,
      activeId: nextActiveId,
      volume: (isDefault && Number.isFinite(Number(incoming.volume))) ? clamp(Number(incoming.volume), 0, 100) : ((adoptPref && Number(base.volume) === 70 && Number.isFinite(Number(incoming.volume))) ? clamp(Number(incoming.volume), 0, 100) : clamp(Number(base.volume ?? incoming.volume ?? 70), 0, 100)),
      tone: (isDefault && incoming.audioUiVersion === 14 && VALID_TONES.has(incoming.tone)) ? incoming.tone : ((adoptPref && base.tone === 'marimba' && VALID_TONES.has(incoming.tone)) ? incoming.tone : (VALID_TONES.has(base.tone) ? base.tone : (VALID_TONES.has(incoming.tone) ? incoming.tone : 'marimba'))),
      audioPower: (isDefault && (incoming.audioPower === 'standard' || incoming.audioPower === 'boost')) ? incoming.audioPower : ((adoptPref && base.audioPower === 'boost' && incoming.audioPower === 'standard') ? 'standard' : (base.audioPower === 'standard' ? 'standard' : 'boost')),
      audioUiVersion: 14,
      accentDefaultVersion: Number(base.accentDefaultVersion) === 2 ? 2 : (Number(incoming.accentDefaultVersion) === 2 ? 2 : 2),
      latency: (isDefault || !Number(base.latency)) && Number.isFinite(Number(incoming.latency)) ? clamp(Number(incoming.latency), -1000, 1000) : clamp(Number(base.latency) || 0, -1000, 1000),
      autoLatency: (isDefault || (adoptPref && base.autoLatency === true)) ? (incoming.autoLatency !== false) : (base.autoLatency !== false),
      keepAwake: (isDefault || (adoptPref && base.keepAwake === true)) ? (incoming.keepAwake !== false) : (base.keepAwake !== false),
      continueAudio: (isDefault || (adoptPref && base.continueAudio === true)) ? (incoming.continueAudio !== false) : (base.continueAudio !== false),
      localNote: isDefault ? ([4, 8, 16].includes(Number(incoming.localNote)) ? Number(incoming.localNote) : 0) : ((adoptPref && !Number(base.localNote) && [4, 8, 16].includes(Number(incoming.localNote))) ? Number(incoming.localNote) : ([4, 8, 16].includes(Number(base.localNote)) ? Number(base.localNote) : 0)),
      theme: (isDefault && incoming.theme === 'dark') ? 'dark' : ((adoptPref && base.theme !== 'dark' && incoming.theme === 'dark') ? 'dark' : (base.theme === 'dark' ? 'dark' : 'light')),
      screenFlash: isDefault ? (incoming.screenFlash === true) : ((adoptPref && !base.screenFlash && incoming.screenFlash === true) ? true : (base.screenFlash === true)),
      name: cleanText(base.name, 16) || cleanText(incoming.name, 16)
    };

    const customSongs = mergedSongs.filter(s => !s.sample && !SAMPLE_NAMES.has(s.name)).length;
    return { value: JSON.stringify(next), songsMerged: mergedSongs.length, customSongs, latency: next.latency };
  }

  function mergeBandPrefs(existingRaw, incomingRaw) {
    const existing = safeParse(existingRaw);
    const incoming = safeParse(incomingRaw);
    if (!incoming || typeof incoming !== 'object') {
      return { value: null, customInstruments: 0, customPhrases: 0 };
    }
    const base = existing && typeof existing === 'object' ? existing : {};
    const exInst = Array.isArray(base.customInstruments) ? base.customInstruments : [];
    const inInst = Array.isArray(incoming.customInstruments) ? incoming.customInstruments : [];
    const customInstruments = [...new Set(
      exInst.concat(inInst)
        .map(x => cleanBandText(x, 16))
        .filter(x => x && !DEFAULT_INSTRUMENTS.has(x))
    )].slice(0, MAX_CUSTOM);

    const exPhr = Array.isArray(base.customPhrases) ? base.customPhrases : [];
    const inPhr = Array.isArray(incoming.customPhrases) ? incoming.customPhrases : [];
    const customPhrases = [...new Set(
      exPhr.concat(inPhr)
        .map(x => cleanBandText(x, 40))
        .filter(Boolean)
    )].slice(0, MAX_CUSTOM);

    const isDefault = !existing;
    const next = {
      autoSpeakVersion: 2,
      instrument: cleanBandText(base.instrument, 16) || cleanBandText(incoming.instrument, 16),
      customInstruments,
      customPhrases,
      autoSpeak: isDefault || (base.autoSpeakVersion !== 2 && incoming.autoSpeakVersion === 2) || (!base.instrument && !exInst.length && !exPhr.length)
        ? (incoming.autoSpeakVersion === 2 ? incoming.autoSpeak === true : false)
        : (base.autoSpeakVersion === 2 ? base.autoSpeak === true : false),
      volume: (isDefault || (!base.instrument && Number(base.volume) === 100)) && Number.isFinite(Number(incoming.volume))
        ? clamp(Number(incoming.volume), 0, 100)
        : (Number.isFinite(Number(base.volume)) ? clamp(Number(base.volume), 0, 100) : 100),
      zhVoiceRate: (isDefault || (!base.instrument && Number(base.zhVoiceRate) === 1.2)) && Number.isFinite(Number(incoming.zhVoiceRate))
        ? clamp(Number(incoming.zhVoiceRate), 0.9, 1.5)
        : (Number.isFinite(Number(base.zhVoiceRate)) ? clamp(Number(base.zhVoiceRate), 0.9, 1.5) : 1.2),
      voiceURI: cleanBandText(base.voiceURI, 240) || cleanBandText(incoming.voiceURI, 240),
      voiceEnURI: cleanBandText(base.voiceEnURI, 240) || cleanBandText(incoming.voiceEnURI, 240)
    };
    return {
      value: JSON.stringify(next),
      customInstruments: customInstruments.length,
      customPhrases: customPhrases.length
    };
  }

  function validatePayload(payload) {
    return !!(
      payload &&
      typeof payload === 'object' &&
      payload.app === APP_ID &&
      payload.version === VERSION &&
      payload.localStorage &&
      typeof payload.localStorage === 'object' &&
      !Array.isArray(payload.localStorage)
    );
  }

  function importPayload(payload) {
    if (!validatePayload(payload)) {
      throw new Error(T('invalidFmt'));
    }
    const ls = payload.localStorage;
    const stats = {
      songs: 0,
      customSongs: 0,
      latencyMs: 0,
      gameOffsetMs: 0,
      customInstruments: 0,
      customPhrases: 0,
      highScore: 0,
      keysWritten: 0
    };

    const write = (k, v) => {
      try {
        root.localStorage.setItem(k, String(v));
        stats.keysWritten += 1;
      } catch (_) {}
    };
    const read = k => {
      try { return root.localStorage.getItem(k); } catch (_) { return null; }
    };

    if (typeof ls['tw.metronome.v1'] === 'string') {
      const merged = mergeMetronomeState(read('tw.metronome.v1'), ls['tw.metronome.v1']);
      if (merged.value) {
        write('tw.metronome.v1', merged.value);
        stats.songs = merged.songsMerged;
        stats.customSongs = merged.customSongs;
        stats.latencyMs = Number(merged.latency) || 0;
      }
    }

    if (typeof ls['tempolive.band.v1'] === 'string') {
      const merged = mergeBandPrefs(read('tempolive.band.v1'), ls['tempolive.band.v1']);
      if (merged.value) {
        write('tempolive.band.v1', merged.value);
        stats.customInstruments = merged.customInstruments;
        stats.customPhrases = merged.customPhrases;
      }
    }

    if (typeof ls['rhythmMasterHighScoreV2'] === 'string') {
      const incScore = Math.max(0, parseInt(ls['rhythmMasterHighScoreV2'], 10) || 0);
      const curScore = Math.max(0, parseInt(read('rhythmMasterHighScoreV2'), 10) || 0);
      const best = Math.max(curScore, incScore);
      if (best > 0) {
        write('rhythmMasterHighScoreV2', String(best));
        stats.highScore = best;
      }
    }

    if (typeof ls['rhythmMasterOffsetMsV1'] === 'string') {
      const curRaw = read('rhythmMasterOffsetMsV1');
      const curVal = parseInt(curRaw, 10) || 0;
      const incVal = parseInt(ls['rhythmMasterOffsetMsV1'], 10);
      if (Number.isFinite(incVal) && (curRaw === null || curVal === 0)) {
        const clamped = clamp(incVal, -200, 200);
        write('rhythmMasterOffsetMsV1', String(clamped));
        stats.gameOffsetMs = clamped;
      }
    }

    if (typeof ls['tempolive.ui-language.v1'] === 'string') {
      const incLang = ls['tempolive.ui-language.v1'];
      if ((incLang === 'zh-Hant' || incLang === 'en') && read('tempolive.ui-language.v1') === null) {
        write('tempolive.ui-language.v1', incLang);
      }
    }

    if (typeof ls['tw.metronome.rhythm-game.volume.v1'] === 'string') {
      const incVol = Number(ls['tw.metronome.rhythm-game.volume.v1']);
      if (Number.isFinite(incVol) && read('tw.metronome.rhythm-game.volume.v1') === null) {
        write('tw.metronome.rhythm-game.volume.v1', String(clamp(Math.round(incVol), 0, 100)));
      }
    }

    if (typeof ls['tempolive.whatsnew.version.v1'] === 'string') {
      const incVer = cleanText(ls['tempolive.whatsnew.version.v1'], 32);
      if (incVer && read('tempolive.whatsnew.version.v1') === null) {
        write('tempolive.whatsnew.version.v1', incVer);
      }
    }

    return stats;
  }

  function base64UrlToBytes(str) {
    const clean = String(str || '').replace(/\s+/g, '');
    const padded = clean.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((clean.length + 3) % 4);
    const bin = root.atob(padded);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i += 1) out[i] = bin.charCodeAt(i);
    return out;
  }

  async function gunzipBase64UrlToJson(b64) {
    const MAX_BYTES = 2 * 1024 * 1024;
    const bytes = base64UrlToBytes(b64);
    if (bytes.byteLength > MAX_BYTES) {
      throw new Error(T('invalidFmt'));
    }
    if (typeof root.DecompressionStream !== 'function') {
      throw new Error(T('noDecomp'));
    }
    const ds = new root.DecompressionStream('gzip');
    const reader = new Blob([bytes]).stream().pipeThrough(ds).getReader();
    const chunks = [];
    let total = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > MAX_BYTES) {
        try { await reader.cancel(); } catch (_) {}
        throw new Error(T('invalidFmt'));
      }
      chunks.push(value);
    }
    const merged = new Uint8Array(total);
    let offset = 0;
    for (const c of chunks) { merged.set(c, offset); offset += c.byteLength; }
    const text = new TextDecoder('utf-8').decode(merged);
    return JSON.parse(text);
  }

  async function decodeTransferText(rawText) {
    const text = String(rawText || '').trim();
    if (!text) throw new Error(T('emptyRaw'));
    if (text.startsWith('#tl-migrate=')) {
      return gunzipBase64UrlToJson(text.slice('#tl-migrate='.length));
    }
    if (text.startsWith('#tl-migrate-raw=')) {
      const bytes = base64UrlToBytes(text.slice('#tl-migrate-raw='.length));
      return JSON.parse(new TextDecoder('utf-8').decode(bytes));
    }
    if (text.startsWith(CODE_PREFIX)) {
      return gunzipBase64UrlToJson(text.slice(CODE_PREFIX.length));
    }
    if (text.startsWith('{')) {
      return JSON.parse(text);
    }
    throw new Error(T('invalidFmt'));
  }

  function cleanRedirectUrl() {
    const u = new URL(root.location.href);
    u.searchParams.delete('migrate');
    if (/^#tl-migrate(?:-raw)?=/.test(u.hash)) u.hash = '';
    return u.href;
  }

  function saveDoneAndReload(stats) {
    root.__TEMPOLIVE_MIGRATING = true;
    try {
      root.sessionStorage.setItem(DONE_SESSION_KEY, JSON.stringify(stats));
    } catch (_) {}
    root.location.replace(cleanRedirectUrl());
  }

  async function importFromText(rawText) {
    const payload = await decodeTransferText(rawText);
    const stats = importPayload(payload);
    saveDoneAndReload(stats);
    return stats;
  }

  function ensureStyles() {
    if (doc.getElementById('tlMigrateStyles')) return;
    const style = doc.createElement('style');
    style.id = 'tlMigrateStyles';
    style.textContent = `
      #tlMigrateOverlay{position:fixed;inset:0;z-index:99999;display:grid;place-items:center;padding:20px;background:rgba(15,17,21,.64);backdrop-filter:blur(6px);font-family:inherit}
      #tlMigrateCard{width:min(460px,100%);max-height:92dvh;overflow-y:auto;background:var(--panel,var(--card,#ffffff));color:var(--ink,#171717);border:1px solid var(--line,#d8d8d4);border-radius:20px;padding:24px 20px;box-shadow:0 24px 64px rgba(0,0,0,.32);display:grid;gap:12px}
      #tlMigrateCard h2{margin:0;font-size:20px;line-height:1.35;font-weight:700;text-wrap:balance;line-break:strict;overflow-wrap:break-word}
      #tlMigrateCard p{margin:0;font-size:13.5px;line-height:1.65;color:var(--muted,#5e5e5a);text-wrap:balance;line-break:strict;overflow-wrap:break-word}
      #tlMigrateCard .clause{display:inline-block;max-width:100%}
      #tlMigrateCard .keep{white-space:nowrap}
      html[lang="en"] #tlMigrateCard .clause,html[lang="en"] #tlMigrateBanner .clause{display:inline}
      html[lang="en"] #tlMigrateCard .keep,html[lang="en"] #tlMigrateBanner .keep{white-space:normal}
      .tl-mig-actions{display:grid;gap:10px;margin-top:4px}
      .tl-mig-divider{text-align:center;font-size:12px;color:var(--muted,#6b6b66);margin:2px 0;text-wrap:balance;line-break:strict;overflow-wrap:break-word}
      #tlMigrateCard textarea{width:100%;min-height:84px;padding:10px 12px;border-radius:12px;border:1px solid var(--line,#d4d4cf);background:var(--soft,#f5f5f2);color:var(--ink,#171717);font-family:ui-monospace,Consolas,monospace;font-size:12px;line-height:1.45;resize:vertical;box-sizing:border-box;overflow-wrap:anywhere}
      .tl-mig-status{font-size:13px;line-height:1.55;padding:10px 12px;border-radius:10px;background:var(--soft,#f3f3ef);border:1px solid var(--line,#d8d8d4);color:var(--ink,#171717);text-wrap:balance;line-break:strict;overflow-wrap:break-word}
      .tl-mig-status[data-kind="err"]{border-color:#c2410c;color:#9a3412;background:#fff7ed}
      html[data-theme="dark"] .tl-mig-status[data-kind="err"]{background:#3a1d10;color:#fed7aa;border-color:#ea580c}
      .tl-mig-spinner{width:28px;height:28px;margin:4px auto;border:3px solid var(--line,#d8d8d4);border-top-color:var(--ink,#171717);border-radius:50%;animation:tlMigSpin .8s linear infinite}
      @keyframes tlMigSpin{to{transform:rotate(360deg)}}
      @media(prefers-reduced-motion:reduce){.tl-mig-spinner{animation:none}}
      body.tl-migrate-banner-open #installHint{display:none!important}
      #tlMigrateBanner{position:fixed;left:50%;bottom:calc(18px + env(safe-area-inset-bottom,0px));transform:translateX(-50%);z-index:99998;width:min(540px,calc(100% - 28px));display:flex;align-items:center;justify-content:space-between;gap:12px;padding:12px 14px;border-radius:14px;background:var(--ink,#171717);color:var(--bg,#ffffff);box-shadow:0 16px 40px rgba(0,0,0,.28);font-size:13.5px;line-height:1.5;text-wrap:balance;line-break:strict;overflow-wrap:break-word}
      #tlMigrateBanner .clause{display:inline-block;max-width:100%}
      #tlMigrateBanner .keep{white-space:nowrap}
      #tlMigrateBanner button{flex-shrink:0;border:1px solid currentColor;background:transparent;color:inherit;border-radius:9px;padding:6px 12px;font-size:12.5px;font-weight:600;cursor:pointer}
    `;
    doc.head.appendChild(style);
  }

  function removeOverlay() {
    if (escHandler) {
      doc.removeEventListener('keydown', escHandler);
      escHandler = null;
    }
    doc.getElementById('tlMigrateOverlay')?.remove();
  }

  let escHandler = null;
  function createOverlay(opts = {}) {
    ensureStyles();
    removeOverlay();
    const overlay = doc.createElement('div');
    overlay.id = 'tlMigrateOverlay';
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.setAttribute('aria-labelledby', 'tlMigrateHeading');
    const card = doc.createElement('div');
    card.id = 'tlMigrateCard';
    overlay.appendChild(card);
    doc.body.appendChild(overlay);
    if (opts.onClose) {
      escHandler = e => {
        if (e.key === 'Escape') {
          e.preventDefault();
          opts.onClose();
        }
      };
      doc.addEventListener('keydown', escHandler);
    }
    return { overlay, card };
  }

  function setZhSemantic(el, text) {
    if (!el) return;
    if (getLang() !== 'zh-Hant') { el.textContent = text; return; }
    const ZH_HTML = {
      [STRINGS['zh-Hant'].modalDesc]: '<span class="clause">貼上在舊網址複製的<span class="keep">「搬家代碼」</span>，</span><span class="clause">或選擇下載的 <span class="keep">.json 紀錄檔</span>；</span><span class="clause">系統會安全合併現有資料，不會覆蓋較高遊戲分數。</span>',
      [STRINGS['zh-Hant'].importingMsg]: '<span class="clause">請稍候，</span><span class="clause">正在本機安全合併至目前瀏覽器。</span>',
      [STRINGS['zh-Hant'].failMsg]: '<span class="clause">請確認貼上的是完整的搬家代碼，</span><span class="clause">或選擇 <span class="keep">TEMPOLIVE</span> 匯出的 <span class="keep">.json 檔案</span>。</span>',
      [STRINGS['zh-Hant'].emptyClip]: '<span class="clause">剪貼簿目前是空的，</span><span class="clause">請先回舊網址點<span class="keep">「複製搬家代碼」</span>。</span>',
      [STRINGS['zh-Hant'].manualPasteHint]: '<span class="clause">請長按上方輸入框點<span class="keep">「貼上」</span>，</span><span class="clause">再按<span class="keep">「匯入貼上的代碼」</span>。</span>',
      [STRINGS['zh-Hant'].recvMsg]: '<span class="clause">請保持這個視窗開啟，</span><span class="clause">完成後會自動回到 <span class="keep">TEMPOLIVE</span>。</span>',
      [STRINGS['zh-Hant'].fallbackMsg]: '<span class="clause">沒有自動收到舊網址資料</span><span class="clause">（<span class="keep">iOS 主畫面 App</span> 或隱私設定會隔離跨網域視窗）。</span><span class="clause">請貼上搬家代碼或選擇 <span class="keep">.json 檔案</span>匯入。</span>',
      [STRINGS['zh-Hant'].errMsg]: '<span class="clause">請改用搬家代碼或下載的 <span class="keep">.json 檔案</span>重新匯入，</span><span class="clause">原本在舊網址的資料仍完整保留。</span>',
      [STRINGS['zh-Hant'].hashFailMsg]: '<span class="clause">請改用搬家代碼或下載的 <span class="keep">.json 檔案</span>匯入，</span><span class="clause">舊網址的紀錄不會遺失。</span>'
    };
    if (Object.prototype.hasOwnProperty.call(ZH_HTML, text)) el.innerHTML = ZH_HTML[text];
    else el.textContent = text;
  }

  function showLoadingOverlay(title, message) {
    const { card } = createOverlay();
    const spinner = doc.createElement('div');
    spinner.className = 'tl-mig-spinner';
    const h = doc.createElement('h2');
    h.id = 'tlMigrateHeading';
    h.style.textAlign = 'center';
    h.textContent = title;
    const p = doc.createElement('p');
    p.style.textAlign = 'center';
    setZhSemantic(p, message);
    card.append(spinner, h, p);
  }

  function openImportModal(opts = {}) {
    const isRouteMode = !!opts.routeMode;
    const closeModal = () => {
      if (isRouteMode) root.location.replace(cleanRedirectUrl());
      else removeOverlay();
    };
    const { card } = createOverlay({ onClose: closeModal });
    const title = doc.createElement('h2');
    title.id = 'tlMigrateHeading';
    title.textContent = opts.title || T('modalTitle');
    const desc = doc.createElement('p');
    setZhSemantic(desc, opts.message || T('modalDesc'));

    const actions = doc.createElement('div');
    actions.className = 'tl-mig-actions';

    const pasteBtn = doc.createElement('button');
    pasteBtn.type = 'button';
    pasteBtn.className = 'btn primary full';
    pasteBtn.textContent = T('pasteBtn');

    const divLabel = doc.createElement('div');
    divLabel.className = 'tl-mig-divider';
    divLabel.textContent = T('divider');

    const textarea = doc.createElement('textarea');
    textarea.placeholder = T('placeholder');
    textarea.setAttribute('aria-label', T('codeLabel'));

    const submitCodeBtn = doc.createElement('button');
    submitCodeBtn.type = 'button';
    submitCodeBtn.className = 'btn full';
    submitCodeBtn.textContent = T('submitCode');

    const fileInput = doc.createElement('input');
    fileInput.type = 'file';
    fileInput.accept = 'application/json,.json,text/plain';
    fileInput.hidden = true;

    const fileBtn = doc.createElement('button');
    fileBtn.type = 'button';
    fileBtn.className = 'btn full';
    fileBtn.textContent = T('fileBtn');

    const cancelBtn = doc.createElement('button');
    cancelBtn.type = 'button';
    cancelBtn.className = 'text-btn';
    cancelBtn.textContent = isRouteMode ? T('cancelRoute') : T('cancel');

    const statusEl = doc.createElement('div');
    statusEl.className = 'tl-mig-status';
    statusEl.hidden = true;

    function setStatus(text, kind) {
      statusEl.hidden = !text;
      setZhSemantic(statusEl, text || '');
      if (kind) statusEl.dataset.kind = kind;
      else delete statusEl.dataset.kind;
    }

    async function runImport(raw) {
      setStatus('');
      showLoadingOverlay(T('importingTitle'), T('importingMsg'));
      try {
        await importFromText(raw);
      } catch (err) {
        openImportModal({
          routeMode: isRouteMode,
          title: T('failTitle'),
          message: (err?.message ? err.message + ' — ' : '') + T('failMsg')
        });
      }
    }

    pasteBtn.addEventListener('click', async () => {
      try {
        if (!navigator.clipboard?.readText) throw new Error('clipboard');
        const clip = await navigator.clipboard.readText();
        if (!String(clip || '').trim()) {
          setStatus(T('emptyClip'), 'err');
          return;
        }
        await runImport(clip);
      } catch (_) {
        textarea.focus();
        setStatus(T('manualPasteHint'), '');
      }
    });

    submitCodeBtn.addEventListener('click', () => {
      const val = textarea.value.trim();
      if (!val) {
        setStatus(T('emptyInput'), 'err');
        textarea.focus();
        return;
      }
      runImport(val);
    });

    fileBtn.addEventListener('click', () => {
      fileInput.value = '';
      fileInput.click();
    });

    fileInput.addEventListener('change', async () => {
      const file = fileInput.files?.[0];
      if (!file) return;
      if (file.size > 2 * 1024 * 1024) {
        setStatus(T('fileErr') + '2 MB limit', 'err');
        return;
      }
      try {
        const text = await file.text();
        await runImport(text);
      } catch (err) {
        setStatus(T('fileErr') + (err?.message || T('retry')), 'err');
      }
    });

    cancelBtn.addEventListener('click', () => {
      if (isRouteMode) root.location.replace(cleanRedirectUrl());
      else removeOverlay();
    });

    actions.append(pasteBtn, divLabel, textarea, submitCodeBtn, fileInput, fileBtn, cancelBtn);
    card.append(title, desc, actions, statusEl);
  }

  function startPostMessageReceiver() {
    showLoadingOverlay(T('recvTitle'), T('recvMsg'));
    let finished = false;
    let attempts = 0;
    const targetOpenerOrigin = isLocalHost(root.location.hostname) ? '*' : PROD_SOURCE_ORIGIN;

    const ping = () => {
      if (finished || !root.opener) return;
      try {
        root.opener.postMessage({ type: 'tl-migrate-ready', version: VERSION }, targetOpenerOrigin);
      } catch (_) {}
    };

    const timer = root.setInterval(() => {
      attempts += 1;
      if (finished) {
        root.clearInterval(timer);
        return;
      }
      if (!root.opener || attempts > 25) {
        root.clearInterval(timer);
        openImportModal({
          routeMode: true,
          title: T('fallbackTitle'),
          message: T('fallbackMsg')
        });
        return;
      }
      ping();
    }, 400);

    root.addEventListener('message', async event => {
      if (finished) return;
      if (!isAllowedOrigin(event.origin)) return;
      const data = event.data;
      if (!data || data.type !== 'tl-migrate-payload') return;
      finished = true;
      root.clearInterval(timer);
      try {
        const stats = importPayload(data.payload);
        try {
          event.source?.postMessage({ type: 'tl-migrate-ack', ok: true, stats }, event.origin);
        } catch (_) {}
        saveDoneAndReload(stats);
      } catch (err) {
        try {
          event.source?.postMessage({ type: 'tl-migrate-ack', ok: false, error: String(err?.message || err) }, event.origin);
        } catch (_) {}
        openImportModal({
          routeMode: true,
          title: T('errTitle'),
          message: T('errMsg')
        });
      }
    });

    ping();
  }

  function maybeShowDoneBanner() {
    let raw = null;
    try {
      raw = root.sessionStorage.getItem(DONE_SESSION_KEY);
      if (raw) root.sessionStorage.removeItem(DONE_SESSION_KEY);
    } catch (_) {
      return;
    }
    if (!raw) return;
    const stats = safeParse(raw);
    if (!stats) return;
    ensureStyles();
    const parts = [];
    if (stats.customSongs > 0) parts.push(T('songs')(stats.customSongs));
    else if (stats.songs > 0) parts.push(T('songs')(stats.songs));
    if (Number(stats.latencyMs) !== 0 && Number.isFinite(Number(stats.latencyMs))) parts.push(T('latency')(Number(stats.latencyMs)));
    if (Number(stats.gameOffsetMs) !== 0 && Number.isFinite(Number(stats.gameOffsetMs))) parts.push(T('gameOffset')(Number(stats.gameOffsetMs)));
    if (stats.customPhrases > 0) parts.push(T('phrases')(stats.customPhrases));
    if (stats.customInstruments > 0) parts.push(T('instruments')(stats.customInstruments));
    if (stats.highScore > 0) parts.push(T('highScore')(stats.highScore));
    const detail = parts.length ? T('openParen') + parts.join(T('sep')) + T('closeParen') : T('prefsFallback');

    const banner = doc.createElement('div');
    banner.id = 'tlMigrateBanner';
    banner.setAttribute('role', 'status');
    banner.setAttribute('aria-live', 'polite');
    const dismissBanner = () => {
      banner.remove();
      doc.body.classList.remove('tl-migrate-banner-open');
    };
    const msg = doc.createElement('span');
    msg.textContent = T('donePrefix') + detail;
    const close = doc.createElement('button');
    close.type = 'button';
    close.textContent = T('gotIt');
    close.addEventListener('click', dismissBanner);
    banner.append(msg, close);
    doc.body.classList.add('tl-migrate-banner-open');
    doc.body.appendChild(banner);
    root.setTimeout(() => {
      if (banner.isConnected) dismissBanner();
    }, 12000);
  }

  function bindSettingsButton() {
    const btn = doc.getElementById('openMigrateImportBtn');
    if (!btn || btn.dataset.boundMigrate) return;
    btn.dataset.boundMigrate = '1';
    btn.addEventListener('click', () => {
      const settingsDlg = doc.getElementById('settingsDialog');
      if (settingsDlg?.open) {
        try { settingsDlg.close(); } catch (_) {}
      }
      openImportModal({ routeMode: false });
    });
  }

  async function boot() {
    bindSettingsButton();
    const params = new URLSearchParams(root.location.search);
    const hash = root.location.hash || '';

    if (hash.startsWith('#tl-migrate=') || hash.startsWith('#tl-migrate-raw=')) {
      showLoadingOverlay(T('hashTitle'), T('hashMsg'));
      try {
        await importFromText(hash);
      } catch (_) {
        openImportModal({
          routeMode: true,
          title: T('hashFailTitle'),
          message: T('hashFailMsg')
        });
      }
      return;
    }

    const migrateMode = params.get('migrate');
    if (migrateMode === '1') {
      startPostMessageReceiver();
      return;
    }
    if (migrateMode === 'file') {
      openImportModal({ routeMode: true });
      return;
    }

    maybeShowDoneBanner();
  }

  root.TempoliveMigrate = Object.freeze({
    openImportModal,
    importFromText,
    decodeTransferText,
    importPayload,
    ownsKey,
    isActive
  });

  if (doc.readyState === 'loading') {
    doc.addEventListener('DOMContentLoaded', boot, { once: true });
  } else {
    boot();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
