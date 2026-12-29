'use strict';
(() => {
    const dialog = document.getElementById('helpDialog');
    const scroller = document.getElementById('guideScroll');
    const helpButton = document.getElementById('helpBtn');
    const topics = [...dialog.querySelectorAll('.guide-topic')];
    helpButton.addEventListener('click', () => {
        topics.forEach(topic => topic.open = false);
        scroller.scrollTop = 0;
        helpButton.setAttribute('aria-expanded', 'true');
        document.getElementById('guideClose').focus({ preventScroll: true });
    });
    topics.forEach(topic => topic.addEventListener('toggle', () => {
        if (!topic.open)
            return;
        topics.forEach(other => { if (other !== topic)
            other.open = false; });
        requestAnimationFrame(() => {
            if (!dialog.open || !topic.open)
                return;
            const bounds = scroller.getBoundingClientRect(), head = topic.querySelector('summary').getBoundingClientRect();
            if (head.top < bounds.top + 8 || head.top > bounds.top + bounds.height * .3) {
                scroller.scrollTop += head.top - bounds.top - 12;
            }
        });
    }));
    dialog.addEventListener('keydown', event => {
        if (event.key !== 'Tab')
            return;
        const controls = [...dialog.querySelectorAll('button:not(:disabled),summary,a[href],[tabindex]:not([tabindex="-1"])')].filter(el => {
            if (!el.getClientRects().length)
                return false;
            for (let parent = el.parentElement; parent && parent !== dialog; parent = parent.parentElement) {
                if (parent.tagName === 'DETAILS' && !parent.open && !parent.querySelector('summary')?.contains(el))
                    return false;
            }
            return true;
        });
        if (!controls.length)
            return;
        const first = controls[0], last = controls.at(-1);
        if (event.shiftKey && document.activeElement === first) {
            event.preventDefault();
            last.focus();
        }
        else if (!event.shiftKey && document.activeElement === last) {
            event.preventDefault();
            first.focus();
        }
    });
    dialog.addEventListener('close', () => {
        if (dialog.open)
            return;
        helpButton.setAttribute('aria-expanded', 'false');
        helpButton.focus({ preventScroll: true });
    });
})();
;
(() => {
    'use strict';
    const byId = id => document.getElementById(id);
    const app = byId('tourWorkspace'), coach = byId('tourCoach'), stage = byId('tourStage');
    const scroller = byId('tourStageScroller'), preview = byId('tourPreview');
    const button = byId('tutorialBtn'), bodyText = byId('tourStepBody'), title = byId('tourStepTitle');
    const pair = (zh, en) => ({ zh, en }), pick = x => typeof x === 'string' ? x : (I18N.lang === 'en' ? x.en : x.zh);
    const copy = {
        entry: pair('\u64cd\u4f5c\u6559\u5b78', 'Guided tour'), close: pair('\u7d50\u675f\u6559\u5b78', 'Close tutorial'),
        prev: pair('\u4e0a\u4e00\u6b65', 'Back'), next: pair('\u4e0b\u4e00\u6b65', 'Next'), finish: pair('\u5b8c\u6210\u6559\u5b78', 'Finish tour'),
        jump: pair('\u8df3\u5230\u4e3b\u984c', 'Jump to'), readonly: pair('\u770b\u4e00\u904d\u5c31\u597d\uff1b\u6559\u5b78\u4e0d\u6703\u6539\u8a2d\u5b9a\u3001\u958b\u623f\u6216\u9001\u8a0a\u606f\u3002', 'Read along. The tour never changes settings, creates a room or sends a message.'),
        preview: pair('\u6559\u5b78\u793a\u610f', 'Teaching preview'), previewHint: pair('\u4e0d\u6703\u57f7\u884c\u64cd\u4f5c', 'No actions are performed'),
        chapter: [pair('\u5718\u968a\u5408\u4f5c', 'Play together'), pair('\u7bc0\u62cd\u8207\u6b4c\u55ae', 'Metronome & setlist'), pair('\u97f3\u8a0a\u8207\u5916\u89c0', 'Sound & appearance'), pair('\u66f4\u591a\u529f\u80fd', 'More features')],
        busy: pair('\u8acb\u5148\u95dc\u9589\u76ee\u524d\u8996\u7a97\uff0c\u518d\u958b\u555f\u64cd\u4f5c\u6559\u5b78\u3002', 'Close the current panel before starting the tour.')
    };
    const STEPS = [
        { id: 'rooms', group: 0, target: '#roomCard', title: pair('\u5148\u628a\u5718\u968a\u9023\u8d77\u4f86', 'Bring the band together'), body: pair('\u4e00\u4eba\u5efa\u7acb\u623f\u9593\u7576\u4e3b\u6301\u4eba\uff0c\u53ef\u9ede\u300c\u5206\u4eab\u623f\u9593\u300d\u50b3\u9001\u9023\u7d50\uff0c\u6216\u9ede\u300c\u986f\u793a\u52a0\u5165 QR Code\u300d\u8b93\u5718\u54e1\u6383\u78bc\u52a0\u5165\uff0c\u4e5f\u53ef\u76f4\u63a5\u8f38\u5165\u56db\u4f4d\u4ee3\u78bc\u3002', 'One person creates a room as host and can invite bandmates via Share room, Show join QR code or the four-digit code.'), where: pair('\u4e3b\u756b\u9762 \u2192 \u5718\u968a\u623f\u9593', 'Main screen \u2192 Team room') },
        { id: 'join', group: 0, scene: 'join', title: pair('\u9078\u6a02\u5668\uff0c\u518d\u52a0\u5165', 'Choose your instrument'), body: pair('\u5f9e\u9078\u55ae\u9078\u64c7\u6a02\u5668\u6216\u89d2\u8272\uff0c\u6c92\u5217\u5230\u7684\u9ede\u300c+\u300d\u5373\u53ef\u65b0\u589e\u3002\u5718\u54e1\u8f38\u5165\u56db\u4f4d\u4ee3\u78bc\u6216\u6383\u63cf QR Code \u52a0\u5165\uff1b\u4e3b\u6301\u4eba\u5efa\u623f\u6642\u53ef\u6c7a\u5b9a\u662f\u5426\u958b\u555f live\u50b3\u8a71\u3002', 'Pick an instrument or role from the dropdown, or tap + to add your own. Guests join via the 4-digit code or QR code; hosts choose whether to enable Live talk when creating the room.'), where: pair('\u5efa\u7acb\u623f\u9593 / \u4ee3\u78bc\u52a0\u5165', 'Create room / Join with code') },
        { id: 'sync', group: 0, scene: 'sync', title: pair('\u4e00\u4eba\u63a7\u5236\uff0c\u5168\u5718\u5c08\u5fc3\u8ddf\u62cd', 'One host, distraction-free sync'), body: pair('\u4e3b\u6301\u4eba\u63a7\u5236\u901f\u5ea6\u3001\u64ad\u653e\u8207\u5207\u6b4c\uff1b\u5718\u54e1\u756b\u9762\u6703\u81ea\u52d5\u7cbe\u7c21\u6309\u9215\uff0c\u53ea\u4fdd\u7559\u672c\u6a5f\u97f3\u91cf\u8207\u8033\u6a5f\u6821\u6b63\u3002\u77ed\u66ab\u5207\u51fa\u6216\u95dc\u87a2\u5e55\u4e5f\u6703\u4fdd\u7559\u623f\u9593\u72c0\u614b\u3002', 'The host controls tempo, playback and song changes. Participant screens simplify automatically to focus on volume and headphone sync, and hold room state across brief app switches.'), where: pair('\u5165\u623f\u5f8c \u2192 \u623f\u9593\u8cc7\u8a0a\u8207\u8033\u6a5f\u6821\u6b63', 'After joining \u2192 Room status & Headphone sync') },
        { id: 'talk-target', group: 0, scene: 'recipients', title: pair('\u4e3b\u6301\u4eba\u5c08\u7528\u7684 live\u50b3\u8a71', 'Host-only Live talk'), body: pair('live\u50b3\u8a71\u50c5\u9650\u4e3b\u6301\u4eba\u958b\u555f\u8207\u767c\u9001\uff1b\u5165\u623f\u5f8c\u9ede\u53f3\u5074 live\u50b3\u8a71\uff0c\u5148\u9078\u6a02\u5668\u6216\u300c\u5168\u90e8\u4eba\u300d\u3002\u5718\u54e1\u7aef\u53ea\u8ca0\u8cac\u63a5\u6536\u8207\u8a9e\u97f3\u64ad\u5831\u3002', 'Only the host can enable and send Live talk cues. Open the side tab after joining and pick an instrument or Everyone; participants receive text and spoken alerts.'), where: pair('\u5165\u623f\u5f8c \u2192 \u53f3\u5074 live\u50b3\u8a71', 'After joining \u2192 Side live talk tab') },
        { id: 'talk-message', group: 0, scene: 'phrases', title: pair('\u9ede\u77ed\u53e5\uff0c\u5c31\u81ea\u52d5\u50b3\u51fa', 'Tap a phrase to send'), body: pair('\u4e3b\u6301\u4eba\u9078\u77ed\u53e5\u5c31\u9001\u51fa\u4e26\u6536\u8d77\uff0c\u4e0d\u7528\u518d\u78ba\u8a8d\u3002\u4e5f\u80fd\u81ea\u8a02\u8a0a\u606f\uff1b\u5718\u54e1\u53ef\u5148\u555f\u7528\u8a9e\u97f3\u8a66\u807d\uff0c\u50b3\u8a71\u4e0d\u6703\u505c\u4e0b\u7bc0\u62cd\u3002', 'The host taps a phrase to send immediately and close the drawer, or enters a custom message. Bandmates can enable speech to hear alerts without stopping the beat.'), where: pair('live\u50b3\u8a71 \u2192 \u77ed\u53e5 / \u8a9e\u97f3\u8a2d\u5b9a', 'Live talk \u2192 Phrases / Voice options') },
        { id: 'tempo', group: 1, target: '.tempo-zone', title: pair('\u5148\u6c7a\u5b9a\u901f\u5ea6', 'Set your tempo'), body: pair('\u8f38\u5165 40\u2013300 BPM\uff0c\u6216\u7528\u52a0\u6e1b\u9375\u3001\u6ed1\u687f\u8abf\u6574\u3002\u9019\u88e1\u7684 BPM \u4ee5\u56db\u5206\u97f3\u7b26\u70ba\u57fa\u6e96\uff1b\u4e0d\u7528\u505c\u4e0b\u4f86\u624d\u80fd\u6539\u901f\u5ea6\u3002', 'Enter 40\u2013300 BPM, or use the +/\u2212 buttons and slider. BPM uses the quarter note as its reference. Tempo can change during playback.'), where: pair('\u7bc0\u62cd\u5668 \u2192 BPM \u5927\u6578\u5b57', 'Metronome \u2192 BPM display') },
        { id: 'play-tap', group: 1, target: '.transport', title: pair('\u64ad\u653e\uff0c\u6216\u9ede\u51fa\u4f60\u7684\u901f\u5ea6', 'Play, or tap your tempo'), body: pair('\u4e0a\u65b9\u70ba\u300c\u958b\u59cb\u7bc0\u62cd\uff0f\u505c\u6b62\u64ad\u653e\u300d\uff0c\u4e2d\u9593\u5169\u500b\u5927\u5716\u793a\u53ef\u5feb\u901f\u5207\u63db\u4e0a\u4e00\u9996\uff0f\u4e0b\u4e00\u9996\uff0c\u4e0b\u65b9\u70ba\u300c\u9ede\u6309\u6e2c\u901f\u300d\u3002\u9023\u9ede\u6e2c\u901f\u81f3\u5c11\u5169\u6b21\uff0c\u5373\u53ef\u4f30\u7b97 BPM\u3002', 'Start/Stop is at the top, two large icons in the middle quickly switch to the previous or next song, and Tap tempo is below. Tap at least twice to estimate your BPM.'), where: pair('\u7bc0\u62cd\u5668 \u2192 \u64ad\u653e\u8207\u5207\u6b4c\u6309\u9215', 'Metronome \u2192 Main controls') },
        { id: 'rhythm', group: 1, target: '.settings-grid', title: pair('\u8a2d\u5b9a\u6bcf\u5c0f\u7bc0\u600e\u9ebc\u6578', 'Choose how the beat is divided'), body: pair('\u62cd\u865f\u6c7a\u5b9a\u6bcf\u5c0f\u7bc0\u7684\u62cd\u6578\u8207\u97f3\u7b26\u55ae\u4f4d\u3002\u7d30\u5206\u53ef\u9078\u56db\u5206\u3001\u516b\u5206\u6216\u5341\u516d\u5206\uff1b\u958b\u59cb\u524d\u60f3\u5148\u6578\u62cd\uff0c\u5c31\u8a2d\u9810\u5099\u62cd\u3002', 'Time signature sets the beats and beat unit in each bar. Choose quarter-, eighth- or sixteenth-note subdivision. Add a count-in to hear a lead-in before starting.'), where: pair('\u62cd\u865f / \u97f3\u7b26\u7d30\u5206 / \u9810\u5099\u62cd', 'Time signature / Subdivision / Count-in') },
        { id: 'accents', group: 1, target: '#beats', title: pair('\u6bcf\u4e00\u62cd\u90fd\u53ef\u8abf\u8f15\u91cd', 'Set the accent of each beat'), body: pair('\u9ede\u62cd\u9ede\u53ef\u5207\u63db\u300c\u4e00\u822c \u2192 \u91cd\u97f3 \u2192 \u975c\u97f3\u300d\u3002\u5207\u6b4c\u4e0d\u6703\u91cd\u8a2d\u76ee\u524d\u7684\u8f15\u91cd\u97f3\uff1b\u62cd\u6578\u6539\u8b8a\u4e5f\u6703\u5ef6\u7e8c\u4f60\u7684\u9078\u64c7\u3002', 'Tap a beat to cycle Unaccented \u2192 Accented \u2192 Muted. Changing songs keeps your current accent choices, even when the number of beats changes.'), where: pair('BPM \u4e0b\u65b9 \u2192 \u62cd\u9ede\u65b9\u584a', 'Below BPM \u2192 Beat buttons') },
        { id: 'volume', group: 1, target: '.main-volume', title: pair('\u8abf\u81ea\u5df1\u807d\u5230\u7684\u97f3\u91cf', 'Adjust only your own volume'), body: pair('\u9019\u689d\u6ed1\u687f\u53ea\u5f71\u97ff\u9019\u53f0\u88dd\u7f6e\u7684\u7bc0\u62cd\u8072\uff0c\u4e0d\u6703\u6539\u5176\u4ed6\u5718\u54e1\u3002\u8a9e\u97f3\u50b3\u8a71\u548c\u5c0f\u904a\u6232\u6709\u5404\u81ea\u7684\u97f3\u91cf\u3002', 'This slider changes the metronome volume on this device only, not anyone else\u2019s. Live talk and the rhythm game each have their own volume control.'), where: pair('\u4e3b\u756b\u9762 \u2192 \u672c\u6a5f\u97f3\u91cf', 'Main screen \u2192 Local volume') },
        { id: 'setlist', group: 1, target: '#songList', title: pair('\u6b4c\u55ae\u5148\u6392\u597d\uff0c\u73fe\u5834\u5c11\u64cd\u4f5c', 'Prepare the setlist first'), body: pair('\u9ede\u6b4c\u540d\u6216\u524d\u4e00\u9996\uff0f\u4e0b\u4e00\u9996\u5207\u63db\uff1b\u6309\u4f4f\u6b4c\u66f2\u5de6\u5074\u53ef\u62d6\u66f3\u6392\u5e8f\uff0c\u5f80\u53f3\u6ed1\u53ef\u5feb\u901f\u522a\u9664\u3002\u64ad\u653e\u4e2d\u5207\u6b4c\u6703\u63a5\u5728\u5c0f\u7bc0\u4ea4\u754c\u3002', 'Tap a song or Previous/Next to switch at a bar boundary. Drag the left handle to reorder songs, or swipe right to delete quickly.'), where: pair('\u6b4c\u66f2\u6e05\u55ae \u2192 \u6b4c\u540d\u3001\u62d6\u66f3\u8207\u53f3\u6ed1', 'Setlist \u2192 Songs, drag & swipe') },
        { id: 'save-song', group: 1, scene: 'song', title: pair('\u628a\u6b4c\u540d\u8207\u7bc0\u594f\u5b58\u8d77\u4f86', 'Save a song and its rhythm'), body: pair('\u65b0\u589e\u6216\u7de8\u8f2f\u6b4c\u66f2\uff0c\u53ef\u8a2d\u6b4c\u540d\u3001\u901f\u5ea6\u3001\u62cd\u865f\u8207\u6392\u5e8f\u3002\u4e3b\u756b\u9762\u81e8\u6642\u8abf\u597d\u5f8c\uff0c\u7528\u300c\u5132\u5b58\u76ee\u524d\u8a2d\u5b9a\u300d\u66f4\u65b0\u9019\u9996\u6b4c\u3002', 'Add or edit a song to set its name, tempo, time signature and order. After changing the live settings, use Save current settings to update that song\u2019s preset.'), where: pair('\u65b0\u589e\u6b4c\u66f2 / \u7de8\u8f2f / \u5132\u5b58\u76ee\u524d\u8a2d\u5b9a', 'Add song / Edit / Save current settings') },
        { id: 'backup', group: 1, target: '.song-tools', title: pair('\u63db\u88dd\u7f6e\u524d\uff0c\u5148\u5099\u4efd', 'Back up before changing devices'), body: pair('\u6b4c\u55ae\u8207\u500b\u4eba\u8a2d\u5b9a\u5b58\u5728\u9019\u500b\u700f\u89bd\u5668\uff0c\u4e0d\u6703\u81ea\u52d5\u96f2\u7aef\u540c\u6b65\u3002\u532f\u51fa\u53ef\u5099\u4efd\u6b4c\u55ae\uff1b\u532f\u5165\u6703\u53d6\u4ee3\u539f\u6b4c\u55ae\uff0c\u8acb\u5148\u7559\u4e00\u4efd\u3002', 'Setlists and preferences are stored in this browser, not synced to the cloud. Export a setlist backup first: importing replaces the current setlist.'), where: pair('\u6b4c\u55ae\u4e0b\u65b9 \u2192 \u532f\u51fa / \u532f\u5165', 'Below the setlist \u2192 Export / Import') },
        { id: 'appearance', group: 2, scene: 'appearance', title: pair('\u8b93\u756b\u9762\u66f4\u9069\u5408\u73fe\u5834', 'Make the screen easier to follow'), body: pair('\u65b9\u6846\u5716\u793a\u958b\u555f\u73fe\u5834\u653e\u5927\u6a21\u5f0f\uff1a\u986f\u793a BPM \u8207\u52a0\u6e1b\u9375\u3001\u7cbe\u7c21\u62cd\u9ede\u3001\u97f3\u7b26\u7d30\u5206\u3001\u64ad\u653e\u3001\u5927\u578b\u5207\u6b4c\u6309\u9215\u8207\u6e2c\u901f\u3002\u50c5\u986f\u793a\u76ee\u524d\u6b4c\u540d\uff0c\u4e3b\u6301\u4eba\u4e26\u4fdd\u7559\u623f\u9593\u50b3\u8a71\uff1b\u62cd\u865f\u3001\u9810\u5099\u62cd\u8207\u97f3\u91cf\u8acb\u9084\u539f\u5f8c\u8abf\u6574\u3002', 'The frame icon opens stage view with BPM and +/− buttons, compact beat markers, subdivisions, playback, larger song-navigation buttons and Tap tempo. Only the current song title is shown, and room Live talk remains available for the host. Restore the normal view to change time signature, count-in or volume.'), where: pair('\u7bc0\u62cd\u5340\u65b9\u6846\u5716\u793a / \u8a2d\u5b9a \u2192 \u5916\u89c0', 'Metronome frame icon / Settings \u2192 Appearance') },
        { id: 'tones', group: 2, scene: 'tones', title: pair('\u9078\u4e00\u500b\u6e05\u695a\u7684\u62cd\u9ede\u8072', 'Choose a clear click sound'), body: pair('\u6709\u6728\u584a\u3001\u6e05\u6670\u96fb\u5b50\u3001\u725b\u9234\u3001\u77ed\u9234\u8207\u99ac\u6797\u5df4\u3002\u53ef\u9078\u6a19\u6e96\uff0f\u52a0\u5f37\u4e26\u8a66\u807d\uff1b\u6234\u8033\u6a5f\u6642\u5148\u964d\u97f3\u91cf\uff0c\u518d\u6162\u6162\u52a0\u5927\u3002', 'Choose Woodblock, Clear electronic, Cowbell, Short bell or Marimba. Try Standard or Boost and preview the sound. With headphones, start quietly and increase gradually.'), where: pair('\u8a2d\u5b9a \u2192 \u97f3\u8a0a\u8207\u85cd\u7259', 'Settings \u2192 Audio & Bluetooth') },
        { id: 'output', group: 2, scene: 'output', title: pair('\u5148\u78ba\u8a8d\u8072\u97f3\u5f9e\u54ea\u88e1\u51fa\u4f86', 'Check your audio output'), body: pair('\u85cd\u7259\u8033\u6a5f\u5148\u5728\u7cfb\u7d71\u914d\u5c0d\u3002\u8072\u97f3\u6bd4\u5225\u4eba\u6162\u6642\uff0c\u53ef\u8abf\u672c\u6a5f\u6642\u9593\u6821\u6b63\uff1b\u8acb\u4fdd\u6301\u7db2\u9801\u524d\u666f\uff0c\u56de\u4f86\u7121\u8072\u6642\u9ede\u6062\u5fa9\u8072\u97f3\u3002', 'Pair Bluetooth headphones in your system settings first. Use local timing calibration when audio is late. Keep the page in front; use Restore audio if sound is lost after returning.'), where: pair('\u8a2d\u5b9a \u2192 \u8f38\u51fa / \u6642\u9593\u6821\u6b63', 'Settings \u2192 Output / Timing calibration') },
        { id: 'game', group: 3, scene: 'game', title: pair('\u7a7a\u6a94\u73a9\u4e00\u4e0b\u7bc0\u594f\u8a18\u61b6', 'Try the rhythm game'), body: pair('\u9ede\u53f3\u4e0a\u89d2\u904a\u6232\uff0c\u807d 4 \u62cd\u793a\u7bc4\u8207 4 \u62cd\u300c\u9810\u5099 1-2-3-4\u300d\u5f8c\u958b\u6572\uff0c\u9054 85% \u81ea\u52d5\u9032\u4e0b\u4e00\u95dc\u3002\u904a\u73a9\u6642\u66ab\u505c\u672c\u6a5f\u7bc0\u62cd\u8072\uff0c\u7d50\u675f\u5f8c\u4f9d\u539f\u72c0\u614b\u6062\u5fa9\u3002', 'Open the game at top right: hear 4 beats demo and 4-beat count-in, then tap back. Score 85%+ to advance automatically. Local clicks pause during play and restore afterward.'), where: pair('\u53f3\u4e0a\u89d2 \u2192 \u904a\u6232\u5716\u793a', 'Top right \u2192 Game icon') },
        { id: 'language-help', group: 3, target: '.header', title: pair('\u6e96\u5099\u597d\u4e86\uff0c\u56de\u4e3b\u756b\u9762\u8a66\u8a66', 'You\u2019re ready to go'), body: pair('TW / EN \u53ef\u5207\u63db\u8a9e\u8a00\uff0c\u554f\u865f\u53ef\u67e5\u5b8c\u6574\u8aaa\u660e\u3002\u7a7a\u767d\u9375\u64ad\u653e\u3001T \u6e2c\u901f\u3001P \u4e0a\u4e00\u9996\u3001N \u4e0b\u4e00\u9996\u3001F \u653e\u5927\uff1b\u4e4b\u5f8c\u53ef\u96a8\u6642\u518d\u958b\u555f\u6559\u5b78\u3002', 'Use TW / EN to switch languages and ? for the full guide. Shortcuts: Space for playback, T for tap tempo, P/N for previous/next song and F to expand. Reopen this tour anytime.'), where: pair('\u53f3\u4e0a\u89d2\u8a9e\u8a00 / TEMPOLIVE \u65c1\u7684\u554f\u865f', 'Language at top right / ? beside TEMPOLIVE') }
    ];
    let active = false, index = 0, epoch = 0, focusTarget = null, returnState = null, resizeQueued = 0;
    const e = (tag, className, text) => { const node = document.createElement(tag); if (className)
        node.className = className; if (text !== undefined)
        node.textContent = pick(text); return node; };
    function svg(name) { const n = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); n.setAttribute('aria-hidden', 'true'); const use = document.createElementNS(n.namespaceURI, 'use'); use.setAttribute('href', '#' + name); n.append(use); return n; }
    function buttonLook(text, primary = false) { return e('span', 'btn' + (primary ? ' primary' : ''), text); }
    function tile(text, selected = false, hint = null) { const n = e('div', 'tour-demo-tile' + (selected ? ' selected' : '') + (hint ? ' tour-demo-phrase' : '')); n.append(e('span', '', text)); if (hint)
        n.append(e('small', '', hint)); return n; }
    function grid(items, selected = -1, two = false) { const n = e('div', 'tour-preview-grid' + (two ? ' two' : '')); items.forEach((t, i) => n.append(tile(t, i === selected))); return n; }
    function note(text) { return e('p', 'tour-sample-note', text); }
    function field(label, value) { const row = e('div'); row.append(e('label', 'field-label', label)); const x = e('input'); x.value = value; x.setAttribute('readonly', ''); x.tabIndex = -1; row.append(x); return row; }
    function sampleVolume(label, percent) { const row = e('div', 'tour-preview-volume'); row.append(e('span', '', label)); const input = e('input'); input.type = 'range'; input.min = 0; input.max = 100; input.value = percent; input.tabIndex = -1; row.append(input, e('output', '', percent + '%')); return row; }
    function cloneSafe(selector) { const original = document.querySelector(selector); if (!original)
        return e('div'); const n = original.cloneNode(true); for (const el of [n, ...n.querySelectorAll('*')]) {
        if (el.id)
            el.dataset.tourCopy = el.id;
        ['id', 'for', 'aria-labelledby', 'aria-describedby', 'aria-controls', 'data-close', 'data-note', 'data-target', 'data-phrase', 'autofocus', 'hidden'].forEach(a => el.removeAttribute(a));
        if (el.matches('input,button,select,textarea,a,summary'))
            el.tabIndex = -1;
        if (el.matches('button'))
            el.type = 'button';
    } return n; }
    const instruments = [pair('\u92fc\u7434', 'Piano'), pair('\u9375\u76e4', 'Keyboard'), pair('\u6728\u5409\u4ed6', 'Acoustic guitar'), pair('\u96fb\u5409\u4ed6', 'Electric guitar'), pair('\u8c9d\u65af', 'Bass'), pair('\u9f13', 'Drums'), pair('\u4e3b\u9818', 'Worship leader'), pair('\u6b4c\u5531', 'Vocals'), pair('\u97f3\u63a7', 'Sound engineer')];
    function renderScene(scene) {
        preview.replaceChildren();
        preview.inert = true;
        const titleText = STEPS[index].title;
        byId('tourSceneTitle').textContent = pick(titleText);
        preview.setAttribute('aria-label', pick(copy.preview) + ': ' + pick(titleText));
        if (scene === 'join') {
            const roleRow = e('div', 'room-role-row');
            roleRow.style.cssText = 'display:flex;align-items:stretch;gap:8px;margin-bottom:16px';
            const picker = e('select');
            picker.tabIndex = -1;
            picker.style.cssText = 'flex:1;min-width:0';
            const opt = e('option', '', instruments[0]);
            opt.selected = true;
            picker.append(opt);
            const addBtn = e('span', 'btn room-add-role');
            addBtn.style.cssText = 'width:48px;min-width:48px;min-height:48px;padding:12px;border-radius:10px;display:inline-flex;align-items:center;justify-content:center';
            const plusIcon = svg('i-plus');
            plusIcon.style.cssText = 'width:18px;height:18px';
            addBtn.append(plusIcon);
            roleRow.append(picker, addBtn);
            preview.append(
                e('h3', '', pair('\u52a0\u5165\u623f\u9593', 'Join a room')),
                e('label', 'field-label', pair('\u6a02\u5668\uff0f\u89d2\u8272', 'Instrument / role')),
                roleRow,
                e('label', 'field-label', pair('\u623f\u9593\u4ee3\u78bc', 'Room code')),
                e('div', 'tour-preview-code', '4826'),
                e('div', 'tour-demo-callout', pair('\u4e3b\u6301\u4eba\u5efa\u7acb\u623f\u9593\u6642\uff0c\u53ef\u53e6\u5916\u52fe\u9078\u300c\u958b\u555f live\u50b3\u8a71\u300d\u8207\u81ea\u52d5\u64ad\u5831\u3002', 'When creating a room, the host can also enable Live talk and auto-speak.')),
                buttonLook(pair('\u52a0\u5165\u623f\u9593', 'Join room'), true),
                note(pair('4826 \u662f\u6559\u5b78\u7bc4\u4f8b\uff0c\u4e0d\u662f\u5be6\u969b\u623f\u9593\u4ee3\u78bc\uff1b\u4e5f\u53ef\u76f4\u63a5\u6383\u63cf\u4e3b\u6301\u4eba\u7684 QR Code \u52a0\u5165\u3002', '4826 is an example, not a real room code; you can also scan the host\u2019s QR code.'))
            );
        }
        else if (scene === 'sync') {
            preview.append(
                e('h3', '', pair('\u5718\u968a\u623f\u9593', 'Team room')),
                e('span', 'tour-demo-status', pair('\u6821\u6642\u5b8c\u6210 \u00b7 \u55ae\u623f\u6700\u591a\u652f\u63f4 50 \u4eba\u540c\u6b65', 'Synced \u00b7 Up to 50 people per room')),
                e('div', 'tour-preview-code', '4826')
            );
            const inviteRow = e('div', 'tour-preview-grid two');
            inviteRow.style.marginBottom = '14px';
            inviteRow.append(
                buttonLook(pair('\u5206\u4eab\u623f\u9593', 'Share room')),
                buttonLook(pair('\u986f\u793a\u52a0\u5165 QR Code', 'Show join QR code'))
            );
            const members = e('div', 'tour-preview-members');
            [[pair('\u9f13', 'Drums'), pair('\u4e3b\u6301\u4eba', 'Host')], [pair('\u92fc\u7434', 'Piano'), pair('\u53c3\u8207\u8005', 'Participant')], [pair('\u97f3\u63a7', 'Sound engineer'), pair('\u53c3\u8207\u8005', 'Participant')]].forEach(([name, role]) => { const line = e('div', 'tour-preview-member'); line.append(e('strong', '', name), e('small', '', role)); members.append(line); });
            preview.append(
                inviteRow,
                members,
                e('div', 'tour-demo-callout', pair('\u8033\u6a5f\u540c\u6b65\uff1a\u5df2\u6b78\u96f6\uff08\u5fae\u8abf\u4e0d\u5f71\u97ff\u5176\u4ed6\u4eba\uff09', 'Headphone sync: 0 ms (this device only)')),
                buttonLook(pair('\u91cd\u65b0\u6821\u6642', 'Resync')),
                sampleVolume(pair('\u672c\u6a5f\u97f3\u91cf', 'Local volume'), 70),
                note(pair('\u5718\u54e1\u756b\u9762\u6703\u81ea\u52d5\u7cbe\u7c21\uff0c\u96b1\u85cf\u6e2c\u901f\u8207\u5207\u6b4c\u6309\u9215\uff1b\u77ed\u66ab\u5207\u51fa\u6216\u95dc\u87a2\u5e55\u4ecd\u4fdd\u7559\u623f\u9593\u72c0\u614b\u3002', 'Participant screens simplify automatically by hiding tap tempo and song controls, and preserve room state across brief app switches or screen-off.'))
            );
        }
        else if (scene === 'recipients') {
            preview.append(e('h3', '', pair('live\u50b3\u8a71\uff08\u4e3b\u6301\u4eba\u5c08\u7528\uff09', 'Live talk (host only)')), note(pair('\u50c5\u9650\u4e3b\u6301\u4eba\u5f9e\u53f3\u5074\u958b\u555f\u8207\u767c\u9001\uff1b\u5718\u54e1\u7aef\u53ea\u8ca0\u8cac\u63a5\u6536\u64ad\u5831\u3002', 'Only the host can open and send Live talk; guests receive spoken and text alerts.')), e('h4', '', pair('1 / 2 \u00b7 \u8981\u50b3\u7d66\u8ab0\uff1f', '1 / 2 \u00b7 Who is it for?')));
            const g = grid([pair('\u5168\u90e8\u4eba', 'Everyone'), pair('\u92fc\u7434 1', 'Piano 1'), pair('\u92fc\u7434 2', 'Piano 2'), pair('\u96fb\u5409\u4ed6', 'Electric guitar'), pair('\u6b4c\u5531', 'Vocals'), pair('\u97f3\u63a7', 'Sound engineer')], 1, true);
            g.firstElementChild.classList.add('wide');
            preview.append(g, note(pair('\u9019\u662f\u7bc4\u4f8b\u6210\u54e1\uff0c\u4e0d\u6703\u52a0\u5165\u771f\u5be6\u623f\u9593\u3002', 'These are example members. No real room is joined.')));
        }
        else if (scene === 'phrases') {
            preview.append(e('h3', '', pair('live\u50b3\u8a71', 'Live talk')), e('p', 'tour-demo-callout', pair('\u50b3\u7d66 \u00b7 \u92fc\u7434', 'To \u00b7 Piano')), e('h4', '', pair('2 / 2 \u00b7 \u60f3\u8aaa\u4ec0\u9ebc\uff1f', '2 / 2 \u00b7 What do you want to say?')));
            const g = e('div', 'tour-preview-grid two');
            [
                [pair('\u592a\u5feb', 'Too fast'), pair('\u8acb\u6162\u4e00\u9ede', 'Slow down')], [pair('\u592a\u6162', 'Too slow'), pair('\u8acb\u5feb\u4e00\u9ede', 'Speed up')], [pair('\u591a\u4e00\u9ede', 'More'), null], [pair('\u5c11\u4e00\u9ede', 'Less'), null], [pair('\u76e3\u807d\u5927', 'Monitor up'), null], [pair('\u76e3\u807d\u5c0f', 'Monitor down'), null], [pair('\u8981\u5e6b\u5fd9', 'Need help'), null], [pair('\u81ea\u8a02\u8a0a\u606f', 'Custom message'), null]
            ].forEach(([label, hint]) => g.append(tile(label, false, hint)));
            preview.append(g, e('div', 'tour-demo-callout', pair('\u9f13\u624b\u9078\u300c\u592a\u6162\u300d\uff1a\u300c\u9f13\u624b\u8aaa\uff0c\u92fc\u7434\uff0c\u5feb\u4e00\u9ede\u3002\u300d', 'Drums chooses Too slow: \u201cDrums says, Piano, speed up.\u201d')), e('h4', '', pair('\u8a9e\u97f3\u8207\u5e38\u7528\u77ed\u53e5', 'Voice & saved phrases')), buttonLook(pair('\u555f\u7528\uff0f\u8a66\u807d', 'Enable / test')), sampleVolume(pair('\u8a9e\u97f3\u97f3\u91cf', 'Voice volume'), 100), note(pair('\u9019\u88e1\u53ea\u8aaa\u660e\u64cd\u4f5c\uff0c\u4e0d\u6703\u64ad\u5831\u6216\u50b3\u9001\u8a0a\u606f\u3002', 'This preview never speaks or sends a message.')));
        }
        else if (scene === 'song') {
            preview.append(e('h3', '', pair('\u65b0\u589e\u6b4c\u66f2', 'Add song')), field(pair('\u6b4c\u66f2\u540d\u7a31', 'Song name'), pick(pair('\u6b4c\u66f2 1', 'Song 1'))));
            const g = e('div', 'tour-preview-grid two');
            g.append(field(pair('\u901f\u5ea6 BPM', 'Tempo BPM'), '120'), field(pair('\u62cd\u865f', 'Time signature'), '4/4'), field(pair('\u97f3\u7b26\u7d30\u5206', 'Subdivision'), pick(pair('\u516b\u5206\u97f3\u7b26', 'Eighth notes'))), field(pair('\u9810\u5099\u62cd', 'Count-in'), pick(pair('1 \u5c0f\u7bc0', '1 bar'))));
            preview.append(g, e('h4', '', pair('\u53ef\u62d6\u66f3\u6392\u5e8f\u8207\u5f80\u53f3\u6ed1\u522a\u9664', 'Drag to reorder or swipe right to delete')), buttonLook(pair('\u5132\u5b58\u6b4c\u66f2', 'Save song'), true), note(pair('\u7bc4\u4f8b\u4e0d\u6703\u5beb\u5165\u4f60\u7684\u6b4c\u55ae\u3002', 'This example does not add anything to your setlist.')));
        }
        else if (scene === 'appearance') {
            preview.append(e('h3', '', pair('\u756b\u9762\u8207\u62cd\u9ede\u63d0\u793a', 'Display & beat cues')));
            const head = e('div', 'tour-demo-mini-head');
            head.append(e('span', '', pair('\u653e\u5927\uff0f\u7e2e\u5c0f\u7bc0\u62cd\u5668', 'Expand / restore the metronome')), cloneSafe('#focusBtn'));
            preview.append(head, cloneSafe('#settingsDialog .settings-appearance'), cloneSafe('#settingsDialog .settings-flash'), note(pair('\u87a2\u5149\u50c5\u51fa\u73fe\u5728\u7bc0\u62cd\u5340\u584a\uff1a\u6dfa\u8272\u6a21\u5f0f\u9ed1\u8272\uff0c\u6df1\u8272\u6a21\u5f0f\u767d\u8272\u3002\u9810\u8a2d\u95dc\u9589\uff0c\u6559\u5b78\u4e0d\u6703\u958b\u555f\u9583\u720d\u3002', 'Glow stays inside the metronome: black in light mode, white in dark mode. It is off by default; the tour will not enable it.')));
        }
        else if (scene === 'tones') {
            preview.append(e('h3', '', pair('\u7bc0\u62cd\u97f3\u8272', 'Click sound')), grid([pair('\u6728\u584a', 'Woodblock'), pair('\u6e05\u6670\u96fb\u5b50', 'Clear electronic'), pair('\u725b\u9234', 'Cowbell'), pair('\u77ed\u9234', 'Short bell'), pair('\u99ac\u6797\u5df4', 'Marimba')], 4, true), e('h4', '', pair('\u8f38\u51fa\u5f37\u5ea6', 'Output strength')), grid([pair('\u6a19\u6e96', 'Standard'), pair('\u52a0\u5f37', 'Boost')], -1, true), e('h4', '', pair('\u78ba\u8a8d\u8033\u6a5f\u5be6\u969b\u807d\u5230\u7684\u8072\u97f3', 'Check what you hear in your headphones')), buttonLook(pair('\u8a66\u807d\u97f3\u8272', 'Preview sound')), note(pair('\u793a\u610f\u756b\u9762\u4e0d\u767c\u8072\uff0c\u4e5f\u4e0d\u66f4\u6539\u4f60\u7684\u97f3\u8272\u3002', 'The teaching preview makes no sound and does not change your tone.')));
        }
        else if (scene === 'output') {
            preview.append(e('h3', '', pair('\u8072\u97f3\u8f38\u51fa\u8207\u6821\u6b63', 'Audio output & calibration')), e('label', 'field-label', pair('\u8072\u97f3\u8f38\u51fa\u88dd\u7f6e', 'Output device')), cloneSafe('#audioOutput'), note(pair('\u700f\u89bd\u5668\u4e0d\u652f\u63f4\u9078\u64c7\u6642\uff0c\u4f7f\u7528\u7cfb\u7d71\u9810\u8a2d\u8033\u6a5f\uff0f\u5587\u53ed\u3002', 'When browser output selection is unavailable, use your system\u2019s headphones or speakers.')), cloneSafe('#settingsDialog .calibration'));
            preview.append(e('div', 'tour-demo-callout', pair('\u81ea\u52d5\u5ef6\u9072\u4f30\u8a08\uff0c\u4e0d\u7b49\u65bc\u5be6\u969b\u91cf\u6e2c\u3002\u4e5f\u53ef\u52fe\u9078\u300c\u64ad\u653e\u6642\u4fdd\u6301\u87a2\u5e55\u958b\u555f\u300d\uff0c\u4f46\u4ecd\u9700\u88dd\u7f6e\u652f\u63f4\u3002', 'Automatic output-latency estimates are not a measurement. Keep screen awake can also be enabled when supported by your device.')));
        }
        else if (scene === 'game') {
            preview.append(e('h3', '', pair('\u7bc0\u594f\u8a18\u61b6\u6311\u6230', 'Rhythm memory challenge')), sampleVolume(pair('\u904a\u6232\u97f3\u91cf', 'Game volume'), 100));
            const list = e('div', 'tour-preview-steps');
            [pair('\u807d 4 \u62cd\u793a\u7bc4\u8207 4 \u62cd\u300c\u9810\u5099 1-2-3-4\u300d\u3002', 'Hear 4 beats demo and 4 beats count-in.'), pair('\u9ede\u5713\u9215\u6216\u6309\u7a7a\u767d\u9375 / F / J \u6572\u56de\u7bc0\u594f\uff0c85% \u81ea\u52d5\u9032\u4e0b\u4e00\u95dc\u3002', 'Tap or press Space / F / J to repeat; 85%+ advances automatically.'), pair('\u7d50\u7b97\u53ef\u5728\u8ecc\u9053\u770b\u6bcf\u62cd\u5feb\u6162\uff0c\u4ea6\u53ef\u8a2d\u5b9a\u8033\u6a5f\u5ef6\u9072\u6821\u6b63\u3002', 'Review early/late timing on the track, and calibrate headphone offset if needed.')].forEach((t, i) => { const row = e('div', 'tour-preview-line'); row.append(e('span', '', String(i + 1)), e('span', '', t)); list.append(row); });
            preview.append(list, e('div', 'tour-demo-callout', pair('10 \u95dc \u00b7 \u55ae\u4e00\u95d6\u95dc\u6a21\u5f0f \u00b7 \u4fdd\u7559\u6700\u9ad8\u5206', '10 stages \u00b7 Single challenge mode \u00b7 High-score record')), buttonLook(pair('\u958b\u59cb\u6311\u6230', 'Start challenge'), true), note(pair('\u9019\u662f\u6559\u5b78\u793a\u610f\uff0c\u4e0d\u6703\u958b\u59cb\u904a\u6232\u6216\u5207\u63db\u8072\u97f3\u3002', 'This is a teaching preview. It will not start the game or change audio.')));
        }
        scroller.scrollTop = 0;
    }
    function bounds(n) { const r = n.getBoundingClientRect(); return { x: r.x, y: r.y, width: r.width, height: r.height, right: r.right, bottom: r.bottom }; }
    function measure() {
        if (!active)
            return;
        const rect = coach.getBoundingClientRect();
        document.documentElement.style.setProperty('--tour-dock-height', Math.ceil(rect.height) + 'px');
    }
    function reveal() {
        if (!active || STEPS[index].scene)
            return;
        if (focusTarget)
            focusTarget.classList.remove('tour-focus');
        focusTarget = document.querySelector(STEPS[index].target);
        if (!focusTarget || !focusTarget.getClientRects().length)
            return;
        focusTarget.classList.add('tour-focus');
        const viewport = app.getBoundingClientRect(), r = focusTarget.getBoundingClientRect();
        const desired = r.height > viewport.height - 46 ? viewport.top + 22 : viewport.top + Math.max(20, (viewport.height - r.height) / 2);
        app.scrollTop += r.top - desired;
    }
    function layout(revealTarget = false) {
        if (!active)
            return;
        measure();
        if (revealTarget) {
            const token = epoch;
            requestAnimationFrame(() => { if (active && token === epoch)
                reveal(); });
        }
    }
    function texts() {
        button.title = pick(copy.entry) + "";
        button.setAttribute('aria-label', pick(copy.entry) + " ");
        byId('tourHeading').textContent = pick(copy.entry);
        byId('tourClose').title = pick(copy.close);
        byId('tourClose').setAttribute('aria-label', pick(copy.close));
        byId('tourLang').textContent = I18N.languageCode();
        byId('tourLang').setAttribute('aria-label', I18N.languageLabel());

        byId('tourJumpLabel').textContent = pick(copy.jump);
        byId('tourReadonly').textContent = pick(copy.readonly);
        byId('tourPreviewTag').textContent = pick(copy.preview);
        byId('tourPreviewHint').textContent = pick(copy.previewHint);
        byId('tourJump').replaceChildren();
        let current = -1, group;
        STEPS.forEach((step, i) => { if (current !== step.group) {
            current = step.group;
            group = e('optgroup');
            group.label = pick(copy.chapter[current]);
            byId('tourJump').append(group);
        } group.append(new Option((i + 1) + '. ' + pick(step.title), String(i))); });
    }
    function description(step) {
        if (window.MetronomeDiagnostics?.snapshot().role === 'guest' && step.id === 'play-tap') {
            return pair('\u623f\u9593\u7684\u901f\u5ea6\u8207\u958b\u59cb\uff0f\u505c\u6b62\u7531\u4e3b\u6301\u4eba\u63a7\u5236\u3002\u4f60\u7684\u4e2d\u9593\u6309\u9215\u53ea\u5207\u63db\u672c\u6a5f\u6536\u807d\uff1b\u6c92\u8072\u97f3\u6642\u53ef\u7528\u5b83\u6062\u5fa9\u672c\u6a5f\u8072\u97f3\u3002', 'In a room, the host controls tempo and Start/Stop. Your center button controls local listening only; use it to restore audio if this device goes silent.');
        }
        return step.body;
    }
    function render(focus = false) {
        if (!active)
            return;
        epoch++;
        const step = STEPS[index];
        if (focusTarget) {
            focusTarget.classList.remove('tour-focus');
            focusTarget = null;
        }
        byId('tourChapter').textContent = pick(copy.chapter[step.group]);
        title.textContent = pick(step.title);
        bodyText.textContent = pick(description(step));
        byId('tourLocation').textContent = pick(step.where);
        byId('tourCounter').textContent = (index + 1) + ' / ' + STEPS.length;
        byId('tourProgress').style.width = ((index + 1) / STEPS.length * 100) + '%';
        byId('tourJump').value = String(index);
        byId('tourPrevLabel').textContent = pick(copy.prev);
        byId('tourNextLabel').textContent = pick(index === STEPS.length - 1 ? copy.finish : copy.next);
        byId('tourPrev').disabled = index === 0;
        stage.hidden = !step.scene;
        if (step.scene)
            renderScene(step.scene);
        coach.querySelector('.tour-coach-scroll').scrollTop = 0;
        layout(true);
        if (focus) {
            title.focus({ preventScroll: true });
        }
    }
    function start() {
        if (active)
            return;
        if (document.querySelector('dialog[open]')) {
            toast(pick(copy.busy));
            return;
        }
        returnState = { x: window.scrollX, y: window.scrollY, focus: document.activeElement, headerInert: app.querySelector('header').inert, mainInert: app.querySelector('main').inert };
        active = true;
        index = 0;
        epoch++;
        coach.hidden = false;
        document.body.classList.add('tour-active');
        app.querySelector('header').inert = true;
        app.querySelector('main').inert = true;
        button.setAttribute('aria-expanded', 'true');
        texts();
        render();
        byId('tourNext').focus({ preventScroll: true });
    }
    function end(restoreFocus = true) {
        if (!active)
            return;
        active = false;
        epoch++;
        if (focusTarget)
            focusTarget.classList.remove('tour-focus');
        focusTarget = null;
        stage.hidden = true;
        coach.hidden = true;
        preview.replaceChildren();
        button.setAttribute('aria-expanded', 'false');
        document.body.classList.remove('tour-active');
        const saved = returnState;
        returnState = null;
        app.querySelector('header').inert = saved?.headerInert;
        app.querySelector('main').inert = saved?.mainInert;
        document.documentElement.style.removeProperty('--tour-dock-height');
        app.scrollTop = 0;
        if (saved)
            window.scrollTo({ left: saved.x, top: saved.y, behavior: 'instant' });
        if (restoreFocus)
            button.focus({ preventScroll: true });
    }
    function go(next, focus = true) { if (!active)
        return; if (next >= STEPS.length) {
        end();
        return;
    } index = Math.max(0, next); render(focus); }
    button.addEventListener('click', start);
    byId('tourClose').addEventListener('click', () => end());
    byId('tourPrev').addEventListener('click', () => go(index - 1));
    byId('tourNext').addEventListener('click', () => go(index + 1));
    byId('tourJump').addEventListener('change', e => go(Number(e.target.value)));
    byId('tourLang').addEventListener('click', () => I18N.openLanguageMenu(byId('tourLang')));
    I18N.onChange(() => { texts(); if (active)
        render(false); });
    window.addEventListener('keydown', event => {
        if (!active)
            return;
        event.stopImmediatePropagation();
        if (event.key === 'Escape') {
            event.preventDefault();
            end();
            return;
        }
        if (event.key === 'Tab') {
            const controls = [...coach.querySelectorAll('button:not(:disabled),select:not(:disabled)')].filter(n => n.getClientRects().length);
            const i = controls.indexOf(document.activeElement);
            event.preventDefault();
            const next = event.shiftKey ? (i <= 0 ? controls.length - 1 : i - 1) : (i < 0 || i === controls.length - 1 ? 0 : i + 1);
            controls[next]?.focus();
            return;
        }
        if (!event.repeat && !event.ctrlKey && !event.metaKey && !event.altKey && !event.target.closest('select,input,textarea')) {
            if (event.key === 'ArrowRight') {
                event.preventDefault();
                go(index + 1);
            }
            else if (event.key === 'ArrowLeft') {
                event.preventDefault();
                go(index - 1);
            }
        }
    }, true);
    const observer = new ResizeObserver(() => { if (!active)
        return; cancelAnimationFrame(resizeQueued); resizeQueued = requestAnimationFrame(() => layout(false)); });
    observer.observe(coach);
    window.addEventListener('resize', () => { if (active)
        layout(true); });
    window.visualViewport?.addEventListener('resize', () => { if (active)
        layout(true); });
    new MutationObserver(() => { if (active && document.querySelector('dialog[open]'))
        end(false); }).observe(document.body, { subtree: true, attributes: true, attributeFilter: ['open'] });
    window.addEventListener('pagehide', () => end(false));
    window.TempoliveTutorial = Object.freeze({ start, close: () => end(), snapshot: () => ({ version: '2.1.3', active, index, step: STEPS[index].id, total: STEPS.length, language: I18N.lang, preview: active && !!STEPS[index].scene, coach: active ? bounds(coach) : null, viewport: active ? bounds(STEPS[index].scene ? stage : app) : null, target: active && focusTarget ? bounds(focusTarget) : null, steps: STEPS.map((s, i) => ({ index: i, id: s.id, group: s.group, preview: !!s.scene })) }) });
    I18N.bindAttr(stage, 'aria-label', () => pick(copy.preview));
    I18N.bindAttr(button, 'title', () => pick(copy.entry) + " ");
    I18N.bindAttr(button, 'aria-label', () => pick(copy.entry) + " ");
    I18N.bindAttr(byId('tourClose'), 'title', () => pick(copy.close));
    I18N.bindAttr(byId('tourClose'), 'aria-label', () => pick(copy.close));
    I18N.bindAttr(byId('tourLang'), 'aria-label', () => I18N.languageLabel());
    texts();
})();
;
