import { describe, expect, it } from 'vitest'
import { communityBuildings, communityLandmarks } from './communityBuildings'
import { DISTRICTS } from './districts'
import { islandPilot } from './islandPilot'
import { emptyExploration, explorationProgress } from '../explore/Exploration'
import { applyAction, batchTargets } from '../explore/ManualActions'
import { emptyUnlockedState } from '../model/District'
import { parsePilot } from './explorationStorage'
import { LANGS } from '../../i18n'
import { searchLandmarks } from '../../features/search/searchLandmarks'

describe('街坊建築試點', () => {
  const guide = communityLandmarks('zh-Hant')
  it('四區有獨立資料，四語言可搜尋，每筆有網頁及社群參考', () => {
    expect(guide).toHaveLength(12)
    const ids = new Set([...DISTRICTS.flatMap(d => d.landmarks), ...islandPilot.attractions.map(a => a.id)])
    for (const b of communityBuildings) {
      expect(ids.has(b.id)).toBe(false)
      ids.add(b.id)
      expect(b.source).toMatch(/^https:\/\//)
      expect(b.videoId).toMatch(/^[A-Za-z0-9_-]{11}$/)
    }
    for (const lang of LANGS) {
      const list = communityLandmarks(lang)
      for (const item of list) {
        expect(item.description?.trim()).toBeTruthy()
        expect(searchLandmarks(list, { query: item.name })[0]?.landmark.id).toBe(item.id)
      }
    }
  })

  it('地標批次只影響地標，備份可還原；片外地標不會混入北角', () => {
    for (const district of ['A','B','C','D']) {
      expect(batchTargets('landmarks', district, islandPilot, guide)).toHaveLength(3)
    }
    expect(batchTargets('landmarks', 'np', islandPilot, guide)).toEqual([])
    expect(batchTargets('landmarks', 'st', islandPilot, guide)).toEqual(['local-stanley-post'])
    const state = applyAction(emptyExploration(), {
      type: 'batch', kind: 'landmarks', scope: '*', id: 'community-test',
    }, islandPilot, guide, 1700000000000)
    const payload = { scope: 'hk-island-test', exploration: state, legacyUnlocked: emptyUnlockedState() }
    const restored = parsePilot(payload, true, guide)!
    const progress = explorationProgress(restored.exploration, islandPilot, DISTRICTS)
    expect(progress.unlockedLandmarks.size).toBe(12)
    expect(progress.total).toBe(38)
    expect(progress.done).toBe(0)
    expect(progress.areas.size).toBe(0)
    expect(progress.stations.size).toBe(0)
    expect(parsePilot({ ...payload, scope: 'north-point-test' }, true, guide)).toBeNull()
  })
})
