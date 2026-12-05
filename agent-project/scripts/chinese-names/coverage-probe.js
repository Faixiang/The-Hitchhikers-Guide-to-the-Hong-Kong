// 評估官方中文名索引對底圖缺口的覆蓋率（多區域累計）
async (page) => {
  const names = await page.evaluate(async () => {
    const res = await fetch('/data/official-names-test.json')
    return res.ok ? await res.json() : null
  })
  if (!names) return { error: 'index not served' }

  const spots = [
    [114.159, 22.283, 13.5],
    [114.169, 22.311, 14],
    [114.12, 22.42, 14],
    [113.98, 22.32, 12.5],
    [114.03, 22.51, 13],
    [114.2, 22.44, 13],
  ]

  const acc = { total: 0, needZh: 0, matched: 0 }
  const byClass = {}
  const unmatched = []

  for (const [lng, lat, z] of spots) {
    await page.evaluate(
      ([a, b, c]) => window.__wanyouMap.jumpTo({ center: [a, b], zoom: c, pitch: 0 }),
      [lng, lat, z],
    )
    await page.waitForTimeout(4500)
    const r = await page.evaluate((idx) => {
      const map = window.__wanyouMap
      const fs = map.querySourceFeatures('basemap', { sourceLayer: 'poi' })
      let total = 0
      let needZh = 0
      let matched = 0
      const bc = {}
      const miss = []
      for (const f of fs) {
        const p = f.properties
        total++
        const hasZh = p['name:zh'] || p['name:zh-Hant'] || p['name:zh-Hans']
        if (hasZh) continue
        needZh++
        const en = p['name:en']
        if (en && idx[en]) {
          matched++
          bc[p.class] = (bc[p.class] || 0) + 1
        } else if (miss.length < 6) {
          miss.push({ n: p.name, en: en || '', c: p.class })
        }
      }
      return { total, needZh, matched, bc, miss }
    }, names)
    acc.total += r.total
    acc.needZh += r.needZh
    acc.matched += r.matched
    for (const [k, v] of Object.entries(r.bc)) byClass[k] = (byClass[k] || 0) + v
    unmatched.push(...r.miss)
  }

  return {
    ...acc,
    matchPct: Math.round((acc.matched / Math.max(1, acc.needZh)) * 100),
    matchedByClass: byClass,
    unmatchedSample: unmatched.slice(0, 10),
  }
}
