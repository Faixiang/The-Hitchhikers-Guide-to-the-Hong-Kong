import { useState } from 'react'
import type { Map as MapLibreMap } from 'maplibre-gl'
import { GuideMap, ViewToggle } from './features/map/GuideMap'

/**
 * 應用入口。
 *
 * S1 階段：地圖底座（矢量底圖 + 3D 建築 + 地形）。
 * 後續階段在此之上疊加 POI 圖層、探索度面板、檢索與路線規劃。
 */
export function App() {
  const [map, setMap] = useState<MapLibreMap | null>(null)

  return (
    <main className="app-shell">
      <GuideMap onReady={setMap} exposeAs="__wanyouMap" />
      <div className="map-overlay view-toggle-wrap">
        <ViewToggle map={map} />
      </div>
    </main>
  )
}
