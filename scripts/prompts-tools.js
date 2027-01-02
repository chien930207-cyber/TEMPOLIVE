'use strict';
(function () {
    function init() {
        'use strict';
        if (window.TempoliveSharePrompt)
            return;
        const CONFIG = Object.freeze({
            installAtMs: 5 * 60 * 1000, shareAtMs: 10 * 60 * 1000,
            quietMs: 1800, startGuardMs: 4200, pollMs: 500, persistEveryMs: 5000,
            reminderGapMs: 30000,
            dailyKey: 'tempolive.reminders.daily.v1',
            shareURL: /^https?:$/.test(location.protocol) ? new URL('./', location.href).href : 'https://tempolive.pages.dev/'
        });
        const COPY = {
            "zh-Hant": {
                "title": "\u628a TEMPOLIVE \u5206\u4eab\u7d66\u5718\u54e1\uff1f",
                "body": "\u5c07\u9023\u7d50\u50b3\u7d66\u5718\u54e1\uff0c\u4e0b\u6b21\u6392\u7df4\u4e00\u8d77\u4f7f\u7528\u9023\u7dda\u7bc0\u62cd\u5668\u3002",
                "privacy": "\u53ea\u5206\u4eab\u9810\u8a2d\u4ecb\u7d39\u8207\u7db2\u7ad9\u9023\u7d50\uff0c\u4e0d\u5305\u542b\u4f60\u7684\u6b4c\u55ae\u6216\u623f\u9593\u8cc7\u8a0a\u3002",
                "later": "\u5148\u4e0d\u8981",
                "close": "\u95dc\u9589\u63d0\u9192",
                "share": "\u4e00\u9375\u5206\u4eab",
                "copy": "\u8907\u88fd\u5206\u4eab\u5167\u5bb9",
                "working": "\u8907\u88fd\u4e2d\u2026",
                "link": "TEMPOLIVE \u7db2\u7ad9\u9023\u7d50",
                "done": "\u5b8c\u6210",
                "copied": "\u5df2\u8907\u88fd\u4ecb\u7d39\u8207\u9023\u7d50\uff0c\u53ef\u4ee5\u8cbc\u7d66\u5718\u54e1\u3002",
                "cancelled": "\u5df2\u8fd4\u56de\u5206\u4eab\u63d0\u9192\u3002\u4e5f\u53ef\u4f7f\u7528\u4e0b\u65b9\u300c\u8907\u88fd\u5206\u4eab\u6587\u300d\u3002",
                "manual": "\u7121\u6cd5\u81ea\u52d5\u8907\u88fd\u3002\u8acb\u9577\u6309\u4e0b\u65b9\u9023\u7d50\uff0c\u6216\u4f7f\u7528 Ctrl/Cmd+C \u624b\u52d5\u8907\u88fd\u3002",
                "fallback": "\u6b64\u700f\u89bd\u5668\u7121\u6cd5\u958b\u555f\u5206\u4eab\u9078\u55ae\uff0c\u8acb\u4f7f\u7528\u4e0b\u65b9\u300c\u8907\u88fd\u5206\u4eab\u6587\u300d\u3002",
                "shareText": "\ud83d\udce2\u63a8\u85a6\u4f60\u8a66\u8a66 TEMPOLIVE \u9023\u7dda\u7bc0\u62cd\u5668\uff01\n\n\u53ef\u4ee5\u5132\u5b58\u6b4c\u55ae\u3001\u591a\u4eba\u540c\u6b65\u8ddf\u62cd\uff0c\u9084\u80fd\u7528 LIVE \u50b3\u8a71\u6e9d\u901a~",
                "installTitle": "\u5c07 TEMPOLIVE \u5132\u5b58\u5230\u684c\u9762",
                "installBody": "\u4f7f\u7528\u73fe\u6709 TEMPOLIVE Logo\uff0c\u5b89\u88dd\u5f8c\u5f9e\u4e3b\u756b\u9762\u958b\u555f\u3002",
                "install": "\u5132\u5b58\u5230\u684c\u9762",
                "installPrivacy": "\u7531\u4f60\u5728\u7cfb\u7d71\u8996\u7a97\u78ba\u8a8d\uff1b\u4e0d\u6703\u5728\u80cc\u666f\u81ea\u52d5\u5b89\u88dd\u3002",
                "guideTitle": "\u5c07 TEMPOLIVE \u5132\u5b58\u5230\u684c\u9762",
                "guideIntro": "\u5c31\u5728\u9019\u500b\u9801\u9762\u5b8c\u6210\u5b89\u88dd\uff0c\u4e0d\u9700\u8981\u958b\u555f\u53e6\u4e00\u500b\u7db2\u7ad9\u3002",
                "ios": "iOS",
                "android": "Android",
                "desktop": "\u7b46\u96fb",
                "platforms": "\u88dd\u7f6e\u6559\u5b78",
                "browserLabel": "\u4f7f\u7528\u7684\u700f\u89bd\u5668",
                "official": "\u958b\u555f\u6b63\u5f0f\u7db2\u7ad9",
                "officialHint": "\u4f7f\u7528\u73fe\u6709 TEMPOLIVE Logo\uff0c\u5b89\u88dd\u5f8c\u5f9e\u4e3b\u756b\u9762\u958b\u555f\u3002",
                "return": "\u8fd4\u56de\u7bc0\u62cd\u5668",
                "back": "\u8fd4\u56de\u63d0\u9192",
                "copyOfficial": "\u8907\u88fd\u9019\u500b\u9801\u9762\u7684\u7db2\u5740",
                "source": "\u67e5\u770b\u700f\u89bd\u5668\u5b98\u65b9\u8aaa\u660e",
                "saveCopied": "\u5df2\u8907\u88fd\u6b64\u9801\u7db2\u5740\u3002",
                "backup": "\u5207\u63db\u5230 App \u524d\u5148\u532f\u51fa\u91cd\u8981\u6b4c\u55ae\uff1b\u82e5 App \u6c92\u6709\u539f\u6b4c\u55ae\uff0c\u518d\u532f\u5165\u5099\u4efd\u3002",
                "missingOption": "\u627e\u4e0d\u5230\u9078\u9805\uff1f",
                "helpBody": "\u8acb\u96e2\u958b LINE\u3001Instagram \u7b49 App \u5167\u5efa\u700f\u89bd\u5668\uff0c\u6539\u5728 Safari\u3001Chrome \u6216 Edge \u958b\u555f\u6b63\u5f0f\u7db2\u7ad9\u3002\u9078\u55ae\u540d\u7a31\u6703\u4f9d\u7248\u672c\u7565\u6709\u4e0d\u540c\u3002",
                "shareFallbackHint": "\u4e0d\u652f\u63f4\u7cfb\u7d71\u5206\u4eab\u6642\uff0c\u6703\u6539\u70ba\u8907\u88fd\u4ecb\u7d39\u8207\u7db2\u7ad9\u9023\u7d50\u3002",
                "shareContent": "\u5206\u4eab\u5167\u5bb9",
                "manualShare": "\u7121\u6cd5\u81ea\u52d5\u8907\u88fd\u3002\u8acb\u9577\u6309\u4e0b\u65b9\u6587\u5b57\uff0c\u6216\u4f7f\u7528 Ctrl/Cmd+C \u8907\u88fd\u6574\u6bb5\u4ecb\u7d39\u8207\u9023\u7d50\u3002",
                "copyLinked": "\u8907\u88fd\u5206\u4eab\u6587",
                "copyOptionsTitle": "\u5206\u4eab\u4e0d\u5b8c\u6574\uff1f\u76f4\u63a5\u8907\u88fd\u8cbc\u4e0a",
                "copyRichDetail": "\u4e00\u6b21\u8907\u88fd\u4ecb\u7d39\u6587\u5b57\u8207\u300c\u7acb\u5373\u4f7f\u7528 TEMPOLIVE\u300d\u8d85\u9023\u7d50\u3002",
                "copyTextTitle": "\u8907\u88fd\u5206\u4eab\u5167\u6587",
                "copyTextDetail": "\u5b8c\u6574\u4ecb\u7d39\uff0b\u7db2\u5740\uff0c\u53ef\u76f4\u63a5\u8cbc\u5230\u8a0a\u606f",
                "copyRichDone": "\u5df2\u8907\u88fd\u5206\u4eab\u6587",
                "copyTextDone": "\u5df2\u8907\u88fd\u5206\u4eab\u5167\u6587",
                "useNow": "\u7acb\u5373\u4f7f\u7528 TEMPOLIVE",
                "richHint": "\u8cbc\u5230\u652f\u63f4\u683c\u5f0f\u7684\u90f5\u4ef6\uff0c\u53ef\u986f\u793a\u300c\u7acb\u5373\u4f7f\u7528 TEMPOLIVE\u300d\uff1b\u7d14\u6587\u5b57\u4ecb\u9762\u4ecd\u4fdd\u7559\u7db2\u5740\u3002",
                "richCopied": "\u5df2\u8907\u88fd\u5206\u4eab\u6587\uff0c\u53ef\u4ee5\u8cbc\u7d66\u5176\u4ed6\u4eba\u4e86\u3002",
                "richManual": "\u700f\u89bd\u5668\u672a\u5141\u8a31\u81ea\u52d5\u8907\u88fd\uff0c\u8acb\u9078\u53d6\u4e0b\u65b9\u5206\u4eab\u6587\u5f8c\u8907\u88fd\u3002",
                "richPreview": "\u5206\u4eab\u5167\u5bb9",
                "selectRich": "\u9078\u53d6\u5206\u4eab\u6587",
                "copyPlain": "\u6539\u8907\u88fd\u6587\u5b57\u8207\u7db2\u5740",
                "selectedRich": "\u5df2\u9078\u53d6\u3002\u8acb\u6309 Ctrl/Cmd+C\uff0c\u6216\u4f7f\u7528\u624b\u6a5f\u7684\u300c\u8907\u88fd\u300d\uff0c\u518d\u8cbc\u5230\u90f5\u4ef6\u5167\u6587\u3002",
                "sharing": "\u958b\u555f\u5206\u4eab\u4e2d\u2026",
                "backupHint": "\u5206\u4eab\u5167\u5bb9\u4e0d\u5b8c\u6574\uff1f\u53ef\u8907\u88fd\u5f8c\u76f4\u63a5\u8cbc\u4e0a\u3002",
                "shareReturned": "\u5df2\u8fd4\u56de\u5206\u4eab\u8996\u7a97\u3002\u82e5\u5c0d\u65b9 App \u672a\u4fdd\u7559\u4ecb\u7d39\u6216\u6587\u5b57\u8d85\u9023\u7d50\uff0c\u8acb\u7528\u4e0b\u65b9\u300c\u8907\u88fd\u5206\u4eab\u6587\u300d\u8cbc\u4e0a\u3002"
            },
            "en": {
                "title": "Share TEMPOLIVE with your band?",
                "body": "Send your bandmates the link and try the connected metronome together at your next rehearsal.",
                "privacy": "Only the preset introduction and website link are shared, not your setlist or room details.",
                "later": "Not now",
                "close": "Dismiss reminder",
                "share": "Share",
                "copy": "Copy invitation",
                "working": "Copying...",
                "link": "TEMPOLIVE website link",
                "done": "Done",
                "copied": "Introduction and link copied. You can paste them into a message to your bandmates.",
                "cancelled": "Back to the reminder. You can also use Copy invitation below.",
                "manual": "Automatic copying is unavailable. Touch and hold the link, or press Ctrl/Cmd+C to copy it.",
                "fallback": "The share menu is unavailable. Use Copy invitation below.",
                "shareText": "Try TEMPOLIVE, a connected metronome for your band!\nSave setlists, follow a shared beat on separate devices and send quick messages with LIVE Talk. Just open the link and try it together at your next rehearsal.",
                "installTitle": "Install TEMPOLIVE",
                "installBody": "Uses the existing TEMPOLIVE logo. Launch from your Home Screen after installation.",
                "install": "Save to device",
                "installPrivacy": "You confirm in the system dialog. Nothing is installed automatically.",
                "guideTitle": "Keep TEMPOLIVE on your device",
                "guideIntro": "Install this page directly. There is no need to open a different website.",
                "ios": "iOS",
                "android": "Android",
                "desktop": "Laptop",
                "platforms": "Device guides",
                "browserLabel": "Browser",
                "official": "Open the live website",
                "officialHint": "Uses the existing TEMPOLIVE logo. Launch from your Home Screen after installation.",
                "return": "Back to metronome",
                "back": "Back to reminder",
                "copyOfficial": "Copy this page address",
                "source": "Browser help",
                "saveCopied": "This page address was copied.",
                "backup": "Export important setlists before switching to the app. If they are missing there, import your backup.",
                "missingOption": "Cannot find the option?",
                "helpBody": "Open the live website in Safari, Chrome or Edge rather than an in-app browser such as LINE or Instagram. Menu wording varies by version.",
                "shareFallbackHint": "If system sharing is unavailable, the button copies the introduction and website link instead.",
                "shareContent": "Sharing message",
                "manualShare": "Automatic copying is unavailable. Touch and hold the text below, or press Ctrl/Cmd+C to copy the full introduction and link.",
                "copyLinked": "Copy invitation",
                "copyOptionsTitle": "Sharing incomplete? Copy and paste instead",
                "copyRichDetail": "Copy the introduction and the Use TEMPOLIVE link together.",
                "copyTextTitle": "Copy sharing message",
                "copyTextDetail": "Full introduction + URL, ready to paste",
                "copyRichDone": "Invitation copied",
                "copyTextDone": "Sharing message copied",
                "useNow": "Use TEMPOLIVE now",
                "richHint": "Formatted email can show \"Use TEMPOLIVE now\". Plain-text apps keep the website address.",
                "richCopied": "Invitation copied. Paste it into your message.",
                "richManual": "Automatic copying was not allowed. Select the invitation below and copy it.",
                "richPreview": "Invitation",
                "selectRich": "Select invitation",
                "copyPlain": "Copy text and URL instead",
                "selectedRich": "Content selected. Press Ctrl/Cmd+C or use Copy on your phone, then paste into the email body.",
                "sharing": "Opening share menu...",
                "backupHint": "Missing part of the message? Copy it and paste it instead.",
                "shareReturned": "Back from sharing. If the receiving app omitted the introduction or named link, use Copy invitation below and paste it."
            }
        };
        const GUIDES = {
            "zh-Hant": {
                "ios": {
                    "label": "iPhone / iPad \u00b7 Safari",
                    "steps": [
                        [
                            "\u7559\u5728\u76ee\u524d\u9019\u500b\u9801\u9762",
                            "\u4f7f\u7528\u76ee\u524d\u700f\u89bd\u5668\u7684\u9078\u55ae\u5b89\u88dd\u9019\u500b\u9801\u9762\u3002"
                        ],
                        [
                            "\u9ede\u300c\u5206\u4eab\u300d\uff0c\u9078\u300c\u52a0\u5165\u4e3b\u756b\u9762\u300d",
                            "\u5206\u4eab\u5716\u793a\u662f\u65b9\u6846\u4e0a\u7bad\u982d\uff1b\u67d0\u4e9b\u7248\u9762\u8981\u5148\u9ede\u300c\u66f4\u591a\u300d\u624d\u770b\u5f97\u5230\u3002"
                        ],
                        [
                            "\u78ba\u8a8d\u540d\u7a31\uff0c\u9ede\u300c\u52a0\u5165\u300d",
                            "\u5982\u679c\u6709\u300c\u4ee5\u7db2\u9801 App \u958b\u555f\u300d\uff08Open as Web App\uff09\uff0c\u8acb\u958b\u555f\u3002\u5b8c\u6210\u5f8c\u5f9e\u4e3b\u756b\u9762\u9ede TEMPOLIVE\u3002"
                        ]
                    ],
                    "note": "\u6c92\u770b\u5230\u300c\u52a0\u5165\u4e3b\u756b\u9762\u300d\uff1f\u5f80\u5206\u4eab\u6e05\u55ae\u5e95\u90e8\u627e\u300c\u7de8\u8f2f\u52d5\u4f5c\u300d\u3002\u820a\u7248 iOS \u6c92\u6709 Open as Web App \u958b\u95dc\u6642\uff0c\u76f4\u63a5\u9ede\u300c\u52a0\u5165\u300d\u3002"
                },
                "android": {
                    "label": "Android \u00b7 Chrome",
                    "steps": [
                        [
                            "\u7559\u5728\u76ee\u524d\u9019\u500b\u9801\u9762",
                            "\u4f7f\u7528\u76ee\u524d\u700f\u89bd\u5668\u7684\u9078\u55ae\u5b89\u88dd\u9019\u500b\u9801\u9762\u3002"
                        ],
                        [
                            "\u9ede\u53f3\u4e0a\u89d2 \u22ee \u958b\u555f\u9078\u55ae",
                            "\u9078\u300c\u52a0\u5165\u4e3b\u756b\u9762\u300d\uff0c\u518d\u9078\u300c\u5b89\u88dd\u300d\uff1b\u90e8\u5206\u7248\u672c\u76f4\u63a5\u986f\u793a\u300c\u5b89\u88dd\u61c9\u7528\u7a0b\u5f0f\u300d\u3002"
                        ],
                        [
                            "\u78ba\u8a8d\u5b89\u88dd\u6216\u52a0\u5165",
                            "\u4f9d\u756b\u9762\u6307\u793a\u5b8c\u6210\u5f8c\uff0c\u5230\u4e3b\u756b\u9762\u6216\u61c9\u7528\u7a0b\u5f0f\u6e05\u55ae\u627e TEMPOLIVE\u3002"
                        ]
                    ],
                    "note": "\u82e5\u53ea\u6709\u300c\u5efa\u7acb\u6377\u5f91\u300d\uff0c\u4ecd\u53ef\u52a0\u5165\u4e3b\u756b\u9762\uff0c\u4f46\u4e0d\u4e00\u5b9a\u4ee5\u7368\u7acb App \u8996\u7a97\u958b\u555f\u3002"
                },
                "chrome": {
                    "label": "\u7b46\u96fb / \u684c\u6a5f \u00b7 Chrome",
                    "steps": [
                        [
                            "\u7559\u5728\u76ee\u524d\u9019\u500b\u9801\u9762",
                            "\u4f7f\u7528\u76ee\u524d\u700f\u89bd\u5668\u7684\u9078\u55ae\u5b89\u88dd\u9019\u500b\u9801\u9762\u3002"
                        ],
                        [
                            "\u9078\u300c\u5c07\u9801\u9762\u5b89\u88dd\u70ba\u61c9\u7528\u7a0b\u5f0f\u300d",
                            "\u9ede\u53f3\u4e0a\u89d2 \u22ee \u2192\u300c\u6295\u653e\u3001\u5132\u5b58\u53ca\u5206\u4eab\u300d\uff1b\u4e5f\u53ef\u9ede\u7db2\u5740\u5217\u7684\u300c\u5b89\u88dd\u300d\u5716\u793a\uff08\u5982\u6709\uff09\u3002"
                        ],
                        [
                            "\u78ba\u8a8d\u5b89\u88dd\uff0c\u518d\u5efa\u7acb\u684c\u9762\u6377\u5f91",
                            "\u5b89\u88dd\u5f8c\u5728 chrome://apps \u5c0d TEMPOLIVE \u6309\u53f3\u9375\uff0c\u9078\u300c\u5efa\u7acb\u6377\u5f91\u300d\u8207\u653e\u7f6e\u4f4d\u7f6e\u3002"
                        ]
                    ],
                    "note": "\u82e5\u7121\u6cd5\u5b89\u88dd\uff0c\u53ef\u6539\u7528 Edge \u7684\u300c\u5c07\u6b64\u7db2\u7ad9\u5b89\u88dd\u70ba\u61c9\u7528\u7a0b\u5f0f\u300d\u3002"
                },
                "edge": {
                    "label": "\u7b46\u96fb / \u684c\u6a5f \u00b7 Edge",
                    "steps": [
                        [
                            "\u7559\u5728\u76ee\u524d\u9019\u500b\u9801\u9762",
                            "\u4f7f\u7528\u76ee\u524d\u700f\u89bd\u5668\u7684\u9078\u55ae\u5b89\u88dd\u9019\u500b\u9801\u9762\u3002"
                        ],
                        [
                            "\u9078\u300c\u5c07\u6b64\u7db2\u7ad9\u5b89\u88dd\u70ba\u61c9\u7528\u7a0b\u5f0f\u300d",
                            "\u9ede\u53f3\u4e0a\u89d2 \u00b7\u00b7\u00b7 \u2192\u300c\u66f4\u591a\u5de5\u5177\u300d\u2192\u300c\u61c9\u7528\u7a0b\u5f0f\u300d\u3002\u90e8\u5206\u7248\u672c\u76f4\u63a5\u986f\u793a\u300c\u61c9\u7528\u7a0b\u5f0f\u300d\u3002"
                        ],
                        [
                            "\u5b89\u88dd\u5f8c\u5efa\u7acb\u684c\u9762\u6377\u5f91",
                            "\u5230 edge://apps \u627e TEMPOLIVE\uff0c\u9078\u300c\u8a73\u7d30\u8cc7\u8a0a\u300d\u2192\u300c\u5efa\u7acb\u684c\u9762\u6377\u5f91\u300d\uff0c\u6216\u91d8\u9078\u5230\u5de5\u4f5c\u5217\u3002"
                        ]
                    ],
                    "note": "\u82e5\u662f\u516c\u53f8\u7ba1\u7406\u7684\u96fb\u8166\uff0c\u5b89\u88dd\u9078\u9805\u53ef\u80fd\u53d7\u5230\u9650\u5236\u3002"
                },
                "safari": {
                    "label": "Mac \u00b7 Safari\uff08macOS 14+\uff09",
                    "steps": [
                        [
                            "\u7559\u5728\u76ee\u524d\u9019\u500b\u9801\u9762",
                            "\u4f7f\u7528\u76ee\u524d\u700f\u89bd\u5668\u7684\u9078\u55ae\u5b89\u88dd\u9019\u500b\u9801\u9762\u3002"
                        ],
                        [
                            "\u9078\u300c\u6a94\u6848\u300d\u2192\u300c\u52a0\u5165 Dock \u4e2d\u300d",
                            "\u4e5f\u53ef\u9ede Safari \u5de5\u5177\u5217\u7684\u300c\u5206\u4eab\u300d\uff0c\u518d\u9078\u300c\u52a0\u5165 Dock \u4e2d\u300d\u3002"
                        ],
                        [
                            "\u540d\u7a31\u4fdd\u7559 TEMPOLIVE\uff0c\u9ede\u300c\u52a0\u5165\u300d",
                            "\u4e4b\u5f8c\u5f9e Dock \u6216\u300c\u61c9\u7528\u7a0b\u5f0f\u300d\u958b\u555f\uff0c\u4e0d\u9700\u6bcf\u6b21\u8f38\u5165\u7db2\u5740\u3002"
                        ]
                    ],
                    "note": "\u820a\u7248 macOS \u53ef\u6539\u7528 Chrome \u6216 Edge\u3002Dock \u5716\u793a\u4e0d\u7b49\u65bc\u684c\u9762\u6a94\u6848\uff0c\u4f46\u90fd\u53ef\u5feb\u901f\u958b\u555f\u3002"
                }
            },
            "en": {
                "ios": {
                    "label": "iPhone / iPad \u00b7 Safari",
                    "steps": [
                        [
                            "Stay on this page",
                            "Install TEMPOLIVE here; no switch to another website is needed."
                        ],
                        [
                            "Choose Share, then Add to Home Screen",
                            "Look for the square with an upward arrow. Some layouts put Share inside the More or page menu."
                        ],
                        [
                            "Keep the name and tap Add",
                            "Turn on Open as Web App if that switch appears. Then launch TEMPOLIVE from your Home Screen."
                        ]
                    ],
                    "note": "If Add to Home Screen is missing, look under Edit Actions at the bottom of the share sheet. Older iOS versions may not show Open as Web App; tap Add instead."
                },
                "android": {
                    "label": "Android \u00b7 Chrome",
                    "steps": [
                        [
                            "Stay on this page",
                            "Install TEMPOLIVE here; no switch to another website is needed."
                        ],
                        [
                            "Open the top-right three-dot menu",
                            "Choose Add to home screen, then Install. Some versions show Install app directly."
                        ],
                        [
                            "Confirm the installation or addition",
                            "Follow the system prompt, then find TEMPOLIVE on your Home Screen or in the app list."
                        ]
                    ],
                    "note": "If only Create shortcut is offered, it can add an icon, but it may open a regular browser tab rather than a standalone app."
                },
                "chrome": {
                    "label": "Laptop / desktop \u00b7 Chrome",
                    "steps": [
                        [
                            "Stay on this page",
                            "Install TEMPOLIVE here; no switch to another website is needed."
                        ],
                        [
                            "Choose Install page as app",
                            "Open the three-dot menu > Cast, save and share. You can also use the address-bar Install icon if it appears."
                        ],
                        [
                            "Install, then create a desktop shortcut",
                            "Open chrome://apps, right-click TEMPOLIVE, choose Create shortcut and select the location."
                        ]
                    ],
                    "note": "If installation is unavailable, try Install this site as an app in Edge."
                },
                "edge": {
                    "label": "Laptop / desktop \u00b7 Edge",
                    "steps": [
                        [
                            "Stay on this page",
                            "Install TEMPOLIVE here; no switch to another website is needed."
                        ],
                        [
                            "Choose Install this site as an app",
                            "Open the three-dot menu > More tools > Apps. Some versions list Apps directly."
                        ],
                        [
                            "Create a shortcut after installation",
                            "Open edge://apps, find TEMPOLIVE and select Details > Create desktop shortcut, or pin it to the taskbar."
                        ]
                    ],
                    "note": "A managed work computer may restrict app installation."
                },
                "safari": {
                    "label": "Mac \u00b7 Safari (macOS 14+)",
                    "steps": [
                        [
                            "Stay on this page",
                            "Install TEMPOLIVE here; no switch to another website is needed."
                        ],
                        [
                            "Choose File > Add to Dock",
                            "You can also choose Add to Dock from the toolbar Share menu."
                        ],
                        [
                            "Keep TEMPOLIVE as the name and click Add",
                            "Launch it from the Dock or Applications next time."
                        ]
                    ],
                    "note": "On older macOS versions, use Chrome or Edge. A Dock icon is not a desktop file, but provides quick access."
                }
            }
        };
        const SOURCES = Object.freeze({
            ios: 'https://support.apple.com/zh-tw/guide/iphone/iphea86e5236/ios',
            android: 'https://support.google.com/chrome/answer/9658361?co=GENIE.Platform%3DAndroid&hl=zh-Hant',
            chrome: 'https://support.google.com/chrome/answer/9658361?co=GENIE.Platform%3DDesktop&hl=zh-Hant',
            edge: 'https://support.microsoft.com/zh-tw/edge/install-manage-or-uninstall-apps-in-microsoft-edge',
            safari: 'https://support.apple.com/zh-tw/104996'
        });
        const ICONS = Object.freeze({
            share: '<path d="M12 16V3m-4 4 4-4 4 4M5 12v8h14v-8"/>',
            install: '<rect x="4" y="3" width="16" height="14" rx="2"/><path d="M8 21h8m-4-4v4M12 6v7m-3-3 3 3 3-3"/>',
            phone: '<rect x="6" y="2" width="12" height="20" rx="3"/><path d="M10 18h4"/>',
            desktop: '<rect x="4" y="3" width="16" height="14" rx="2"/><path d="M2 21h20l-2-4H4Z"/>',
            external: '<path d="M14 3h7v7m0-7L10 14M10 3H4v17h17v-7"/>'
        });
        const svg = k => '<svg viewBox="0 0 24 24" aria-hidden="true">' + ICONS[k] + '</svg>';
        const get = id => document.getElementById(id);
        const now = () => performance.now();
        const language = () => window.TempoliveI18n?.lang || document.documentElement.lang;
        const copy = () => COPY[language()] || COPY['zh-Hant'];
        const installation = window.TempoliveInstall;
        const installURL = installation.snapshot().appURL;
        const invitationText = () => copy().shareText + '\n\n' + copy().useNow;
        const shareMessage = () => invitationText() + '\n' + CONFIG.shareURL;
        const escapeHTML = value => String(value).replace(/[&<>"']/g, ch => ({
            '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
        }[ch]));
        function shareHTML() {
            const lines = copy().shareText.split(/\r?\n/).map(line => escapeHTML(line)).join('<br>');
            return '<div style="font-family:Arial,sans-serif;font-size:16px;line-height:1.7">' +
                '<p style="margin:0 0 16px">' + lines + '</p>' +
                '<p style="margin:0"><a href="' + escapeHTML(CONFIG.shareURL) +
                '" style="font-weight:600;text-decoration:underline">' + escapeHTML(copy().useNow) + '</a><br>' +
                '<a href="' + escapeHTML(CONFIG.shareURL) + '" style="text-decoration:underline;overflow-wrap:anywhere">' +
                escapeHTML(CONFIG.shareURL) + '</a></p></div>';
        }
        let openingPrompt = false;
        let lastClockMono = now(), lastClockWall = Date.now();
        let countingForeground = !document.hidden;
        const localDay = time => {
            const date = new Date(time);
            return date.getFullYear() + '-' + String(date.getMonth() + 1).padStart(2, '0') + '-' + String(date.getDate()).padStart(2, '0');
        };
        const dayStart = time => { const date = new Date(time); date.setHours(0, 0, 0, 0); return date.getTime(); };
        const emptyDay = day => ({ version: 1, day, elapsedMs: 0, countedUntil: 0, shown: { install: false, share: false }, notBeforeMs: 0 });
        let daily = emptyDay(localDay(lastClockWall));
        let response = '', currentKind = 'share', view = 'prompt', statusKey = '';
        let lastActivity = now(), startGuardUntil = 0, lastPersist = now();
        let sharedPending = false, forceCopy = false, actionToken = 0;
        let nativePending = false, returningFromShare = false;
        let storageAvailable = true, priorFocus = null;
        let installedInThisTab = false;
        let richManual = false;
        const standaloneQuery = window.matchMedia?.('(display-mode: standalone)');
        const isStandalone = () => navigator.standalone === true || !!standaloneQuery?.matches || installedInThisTab;
        const ua = navigator.userAgent || '';
        const appleMobile = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
        let platform = appleMobile ? 'ios' : /Android/i.test(ua) ? 'android' : 'desktop';
        let browser = /Edg\//.test(ua) ? 'edge' : /Macintosh/.test(ua) && !/Chrome|Chromium/.test(ua) ? 'safari' : 'chrome';
        function readDaily(day) {
            try {
                const saved = JSON.parse(localStorage.getItem(CONFIG.dailyKey) || 'null');
                storageAvailable = true;
                if (!saved || saved.version !== 1 || saved.day !== day)
                    return emptyDay(day);
                return { version: 1, day,
                    elapsedMs: Number.isFinite(saved.elapsedMs) ? Math.max(0, Math.min(saved.elapsedMs, 172800000)) : 0,
                    countedUntil: Number.isFinite(saved.countedUntil) ? saved.countedUntil : 0,
                    shown: { install: saved.shown?.install === true, share: saved.shown?.share === true },
                    notBeforeMs: Number.isFinite(saved.notBeforeMs) ? Math.max(0, saved.notBeforeMs) : 0 };
            }
            catch (_) {
                storageAvailable = false;
                return emptyDay(day);
            }
        }
        function syncDaily(write = false) {
            const mono = now(), wall = Date.now(), day = localDay(wall);
            const changed = day !== daily.day;
            if (changed)
                daily = emptyDay(day);
            const saved = readDaily(day);
            daily.elapsedMs = Math.max(daily.elapsedMs, saved.elapsedMs);
            daily.countedUntil = Math.max(daily.countedUntil, saved.countedUntil);
            daily.shown.install = daily.shown.install || saved.shown.install;
            daily.shown.share = daily.shown.share || saved.shown.share;
            daily.notBeforeMs = Math.max(daily.notBeforeMs, saved.notBeforeMs);
            if (countingForeground) {
                const delta = Math.max(0, Math.min(mono - lastClockMono, wall - lastClockWall, wall - dayStart(wall)));
                const from = Math.max(wall - delta, daily.countedUntil, dayStart(wall));
                daily.elapsedMs += Math.max(0, wall - from);
                daily.countedUntil = wall;
            }
            lastClockMono = mono;
            lastClockWall = wall;
            if (write) {
                try {
                    localStorage.setItem(CONFIG.dailyKey, JSON.stringify(daily));
                    storageAvailable = true;
                }
                catch (_) {
                    storageAvailable = false;
                }
                lastPersist = mono;
            }
            return changed;
        }
        syncDaily();
        const total = () => daily.elapsedMs;
        const nativeShare = () => window.isSecureContext && typeof navigator.share === 'function';
        const eligibleKind = () => {
            // Installation is now a small per-visit hint, never a timed modal.
            if (!daily.shown.share)
                return 'share';
            return null;
        };
        const nextThreshold = kind => kind === 'install' ? CONFIG.installAtMs : kind === 'share' ? CONFIG.shareAtMs : Infinity;
        const dialog = document.createElement('dialog');
        dialog.id = 'sharePromptDialog';
        dialog.setAttribute('aria-labelledby', 'sharePromptTitle');
        dialog.setAttribute('aria-describedby', 'sharePromptBody');
        dialog.innerHTML = `
      <div class="sp-head"><div class="sp-brand"><svg aria-hidden="true"><use href="#i-logo"/></svg><span>TEMPOLIVE</span></div><button type="button" class="sp-close" id="sharePromptClose"><svg aria-hidden="true"><use href="#i-close"/></svg></button></div>
      <div class="sp-content">
        <h2 id="sharePromptTitle" tabindex="-1"></h2><p class="sp-body" id="sharePromptBody"></p>
        <div id="spInstallIdentity" hidden style="display:flex;gap:12px;align-items:center;margin:0 0 16px"><img src="./apple-touch-icon.png" width="56" height="56" alt="TEMPOLIVE Logo" style="border-radius:12px;flex-shrink:0"><strong id="spInstallAppName" style="font-size:18px"></strong></div><p id="spInstallStatus" class="sp-guide-notice" role="status" aria-live="polite" hidden></p>
        <section id="sharePromptWelcome">
          <div class="sp-actions"><button type="button" id="sharePromptAccept" class="sp-main"><span id="sharePromptAcceptIcon" aria-hidden="true"></span><span id="sharePromptAcceptText"></span></button></div>
          <div id="spCopyRow" class="sp-copy-backup">
            <p id="spCopyHint"></p>
            <button type="button" id="spCopyInvitation" class="sp-copy-backup-button" aria-describedby="spCopyHint"><svg aria-hidden="true"><use href="#i-copy"/></svg><span id="spCopyInvitationText"></span></button>
          </div>
          <div class="sp-actions sp-dismiss-actions"><button type="button" id="sharePromptLater" class="sp-later"></button></div>
          <p class="sp-privacy" id="sharePromptPrivacy"></p>
        </section>
        <section id="spInstallGuide" hidden>
          <div class="sp-platforms" id="spPlatformTabs" role="tablist">
            <button type="button" id="spTabIos" role="tab" data-platform="ios" aria-controls="spGuidePanel">${svg('phone')}<span></span></button>
            <button type="button" id="spTabAndroid" role="tab" data-platform="android" aria-controls="spGuidePanel">${svg('phone')}<span></span></button>
            <button type="button" id="spTabDesktop" role="tab" data-platform="desktop" aria-controls="spGuidePanel">${svg('desktop')}<span></span></button>
          </div>
          <div id="spBrowserRow" class="sp-browser"><label for="spDesktopBrowser" id="spBrowserLabel"></label><select id="spDesktopBrowser"><option value="chrome">Chrome</option><option value="edge">Edge</option><option value="safari">Safari (Mac)</option></select></div>
          <div id="spGuidePanel" role="tabpanel"><p id="spGuideLabel" class="sp-guide-label"></p><ol id="spGuideSteps" class="sp-steps"></ol></div>
          <p id="spGuideNotice" class="sp-guide-notice"></p>
          <div class="sp-guide-actions"><button type="button" class="sp-main" id="spInstallNow" hidden>${svg('install')}<span></span></button><div class="sp-guide-links"><button type="button" id="spCopyOfficial"></button><button type="button" id="spBack"></button></div></div>
          <details class="sp-help" id="spGuideHelp"><summary id="spHelpTitle"></summary><p id="spGuideNote"></p><p id="spHelpBody"></p><p id="spBackupNote"></p><a id="spGuideSource" target="_blank" rel="noopener noreferrer"></a></details>
          <div class="sp-actions"><button type="button" id="spGuideDone" class="sp-later"></button></div>
        </section>
        <section id="spRichManual" class="sp-rich-manual" hidden aria-labelledby="spRichLabel">
          <p id="spRichLabel" class="sp-rich-label"></p>
          <div id="spRichContent" class="sp-rich-content" tabindex="0"></div>
          <div class="sp-guide-links"><button type="button" id="spSelectRich"></button></div>
        </section>
        <p id="sharePromptStatus" class="sp-status" role="status" aria-live="polite" hidden></p>
        <div class="sp-manual" id="sharePromptManual" hidden><label id="sharePromptLinkLabel" for="sharePromptLink"></label><textarea id="sharePromptLink" rows="5" readonly autocomplete="off" spellcheck="false"></textarea></div>
      </div>`;
        document.body.append(dialog);
        get('sharePromptLink').value = CONFIG.shareURL;
        get('spInstallAppName').textContent = installation.snapshot().name;
        function persist() { syncDaily(true); }
        function blockReason(ignoreQuiet = false) {
            if (document.hidden)
                return 'background';
            let app;
            try {
                app = window.MetronomeDiagnostics?.snapshot();
            }
            catch (_) {
                return 'loading';
            }
            if (!app)
                return 'loading';
            if (document.querySelector('#bpmMinus[data-tempo-holding],#bpmPlus[data-tempo-holding]'))
                return 'editing';
            if (app.role !== 'solo' || app.recovering)
                return 'room';
            if (app.playing || app.desiredPlaying)
                return 'playing';
            if (now() < startGuardUntil)
                return 'starting';
            if ([...document.querySelectorAll('dialog[open]')].some(el => el !== dialog))
                return 'panel';
            if (document.body.classList.contains('tour-active') || window.TempoliveTutorial?.snapshot()?.active || window.TempoliveMigrate?.isActive?.())
                return 'panel';
            const menu = get('languageMenu');
            if (menu && !menu.hidden)
                return 'panel';
            const focus = document.activeElement;
            if (!dialog.contains(focus) && focus?.matches('input,textarea,select,[contenteditable="true"]'))
                return 'editing';
            if (!ignoreQuiet && now() - lastActivity < CONFIG.quietMs)
                return 'settling';
            return '';
        }
        function closePrompt(reason, restore = true) {
            if (!dialog.open)
                return;
            response = reason;
            actionToken++;
            sharedPending = false;
            nativePending = false;
            returningFromShare = false;
            syncDaily();
            daily.notBeforeMs = Math.max(daily.notBeforeMs, total() + CONFIG.reminderGapMs);
            dialog.close();
            view = 'prompt';
            persist();
            if (restore && !document.hidden && priorFocus?.isConnected && !document.querySelector('dialog[open]')) {
                try {
                    priorFocus.focus({ preventScroll: true });
                }
                catch (_) { }
            }
            paint();
        }
        function openPrompt(ignoreQuiet = false) {
            if (openingPrompt || dialog.open || blockReason(ignoreQuiet))
                return;
            openingPrompt = true;
            const show = () => {
                syncDaily(true);
                const kind = eligibleKind();
                if (!kind || dialog.open || total() < nextThreshold(kind) || total() < daily.notBeforeMs || blockReason(ignoreQuiet))
                    return false;
                currentKind = kind;
                view = 'prompt';
                priorFocus = document.activeElement;
                statusKey = '';
                forceCopy = false;
                richManual = false;
                nativePending = false;
                returningFromShare = false;
                get('sharePromptManual').hidden = true;
                get('spGuideHelp').open = false;
                paint();
                try {
                    dialog.showModal();
                }
                catch (_) {
                    return false;
                }
                daily.shown[kind] = true;
                response = 'shown';
                persist();
                get('sharePromptTitle').focus({ preventScroll: true });
                paint();
                return true;
            };
            if (navigator.locks?.request) {
                navigator.locks.request('tempolive-daily-reminder-display', { ifAvailable: true }, lock => lock ? show() : false)
                    .catch(() => show()).finally(() => { openingPrompt = false; });
            }
            else {
                try {
                    show();
                }
                finally {
                    openingPrompt = false;
                }
            }
        }
        function requestInstall() {
            if (sharedPending)
                return;
            const info = installation.snapshot();
            if (info.standalone || info.installReported) {
                closePrompt('already-installed');
                return;
            }
            if (!info.canPrompt) {
                showGuide();
                return;
            }
            const token = ++actionToken;
            sharedPending = true;
            statusKey = '';
            const task = installation.request();
            paint();
            Promise.resolve(task).then(result => {
                if (token !== actionToken || !dialog.open)
                    return;
                sharedPending = false;
                response = 'install-' + result.outcome;
                if (result.outcome === 'dismissed' || result.outcome === 'error')
                    showGuide();
                else
                    paint();
            });
        }
        function showGuide() {
            view = 'guide';
            statusKey = '';
            response = 'guide-opened';
            richManual = false;
            get('sharePromptManual').hidden = true;
            get('spGuideHelp').open = false;
            paint();
            dialog.scrollTop = 0;
            get('sharePromptTitle').focus({ preventScroll: true });
        }
        function paintGuide() {
            const t = copy(), key = platform === 'desktop' ? browser : platform;
            const guide = (GUIDES[language()] || GUIDES['zh-Hant'])[key];
            get('spPlatformTabs').setAttribute('aria-label', t.platforms);
            for (const b of dialog.querySelectorAll('[data-platform]')) {
                const active = b.dataset.platform === platform;
                b.setAttribute('aria-selected', String(active));
                b.tabIndex = active ? 0 : -1;
                b.querySelector('span').textContent = t[b.dataset.platform];
                if (active)
                    get('spGuidePanel').setAttribute('aria-labelledby', b.id);
            }
            get('spBrowserRow').hidden = platform !== 'desktop';
            get('spBrowserLabel').textContent = t.browserLabel;
            get('spDesktopBrowser').value = browser;
            get('spGuideLabel').textContent = guide.label;
            const steps = get('spGuideSteps');
            steps.replaceChildren();
            guide.steps.forEach((step, i) => {
                const li = document.createElement('li'), n = document.createElement('span'), block = document.createElement('div');
                n.className = 'sp-step-number';
                n.textContent = String(i + 1);
                n.setAttribute('aria-hidden', 'true');
                block.className = 'sp-step-copy';
                const h = document.createElement('h3'), p = document.createElement('p');
                h.textContent = step[0];
                p.textContent = step[1];
                block.append(h, p);
                li.append(n, block);
                steps.append(li);
            });
            get('spGuideNotice').textContent = t.officialHint;
            get('spInstallNow').querySelector('span').textContent = installation.text().installNow;
            get('spInstallNow').hidden = !installation.snapshot().canPrompt;
            get('spInstallNow').disabled = sharedPending;
            get('spCopyOfficial').textContent = t.copyOfficial;
            get('spBack').textContent = t.back;
            get('spHelpTitle').textContent = t.missingOption;
            get('spGuideNote').textContent = guide.note;
            get('spHelpBody').textContent = t.helpBody;
            get('spBackupNote').textContent = t.backup;
            get('spGuideSource').textContent = t.source;
            get('spGuideSource').href = SOURCES[key];
            get('spGuideDone').textContent = t.return;
        }
        function paint() {
            const t = copy(), guide = view === 'guide', install = currentKind === 'install';
            dialog.classList.toggle('sp-guide-open', guide);
            dialog.classList.toggle('sp-share-open', !guide && !install);
            get('sharePromptWelcome').hidden = guide;
            get('spInstallGuide').hidden = !guide;
            get('sharePromptTitle').textContent = guide ? t.guideTitle : install ? t.installTitle : t.title;
        get('sharePromptBody').textContent = guide ? t.guideIntro : install ? t.installBody : t.body;
        if (language() === 'zh-Hant' && !guide && !install) {
            get('sharePromptBody').innerHTML = '<span class="clause">將連結傳給團員，</span><span class="clause">下次排練一起使用連線節拍器。</span>';
        }
        get('sharePromptPrivacy').textContent = install ? t.installPrivacy : t.privacy;
        if (language() === 'zh-Hant' && !install) {
            get('sharePromptPrivacy').innerHTML = '<span class="clause">只分享預設介紹與網站連結，</span><span class="clause">不包含你的歌單或房間資訊。</span>';
        }
            get('sharePromptLater').textContent = ['copied', 'richCopied'].includes(statusKey) ? t.done : t.later;
            get('sharePromptClose').setAttribute('aria-label', t.close);
            const installState = installation.snapshot(), installText = installation.text();
            get('spInstallIdentity').hidden = !install;
            get('spInstallStatus').hidden = !install;
            get('spInstallStatus').textContent = installState.message;
            get('sharePromptAcceptText').textContent = install ? (installState.standalone || installState.installReported ? installText.back : installState.busy ? installText.busy : installState.canPrompt ? installText.installNow : installState.code === 'ios' ? installText.iosButton : installText.instructions) : nativePending ? t.sharing : t.share;
            get('sharePromptAcceptIcon').innerHTML = svg(install ? 'install' : 'share');
            get('sharePromptAccept').disabled = sharedPending;
            get('sharePromptAccept').title = install ? t.installPrivacy : t.share;
            get('spCopyRow').hidden = guide || install;
            get('spCopyInvitationText').textContent = sharedPending && !nativePending ? t.working : statusKey === 'richCopied' ? t.copyRichDone : t.copyLinked;
            get('spCopyInvitation').disabled = sharedPending;
            get('spCopyInvitation').title = t.copyRichDetail;
            get('spCopyHint').textContent = t.backupHint;
            if (language() === 'zh-Hant') {
                get('spCopyHint').innerHTML = '<span class="clause">分享內容不完整？</span><span class="clause">可複製後直接貼上。</span>';
            }
            const showRich = richManual && !guide && !install;
            get('spRichManual').hidden = !showRich;
            get('spRichLabel').textContent = t.richPreview;
            get('spSelectRich').textContent = t.selectRich;
            get('spSelectRich').disabled = sharedPending;
            if (showRich) {
                const markup = shareHTML(), preview = get('spRichContent');
                if (preview.dataset.content !== markup) {
                    preview.innerHTML = markup;
                    preview.dataset.content = markup;
                }
            }
            get('sharePromptLinkLabel').textContent = guide ? t.link : t.shareContent;
            const manualText = guide ? installURL : shareMessage();
            if (get('sharePromptLink').value !== manualText)
                get('sharePromptLink').value = manualText;
            get('sharePromptLink').rows = guide ? 2 : 5;
            get('sharePromptStatus').hidden = !statusKey;
            get('sharePromptStatus').textContent = t[statusKey] || '';
            if (guide)
                paintGuide();
        }
        function tick() {
            const changedDay = syncDaily();
            if (changedDay && dialog.open)
                closePrompt('new-day', false);
            if (dialog.open && !sharedPending) {
                const blocked = blockReason(true);
                if (blocked && blocked !== 'editing' && !((view === 'guide' || returningFromShare) && blocked === 'background'))
                    closePrompt('interrupted', false);
            }
            const next = eligibleKind();
            if (!dialog.open && next && total() >= nextThreshold(next) && total() >= daily.notBeforeMs)
                openPrompt();
            if (now() - lastPersist >= CONFIG.persistEveryMs)
                persist();
        }
        function noteActivity(event) {
            if (dialog.contains(event.target))
                return;
            lastActivity = now();
            if (event.target?.closest?.('#playBtn,#unlockAudio,.song-main') || (event.type === 'keydown' && event.code === 'Space' && !event.target?.closest?.('input,textarea,select,button')))
                startGuardUntil = now() + CONFIG.startGuardMs;
        }
        for (const type of ['pointerdown', 'keydown', 'input', 'click'])
            document.addEventListener(type, noteActivity, { capture: true, passive: true });
        document.addEventListener('visibilitychange', () => {
            syncDaily(true);
            countingForeground = !document.hidden;
            if (document.hidden) {
                if (dialog.open && !sharedPending && view !== 'guide' && !returningFromShare)
                    closePrompt('interrupted', false);
            }
            else {
                lastActivity = now();
            }
        });
        window.addEventListener('pagehide', () => { syncDaily(true); countingForeground = false; });
        window.addEventListener('pageshow', () => { syncDaily(); countingForeground = !document.hidden; lastActivity = now(); });
        window.addEventListener('storage', event => { if (event.key === CONFIG.dailyKey)
            syncDaily(); });
        window.addEventListener('appinstalled', () => { installedInThisTab = true; });
        for (const id of ['sharePromptLater', 'sharePromptClose', 'spGuideDone'])
            get(id).addEventListener('click', () => closePrompt('later'));
        dialog.addEventListener('cancel', e => { e.preventDefault(); closePrompt('later'); });
        dialog.addEventListener('click', e => { if (e.target !== dialog)
            return; const r = dialog.getBoundingClientRect(); if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)
            closePrompt('later'); });
        dialog.addEventListener('keydown', e => {
            if (e.key === 'Tab') {
                const items = [...dialog.querySelectorAll('button:not(:disabled),input:not(:disabled),textarea:not(:disabled),select:not(:disabled),summary,a[href]')].filter(el => el.tabIndex >= 0 && el.getClientRects().length && ![...el.closest('details:not([open])')?.querySelectorAll(':scope > :not(summary)') || []].some(p => p.contains(el)));
                const first = items[0], last = items.at(-1);
                if (first && e.shiftKey && (document.activeElement === first || document.activeElement === get('sharePromptTitle'))) {
                    e.preventDefault();
                    last.focus();
                }
                else if (last && !e.shiftKey && document.activeElement === last) {
                    e.preventDefault();
                    first.focus();
                }
            }
            if (e.key !== 'Escape')
                e.stopPropagation();
        });
        for (const b of dialog.querySelectorAll('[data-platform]')) {
            b.addEventListener('click', () => { platform = b.dataset.platform; paintGuide(); });
            b.addEventListener('keydown', e => {
                if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key))
                    return;
                e.preventDefault();
                e.stopPropagation();
                const buttons = [...dialog.querySelectorAll('[data-platform]')], i = buttons.indexOf(b);
                const n = e.key === 'Home' ? 0 : e.key === 'End' ? buttons.length - 1 : (i + (e.key === 'ArrowRight' ? 1 : -1) + buttons.length) % buttons.length;
                platform = buttons[n].dataset.platform;
                paintGuide();
                buttons[n].focus();
            });
        }
        get('spDesktopBrowser').addEventListener('change', e => { browser = e.target.value; paintGuide(); });
        get('spBack').addEventListener('click', () => { view = 'prompt'; statusKey = ''; get('sharePromptManual').hidden = true; paint(); dialog.scrollTop = 0; get('sharePromptTitle').focus({ preventScroll: true }); });
        get('sharePromptLink').addEventListener('click', e => e.currentTarget.select());
        async function copyLink(token, forGuide = false) {
            richManual = false;
            const content = forGuide ? installURL : shareMessage();
            let timer;
            try {
                if (!navigator.clipboard?.writeText || !window.isSecureContext)
                    throw Error('clipboard unavailable');
                await Promise.race([navigator.clipboard.writeText(content), new Promise((_, reject) => { timer = setTimeout(() => reject(Error('copy timeout')), 6000); })]);
                if (token !== actionToken || !dialog.open)
                    return;
                sharedPending = false;
                statusKey = forGuide ? 'saveCopied' : 'copied';
                response = 'copied';
                paint();
            }
            catch (_) {
                if (token !== actionToken || !dialog.open)
                    return;
                sharedPending = false;
                forceCopy = true;
                statusKey = forGuide ? 'manual' : 'manualShare';
                get('sharePromptManual').hidden = false;
                paint();
                get('sharePromptLink').focus({ preventScroll: false });
                get('sharePromptLink').select();
            }
            finally {
                clearTimeout(timer);
            }
        }
        get('spCopyOfficial').addEventListener('click', () => { if (sharedPending)
            return; const token = ++actionToken; sharedPending = true; statusKey = ''; paint(); copyLink(token, true); });
        function selectRichContent() {
            const target = get('spRichContent'), selection = window.getSelection();
            if (!target || !selection)
                return;
            target.focus({ preventScroll: true });
            const range = document.createRange();
            range.selectNodeContents(target);
            selection.removeAllRanges();
            selection.addRange(range);
        }
        function writeCopyEvent(event) {
            if (!dialog.open || !richManual || get('spRichManual').hidden || !event.clipboardData)
                return;
            const selection = window.getSelection(), target = get('spRichContent');
            if (!selection || selection.isCollapsed || !target.contains(selection.anchorNode) || !target.contains(selection.focusNode))
                return;
            event.clipboardData.setData('text/html', shareHTML());
            event.clipboardData.setData('text/plain', shareMessage());
            event.preventDefault();
        }
        document.addEventListener('copy', writeCopyEvent);
        function legacyRichCopy() {
            if (typeof document.execCommand !== 'function')
                return false;
            richManual = true;
            paint();
            const selection = window.getSelection(), ranges = [];
            if (selection)
                for (let i = 0; i < selection.rangeCount; i++)
                    ranges.push(selection.getRangeAt(i).cloneRange());
            const active = document.activeElement;
            let handled = false;
            const capture = event => {
                if (!event.clipboardData)
                    return;
                event.clipboardData.setData('text/html', shareHTML());
                event.clipboardData.setData('text/plain', shareMessage());
                event.preventDefault();
                handled = true;
            };
            document.addEventListener('copy', capture, true);
            try {
                selectRichContent();
                return document.execCommand('copy') && handled;
            }
            catch (_) {
                return false;
            }
            finally {
                document.removeEventListener('copy', capture, true);
                if (selection) {
                    selection.removeAllRanges();
                    for (const range of ranges)
                        try {
                            selection.addRange(range);
                        }
                        catch (_) { }
                }
                if (active?.isConnected)
                    try {
                        active.focus({ preventScroll: true });
                    }
                    catch (_) { }
            }
        }
        async function copyRichInvitation(token) {
            let timer;
            try {
                const modern = window.isSecureContext && navigator.clipboard?.write && typeof window.ClipboardItem === 'function';
                const supports = !window.ClipboardItem?.supports || window.ClipboardItem.supports('text/html');
                if (modern && supports) {
                    const item = new ClipboardItem({
                        'text/html': new Blob([shareHTML()], { type: 'text/html' }),
                        'text/plain': new Blob([shareMessage()], { type: 'text/plain' })
                    });
                    await Promise.race([navigator.clipboard.write([item]), new Promise((_, reject) => { timer = setTimeout(() => reject(Error('copy timeout')), 6000); })]);
                }
                else if (!legacyRichCopy())
                    throw Error('formatted clipboard unavailable');
                if (token !== actionToken || !dialog.open)
                    return;
                sharedPending = false;
                richManual = false;
                statusKey = 'richCopied';
                response = 'rich-copied';
                paint();
            }
            catch (_) {
                if (token !== actionToken || !dialog.open)
                    return;
                sharedPending = false;
                richManual = true;
                statusKey = 'richManual';
                paint();
            }
            finally {
                clearTimeout(timer);
            }
        }
        get('spSelectRich').addEventListener('click', () => { selectRichContent(); statusKey = 'selectedRich'; paint(); });
        get('spCopyInvitation').addEventListener('click', () => {
            if (sharedPending || currentKind !== 'share' || view !== 'prompt')
                return;
            const token = ++actionToken;
            nativePending = false;
            sharedPending = true;
            statusKey = '';
            richManual = false;
            get('sharePromptManual').hidden = true;
            paint();
            copyRichInvitation(token);
        });
        get('sharePromptAccept').addEventListener('click', () => {
            if (sharedPending)
                return;
            if (currentKind === 'install') {
                requestInstall();
                return;
            }
            if (currentKind !== 'share' || view !== 'prompt')
                return;
            if (!nativeShare()) {
                statusKey = 'fallback';
                response = 'share-unavailable';
                paint();
                get('spCopyInvitation').focus({ preventScroll: false });
                return;
            }
            const token = ++actionToken;
            sharedPending = true;
            nativePending = true;
            returningFromShare = true;
            statusKey = '';
            richManual = false;
            get('sharePromptManual').hidden = true;
            paint();
            const finish = (status, result) => {
                if (token !== actionToken || !dialog.open)
                    return;
                sharedPending = false;
                nativePending = false;
                statusKey = status;
                response = result;
                paint();
            };
            let promise;
            try {
                promise = navigator.share({ title: copy().useNow, text: invitationText(), url: CONFIG.shareURL });
            }
            catch (error) {
                finish(error?.name === 'AbortError' ? 'cancelled' : 'fallback', 'share-unavailable');
                return;
            }
            Promise.resolve(promise).then(() => {
                finish('shareReturned', 'share-handed-off');
            }).catch(error => {
                finish(error?.name === 'AbortError' ? 'cancelled' : 'fallback', error?.name === 'AbortError' ? 'share-cancelled' : 'share-unavailable');
            });
        });
        get('spInstallNow').addEventListener('click', requestInstall);
        installation.onChange(paint);
        window.TempoliveI18n?.onChange(paint);
        window.TempoliveSharePrompt = Object.freeze({
            snapshot: () => {
                syncDaily();
                const next = eligibleKind(), at = nextThreshold(next);
                return { version: '2.5.0-bottom-install-share10', day: daily.day,
                    installAtMs: null, installMode: 'bottom-hint', shareAtMs: CONFIG.shareAtMs,
                    foregroundMs: Math.floor(total()), nextAtMs: Number.isFinite(at) ? at : null,
                    remainingMs: next ? Math.max(0, Math.ceil(Math.max(at, daily.notBeforeMs) - total())) : null,
                    nextKind: next, shownToday: { ...daily.shown }, shownCount: Number(daily.shown.install) + Number(daily.shown.share),
                    shown: daily.shown.install || daily.shown.share, open: dialog.open, currentKind, view, platform, browser, response,
                    blockedBy: blockReason(), storageAvailable, sharing: sharedPending, shareURL: CONFIG.shareURL, standalone: isStandalone() };
            }
        });
        paint();
        setInterval(tick, CONFIG.pollMs);
    }
    if (document.readyState === 'loading')
        document.addEventListener('DOMContentLoaded', init, { once: true });
    else
        init();
})();

/* TEMPOLIVE 2.5.0: local correction, scoped invitations, quiet install hint.
   No shared transport, song, microphone, service-worker scope or foreign data writes. */
(() => {
  'use strict';
  const RELEASE = '2.5.0-room-tools';
  const W = {
    'zh-Hant': {
      sync:'\u8033\u6a5f\u540c\u6b65', earlier:'\u63d0\u65e9', later:'\u5ef6\u5f8c', reset:'\u6b78\u96f6', zeroed:'\u5df2\u6b78\u96f6',
      only:'\u50c5\u8abf\u672c\u6a5f',
      guide:'\u6162\u4e86\u6309 \u2212\uff08\u63d0\u65e9\uff09\u00b7 \u5feb\u4e86\u6309 \uff0b\uff08\u5ef6\u5f8c\uff09',
      copy:'\u8907\u88fd\u9023\u7d50', share:'\u5206\u4eab\u623f\u9593', copied:'\u5df2\u8907\u88fd\u623f\u9593\u9023\u7d50',
      manual:'\u8acb\u9577\u6309\u8907\u88fd\u4e0b\u65b9\u9023\u7d50', cancelled:'\u5df2\u53d6\u6d88\u5206\u4eab',
      shared:'\u5df2\u958b\u555f\u5206\u4eab', link:'\u623f\u9593\u9080\u8acb\u9023\u7d50',
      invite:'\u4e00\u8d77\u52a0\u5165 TEMPOLIVE\uff0c\u623f\u865f ',
      qrBtn:'\u986f\u793a\u52a0\u5165 QR Code',
      qrTitle:'\u6383\u63cf\u52a0\u5165\u623f\u9593',
      qrHint:'\u8acb\u5718\u54e1\u7528\u624b\u6a5f\u76f8\u6a5f\u6383\u63cf\uff0c\u5373\u53ef\u81ea\u52d5\u5e36\u5165\u623f\u865f\u52a0\u5165\u3002',
      qrHintHtml:'<span class="clause">請團員用手機相機掃描，</span><span class="clause">即可自動帶入房號加入。</span>',
      qrCodePrefix:'\u623f\u865f ',
      shareQrImage:'\u5206\u4eab QR Code',
      qrImageCopied:'\u6b64\u700f\u89bd\u5668\u7121\u6cd5\u76f4\u63a5\u559a\u8d77\u5206\u4eab\uff0c\u5df2\u8907\u88fd QR \u5716\u7247\uff08\u53ef\u76f4\u63a5\u8cbc\u4e0a\uff09\uff0c\u6216\u9ede\u4e0b\u65b9\u7528 LINE \u50b3\u9001\uff0f\u5132\u5b58\u5716\u7247\u3002',
      qrImageSaved:'\u5df2\u5132\u5b58 QR Code \u5716\u7247\u4f9b\u5206\u4eab',
      qrFallbackSave:'\u5132\u5b58 QR \u5716\u7247',
      qrFallbackHint:'\u6b64\u700f\u89bd\u5668\u672a\u652f\u63f4\u7cfb\u7d71\u5206\u4eab\uff0c\u53ef\u76f4\u63a5\u9ede\u4e0b\u65b9\u7528 LINE \u50b3\u9001\u6216\u5132\u5b58 QR \u5716\u7247\u3002',
      shareTitle:'\u5206\u4eab\u623f\u9593\u9080\u8acb',
      shareSubtitle:'\u6b64\u700f\u89bd\u5668\u672a\u652f\u63f4\u7cfb\u7d71\u5206\u4eab\u9078\u55ae\uff0c\u53ef\u76f4\u63a5\u7528 LINE \u50b3\u9001\u6216\u8907\u88fd\u9023\u7d50\uff08\u5728\u624b\u6a5f\u4e0a\u6703\u76f4\u63a5\u958b\u555f\u7cfb\u7d71\u5206\u4eab\uff09\u3002',
      shareSubtitleHtml:'<span class="clause">此瀏覽器未支援系統分享選單，</span><span class="clause">可直接用 <span class="keep">LINE</span> 傳送或複製連結</span><span class="clause">（手機會直接開啟系統分享）。</span>',
      shareLine:'\u7528 LINE \u50b3\u9001',
      closeDialog:'\u95dc\u9589',
      invalid:'\u623f\u9593\u9023\u7d50\u7121\u6548\uff0c\u8acb\u78ba\u8a8d 4 \u4f4d\u623f\u865f\u3002',
      occupied:'\u8acb\u5148\u96e2\u958b\u76ee\u524d\u623f\u9593\uff0c\u518d\u958b\u555f\u9080\u8acb\u3002',
      install:'\u52a0\u5165\u4e3b\u756b\u9762', installDetail:'\u52a0\u5165\u5f8c\u6703\u5728\u624b\u6a5f\u684c\u9762\u986f\u793a\u5716\u793a\uff0c\u4e0b\u6b21\u9ede\u4e00\u4e0b\u5c31\u80fd\u958b\u555f\u3002', installDetailDesktop:'\u5b89\u88dd\u5f8c\u53ef\u5f9e\u61c9\u7528\u7a0b\u5f0f\u6e05\u55ae\u958b\u555f\uff0c\u4e0b\u6b21\u4f7f\u7528\u66f4\u65b9\u4fbf\u3002', close:'\u95dc\u9589\u63d0\u793a', done:'\u77e5\u9053\u4e86',
      ios:'\u5728 Safari \u9ede\u300c\u5206\u4eab\u300d\u2192\u300c\u52a0\u5165\u4e3b\u756b\u9762\u300d\u3002',
      android:'\u5728 Chrome \u9ede\u300c\u22ee\u300d\u2192\u300c\u5b89\u88dd\u61c9\u7528\u7a0b\u5f0f\u300d\u6216\u300c\u52a0\u5165\u4e3b\u756b\u9762\u300d\u3002',
      desktop:'\u5728 Chrome\uff0fEdge \u7684\u7db2\u5740\u5217\u6216\u9078\u55ae\u4e2d\u9078\u64c7\u300c\u5b89\u88dd TEMPOLIVE\u300d\u3002',
      inapp:'\u8acb\u5148\u7528 Safari \u6216 Chrome \u958b\u555f\u6b64\u9801\uff0c\u518d\u52a0\u5165\u4e3b\u756b\u9762\u3002',
      local:'\u8acb\u5f9e TEMPOLIVE \u7dda\u4e0a\u7db2\u5740\u958b\u555f\uff0c\u518d\u52a0\u5165\u4e3b\u756b\u9762\u3002',
      wait:'\u8acb\u5728\u7cfb\u7d71\u8996\u7a97\u78ba\u8a8d',
      nativeFail:'\u672a\u80fd\u958b\u555f\u5b89\u88dd\u8996\u7a97\uff0c\u8acb\u4f9d\u4e0b\u65b9\u65b9\u5f0f\u64cd\u4f5c\u3002'
    },
    en: {
      sync:'Headphone sync', earlier:'Earlier', later:'Later', reset:'Reset', zeroed:'0 ms', only:'This device',
      guide:'Late: \u2212 (earlier) \u00b7 Ahead: + (later)', copy:'Copy link', share:'Share room',
      copied:'Room link copied', manual:'Press and hold the link to copy', cancelled:'Sharing cancelled',
      shared:'Share action completed', link:'Room invitation link', invite:'Join my TEMPOLIVE room: ',
      qrBtn:'Show join QR code',
      qrTitle:'Scan to join room',
      qrHint:'Scan with a phone camera to open the room link with the code prefilled.',
      qrCodePrefix:'Room ',
      shareQrImage:'Share QR code',
      qrImageCopied:'Direct image sharing is unavailable here. QR image copied to paste, or send via LINE / save below.',
      qrImageSaved:'QR code image saved for sharing',
      qrFallbackSave:'Save QR image',
      qrFallbackHint:'System sharing is unavailable here. Send via LINE or save the QR image below.',
      shareTitle:'Share room invite',
      shareSubtitle:'System share menu is unavailable in this browser. Share via LINE or copy the link (mobile browsers open the native share sheet directly).',
      shareLine:'Send via LINE',
      closeDialog:'Close',
      invalid:'Invalid room link. Check the 4-digit room code.', occupied:'Leave your current room before opening this invitation.',
      install:'Add to Home Screen', installDetail:'Adds a Home Screen icon. Tap it to open next time.', installDetailDesktop:'Open it from your apps next time, without finding the website again.', close:'Dismiss hint', done:'Got it',
      ios:'In Safari, choose Share > Add to Home Screen.',
      android:'In Chrome, choose the menu > Install app or Add to Home Screen.',
      desktop:'In Chrome or Edge, choose Install TEMPOLIVE from the address bar or browser menu.',
      inapp:'Open this page in Safari or Chrome first, then add it to your Home Screen.',
      local:'Open the online TEMPOLIVE address first to install the app.',
      wait:'Confirm in the system dialog',nativeFail:'The install dialog did not open. Use the steps below.'
    }
  };
  const words=()=>W[I18N.lang]||W['zh-Hant'];
  const connected=()=>['host','guest'].includes(room.role);
  const icon=name=>'<svg aria-hidden="true"><use href="#i-'+name+'"/></svg>';

  // Compact headphone sync right below playback status when connected.
  const sync=document.createElement('details');
  sync.id='quickSync'; sync.hidden=true; sync.dataset.i18nDynamic='';
  sync.innerHTML='<summary id="quickSyncToggle">'+icon('headphones')+'<span id="quickSyncLabel"></span><output id="quickSyncSummary"></output>'+icon('chevron')+'</summary>'+
    '<div class="quick-sync-body"><div class="quick-sync-stepper">'+
      '<button type="button" class="btn quick-step-btn" id="syncEarlier">−10</button>'+
      '<button type="button" class="btn quick-step-btn" id="syncEarlierFine">−5</button>'+
      '<output id="quickSyncValue" aria-live="polite"></output>'+
      '<button type="button" class="btn quick-step-btn" id="syncLaterFine">+5</button>'+
      '<button type="button" class="btn quick-step-btn" id="syncLater">+10</button>'+
    '</div>'+
    '<div class="quick-sync-range-row"><input type="range" id="quickSyncRange" min="-300" max="300" step="5" value="0" aria-describedby="quickSyncHelp"><button type="button" class="btn small-btn" id="quickSyncReset"></button></div>'+
    '<div class="quick-sync-footer"><span id="quickSyncHelp"></span><span id="quickSyncOnly"></span></div></div>';
  $('transportInfo').insertAdjacentElement('afterend',sync);
  const valueText=()=>state.latency===0?words().zeroed:(state.latency<0?words().earlier:words().later)+' '+Math.abs(state.latency)+' ms';
  function paintSync(){
    sync.hidden=!connected();
    if(!connected())sync.open=false;
    const w=words();
    const bound=Math.abs(state.latency)>300?SYNC_CONFIG.manualLimitMs:300;
    const range=$('quickSyncRange');
    $('quickSyncLabel').textContent=w.sync; $('quickSyncSummary').textContent=valueText();
    $('quickSyncValue').textContent=(state.latency>0?'+':'')+state.latency+' ms';
    range.min=String(-bound); range.max=String(bound); range.value=String(state.latency);
    range.setAttribute('aria-label',w.sync+' (ms)');
    range.setAttribute('aria-valuetext',valueText());
    $('syncEarlier').setAttribute('aria-label',w.earlier+' 10 ms');
    $('syncEarlierFine').setAttribute('aria-label',w.earlier+' 5 ms');
    $('syncLaterFine').setAttribute('aria-label',w.later+' 5 ms');
    $('syncLater').setAttribute('aria-label',w.later+' 10 ms');
    $('syncEarlier').disabled=state.latency<=-SYNC_CONFIG.manualLimitMs;
    $('syncEarlierFine').disabled=state.latency<=-SYNC_CONFIG.manualLimitMs;
    $('syncLaterFine').disabled=state.latency>=SYNC_CONFIG.manualLimitMs;
    $('syncLater').disabled=state.latency>=SYNC_CONFIG.manualLimitMs;
    $('quickSyncReset').textContent=w.reset;
    $('quickSyncReset').disabled=state.latency===0;
    $('quickSyncOnly').textContent=w.only;
    $('quickSyncHelp').textContent=w.guide;
  }
  function adjust(value){
    if(!connected()||!Number.isFinite(Number(value)))return;
    // Existing scheduler applies the sign to AudioContext timing and phase.
    // setLatency writes only local state. It never changes room.events or BPM.
    setLatency(value); paintSync();
  }
  $('syncEarlier').addEventListener('click',()=>adjust(state.latency-10));
  $('syncEarlierFine').addEventListener('click',()=>adjust(state.latency-5));
  $('syncLaterFine').addEventListener('click',()=>adjust(state.latency+5));
  $('syncLater').addEventListener('click',()=>adjust(state.latency+10));
  $('quickSyncReset').addEventListener('click',()=>adjust(0));
  $('quickSyncRange').addEventListener('input',event=>adjust(Number(event.target.value)));
  sync.addEventListener('keydown',event=>{if([' ','Enter','ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home','End'].includes(event.key))event.stopPropagation();});
  const priorRenderAudio=renderAudio;
  renderAudio=function(){const result=priorRenderAudio();paintSync();return result;};

  const invite=document.createElement('div'); invite.id='roomInvite';invite.dataset.i18nDynamic='';
  invite.innerHTML='<div class="room-invite-actions"><button type="button" class="btn primary full" id="shareRoomLink">'+icon('share')+'<span></span></button><button type="button" class="btn full room-qr-trigger" id="showRoomQr" hidden>'+icon('qr')+'<span></span></button></div><p id="roomInviteStatus" role="status" aria-live="polite" hidden></p><input type="text" id="roomInviteManual" readonly hidden>';
  $('roomCode').closest('.room-code-box').insertAdjacentElement('afterend',invite);
  let inviteCode='',sharing=false;

  const LINE_ICON='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4C6.9 4 2.8 7.2 2.8 11.2c0 3.6 3.2 6.5 7.5 7.1.3.1.7.2.8.5.1.3.1.7 0 1l-.1.7c0 .4.3.7 1 .4 1.6-.7 6.3-3.7 8.2-6.5.7-1 1-2.1 1-3.2C21.2 7.2 17.1 4 12 4Z" fill="currentColor" stroke="none"/></svg>';
  const lineShareUrl=(link,msg)=>'https://line.me/R/share?text='+encodeURIComponent(msg+'\n'+link);

  const qrDialog=document.createElement('dialog');
  qrDialog.id='roomQrDialog';qrDialog.dataset.i18nDynamic='';
  qrDialog.setAttribute('aria-labelledby','roomQrTitle');
  qrDialog.innerHTML='<div class="dialog-head"><h2 id="roomQrTitle"></h2><button type="button" class="icon-btn" id="roomQrClose">'+icon('close')+'</button></div><div class="dialog-body room-qr-body"><div class="room-qr-stage"><div id="roomQrSvg"></div></div><div class="room-qr-badge" id="roomQrBadge"></div><p class="room-qr-hint" id="roomQrHint"></p><div class="room-qr-actions"><button type="button" class="btn primary full" id="roomQrShareImage">'+icon('share')+'<span></span></button></div><p id="roomQrStatus" class="room-tool-status" role="status" aria-live="polite" hidden></p><div class="room-qr-fallback" id="roomQrFallback" hidden><a class="room-share-line" id="roomQrLine" data-channel="line" target="_blank" rel="noopener noreferrer">'+LINE_ICON+'<span></span></a><button type="button" class="btn full" id="roomQrSaveFallback"><span></span></button></div></div>';
  document.body.append(qrDialog);

  const shareDialog=document.createElement('dialog');
  shareDialog.id='roomShareDialog';shareDialog.dataset.i18nDynamic='';
  shareDialog.setAttribute('aria-labelledby','roomShareTitle');
  shareDialog.innerHTML='<div class="dialog-head"><h2 id="roomShareTitle"></h2><button type="button" class="icon-btn" id="roomShareClose">'+icon('close')+'</button></div><div class="dialog-body room-share-body"><p class="room-share-subtitle" id="roomShareSubtitle"></p><div class="room-share-preview"><strong id="roomShareCode"></strong><span id="roomShareUrl"></span></div><a class="room-share-line" id="roomShareLine" data-channel="line" target="_blank" rel="noopener noreferrer">'+LINE_ICON+'<span></span></a><div class="room-share-footer"><button type="button" class="btn" id="roomShareCopy">'+icon('copy')+'<span></span></button></div><p id="roomShareStatus" class="room-tool-status" role="status" aria-live="polite" hidden></p></div>';
  document.body.append(shareDialog);

  function roomLink(){
    if(!connected()||!/^\d{4}$/.test(room.code))return '';
    const url=new URL('./', /^https?:$/.test(location.protocol) ? location.href : 'https://tempolive.pages.dev/');
    url.search='';
    url.hash='';
    url.searchParams.set('room',room.code);
    if(room.relayId)url.searchParams.set('relay',room.relayId);
    return url.href;
  }
  function setDialogStatus(id,text){const el=$(id);if(!el)return;el.hidden=!text;el.textContent=text;}
  function inviteStatus(text){setDialogStatus('roomInviteStatus',text);}
  function bindBackdropClose(dlg){
    dlg.addEventListener('click',event=>{
      if(event.target!==dlg)return;
      const r=dlg.getBoundingClientRect();
      if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)dlg.close();
    });
  }
  bindBackdropClose(qrDialog);
  bindBackdropClose(shareDialog);
  $('roomQrClose').addEventListener('click',()=>qrDialog.close());
  $('roomShareClose').addEventListener('click',()=>shareDialog.close());

  let cachedQrAsset=null;
  function buildQrAsset(link,code,w){
    const key=link+'|'+code+'|'+I18N.lang;
    if(cachedQrAsset&&cachedQrAsset.key===key)return cachedQrAsset;
    const canvas=document.createElement('canvas');
    window.TempoliveQR.toCanvas(canvas,link,{size:600,margin:4,caption:'TEMPOLIVE · '+w.qrCodePrefix+code});
    const dataUrl=canvas.toDataURL('image/png');
    const b64=dataUrl.split(',')[1]||'';
    const bin=atob(b64);
    const bytes=new Uint8Array(bin.length);
    for(let i=0;i<bin.length;i++)bytes[i]=bin.charCodeAt(i);
    const blob=new Blob([bytes],{type:'image/png'});
    let file=null;
    try{file=new File([blob],'TEMPOLIVE-room-'+code+'.png',{type:'image/png'});}catch(_){}
    cachedQrAsset={key,blob,file,dataUrl,filename:'TEMPOLIVE-room-'+code+'.png'};
    return cachedQrAsset;
  }
  function paintQrDialog(){
    const link=roomLink(),w=words();
    if(room.role!=='host'||!link){if(qrDialog.open)qrDialog.close();return;}
    $('roomQrTitle').textContent=w.qrTitle;
    $('roomQrClose').setAttribute('aria-label',w.closeDialog);
    $('roomQrBadge').textContent=w.qrCodePrefix+room.code;
    if(I18N.lang==='zh-Hant'&&w.qrHintHtml)$('roomQrHint').innerHTML=w.qrHintHtml;
    else $('roomQrHint').textContent=w.qrHint;
    $('roomQrShareImage').querySelector('span').textContent=w.shareQrImage;
    $('roomQrShareImage').disabled=sharing;
    $('roomQrLine').href=lineShareUrl(link,w.invite+room.code);
    $('roomQrLine').querySelector('span').textContent=w.shareLine;
    $('roomQrSaveFallback').querySelector('span').textContent=w.qrFallbackSave;
    const host=$('roomQrSvg');
    host.replaceChildren();
    if(window.TempoliveQR){
      host.append(window.TempoliveQR.toSvg(link,{margin:4,label:w.qrTitle+' '+room.code}));
      buildQrAsset(link,room.code,w);
    }
  }
  function openQrDialog(){
    if(room.role!=='host'||!roomLink())return;
    setDialogStatus('roomQrStatus','');
    $('roomQrFallback').hidden=true;
    paintQrDialog();
    if(!qrDialog.open)qrDialog.showModal();
  }

  function paintShareDialog(){
    const link=roomLink(),w=words();
    if(!connected()||!link){if(shareDialog.open)shareDialog.close();return;}
    const msg=w.invite+room.code;
    $('roomShareTitle').textContent=w.shareTitle;
    $('roomShareClose').setAttribute('aria-label',w.closeDialog);
    if(I18N.lang==='zh-Hant'&&w.shareSubtitleHtml)$('roomShareSubtitle').innerHTML=w.shareSubtitleHtml;
    else $('roomShareSubtitle').textContent=w.shareSubtitle;
    $('roomShareCode').textContent=w.qrCodePrefix+room.code;
    $('roomShareUrl').textContent=link;
    const lineBtn=$('roomShareLine');
    lineBtn.href=lineShareUrl(link,msg);
    lineBtn.querySelector('span').textContent=w.shareLine;
    $('roomShareCopy').querySelector('span').textContent=w.copy;
  }
  function openShareDialog(){
    if(!connected()||!roomLink())return;
    setDialogStatus('roomShareStatus','');
    paintShareDialog();
    if(!shareDialog.open)shareDialog.showModal();
  }
  function triggerRoomShare(statusTargetId='roomInviteStatus'){
    const link=roomLink();if(!link||sharing)return;
    if(typeof navigator.share!=='function'){
      openShareDialog();
      return;
    }
    const code=room.code;let job;
    try{job=navigator.share({title:'TEMPOLIVE',text:words().invite+code,url:link});}
    catch(error){
      if(error?.name==='AbortError')setDialogStatus(statusTargetId,words().cancelled);
      else openShareDialog();
      return;
    }
    sharing=true;paintInvite();
    Promise.resolve(job).then(()=>{if(code===room.code)setDialogStatus(statusTargetId,words().shared);}).catch(error=>{
      if(code!==room.code)return;
      if(error?.name==='AbortError')setDialogStatus(statusTargetId,words().cancelled);
      else openShareDialog();
    }).finally(()=>{sharing=false;paintInvite();});
  }
  function downloadQrAsset(asset,code,w){
    if(!asset||code!==room.code)return;
    const a=document.createElement('a');
    a.href=asset.dataUrl;
    a.download=asset.filename;
    document.body.append(a);
    a.click();
    a.remove();
    setDialogStatus('roomQrStatus',w.qrImageSaved);
  }
  async function fallbackShareQr(asset,code,w){
    if(code!==room.code)return;
    $('roomQrFallback').hidden=false;
    if(asset?.blob&&navigator.clipboard?.write&&typeof ClipboardItem==='function'){
      try{
        await navigator.clipboard.write([new ClipboardItem({'image/png':asset.blob})]);
        if(code===room.code)setDialogStatus('roomQrStatus',w.qrImageCopied);
        return;
      }catch(_){}
    }
    if(code===room.code)setDialogStatus('roomQrStatus',w.qrFallbackHint);
  }
  function shareQrImage(){
    const link=roomLink();
    if(!link||room.role!=='host'||sharing||!window.TempoliveQR)return;
    const code=room.code,w=words();
    const asset=buildQrAsset(link,code,w);
    if(typeof navigator.share==='function'){
      let payload=null;
      const fullPayload=asset.file?{files:[asset.file],title:'TEMPOLIVE',text:w.invite+code}:null;
      const fileOnlyPayload=asset.file?{files:[asset.file]}:null;
      if(fullPayload&&typeof navigator.canShare==='function'&&navigator.canShare(fullPayload))payload=fullPayload;
      else if(fileOnlyPayload&&typeof navigator.canShare==='function'&&navigator.canShare(fileOnlyPayload))payload=fileOnlyPayload;
      else payload={title:'TEMPOLIVE',text:w.invite+code,url:link};
      let job;
      try{job=navigator.share(payload);}
      catch(error){
        if(error?.name==='AbortError')setDialogStatus('roomQrStatus',w.cancelled);
        else fallbackShareQr(asset,code,w);
        return;
      }
      sharing=true;paintInvite();
      Promise.resolve(job).then(()=>{
        if(code!==room.code)return;
        $('roomQrFallback').hidden=true;
        setDialogStatus('roomQrStatus',w.shared);
      }).catch(error=>{
        if(code!==room.code)return;
        if(error?.name==='AbortError')setDialogStatus('roomQrStatus',w.cancelled);
        else fallbackShareQr(asset,code,w);
      }).finally(()=>{sharing=false;paintInvite();});
      return;
    }
    fallbackShareQr(asset,code,w);
  }

  function paintInvite(){
    const isHost=room.role==='host';
    invite.hidden=!connected();
    $('shareRoomLink').querySelector('span').textContent=words().share;
    $('showRoomQr').hidden=!isHost;
    $('showRoomQr').querySelector('span').textContent=words().qrBtn;
    $('roomInviteManual').setAttribute('aria-label',words().link);
    if(inviteCode!==room.code){inviteCode=room.code;inviteStatus('');setDialogStatus('roomQrStatus','');setDialogStatus('roomShareStatus','');$('roomQrFallback').hidden=true;$('roomInviteManual').hidden=true;}
    const hasLink=!!roomLink();
    $('shareRoomLink').disabled=!hasLink||sharing;
    $('showRoomQr').disabled=!isHost||!hasLink;
    if(!isHost&&qrDialog.open)qrDialog.close();
    if(!connected()&&shareDialog.open)shareDialog.close();
    if(qrDialog.open)paintQrDialog();
    if(shareDialog.open)paintShareDialog();
  }
  async function writeLinkToClipboard(link){
    if(!navigator.clipboard?.writeText)throw Error('Clipboard unavailable');
    await navigator.clipboard.writeText(link);
  }
  async function copyLink(statusTargetId='roomInviteStatus'){
    const link=roomLink();if(!link)return;
    const code=room.code;
    try{
      await writeLinkToClipboard(link);
      if(code!==room.code)return;
      setDialogStatus(statusTargetId,words().copied);
      if(statusTargetId==='roomInviteStatus')$('roomInviteManual').hidden=true;
    }catch(_){
      if(code!==room.code)return;
      if(statusTargetId!=='roomInviteStatus'){if(shareDialog.open)shareDialog.close();if(qrDialog.open)qrDialog.close();}
      const field=$('roomInviteManual');field.value=link;field.hidden=false;field.focus({preventScroll:true});field.select();field.setSelectionRange(0,link.length);
      // execCommand is only a fallback inside the original user action; report
      // success only if the browser actually reports a successful copy.
      let copied=false;try{copied=document.execCommand('copy');}catch(_){}
      inviteStatus(copied?words().copied:words().manual);
      if(copied){field.hidden=true;$('shareRoomLink').focus({preventScroll:true});}
    }
  }
  $('roomShareCopy').addEventListener('click',()=>copyLink('roomShareStatus'));
  $('showRoomQr').addEventListener('click',openQrDialog);
  $('roomQrShareImage').addEventListener('click',shareQrImage);
  $('roomQrSaveFallback').addEventListener('click',()=>{const link=roomLink();if(!link||room.role!=='host'||!window.TempoliveQR)return;downloadQrAsset(buildQrAsset(link,room.code,words()),room.code,words());});
  $('roomInviteManual').addEventListener('click',event=>event.target.select());
  $('shareRoomLink').addEventListener('click',()=>triggerRoomShare('roomInviteStatus'));
  I18N.onChange(()=>{paintSync();paintInvite();});
  const priorRenderRoom=renderRoom;
  renderRoom=function(){const result=priorRenderRoom();paintSync();paintInvite();return result;};

  // Invitations prefill a code, never auto-join or turn on audio without a tap.
  function invitationFromURL(){
    try{
      const p=new URL(location.href).searchParams;
      if(!p.has('room'))return null;
      const relay=p.get('relay')||'';
      return{code:p.get('room'),relay:CONFIG.relays.some(n=>n.id===relay)?relay:''};
    }catch(_){return null;}
  }
  function openInvitation(){
    if(window.TempoliveMigrate?.isActive?.())return;
    const inviteData=invitationFromURL();if(inviteData===null)return;
    const {code,relay}=inviteData;
    if(!/^\d{4}$/.test(code)){toast(words().invalid);return;}
    if(room.role!=='solo'){
      if(room.code!==code)toast(words().occupied);
      return;
    }
    window.TempoliveInviteRelay=relay?{code,relay}:null;
    openRoomDialog('guest');$('joinCode').value=code;
    $('instrumentPicker').focus({preventScroll:true});
  }
  // Existing resume task runs first, so an invited URL cannot replace a room
  // that is already being restored. No query is treated as a redirect target.
  setTimeout(openInvitation,0);


/* Shared by the application and the interactive preview. No synthetic install events. */
function mountTempoliveInstallHint(options) {
  'use strict';
  const COPY = {"zh-Hant":{"title":"\u52a0\u5165\u4e3b\u756b\u9762","desktopTitle":"\u5b89\u88dd TEMPOLIVE","detail":"\u684c\u9762\u65b0\u589e\u5716\u793a\uff0c\u4e0b\u6b21\u9ede\u4e00\u4e0b\u5c31\u80fd\u958b\u555f\u3002","desktopDetail":"\u52a0\u5165\u61c9\u7528\u7a0b\u5f0f\u6e05\u55ae\uff0c\u4e0b\u6b21\u958b\u555f\u66f4\u65b9\u4fbf\u3002","add":"\u52a0\u5165","install":"\u5b89\u88dd","wait":"\u78ba\u8a8d\u4e2d","busy":"\u8acb\u5728\u7cfb\u7d71\u8996\u7a97\u78ba\u8a8d\u3002","closeHint":"\u95dc\u9589\u672c\u6b21\u63d0\u793a","closeGuide":"\u95dc\u9589\u5b89\u88dd\u8aaa\u660e","done":"\u77e5\u9053\u4e86","ios":["\u9ede Safari \u7684{share}\u300c\u5206\u4eab\u300d","\u9078\u64c7\u300c\u52a0\u5165\u4e3b\u756b\u9762\u300d","\u9ede\u300c\u52a0\u5165\u300d\uff0c\u5b8c\u6210"],"iosNote":"\u51fa\u73fe\u300c\u6253\u958b\u70ba\u7db2\u9801 App\u300d\u6642\uff0c\u4fdd\u6301\u958b\u555f\u5373\u53ef\u3002","android":["\u9ede Chrome \u53f3\u4e0a\u89d2\u300c\u22ee\u300d","\u9078\u300c\u5b89\u88dd\u4e26\u5efa\u7acb\u6377\u5f91\u300d\u2192\u300c\u5b89\u88dd\u300d","\u5728\u7cfb\u7d71\u8996\u7a97\u78ba\u8a8d\u300c\u5b89\u88dd\u300d\u6216\u300c\u65b0\u589e\u300d"],"androidNote":"\u820a\u7248\u53ef\u80fd\u986f\u793a\u300c\u5b89\u88dd\u61c9\u7528\u7a0b\u5f0f\u300d\u6216\u300c\u52a0\u5165\u4e3b\u756b\u9762\u300d\u3002","desktop":["\u5728 Chrome\uff0fEdge \u958b\u555f TEMPOLIVE","\u9ede\u7db2\u5740\u5217\u7684\u5b89\u88dd\u5716\u793a\uff0c\u6216\u5f9e\u9078\u55ae\u627e\u300c\u5b89\u88dd\u300d","\u78ba\u8a8d\u5b89\u88dd TEMPOLIVE"],"mac":["\u5728 Safari \u958b\u555f TEMPOLIVE","\u9078\u64c7\u300c\u6a94\u6848\u300d\u2192\u300c\u52a0\u5165 Dock \u4e2d\u300d","\u78ba\u8a8d\u540d\u7a31\u5f8c\u9ede\u300c\u52a0\u5165\u300d"],"desktopNote":"\u5b89\u88dd\u5f8c\u53ef\u5f9e\u61c9\u7528\u7a0b\u5f0f\u6e05\u55ae\u958b\u555f\u3002","inappLabel":"App \u5167\u5efa\u700f\u89bd\u5668","inapp":["\u9ede\u9019\u500b App \u7684\u9078\u55ae","\u9078\u300c\u4f7f\u7528\u700f\u89bd\u5668\u958b\u555f\u300d","\u5728 Safari\uff0fChrome \u518d\u9ede\u300c\u52a0\u5165\u300d"],"inappNote":"LINE\uff0fInstagram \u5167\u7684\u9801\u9762\u53ef\u80fd\u7121\u6cd5\u5b89\u88dd\uff0c\u8acb\u4f7f\u7528\u624b\u6a5f\u700f\u89bd\u5668\u3002","nativeSteps":["\u9ede\u4e0b\u65b9\u300c\u958b\u555f\u5b89\u88dd\u8996\u7a97\u300d","\u5728\u700f\u89bd\u5668\u7684\u8996\u7a97\u78ba\u8a8d\u5b89\u88dd"],"nativeCTA":"\u958b\u555f\u5b89\u88dd\u8996\u7a97","nativeNote":"\u7531\u4f60\u78ba\u8a8d\u5f8c\u624d\u6703\u5b89\u88dd\uff0c\u4e0d\u6703\u81ea\u52d5\u65b0\u589e\u3002","previewNotice":"\u9019\u662f\u64cd\u4f5c\u8aaa\u660e\u9810\u89bd\uff0c\u4e0d\u6703\u5b89\u88dd App\u3002","localNotice":"\u76ee\u524d\u662f\u6a94\u6848\u9810\u89bd\uff1b\u771f\u6b63\u65b0\u589e\u8acb\u5f9e\u5df2\u66f4\u65b0\u7684 HTTPS \u7db2\u7ad9\u958b\u555f\u3002","failed":"\u7cfb\u7d71\u5b89\u88dd\u8996\u7a97\u672a\u80fd\u958b\u555f\uff0c\u8acb\u6539\u7528\u4ee5\u4e0b\u6b65\u9a5f\u3002","blockedSteps":["\u78ba\u8a8d\u7db2\u7ad9\u66f4\u65b0\u5df2\u5b8c\u6210","\u91cd\u65b0\u958b\u555f TEMPOLIVE \u518d\u8a66\u4e00\u6b21"],"blockedNote":"App \u8a2d\u5b9a\u8207 TEMPOLIVE \u4e0d\u7b26\uff0c\u5df2\u505c\u6b62\u5b89\u88dd\u3002"},"en":{"title":"Add to Home Screen","desktopTitle":"Install TEMPOLIVE","detail":"A Home Screen icon. One tap to open next time.","desktopDetail":"Keep it in your apps. Open faster next time.","add":"Add","install":"Install","wait":"Confirm","busy":"Confirm in the system dialog.","closeHint":"Dismiss for this visit","closeGuide":"Close install guide","done":"Got it","ios":["In Safari, tap {share} Share","Choose Add to Home Screen","Tap Add to finish"],"iosNote":"If Open as Web App appears, leave it on.","android":["Open the browser menu (three dots)","Choose Install and create shortcut > Install","Confirm Install or Add in the system dialog"],"androidNote":"Older versions may say Install app or Add to Home Screen.","desktop":["Open TEMPOLIVE in Chrome or Edge","Use the install icon in the address bar or the browser menu","Confirm Install TEMPOLIVE"],"mac":["Open TEMPOLIVE in Safari","Choose File > Add to Dock","Check the name, then click Add"],"desktopNote":"Open TEMPOLIVE from your apps after installation.","inappLabel":"In-app browser","inapp":["Open this app's menu","Choose Open in browser","In Safari or Chrome, tap Add again"],"inappNote":"LINE or Instagram may not allow installation inside the app. Use your phone's browser.","nativeSteps":["Tap Open install dialog below","Confirm installation in your browser"],"nativeCTA":"Open install dialog","nativeNote":"You confirm before anything is installed.","previewNotice":"Instruction preview only. This does not install an app.","localNotice":"This is a downloaded-file preview. Open the updated HTTPS website to install.","failed":"The install dialog could not open. Use the steps below.","blockedSteps":["Check that the website update is complete","Reopen TEMPOLIVE and try again"],"blockedNote":"Installation stopped: the app settings do not match TEMPOLIVE."}};
  const get = id => document.getElementById(id);
  const w = () => COPY[options.getLanguage()] || COPY['zh-Hant'];
  const closeIcon = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg>';
  const shareIcon = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 16V3m-4 4 4-4 4 4M6 11H4v10h16V11h-2"/></svg>';
  const logo = options.logoURL;
  const hint = document.createElement('aside');
  hint.id='installHint';hint.hidden=true;hint.dataset.i18nDynamic='';
  hint.setAttribute('aria-labelledby','installHintTitle');
  hint.innerHTML='<img class="install-app-icon" alt="" width="40" height="40"><div class="install-hint-copy"><span id="installHintTitle"></span><span id="installHintDescription"></span></div><button type="button" id="installHintAction" aria-describedby="installHintDescription"></button><button type="button" id="installHintClose">'+closeIcon+'</button>';
  hint.querySelector('img').src=logo;
  document.body.append(hint);
  const guide=document.createElement('dialog');
  guide.id='quickInstallGuide';guide.dataset.i18nDynamic='';
  guide.setAttribute('aria-labelledby','quickInstallTitle');
  guide.setAttribute('aria-describedby','quickInstallBenefit');
  guide.innerHTML='<button type="button" id="quickInstallClose">'+closeIcon+'</button><div class="install-guide-brand"><img class="install-guide-icon" alt="" width="48" height="48"><div><span class="install-guide-brand-name">TEMPOLIVE</span><span id="quickInstallPlatform"></span></div></div><h2 id="quickInstallTitle"></h2><p id="quickInstallBenefit"></p><ol id="quickInstallSteps"></ol><p id="quickInstallNotice"></p><button type="button" id="quickInstallDone"></button>';
  guide.querySelector('img').src=logo;
  document.body.append(guide);
  let dismissed=false, busy=false, accepted=false, queued=false, guideReason='', returnFocus=null, contentKey='';
  const ua=navigator.userAgent||'';
  const apple=/iPad|iPhone|iPod/.test(ua)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
  const platform=()=>options.getPreviewPlatform?.()||(/Line\/|FBAN|FBAV|Instagram|MicroMessenger/i.test(ua)?'inapp':apple?'ios':/Android/i.test(ua)?'android':/Safari/i.test(ua)&&!/Chrome|Chromium|Edg/i.test(ua)?'mac':'desktop');
  const previewing=()=>!!options.getPreviewPlatform?.();
  const updateSpace=()=>{
    if(!hint.hidden)document.documentElement.style.setProperty('--tempolive-install-hint-height',Math.ceil(hint.getBoundingClientRect().height)+'px');
  };
  const status=()=>window.TempoliveInstall?.snapshot()||{};
  function stepsFor(p){
    const t=w();
    if(p==='ios')return {name:'iPhone / iPad',steps:t.ios,notice:t.iosNote};
    if(p==='android')return {name:'Android',steps:t.android,notice:t.androidNote};
    if(p==='mac')return {name:'Mac / Safari',steps:t.mac,notice:t.desktopNote};
    if(p==='inapp')return {name:t.inappLabel,steps:t.inapp,notice:t.inappNote};
    return {name:'Chrome / Edge',steps:t.desktop,notice:t.desktopNote};
  }
  function renderGuide(){
    const t=w(),s=status(),p=platform(),data=stepsFor(p);
    const local=location.protocol==='file:'||!window.isSecureContext;
    const ready=!!s.canPrompt&&!previewing();
    const blocked=!previewing()&&s.manifestState==='invalid';
    const key=JSON.stringify([options.getLanguage(),p,local,ready,blocked,guideReason,s.code]);
    if(key===contentKey)return;
    contentKey=key;
    get('quickInstallPlatform').textContent=data.name;
    get('quickInstallTitle').textContent=p==='desktop'||p==='mac'?t.desktopTitle:t.title;
    get('quickInstallBenefit').textContent=p==='desktop'||p==='mac'?t.desktopDetail:t.detail;
    const list=get('quickInstallSteps');list.replaceChildren();
    const steps=blocked?t.blockedSteps:ready?t.nativeSteps:data.steps;
    for(const step of steps){
      const li=document.createElement('li'),span=document.createElement('span');
      // Copy is a fixed local dictionary. No URL or user input is inserted as HTML.
      if(step.includes('{share}')){
        const parts=step.split('{share}');span.append(document.createTextNode(parts[0]));
        const icon=document.createElement('span');icon.innerHTML=shareIcon;span.append(icon,document.createTextNode(parts[1]));
      }else span.textContent=step;
      li.append(span);list.append(li);
    }
    let notice=blocked?t.blockedNote:ready?t.nativeNote:data.notice;
    if(guideReason==='error')notice=t.failed+' '+notice;
    if(previewing())notice=t.previewNotice+' '+notice;
    else if(local&&!blocked)notice=t.localNotice;
    get('quickInstallNotice').textContent=notice;
    get('quickInstallNotice').hidden=!notice;
    get('quickInstallDone').textContent=ready?t.nativeCTA:t.done;
    get('quickInstallDone').dataset.action=ready?'install':'close';
    get('quickInstallClose').setAttribute('aria-label',t.closeGuide);
  }
  function refresh(){
    const t=w(),s=status(),p=platform();
    const editing=document.activeElement?.matches('input,textarea,select,[contenteditable="true"]');
    const hidden=dismissed||accepted||s.standalone||s.installReported||document.hidden||
      !!document.querySelector('dialog[open]')||options.isBlocked?.()||
      document.body.classList.contains('tour-active')||document.body.classList.contains('focus-mode')||editing;
    hint.hidden=!!hidden;
    // Avoid a MutationObserver loop by only changing the class when necessary.
    if(document.body.classList.contains('has-install-hint')===!!hidden)document.body.classList.toggle('has-install-hint',!hidden);
    const mobile=p==='ios'||p==='android'||p==='inapp';
    get('installHintTitle').textContent=mobile?t.title:t.desktopTitle;
    get('installHintDescription').textContent=busy?t.busy:(mobile?t.detail:t.desktopDetail);
    if(options.getLanguage()==='zh-Hant'&&!busy){
      get('installHintDescription').innerHTML=mobile
        ?'<span class="clause">桌面新增圖示，</span><span class="clause">下次點一下就能開啟。</span>'
        :'<span class="clause">加入應用程式清單，</span><span class="clause">下次開啟更方便。</span>';
    }
    const button=get('installHintAction');
    button.textContent=busy?t.wait:mobile?t.add:t.install;
    button.disabled=busy||!!s.busy;
    button.setAttribute('aria-label',mobile?t.title:t.desktopTitle);
    button.setAttribute('aria-busy',String(busy||!!s.busy));
    get('installHintClose').setAttribute('aria-label',t.closeHint);
    renderGuide();updateSpace();
  }
  function queue(){if(queued)return;queued=true;requestAnimationFrame(()=>{queued=false;refresh();});}
  function openGuide(reason=''){
    guideReason=typeof reason==='string'?reason:'';contentKey='';
    returnFocus=document.activeElement;
    renderGuide();
    if(!guide.open)guide.showModal();
    get('quickInstallDone').focus({preventScroll:true});refresh();
  }
  function request(){
    if(busy||status().busy)return;
    if(previewing()||!status().canPrompt){openGuide();return;}
    const installer=window.TempoliveInstall;
    busy=true;
    let result;
    try{
      // No await, timeout, network request or intermediary dialog before prompt().
      result=installer.request();
    }catch(error){busy=false;openGuide('error');refresh();return;}
    refresh();
    Promise.resolve(result).then(choice=>{
      if(choice?.outcome==='accepted'){
        accepted=true;dismissed=true;if(guide.open)guide.close();
      }else if(choice?.outcome==='dismissed'){
        dismissed=true;if(guide.open)guide.close();
      }else if(choice?.outcome==='standalone'){
        accepted=true;if(guide.open)guide.close();
      }else openGuide('error');
    }).catch(()=>openGuide('error')).finally(()=>{busy=false;refresh();});
  }
  get('installHintAction').addEventListener('click',request);
  get('installHintClose').addEventListener('click',()=>{dismissed=true;refresh();});
  get('quickInstallClose').addEventListener('click',()=>guide.close());
  get('quickInstallDone').addEventListener('click',()=>{
    if(get('quickInstallDone').dataset.action==='install')request();else guide.close();
  });
  guide.addEventListener('close',()=>{
    refresh();
    const target=returnFocus?.isConnected&&!returnFocus.closest('[hidden]')?returnFocus:(!hint.hidden?get('installHintAction'):null);
    if(!document.querySelector('dialog[open]'))target?.focus({preventScroll:true});
  });
  guide.addEventListener('click',event=>{
    if(event.target!==guide)return;const r=guide.getBoundingClientRect();
    if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)guide.close();
  });
  if(typeof ResizeObserver==='function')new ResizeObserver(updateSpace).observe(hint);
  window.addEventListener('resize',queue);
  new MutationObserver(queue).observe(document.body,{attributes:true,attributeFilter:['class']});
  new MutationObserver(queue).observe(document.body,{subtree:true,attributes:true,attributeFilter:['open']});
  for(const name of ['focusin','focusout','visibilitychange'])document.addEventListener(name,queue);
  window.addEventListener('pageshow',queue);window.visualViewport?.addEventListener('resize',queue);
  window.TempoliveInstall?.onChange(queue);options.onLanguageChange?.(queue);
  refresh();
  return Object.freeze({refresh,request,openGuide,restore:()=>{dismissed=false;refresh();},snapshot:()=>({
    release:'install-card-r3',installHintVisible:!hint.hidden,installHintDismissed:dismissed,
    platform:platform(),guideOpen:guide.open,canPrompt:!!status().canPrompt&&!previewing(),
    busy,accepted,preview:previewing()
  })});
}

  const installHintUI=mountTempoliveInstallHint({
    getLanguage:()=>I18N.lang,onLanguageChange:fn=>I18N.onChange(fn),
    isBlocked:()=>sync.open,
    logoURL:new URL('./app-icon-192.png',document.baseURI).href
  });
  window.TempoliveInstallHint=installHintUI;
  I18N.onChange(()=>{paintSync();paintInvite();});
  window.TempoliveRoomTools=Object.freeze({snapshot:()=>({release:RELEASE,language:I18N.lang,languages:['zh-Hant','en'],connected:connected(),manualCorrectionMs:state.latency,correctionStepMs:10,rangeStepMs:5,limitMs:SYNC_CONFIG.manualLimitMs,roomURL:roomLink(),inviteCode:invitationFromURL(),installHintVisible:installHintUI.snapshot().installHintVisible,installHintDismissed:installHintUI.snapshot().installHintDismissed,acousticLatencyMeasured:false})});
  paintSync();paintInvite();
})();
