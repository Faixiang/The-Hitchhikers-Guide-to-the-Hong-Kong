import 'maplibre-gl/dist/maplibre-gl.css'
import './styles/global.css'
import './styles/panels.css'
import './styles/search.css'
import './features/map/map.css'
import './features/layout/layout.css'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App'
import { applyTheme, currentHour, resolveTheme } from './design/theme'
import { loadSettings } from './core/data/storage'
import { t } from './i18n'

/**
 * 首次載入時同步套用主題 —— 必須在 React 掛載前完成，避免閃白（FOUC）。
 *
 * 使用者若在深色時段開啟頁面，會先看到亮色再跳深色；
 * 這裡在最早時機就把 data-theme 與 CSS 變數設好。
 */
function applyInitialTheme(): void {
  try {
    const s = loadSettings()
    applyTheme(
      resolveTheme({
        mode: s.themeMode,
        hour: currentHour(),
        dayStartHour: s.dayStartHour,
        nightStartHour: s.nightStartHour,
      }),
    )
  } catch {
    // 主題套用失敗不應阻擋應用啟動
    applyTheme('light')
  }
}

applyInitialTheme()

const container = document.getElementById('root')
if (!container) {
  throw new Error(t('common.rootNotFound', 'zh-Hant'))
}

createRoot(container).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
