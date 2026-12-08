/* TEMPOLIVE Launch Safety, Address Normalization & Install Controller */
(function () {
    'use strict';
    function normalizePublicAddress() {
        try {
            if (window.top !== window.self)
                return;
            if (document.querySelector('meta[name="tempolive-test-build"]'))
                return;
            var url = new URL(window.location.href);
            if (url.origin !== 'https://chien930207-cyber.github.io')
                return;
            if (!['/TEMPOLIVE/', '/TEMPOLIVE/index.html', '/TEMPOLIVE/live.html',
                '/TEMPOLIVE/tempolive.html', '/TEMPOLIVE/tempolive-interface.html'].includes(url.pathname))
                return;
            url.pathname = '/TEMPOLIVE/index.html';
            url.searchParams.set('share', 'line-v234');
            if (url.href !== window.location.href) {
                window.history.replaceState(window.history.state, '', url.href);
            }
        }
        catch (_) {
        }
    }
    normalizePublicAddress();
    window.addEventListener('pageshow', normalizePublicAddress);
})();

(function () {
    'use strict';
    const ROOT = location.pathname.startsWith('/TEMPOLIVE/') ? '/TEMPOLIVE/' : '/';
    const RELEASE = 'launch-r2';
    const supportedLocation = /^https?:$/.test(location.protocol) && location.pathname.startsWith(ROOT);
    const state = { release: RELEASE, manifestState: 'pending', manifestError: '', workerRegistered: false, workerError: '', workerScope: '', expectedIdentity: '/TEMPOLIVE/', startPath: ROOT + 'index.html' };
    let activeCheck = null;
    function emit() { window.dispatchEvent(new Event('tempolive:launch-safety')); }
    function snapshot() {
        const controller = navigator.serviceWorker?.controller?.scriptURL || '';
        return { ...state, pageURL: location.href,
            manifestURL: document.querySelector('link[rel="manifest"]')?.href || '',
            controllerURL: controller,
            controlledByTempolive: !!controller && new URL(controller).pathname === ROOT + 'tempolive-launch-sw.js',
            installAllowed: supportedLocation && state.manifestState === 'valid' };
    }
    function checkManifest() {
        if (activeCheck)
            return activeCheck;
        if (!supportedLocation) {
            state.manifestState = 'unsupported';
            emit();
            return Promise.resolve(snapshot());
        }
        activeCheck = (async () => {
            const abort = new AbortController();
            const timer = setTimeout(() => abort.abort(), 8000);
            try {
                const link = document.querySelector('link[rel="manifest"]');
                if (!link)
                    throw new Error('Missing TEMPOLIVE manifest');
                const manifestURL = new URL(link.href, location.href);
                if (manifestURL.origin !== location.origin || manifestURL.pathname !== ROOT + 'site.webmanifest') {
                    state.manifestState = 'invalid';
                    throw new Error('Manifest outside TEMPOLIVE');
                }
                const response = await fetch(manifestURL.href, { cache: 'no-store', redirect: 'error', credentials: 'same-origin', signal: abort.signal });
                if (!response.ok)
                    throw new Error('Manifest HTTP ' + response.status);
                const manifest = await response.json();
                const identity = new URL(manifest.id, location.origin + '/').href;
                const start = new URL(manifest.start_url, manifestURL).href;
                const scope = new URL(manifest.scope, manifestURL).href;
                const expectedBase = location.origin + (manifest.id === '/TEMPOLIVE/' ? '/TEMPOLIVE/' : ROOT);
                const valid = manifest.name === 'TEMPOLIVE' && manifest.short_name === 'TEMPOLIVE' &&
                    (manifest.id === '/TEMPOLIVE/' || manifest.id === ROOT) &&
                    identity === expectedBase &&
                    start === expectedBase + 'index.html' && scope === expectedBase &&
                    Array.isArray(manifest.icons) && manifest.icons.length > 0 && manifest.icons.every(icon => {
                    const u = new URL(icon.src, manifestURL);
                    return u.origin === location.origin && u.pathname.startsWith(manifest.id === '/TEMPOLIVE/' ? '/TEMPOLIVE/' : ROOT);
                });
                state.manifestState = valid ? 'valid' : 'invalid';
                state.manifestError = valid ? '' : 'Manifest identity, launch URL, scope or icons do not match TEMPOLIVE';
            }
            catch (error) {
                if (state.manifestState !== 'invalid')
                    state.manifestState = 'unavailable';
                state.manifestError = String(error?.message || error);
            }
            finally {
                clearTimeout(timer);
                emit();
            }
            return snapshot();
        })().finally(() => { activeCheck = null; });
        return activeCheck;
    }
    async function registerGuard() {
        if (!supportedLocation || !window.isSecureContext || !('serviceWorker' in navigator))
            return;
        try {
            const registration = await navigator.serviceWorker.register(ROOT + 'tempolive-launch-sw.js', { scope: ROOT, updateViaCache: 'none' });
            state.workerRegistered = true;
            state.workerScope = registration.scope;
            state.workerError = '';
            emit();
        }
        catch (error) {
            state.workerError = String(error?.message || error);
            emit();
        }
    }
    window.TempoliveLaunchSafety = Object.freeze({ snapshot, check: checkManifest });
    navigator.serviceWorker?.addEventListener('controllerchange', () => { emit(); checkManifest(); });
    window.addEventListener('pageshow', event => { if (event.persisted)
        checkManifest(); });
    checkManifest();
    registerGuard();
})();

(function () {
    'use strict';
    const ROOT = location.pathname.startsWith('/TEMPOLIVE/') ? '/TEMPOLIVE/' : '/';
    const test = !!document.querySelector('meta[name="tempolive-test-build"]');
    const appURL = new URL(test ? 'tempolive-share-app-test.html' : (location.protocol === 'file:' ? './index.html' : ROOT + 'index.html'), location.href).href;
    const name = test ? 'TEMPOLIVE TEST' : 'TEMPOLIVE';
    const words = { "zh-Hant": { "installNow": "安裝 App", "iosButton": "加入主畫面", "instructions": "查看安裝方式", "busy": "請在系統視窗確認", "back": "返回節拍器", "standalone": "已在 App 獨立視窗開啟。不需重複安裝。", "accepted": "已向系統確認安裝；請從主畫面或應用程式清單開啟確認。", "event": "瀏覽器已回報安裝事件；請從主畫面或應用程式清單開啟。", "ready": "系統安裝提示已就緒。點「安裝 App」後，在系統視窗確認即可。", "ios": "iPhone／iPad 請在 Safari 使用「分享 → 加入主畫面」。網頁無法自動代按「加入」。", "waiting": "瀏覽器尚未提供安裝提示。可先使用網頁，或依下方教學從瀏覽器選單安裝。", "dismissed": "你已取消系統安裝，未完成安裝。可使用選單，或等待瀏覽器再次提供提示。", "error": "無法開啟系統安裝視窗，未完成安裝。請使用下方瀏覽器選單步驟。", "local": "安裝需要 HTTPS 網址，不能從下載檔案預覽安裝。請上傳完整更新包後開啟此測試頁的 HTTPS 網址。", "testNote": "安裝名稱：TEMPOLIVE TEST。安裝後開啟這個測試版，不導向正式網站。", "prodNote": "使用現有 TEMPOLIVE Logo，安裝後從主畫面開啟。", "copyAddress": "複製這個頁面的網址", "guideIntro": "就在這個頁面完成安裝，不需要開啟另一個網站。", "confirmation": "由你在系統視窗確認；不會在背景自動安裝。" }, "en": { "installNow": "Install app", "iosButton": "Add to Home Screen", "instructions": "How to install", "busy": "Confirm in the system dialog", "back": "Back to metronome", "standalone": "Running in the standalone app window. No reinstall is needed.", "accepted": "Installation accepted. Open the app from your Home Screen or app list to verify.", "event": "The browser reported an installation event. Open the app from your Home Screen or app list.", "ready": "The system install prompt is ready. Choose Install app, then confirm in the system dialog.", "ios": "On iPhone/iPad, use Safari: Share > Add to Home Screen. A web button cannot confirm Add for you.", "waiting": "The browser has not offered an install prompt yet. Use the page for a while or follow the browser-menu instructions below.", "dismissed": "Installation was cancelled. Use the browser menu or wait for a new install prompt.", "error": "The system install dialog could not open. Installation is not complete; use the menu instructions below.", "local": "Installation requires an HTTPS page, not a downloaded-file preview. Upload the complete update and open this test page over HTTPS.", "testNote": "Installs as TEMPOLIVE TEST and launches this test page, not the production site.", "prodNote": "Uses the existing TEMPOLIVE logo. Launch from your Home Screen after installation.", "copyAddress": "Copy this page address", "guideIntro": "Install this page directly. There is no need to open a different website.", "confirmation": "You confirm in the system dialog. Nothing is installed automatically." } };
    const mode = window.matchMedia('(display-mode: standalone)');
    const apple = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    let deferred = null, busy = false, result = '', installReported = false;
    const listeners = new Set();
    const standalone = () => navigator.standalone === true || mode.matches;
    const local = () => !window.isSecureContext || !/^https?:$/.test(location.protocol);
    const text = () => words[window.TempoliveI18n?.lang || document.documentElement.lang] || words['zh-Hant'];
    function snapshot() {
        const launchStatus = window.TempoliveLaunchSafety?.snapshot();
        const installSafe = test || !!launchStatus?.installAllowed;
        const code = standalone() ? 'standalone' : local() ? 'local' : busy ? 'busy' : installReported ? 'event' : result === 'accepted' ? 'accepted' : !installSafe ? (launchStatus?.manifestState === 'invalid' ? 'error' : 'waiting') : deferred ? 'ready' : result === 'dismissed' ? 'dismissed' : result === 'error' ? 'error' : apple ? 'ios' : 'waiting';
        return { name, test, appURL, standalone: standalone(), manifestState: launchStatus?.manifestState || 'pending', installSafe, canPrompt: !!deferred && installSafe && !busy && !standalone() && !local(), busy, result, installReported, code, message: text()[code], iconURL: new URL('./apple-touch-icon.png', document.baseURI).href };
    }
    function notify() { for (const fn of listeners) {
        try {
            fn(snapshot());
        }
        catch (e) {
            console.warn('Install status listener failed', e);
        }
    } }
    window.addEventListener('beforeinstallprompt', event => {
        if (typeof event.prompt !== 'function')
            return;
        event.preventDefault();
        deferred = event;
        result = '';
        notify();
    });
    window.addEventListener('appinstalled', () => { installReported = true; deferred = null; busy = false; notify(); });
    mode.addEventListener?.('change', notify);
    window.addEventListener('pageshow', notify);
    window.addEventListener('tempolive:launch-safety', notify);
    function request() {
        if (!snapshot().canPrompt)
            return Promise.resolve({ outcome: standalone() ? 'standalone' : 'unavailable' });
        const event = deferred;
        deferred = null;
        busy = true;
        result = 'prompting';
        let prompt;
        try {
            prompt = event.prompt();
        }
        catch (error) {
            busy = false;
            result = 'error';
            notify();
            return Promise.resolve({ outcome: 'error' });
        }
        notify();
        return Promise.resolve(prompt).then(choice => choice?.outcome ? choice : event.userChoice).then(choice => {
            result = choice?.outcome === 'accepted' ? 'accepted' : choice?.outcome === 'dismissed' ? 'dismissed' : 'error';
            return { outcome: result };
        }).catch(() => { result = 'error'; return { outcome: 'error' }; }).finally(() => { busy = false; notify(); });
    }
    window.TempoliveInstall = Object.freeze({ snapshot, text, request, onChange(fn) { listeners.add(fn); return () => listeners.delete(fn); } });
})();

(() => {
    'use strict';
    const state = { release: '2.6.0-modular-offline', phase: 'initializing', applicationReady: false, error: '' };
    window.TempoliveStartup = Object.freeze({ snapshot: () => ({ ...state }) });
    window.addEventListener('error', event => { if (!state.applicationReady)
        state.error = String(event.error?.message || event.message || 'Initialization error'); });
    function finish() {
        if (state.applicationReady)
            return;
        state.applicationReady = !!(window.MetronomeDiagnostics && window.TempoliveI18n);
        state.phase = state.applicationReady ? 'ready' : 'error';
        if (state.applicationReady)
            window.dispatchEvent(new CustomEvent('tempolive:ready', { detail: { release: state.release } }));
    }
    if (document.readyState !== 'complete') {
        document.addEventListener('DOMContentLoaded', () => queueMicrotask(finish), { once: true });
        window.addEventListener('load', finish, { once: true });
    }
    else
        finish();
})();
