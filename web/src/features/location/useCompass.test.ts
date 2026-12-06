import { describe, expect, it } from 'vitest'
import { headingFromEvent, headingLabel, normalizeHeading } from './useCompass'

describe('normalizeHeading', () => {
  it('正數正規化到 0–360', () => {
    expect(normalizeHeading(0)).toBe(0)
    expect(normalizeHeading(90)).toBe(90)
    expect(normalizeHeading(360)).toBe(0)
    expect(normalizeHeading(450)).toBe(90)
  })

  it('負數正規化到 0–360', () => {
    expect(normalizeHeading(-90)).toBe(270)
    expect(normalizeHeading(-360)).toBe(0)
  })

  it('非有限值回傳 0', () => {
    expect(normalizeHeading(NaN)).toBe(0)
    expect(normalizeHeading(Infinity)).toBe(0)
  })
})

describe('headingFromEvent', () => {
  it('iOS 的 webkitCompassHeading 直接使用', () => {
    const e = { webkitCompassHeading: 45, alpha: 200 } as unknown as DeviceOrientationEvent
    expect(headingFromEvent(e)).toBe(45)
  })

  it('iOS 的 webkitCompassHeading 也做正規化', () => {
    const e = { webkitCompassHeading: 450 } as unknown as DeviceOrientationEvent
    expect(headingFromEvent(e)).toBe(90)
  })

  it('其他平台由 alpha 換算（alpha 是逆時針）', () => {
    // alpha = 270 → 360 - 270 = 90（正東）
    const e = { alpha: 270 } as unknown as DeviceOrientationEvent
    expect(headingFromEvent(e)).toBe(90)
  })

  it('alpha = 0 → 正北', () => {
    const e = { alpha: 0 } as unknown as DeviceOrientationEvent
    expect(headingFromEvent(e)).toBe(0)
  })

  it('無可用資料時回傳 null', () => {
    const e = {} as unknown as DeviceOrientationEvent
    expect(headingFromEvent(e)).toBe(null)
  })
})

describe('headingLabel', () => {
  it('null 顯示破折號', () => {
    expect(headingLabel(null)).toBe('—')
  })

  it('正北', () => {
    expect(headingLabel(0)).toBe('北')
  })

  it('正東', () => {
    expect(headingLabel(90)).toBe('東')
  })

  it('正南', () => {
    expect(headingLabel(180)).toBe('南')
  })

  it('正西', () => {
    expect(headingLabel(270)).toBe('西')
  })

  it('中間方位', () => {
    expect(headingLabel(45)).toBe('東北')
  })
})
