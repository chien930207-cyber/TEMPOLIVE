<p align="center">
  <img src="./app-icon-192.png" alt="TEMPOLIVE Logo" width="80" height="80">
</p>

# TEMPOLIVE 連線節拍器

為教會敬拜團、樂團與音控同工設計的零費用多人同步網頁節拍器。事前整理歌單速度、建立團隊房間後即可透過連結或 QR Code 邀請團員加入，由主持人統一控拍與切歌，全團在各自耳機同步跟拍，並支援主持人即時語音／文字提醒與節奏練習。

**[立即開啟 TEMPOLIVE](https://tempolive.pages.dev/)**

---

## 主要功能

| 功能 | 說明 |
| --- | --- |
| **節拍控制** | 支援 `40–300 BPM` 直接輸入、加減鍵、滑桿與點按測速；每個拍點可獨立切換「重音 → 一般 → 靜音」。 |
| **拍號與細分** | 支援 `2/4`、`3/4`、`4/4`、`5/4`、`6/8`、`7/8`、`12/8`，可切換四分／八分／十六分細分與預備拍（關閉／1／2 小節）。 |
| **歌單管理** | 最多儲存 200 首歌曲；按住歌曲左側即可**拖曳排序**，**往右滑動快速刪除**（含復原提示），並支援 JSON 歌單匯入／匯出。 |
| **團隊同步房間** | 單房最多支援 **50 人** 同時連線；支援「分享房間」連結與「**顯示加入 QR Code**」（可直接系統分享 QR 圖卡）。團員端自動精簡操作按鈕，只保留本機音量、音色與耳機延遲校正，並在短暫切換 App 或鎖定螢幕後自動保持／恢復連線。 |
| **live傳話（主持人專用）** | 僅限主持人於建房時開啟並發送，可選擇「全部人」或指定樂器快速送出預設短句與自訂訊息；團員端負責接收文字提醒與系統語音（`SpeechSynthesis`）自動播報。 |
| **免費高併發中繼架構** | 優先連線自建免費版 **Cloudflare Workers + SQLite Durable Objects**（支援 WebSocket Hibernation 與 `O(1)` 共享房間廣播），並自動容錯備援至 `shiftr.io`、`EMQX`、`HiveMQ`、`Mosquitto` 公開中繼。 |
| **放大模式與外觀** | 舞台放大模式僅保留核心大數字、精簡拍點與大型上下首／測速操作；提供 5 種節拍音色（木塊／清晰電子／牛鈴／短鈴／馬林巴）、標準／加強輸出、深淺色模式與可選局部拍點閃爍。 |
| **節奏記憶小遊戲** | 純黑白極簡設計、單一 **10 關挑戰模式**：每關聆聽 4 拍示範＋ 4 拍預備後敲回節奏，達 **85%** 自動進下一關；結算提供目標與實際敲擊軌跡比對，並可於遊戲內微調耳機延遲。 |
| **教學與離線支援** | 內建 18 步驟互動操作教學、完整使用說明與繁體中文／英文（TW / EN）切換；安裝為 PWA 後支援離線單人練團。 |

---

## 快速上手

### 1. 個人練習
開啟頁面即可設定 BPM、拍號與音符細分，點選「開始節拍」或連點「點按測速」帶入速度。  
預設提供「歌曲 1（120 BPM）」「歌曲 2（72 BPM）」「歌曲 3（96 BPM）」三首範例，可直接在清單拖曳排序、右滑刪除，或點「新增歌曲」建立自己的歌單。

### 2. 團隊同步（單房最多 50 人）
1. **主持人**：點「建立房間」→ 選樂器／角色（可勾選「開啟 live傳話」）→ 建房後直接點「**分享房間**」或「**顯示加入 QR Code**」邀請團員。
2. **團員**：掃描 QR Code、點擊邀請連結，或手動輸入 4 位數字代碼即可加入。入房後畫面會自動簡化為專注跟拍模式，可各自微調本機音量、音色、耳機延遲與本機細分，互不影響。

> 💡 房間傳送的是節奏時間戳與狀態快照，而非聲音串流，每個裝置都在本機產生高準度節拍聲。

### 3. live傳話（僅主持人可開啟與發送）
主持人在建房時勾選「開啟 live傳話」後，入房即可從右側按鈕開啟傳話抽屜，依序點選 **對象（全部人／單一樂器）→ 短句**（例如「太快」「太慢」「監聽大／小」「要幫忙」）立即送出，不中斷節拍播放。

---

## 免費雲端架構與延遲說明

- **主中繼**：使用免自架主機、免費方案可執行的 **Cloudflare Workers + SQLite Hibernatable Durable Objects**（實作於 [`cloudflare-relay/`](./cloudflare-relay/README.md)），搭配共用房間廣播頻道（`O(1)` 扇出）與低頻保活協定，將 12 人滿房背景流量壓低至每秒數則訊息，在 Cloudflare 免費額度（每日 100,000 次請求）內即可穩定負擔教會／樂團尖峰同時大量滿房連線。
- **多中繼自動備援**：若自訂 Cloudflare 中繼暫時無法連線或達單日免費上限，前端會自動切換至公開免費 MQTT over WSS 中繼（依序包含 `shiftr.io`、`EMQX`、`HiveMQ` 與備援 `Mosquitto`）。
- **音訊與耳機延遲**：藍牙用於連接各自耳機，各裝置仍需透過網路與房間同步。若有線／藍牙監聽與其他人有體感差異，可直接在房內展開「**耳機同步**」微調本機補償，不影響其他人。

---

## 資料保存與隱私

- 個人歌單、偏好設定、自訂樂器與常用短句皆透過 `localStorage` 保存在本機瀏覽器，不會自動跨裝置雲端同步；換裝置或重設瀏覽器前請先使用「**匯出歌單**」備份。
- 四位數字房號屬於邀請碼而非安全密碼；房間廣播與傳話文字經由雲端中繼轉送，非端對端加密，請勿輸入私人真實姓名、帳號密碼或敏感資訊。
- 本工具**不會錄製或傳送麥克風音訊**；僅少數瀏覽器在手動選取特定輸出裝置時，可能需短暫允許清單讀取權限並隨即關閉音軌。

---

## 加入主畫面（PWA 離線使用）

- **iPhone / iPad（Safari）**：點選 **分享 → 加入主畫面**。
- **Android / 桌面（Chrome / Edge）**：透過網址列或瀏覽器選單點選 **安裝應用程式 / 加入主畫面**。

---

## 鍵盤快速鍵

| 按鍵 | 功能 |
| --- | --- |
| `Space` | 播放／停止（房間參與者切換本機收聽／恢復聲音） |
| `T` | 點按測速（主持人／單人模式） |
| `N` | 下一首（主持人／單人模式） |
| `F` | 切換現場放大模式 |
| `↑` / `↓` | 速度 ±1 BPM（搭配 `Shift` 為 ±5 BPM） |
| `Esc` | 離開放大模式或關閉目前面板 |

---

<details>
<summary>專案結構與部署維護</summary>

前端為純靜態 HTML / CSS / JavaScript，直接部署於 GitHub Pages（無需建置步驟）；[`cloudflare-relay/`](./cloudflare-relay/README.md) 為獨立的 Cloudflare Workers 中繼服務。

| 路徑 | 用途 |
| --- | --- |
| `index.html` | 主應用程式介面與使用說明內容。 |
| `rhythm-game.html` | 節奏記憶挑戰小遊戲（主畫面以 iframe 載入）。 |
| `styles/` | 樣式模組：`tokens.css`、`base.css`、`stage.css`、`band.css`、`dialogs.css`。 |
| `scripts/core.js` | 全域設定、中繼清單、本機儲存、Web Audio 節拍與排程引擎。 |
| `scripts/room.js` | Cloudflare WebSocket (`CfWire`) 與 MQTT (`MqttWire`) 雙傳輸層、`O(1)` 房間廣播與時鐘同步。 |
| `scripts/ui.js` | 主介面控制、歌單管理（拖曳排序／右滑刪除）、音訊輸出與小遊戲狀態橋接。 |
| `scripts/band.js` | live傳話邏輯與系統語音（`SpeechSynthesis`）播報控制。 |
| `scripts/qr.js` | 無外部依賴的純本機 QR Code 產生器與 PNG 分享圖卡繪製。 |
| `scripts/prompts-tools.js` | 分享房間對話框、QR Code 分享流程、房內耳機同步微調與安裝引導。 |
| `scripts/guide-tour.js` | 18 步驟互動式操作導覽與示意圖渲染引擎。 |
| `scripts/stage-media.js` | 放大模式排版、音訊中斷續播與鎖定畫面 Media Session 控制。 |
| `scripts/recovery-dialog.js` | 切回前景或中斷後的音訊／房間恢復對話框。 |
| `scripts/migrate.js` | 舊網址跨網域資料搬家接收器與安全合併引擎。 |
| `scripts/launch-safety.js` | PWA Manifest 與 Service Worker 註冊控制。 |
| `_headers` & `404.html` | Cloudflare Pages 安全標頭（含 `SAMEORIGIN` 支援小遊戲 iframe）、快取與 404 頁。 |
| `scripts/i18n.js` | 繁體中文／英文動態翻譯引擎與即時語言切換。 |
| `scripts/analytics.js` | Google Analytics 4 (GA4) 按鍵使用紀錄（離線安全、不阻塞主流程）。 |
| `tempolive-launch-sw.js` | PWA 專屬 Service Worker（Network-First 與離線快取回退）。 |
| `cloudflare-relay/` | Cloudflare Workers + SQLite Durable Objects 中繼源碼與測試（`npm test`）。 |
| `site.webmanifest` & 圖示資源 | PWA 清單、圖示（`192` / `512` / `apple-touch-icon` / `favicon`）與分享預覽圖（`tempolive-cover.png`、`tempolive-share-preview.png`）。 |

</details>

## 問題回報

請至 [GitHub Issues](https://github.com/chien930207-cyber/TEMPOLIVE/issues) 回報裝置型號、作業系統與瀏覽器版本、重現步驟及預期行為。
