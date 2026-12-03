import { defineConfig, type UserConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import { viteSingleFile } from 'vite-plugin-singlefile'

/**
 * 雙軌構建：
 *
 * 1. `vite build`              → 分離檔案，供部署到靜態空間（HTTP）
 * 2. `vite build --mode file`  → 單一 HTML 檔（`dist-file/index.html`），可直接雙擊開啟
 *
 * ## 為什麼需要單檔模式
 *
 * 瀏覽器把 `file://` 視為 null origin，`<script type="module" src="...">` 會被
 * CORS 政策直接攔截（實測錯誤：
 * `Access to script at 'file:///.../index-xxx.js' from origin 'null' has been blocked`）。
 * 這是 ES module 規範的限制，任何打包成 module 格式的產物都無法用 file:// 開啟。
 *
 * `vite-plugin-singlefile` 把 JS / CSS 全部內聯進 HTML 並改用經典 script，
 * 使單一檔案可在 file:// 下執行。
 *
 * ## 已知取捨
 *
 * 單檔模式關閉了 chunk 拆分與 source map（內聯後無意義）。
 * 部署到靜態空間時請用預設模式，可享受 chunk 快取。
 */
const isFileMode = process.env.WANYOU_FILE_MODE === '1' || process.argv.includes('file')

const shared: UserConfig = {
  base: './',
  plugins: [react()],
  test: {
    globals: true,
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
}

export default defineConfig(
  isFileMode
    ? {
        ...shared,
        plugins: [...(shared.plugins ?? []), viteSingleFile()],
        build: {
          outDir: 'dist-file',
          emptyOutDir: true,
          target: 'es2022',
          // 內聯後無 source map 的意義；關閉可縮小體積
          sourcemap: false,
          assetsInlineLimit: 100_000_000,
          cssCodeSplit: false,
          rollupOptions: {
            output: {
              inlineDynamicImports: true,
            },
          },
        },
      }
    : {
        ...shared,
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
      },
)
