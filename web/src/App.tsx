/**
 * 應用入口（佔位實現）。
 *
 * S0 階段僅驗證構建鏈路與 React 掛載可用。
 * S1 階段將在此接入 MapLibre 地圖底座（矢量底圖 + 建築拉伸 + 地形）。
 */
export function App() {
  return (
    <main style={{ padding: 24, fontFamily: 'system-ui, sans-serif' }}>
      <h1>香港萬遊指南</h1>
      <p>把香港變成一張可以一點點點亮的地圖。</p>
      <p style={{ opacity: 0.6 }}>S0 · 測試基線構建中</p>
    </main>
  )
}
