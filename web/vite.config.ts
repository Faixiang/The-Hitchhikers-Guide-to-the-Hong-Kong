import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'

/**
 * Vite 配置。
 *
 * ## COOP / COEP 標頭
 *
 * 瀏覽器只在 `crossOriginIsolated === true` 時提供 `SharedArrayBuffer`，
 * 這需要兩個回應標頭。保留此設定是為了未來若重新引入需要該 API 的功能
 * （如 WebAssembly 多執行緒）。
 *
 * ```
 * Cross-Origin-Opener-Policy: same-origin
 * Cross-Origin-Embedder-Policy: require-corp
 * ```
 *
 * 實測（2026-12-04）確認：啟用 COEP 後地圖、3D 建築、地形、POI、檢索全部正常，
 * console 錯誤 0。原因是 COEP 只擋「跨域且無 CORP 標頭的 subresource」，
 * 而我們的資料源都是 CORS 模式請求並帶 `Access-Control-Allow-Origin`，
 * CORS 成功即視為合規。
 *
 * **部署時必須在靜態空間設定這兩個標頭**（Cloudflare Pages / Vercel /
 * Netlify 都有對應的 headers 設定），否則需要該 API 的功能會靜默失效。
 *
 * ## 為什麼沒有單檔模式
 *
 * 單檔 HTML（`file://`）無法設定 HTTP 標頭，`SharedArrayBuffer` 不可用。
 * 已驗證單檔模式在地圖方面完全可行（file:// 下地圖、3D、地形、POI 全部正常），
 * 但為保持架構一致，改為統一走 HTTP 部署。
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
    /**
     * 不強制把 maplibre 分成獨立 chunk。
     *
     * 原因：`manualChunks` 會讓 Vite 在 HTML 加上 `<link rel="modulepreload">`，
     * 等於仍然阻塞首屏下載。讓 GuideMap 用動態 `import()` 自行切分，
     * maplibre 才會真正延後載入（主 bundle 僅 34 KB gzip）。
     */
    rollupOptions: {
      output: {
        manualChunks: {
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
