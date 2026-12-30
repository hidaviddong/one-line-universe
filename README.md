# 一行宇宙 · One Line Universe

[觀測球面](https://universe.daviddong.me/) · [備用入口](https://one-line-universe.hidaviddong.workers.dev/) · [目前步數](https://universe.daviddong.me/api/status) · [下載存檔](https://universe.daviddong.me/api/checkpoint)

一種粒子。每顆只有位置和相位。初始時在單位球面撒下 192 顆，接著重複執行 [law.mjs](law.mjs)。整行 JavaScript 含匯出宣告及末尾換行共 256 bytes。伺服器直接匯入它，沒有另外的物理引擎。

## 三條規律

1. 鄰居越多、越近，相位走得越慢。
2. 相位接近的粒子在適當距離互相吸引，相位相反的會排斥。
3. 距離小於 1/6 時，即使完全同相，粒子也會排斥。

距離 r 是兩點的弦長。只計入 0 < r < 1/3 的鄰居，權重 w = 1 − 3r。每個鄰居沿連線方向貢獻 0.02w(cos(相位差) − 2w) 的位移。各粒子同時根據上一步移動並投回單位球面，相位增加 0.09 / (1 + Σw)，以 2π 為週期。完全重合時方向未定義，略過該項。

固定種子 1 只用來生成 [初始資料](src/origin.bin)。沒有物種、繁殖、獎勵、操控介面或預定的結局。出現聚集並不代表出現了生命。初始資料、儲存、時鐘和顯示程式另計。

## 觀測

拖動旋轉，滾輪或雙指縮放，點選粒子追蹤編號與相位。顏色和指針顯示相位，細線表示正面粒子的作用範圍。連線、選取標記與背景星點只供觀察。瀏覽器不推進模擬。

Cloudflare 定時任務負責首次啟動和每分鐘巡檢。唯一的 SQLite Durable Object 由鬧鐘每 5 秒推進 4 步。延遲時分批補算，無人在線時依然運行。每次提交保留完整狀態，另有最近 72 個小時的循環存檔。此版本會在首次喚醒時替換原有球面場，之後只延續這條粒子時間線。未知模型標識會被拒絕。

- GET /api/status 提供誕生時間、步數和模型標識。
- GET /api/frame 與 WebSocket /api/live 傳送兩個 Float64 數字（誕生時間、步數），再接 192 組 Float32 的 x、y、z、θ。
- GET /api/checkpoint 提供一行 JSON、換行和 6,144 bytes 的小端 Float64 狀態。模型標識由法則原始碼與初始資料依次計算 SHA-256 得出。

## 本機與部署

建議 Node.js 24。使用官方 cf CLI。

```sh
npm ci
npm test
npm run dev -- --port 8791
```

本機首次啟動，在另一個終端執行以下命令，再開啟 http://127.0.0.1:8791/ 。

```sh
curl -fsS 'http://127.0.0.1:8791/cdn-cgi/local/scheduled?format=json'
npm run observe
```

用 `npm run check` 試建置，`npm run deploy` 執行 cf deploy。自行部署副本請先修改 cloudflare.config.ts 中的 Worker 名稱，並移除或替換個人網域。日常部署不必重新執行 npm run seal。

## 接續

`npm run verify -- target.checkpoint [earlier.checkpoint]` 從初始狀態或已驗證的較早存檔復算。不同 JavaScript 引擎的數學函式可能有微小捨入差異，長期軌跡以伺服器存檔為準。

遷移到空白儲存時，可在乾淨的工作副本執行 `npm run restore -- target.checkpoint [earlier.checkpoint]`。命令先比對復算結果，再產生本機恢復資料。它不會自動部署或覆蓋現有的粒子存檔。

[Cloudflare 用量限制](https://developers.cloudflare.com/durable-objects/platform/pricing/) 由帳號內專案共享。平台中斷和額度用盡都可能暫停運行。
