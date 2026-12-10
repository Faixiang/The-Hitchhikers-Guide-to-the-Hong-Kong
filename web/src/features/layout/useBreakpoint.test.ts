import { describe, expect, it } from 'vitest'
import { BREAKPOINTS, resolveBreakpoint } from './useBreakpoint'

describe('resolveBreakpoint', () => {
  it('窄螢幕為 phone', () => {
    expect(resolveBreakpoint(390, false)).toBe('phone')
    expect(resolveBreakpoint(375, true)).toBe('phone')
    expect(resolveBreakpoint(640 - 1, false)).toBe('phone')
  })

  it('中等寬度為 tablet', () => {
    expect(resolveBreakpoint(768, true)).toBe('tablet')
    expect(resolveBreakpoint(1024 - 1, false)).toBe('tablet')
  })

  it('寬螢幕非觸控為 desktop', () => {
    expect(resolveBreakpoint(1440, false)).toBe('desktop')
    expect(resolveBreakpoint(1920, false)).toBe('desktop')
  })

  it('iPad Pro 橫向（觸控）仍為 tablet', () => {
    // iPad Pro 11" 橫向 1194×834
    expect(resolveBreakpoint(1194, true)).toBe('tablet')
    // iPad Pro 12.9" 橫向 1366×1024
    expect(resolveBreakpoint(1366, true)).toBe('tablet')
  })

  it('超寬的觸控裝置才是 desktop', () => {
    expect(resolveBreakpoint(1440, true)).toBe('desktop')
    expect(resolveBreakpoint(1920, true)).toBe('desktop')
  })

  it('iPad 直向與橫向都是 tablet（不會跳動）', () => {
    const portrait = resolveBreakpoint(834, true)
    const landscape = resolveBreakpoint(1194, true)
    expect(portrait).toBe(landscape)
  })
})

describe('BREAKPOINTS', () => {
  it('門檻常數合理', () => {
    expect(BREAKPOINTS.phoneMax).toBeLessThan(BREAKPOINTS.tabletMax)
    expect(BREAKPOINTS.tabletMax).toBeLessThan(BREAKPOINTS.touchTabletMax)
  })
})
