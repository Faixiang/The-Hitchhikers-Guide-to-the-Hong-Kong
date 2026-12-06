import { useEffect, useMemo, useRef, useState } from 'react'
import { t, type Lang } from '../../i18n'

/**
 * ASCII 地球載入器（v1.1）。
 *
 * ## 影格來源
 *
 * 使用 `ascii.live` 的 `earth` 影格（上游：hugomd/ascii-live，frames/earth.go）。
 * 那是**預先算好的 ASCII 地球動畫**：121 格，每格 84×29 字元。
 *
 * 其視覺特徵是**以字元濃淡表現球面深度與明暗** —— 中央密集處用 `@`，
 * 中間調用 `N` / `d` / `s`，邊緣與海洋用 `~`。這與「陸地用一種字元、
 * 海洋用另一種字元」的簡單做法有本質差異，才有真正的球體立體感。
 *
 * 資料由 `agent-project/scripts/build-ascii-earth-frames.cjs` 產生。
 *
 * ## 流程
 *
 * ```
 * 頁面開啟 → ASCII 地球播放旋轉動畫
 *          → 地圖瓦片載入完成
 *          → 逐字溶解（由外向內）
 *          → 同時地圖鏡頭從世界視角緩動到香港
 *          → 載入器淡出
 * ```
 */

/** 影格資料的路徑（相對於網站根）。 */
export const ASCII_EARTH_URL = './data/ascii-earth.json'

/** 每格播放的間隔（毫秒）。 */
const FRAME_INTERVAL_MS = 90

/** 每幀溶解的字元數。 */
const DISSOLVE_PER_FRAME = 40

/** 影格資料。 */
interface EarthFrames {
  frames: string[]
  meta: { width: number; height: number; frameCount: number }
}

export interface AsciiGlobeProps {
  /** 語言。 */
  lang?: Lang
  /** 是否進入溶解階段。 */
  dissolving: boolean
  /** 溶解完成時回呼。 */
  onDissolveComplete?: () => void
}

/**
 * ASCII 地球載入器。
 */
export function AsciiGlobe({
  lang = 'zh-Hant',
  dissolving,
  onDissolveComplete,
}: AsciiGlobeProps) {
  const [frames, setFrames] = useState<string[] | null>(null)
  const [frameIndex, setFrameIndex] = useState(0)
  const [dissolveStep, setDissolveStep] = useState(0)
  const [fading, setFading] = useState(false)
  const rafRef = useRef<number | null>(null)
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null)

  // --- 載入影格 ---
  useEffect(() => {
    let cancelled = false
    fetch(ASCII_EARTH_URL)
      .then((res) => (res.ok ? res.json() : null))
      .then((json: EarthFrames | null) => {
        if (cancelled || !json) return
        setFrames(json.frames)
      })
      .catch(() => {
        // 載入失敗不應卡住整個應用 —— 直接不顯示地球
        if (!cancelled) setFrames([])
      })
    return () => {
      cancelled = true
    }
  }, [])

  // --- 旋轉動畫（溶解開始後停止）---
  useEffect(() => {
    if (frames === null || frames.length === 0 || dissolving) return
    timerRef.current = setInterval(() => {
      setFrameIndex((i) => (i + 1) % frames.length)
    }, FRAME_INTERVAL_MS)
    return () => {
      if (timerRef.current !== null) {
        clearInterval(timerRef.current)
        timerRef.current = null
      }
    }
  }, [frames, dissolving])

  // --- 溶解動畫 ---
  useEffect(() => {
    if (!dissolving || frames === null || frames.length === 0) return
    let cancelled = false
    const width = frames[0]?.split('\n')[0]?.length ?? 84
    const height = frames[0]?.split('\n').length ?? 29
    const total = width * height

    const tick = () => {
      if (cancelled) return
      setDissolveStep((s) => {
        const next = s + DISSOLVE_PER_FRAME
        if (next >= total) {
          setFading(true)
          if (onDissolveComplete) onDissolveComplete()
          return next
        }
        return next
      })
      rafRef.current = requestAnimationFrame(tick)
    }
    rafRef.current = requestAnimationFrame(tick)
    return () => {
      cancelled = true
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current)
    }
  }, [dissolving, frames, onDissolveComplete])

  // --- 渲染 ---
  const text = useMemo(() => {
    if (frames === null || frames.length === 0) return ''
    const frame = frames[frameIndex % frames.length] ?? ''
    if (dissolveStep <= 0) return frame
    return applyDissolve(frame, dissolveStep)
  }, [frames, frameIndex, dissolveStep])

  return (
    <div className={`ascii-loader${fading ? ' is-fading' : ''}`} role="status" aria-live="polite">
      <pre className="ascii-globe" aria-hidden="true">
        {text}
      </pre>
      <p className="ascii-loader-brand">{t('loader.brand', lang)}</p>
    </div>
  )
}

/**
 * 依「由外向內」的順序把字元換成空白。
 */
export function applyDissolve(frame: string, step: number): string {  const lines = frame.split('\n')
  const width = lines[0]?.length ?? 0
  const height = lines.length
  const cx = width / 2
  const cy = height / 2

  // 依「距中心由遠到近」排序所有格
  const cells: Array<{ index: number; dist: number }> = []
  for (let row = 0; row < height; row++) {
    for (let col = 0; col < width; col++) {
      const dx = col - cx
      const dy = (row - cy) * 2 // 字元高寬比 2:1
      cells.push({ index: row * width + col, dist: dx * dx + dy * dy })
    }
  }
  cells.sort((a, b) => b.dist - a.dist)

  const grid: string[][] = lines.map((l) => l.split(''))
  const limit = Math.min(step, cells.length)
  for (let i = 0; i < limit; i++) {
    const cell = cells[i]
    if (!cell) continue
    const row = Math.floor(cell.index / width)
    const col = cell.index % width
    const line = grid[row]
    if (line !== undefined && col < line.length) line[col] = ' '
  }
  return grid.map((l) => l.join('')).join('\n')
}
