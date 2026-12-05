/**
 * 更新 agent-project/PROJECT.json 的 v1.0 狀態。
 *
 * PROJECT.json 的 roadmap / status 欄位在 S1–S10 期間未及時更新，
 * 本腳本把它對齊到 2026-12-05 的實際狀態。
 */
const fs = require('fs')
const path = require('path')

const p = path.join(__dirname, '..', 'PROJECT.json')
const j = JSON.parse(fs.readFileSync(p, 'utf8'))

// --- status ---
j.status = 'v1.0-unlock-mechanism'
j.oneLiner =
  '把香港變成一張可以一點點點亮的地圖：走動到特定地點 → 解鎖地標 → 授予探索度 → 解鎖十八區地圖。'

// --- roadmap：S1–S10 + v1.0 四步 ---
j.roadmap = [
  { id: 'S1', name: '地圖底座 + 3D 建築 + 地形', status: '✅ 完成（已在真實瀏覽器驗證）' },
  { id: 'S2', name: 'POI 圖層 + 探索度面板 + 打卡閉環', status: '✅ 完成（互動已驗證）' },
  { id: 'S3', name: '檢索', status: '✅ 完成（鍵盤與飛行定位已驗證）' },
  { id: 'S4', name: 'GPS 自動打卡（AUTO 通道）', status: '✅ 完成（模擬定位已驗證）' },
  { id: 'S5', name: '設定 + 資料管理', status: '✅ 完成（匯出匯入已驗證）' },
  { id: 'S6', name: '響應式雙佈局', status: '✅ 完成（六種視窗零重疊）' },
  { id: 'S7', name: '設計系統 + 多語言', status: '✅ 完成（雙主題 + 四語言已驗證）' },
  { id: 'S8', name: '十八區上色 + 村屋過濾', status: '✅ 完成（村屋過濾 5370→411 棟）' },
  { id: 'S9', name: '境外淡化 + 負擔優化', status: '✅ 完成（首屏 400 KB → 91 KB）' },
  { id: 'S10', name: '官方中文名索引', status: '✅ 完成（覆蓋率 91%）' },
  { id: 'V1.0-1', name: '資料模型 District/Landmark/UnlockedState + 52 地標', status: '✅ 完成' },
  { id: 'V1.0-2', name: '探索度改 earn 模型 + 解鎖引擎 + 地區進度面板', status: '✅ 完成' },
  { id: 'V1.0-3', name: '視覺「未解鎖隱藏」+ 地區填色', status: '✅ 完成' },
  { id: 'V1.0-4', name: '地標入口：卡片 + 搜尋 + 圖層', status: '✅ 完成' },
]

// --- lockedDecisions：更新 core-focus 與 explore-metric ---
const ld = j.lockedDecisions || []
const core = ld.find((d) => d.id === 'core-focus')
if (core) {
  core.value = '地圖解鎖遊戲化：定位落入地標範圍 → 解鎖地標 → 授予探索度 → 解鎖十八區地圖'
}
const metric = ld.find((d) => d.id === 'explore-metric')
if (metric) {
  metric.value =
    'v1.0: 地區解鎖進度 = 已解鎖地區 ÷ 十八區；地區探索度 = 該區已解鎖地標授予值 ÷ 門檻（earn 模型，只累積不扣除）'
}
// routing 決策已反轉（不做路線規劃）
const routing = ld.find((d) => d.id === 'routing')
if (routing) {
  routing.value = '不做站內路線規劃（需 Docker+WSL2 構建 routing tiles，且與「地圖解鎖」定位不符）'
}

// --- knownRisks：更新過時描述 ---
j.knownRisks = [
  '旅遊內容的圖片來源未定 —— 免費可署名的來源有限；使用者自傳需後端（與純遊客模式衝突）',
  '底圖 POI 隱藏受限 —— 矢量瓦片無法做空間過濾（MapLibre within 僅支援 GeoJSON source），目前整組隱藏改由策展地標取代',
  '探索度口徑 v1.0 已改為 earn 模型（策劃書 §3.2、Unlock.test.ts、PROJECT.json 三處已同步）；後續再改須同步三處',
  '建築拉伸在低端設備可能卡頓 —— 需按 zoom/pitch 分級渲染（已實現）',
  'OSM / 政府數據署名要求為硬性合規項，署名不可隱藏',
  '地政總署 DTM 切片方案已寫但未構建，現用 Nextzen 30m 過渡',
  '外部免費資料源可能變更 URL 或限流 —— 已記錄實際選型與踩坑於 STATUS.md',
]

fs.writeFileSync(p, JSON.stringify(j, null, 2) + '\n', 'utf8')
console.log('PROJECT.json 已更新')
console.log('  status:', j.status)
console.log('  roadmap:', j.roadmap.length, '個階段')
