import { describe, expect, it } from 'vitest'
import { applyDissolve } from './AsciiGlobe'

/**
 * ASCII 地球溶解動畫的測試。
 *
 * 影格本身來自 ascii.live（預先算好的 ASCII 動畫），
 * 這裡只測「逐字溶解」這個本專案自己寫的邏輯。
 */

const FRAME = ['abcdefgh', 'ijklmnop', 'qrstuvwx'].join('\n')

describe('applyDissolve', () => {
  it('step 為 0 時原樣返回', () => {
    expect(applyDissolve(FRAME, 0)).toBe(FRAME)
  })

  it('溶解會把字元換成空白', () => {
    const out = applyDissolve(FRAME, 10)
    expect(out.length).toBe(FRAME.length)
    expect(out).not.toBe(FRAME)
    expect(out.replace(/\n/g, '').includes(' ')).toBe(true)
  })

  it('由外向內：外圈先消失', () => {
    // 8×3 的網格，中心在 (4, 1)
    const out = applyDissolve(FRAME, 4).split('\n')
    // 第一列最外側（左上角）應已被清空
    expect(out[0]?.[0]).toBe(' ')
    // 中央仍應保留
    expect(out[1]?.[3]).not.toBe(' ')
  })

  it('全部溶解後所有字元都是空白', () => {
    const out = applyDissolve(FRAME, 24)
    expect(out.replace(/\n/g, '').trim()).toBe('')
  })

  it('保留換行結構', () => {
    const out = applyDissolve(FRAME, 5)
    expect(out.split('\n')).toHaveLength(3)
  })

  it('step 超過總數時不報錯', () => {
    expect(() => applyDissolve(FRAME, 9999)).not.toThrow()
  })
})
