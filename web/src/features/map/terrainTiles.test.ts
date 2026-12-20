import { describe, expect, it } from 'vitest'
import { repairTerrain } from './terrainTiles'

function tile(values: number[], width = 3) {
  const data = new Uint8ClampedArray(values.flatMap(v => {
    const raw = (v + 32768) * 256
    return [raw >> 16, (raw >> 8) & 255, raw & 255, 255]
  }))
  return { data, width, height: values.length / width, colorSpace: 'srgb' } as ImageData
}

describe('Terrarium 無效高程修補', () => {
  it('正常負值、海平面、分數米及山頂逐位元保留', () => {
    const image = tile([-68, -0.5, 0, 1 / 256, 450.5, 957])
    const original = image.data.slice()
    expect(repairTerrain(image)).toBe(0)
    expect(image.data).toEqual(original)
  })

  it('中環 z14 的 5e78c0 不是正常海拔；只更換越界像素', () => {
    const image = tile([1, 2, 3, 4, -8583.25, 5, 6, 7, 8])
    expect([...image.data.slice(16, 20)]).toEqual([94, 120, 192, 255])
    expect(repairTerrain(image)).toBe(1)
    expect(image.data).toEqual(tile([1, 2, 3, 4, 5, 5, 6, 7, 8]).data)
    expect(repairTerrain(image)).toBe(0)
  })

  it('連續壞點及瓦片角落不捲到另一側，亦不從先前修補值取樣', () => {
    const image = tile([-22735.140625, -2222, 10, 10, 900, 10, 6431, 10, 10, 900, 10, 10, 10, 10, 900], 5)
    expect(repairTerrain(image)).toBe(3)
    expect(image.data).toEqual(tile([10, 10, 10, 10, 900, 10, 10, 10, 10, 900, 10, 10, 10, 10, 900], 5).data)
  })

  it('無有效鄰點時報錯，不製造平地', () => {
    expect(() => repairTerrain(tile(Array(9).fill(-8583)))).toThrow('缺乏有效鄰點')
  })
})
