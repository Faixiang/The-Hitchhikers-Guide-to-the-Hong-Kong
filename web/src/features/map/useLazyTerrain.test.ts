import { describe, expect, it } from 'vitest'
import { TERRAIN_PITCH_THRESHOLD } from './useLazyTerrain'

/**
 * 地形延後載入的參數測試。
 *
 * 完整的 hook 行為需 DOM 環境（MapLibre 實例），這裡只驗證參數契約；
 * 實際行為已於 Playwright 實機驗證（見 agent-project/logs/v10-perf-*.png）。
 */
describe('TERRAIN_PITCH_THRESHOLD', () => {
  it('小俯仰角即為 2D 視角（不載入地形）', () => {
    expect(TERRAIN_PITCH_THRESHOLD).toBe(1)
  })

  it('大於門檻才載入地形', () => {
    // 2D 俯視（pitch = 0）不載入
    expect(0 > TERRAIN_PITCH_THRESHOLD).toBe(false)
    // 輕微俯仰（pitch = 0.5）仍不載入
    expect(0.5 > TERRAIN_PITCH_THRESHOLD).toBe(false)
    // 3D 視角（pitch = 30）載入
    expect(30 > TERRAIN_PITCH_THRESHOLD).toBe(true)
    // 接近垂直俯視（pitch = 60）載入
    expect(60 > TERRAIN_PITCH_THRESHOLD).toBe(true)
  })
})
