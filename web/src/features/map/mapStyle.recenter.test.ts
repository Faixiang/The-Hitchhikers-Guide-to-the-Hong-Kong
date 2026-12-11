import { describe, expect, it } from 'vitest'
import { DEFAULT_VIEW, HK_CENTER, RECENTER_DURATION_MS, START_ZOOM } from './mapStyle'

/**
 * 「回到香港」的預設視角契約。
 *
 * 這個按鈕的唯一語意是「回到剛打開網頁時的畫面」——
 * 香港中心 + 預設縮放 + 2D 俯視 + 正北。
 * 任何一項偏離都會讓按鈕看起來「沒反應」。
 */
describe('DEFAULT_VIEW', () => {
  it('中心是香港', () => {
    expect(DEFAULT_VIEW.center).toEqual(HK_CENTER)
  })

  it('縮放是預設級別', () => {
    expect(DEFAULT_VIEW.zoom).toBe(START_ZOOM)
  })

  it('俯仰為 0（2D 俯視）', () => {
    expect(DEFAULT_VIEW.pitch).toBe(0)
  })

  it('方位為 0（正北）', () => {
    expect(DEFAULT_VIEW.bearing).toBe(0)
  })

  it('中心在澳門（跨過 114.2）', () => {
    // 香港的經度中點 —— 用來驗證重置後不會落在澳門那側
    expect(DEFAULT_VIEW.center[0]).toBeGreaterThan(114.1)
    expect(DEFAULT_VIEW.center[0]).toBeLessThan(114.25)
  })
})

describe('RECENTER_DURATION_MS', () => {
  it('是合理的動畫時長（不會太快讓使用者看不到變化）', () => {
    expect(RECENTER_DURATION_MS).toBeGreaterThanOrEqual(600)
    expect(RECENTER_DURATION_MS).toBeLessThanOrEqual(1500)
  })
})
