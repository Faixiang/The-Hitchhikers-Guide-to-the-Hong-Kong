import 'maplibre-gl/dist/maplibre-gl.css'
import './styles/global.css'
import './styles/panels.css'
import './styles/search.css'
import './features/map/map.css'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App'

const container = document.getElementById('root')
if (!container) {
  throw new Error('未找到 #root 容器')
}

createRoot(container).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
