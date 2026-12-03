import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'

/**
 * Vite 配置。
 *
 * ## COOP / COEP 標頭（必要）
 *
 * 路線規劃用 Valhalla WASM，它依賴 `SharedArrayBuffer`，
 * 而瀏覽器只在 `crossOriginIsolated === true` 時提供該 API。
 * 這需要兩個回應標頭：
 *
 * ```
 * Cross-Origin-Opener-Policy: same-origin
 * Cross-Origin-Embedder-Policy: require-corp
 * ```
 *
 * 實測（2026-12-04）確認：啟用 COEP 後地圖、3D 建築、地形、POI 全部正常，
 * console 錯誤 0。原因是 COEP 只擋「跨域且無 CORP 標頭的 subresource」，
 * 而我們的資料源都是 CORS 模式請求並帶 `Access-Control-Allow-Origin`，
 * CORS 成功即視為合規。
 *
 * **部署時必須在靜態空間設定這兩個標頭**（Cloudflare Pages / Vercel /
 * Netlify 都有對應的 headers 設定），否則路線功能會靜默失效。
 *
 * ## 為什麼沒有單檔模式
 *
 * 單檔 HTML（`file://`）無法設定 HTTP 標頭，`SharedArrayBuffer` 不可用，
 * 路線規劃無法運作。因此放棄單檔模式，改為統一走 HTTP 部署。
 */
const ISOLATION_HEADERS = {
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Cross-Origin-Embedder-Policy': 'require-corp',
} as const

export default defineConfig({
  plugins: [react()],
  base: './',
  server: {
    headers: ISOLATION_HEADERS,
  },
  preview: {
    headers: ISOLATION_HEADERS,
  },
  build: {
    outDir: 'dist',
    sourcemap: true,
    // MapLibre GL JS 體積較大，拆成獨立 chunk 以便長期快取。
    rollupOptions: {
      output: {
        manualChunks: {
          maplibre: ['maplibre-gl'],
          react: ['react', 'react-dom'],
        },
      },
    },
  },
  test: {
    globals: true,
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
})
