# TEMPOLIVE Cloudflare Workers + Durable Objects 中繼部署說明

此目錄提供 TEMPOLIVE 專用的零維護、免費版可跑的 WebSocket Hibernation Durable Objects 中繼，搭配前端的低頻廣播協議，在 Cloudflare 免費額度（每日 100,000 次請求、入站 20:1 計費、出站與心跳自動回應免費）下可穩定支援尖峰時段同時數十間滿房連線。

## 1. 部署步驟（免自架主機）

1. 安裝工具與登入（僅首次需要）：
   ```bash
   cd cloudflare-relay
   npm install
   npx wrangler login
   ```
2. 部署 Worker 與 SQLite Durable Object：
   ```bash
   npx wrangler deploy
   ```
3. 複製輸出顯示的公開網址（例如 `https://tempolive-relay.<你的帳號>.workers.dev`），改為 `wss://`：
   ```text
   wss://tempolive-relay.<你的帳號>.workers.dev
   ```
4. 開啟 `../scripts/core.js`，將該網址填入 `CLOUDFLARE_RELAY_URL`：
   ```js
   const CLOUDFLARE_RELAY_URL = 'wss://tempolive-relay.<你的帳號>.workers.dev';
   ```
   推送上線後，所有新建立與加入的房間會優先使用 Cloudflare 中繼，若單日免費額度用盡或無法連線時，仍會自動無縫切換回既有的三組公開免費 MQTT 中繼。

## 2. 本機驗證測試

```bash
node test-relay.mjs
```
