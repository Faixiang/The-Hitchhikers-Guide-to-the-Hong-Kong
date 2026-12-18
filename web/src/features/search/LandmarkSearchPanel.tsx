import { useCallback, useMemo, useRef, useState } from 'react'
import type { Map as MapLibreMap } from 'maplibre-gl'
import { searchLandmarks, type LandmarkSearchResult } from './searchLandmarks'
import { t, type Lang } from '../../i18n'
import { categoryLabel } from '../../core/model/Model'
import { communityBuildings } from '../../core/data/communityBuildings'
import { findDistrict } from '../../core/data/districts'
import type { Landmark } from '../../core/model/District'

/**
 * 地標搜尋面板（v1.0 §2.3 / 旅遊化 §2）。
 *
 * 與 v0.2 SearchPanel 的差異：
 * - 搜尋對象是**地標**（52 個地區鑰匙），不是 POI 清單
 * - 顯示解鎖狀態（已解鎖的排在後面）
 * - 顯示所屬地區
 * - 點擊 → 飛到該地標並顯示地標卡片
 *
 * 互動沿用 v0.2：輸入即搜、上下鍵切換、Enter 飛行、Esc 清空。
 */

export interface LandmarkSearchPanelProps {
  /** 地標清單。 */
  landmarks: readonly Landmark[]
  /** 地圖實例；用於飛行定位。 */
  map: MapLibreMap | null
  /** 選取某個地標時回呼。 */
  onSelect: (landmark: Landmark) => void
  /** 已解鎖的地標 id 集合。 */
  unlockedIds: ReadonlySet<string>
  /** 使用者位置（選用），用於距離排序。 */
  userLocation?: { lat: number; lng: number } | null
  /** 顯示語言。 */
  lang?: Lang
}

/** 飛行定位時的縮放級別。 */
const FLY_ZOOM = 16

export function LandmarkSearchPanel({
  landmarks,
  map,
  onSelect,
  unlockedIds,
  userLocation = null,
  lang = 'zh-Hant',
}: LandmarkSearchPanelProps) {
  const [query, setQuery] = useState('')
  const [activeIndex, setActiveIndex] = useState(-1)
  const [open, setOpen] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)

  const results = useMemo(
    () => searchLandmarks(landmarks, { query, center: userLocation, unlockedIds, limit: 30 }),
    [landmarks, query, userLocation, unlockedIds],
  )

  const flyTo = useCallback(
    (landmark: Landmark) => {
      if (!map) return
      // 街坊建築由 App 待卡片掛載後，依可見空間調整焦點。
      if (!communityBuildings.some(b => b.id === landmark.id)) {
        map.flyTo({
          center: [landmark.lng, landmark.lat],
          zoom: Math.max(map.getZoom(), FLY_ZOOM),
          duration: 900,
        })
      }
      onSelect(landmark)
    },
    [map, onSelect],
  )

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLInputElement>) => {
      if (e.key === 'ArrowDown') {
        e.preventDefault()
        setOpen(true)
        setActiveIndex((i) => (results.length === 0 ? -1 : Math.min(i + 1, results.length - 1)))
      } else if (e.key === 'ArrowUp') {
        e.preventDefault()
        setActiveIndex((i) => Math.max(i - 1, -1))
      } else if (e.key === 'Enter') {
        e.preventDefault()
        const target = results[activeIndex] ?? results[0]
        if (target) {
          flyTo(target.landmark)
          setOpen(false)
        }
      } else if (e.key === 'Escape') {
        setQuery('')
        setActiveIndex(-1)
        setOpen(false)
        inputRef.current?.blur()
      }
    },
    [results, activeIndex, flyTo],
  )

  return (
    <section className="search-panel" aria-label={t('search.panelLabel', lang)}>
      <div className="search-input-wrap">
        <span className="search-icon" aria-hidden="true">
          ⌕
        </span>
        <input
          ref={inputRef}
          type="search"
          className="search-input"
          value={query}
          placeholder={t('search.placeholder', lang)}
          aria-label={t('search.label', lang)}
          aria-expanded={open}
          aria-controls="landmark-search-results"
          autoComplete="off"
          onChange={(e) => {
            setQuery(e.target.value)
            setActiveIndex(-1)
            setOpen(true)
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={handleKeyDown}
        />
        {query.length > 0 && (
          <button
            type="button"
            className="search-clear"
            onClick={() => {
              setQuery('')
              setActiveIndex(-1)
              inputRef.current?.focus()
            }}
            aria-label={t('search.clear', lang)}
          >
            ✕
          </button>
        )}
      </div>

      {open && (
        <ul className="search-results" id="landmark-search-results" role="listbox">
          {results.length === 0 && (
            <li className="search-empty" role="option" aria-selected={false}>
              {t('search.noResult', lang, { query })}
            </li>
          )}
          {results.map((r: LandmarkSearchResult, i) => {
            const district = findDistrict(r.landmark.district)
            return (
              <li key={r.landmark.id} role="option" aria-selected={i === activeIndex}>
                <button
                  type="button"
                  className={
                    i === activeIndex
                      ? 'search-result is-active'
                      : r.unlocked
                        ? 'search-result is-unlocked'
                        : 'search-result'
                  }
                  onMouseEnter={() => setActiveIndex(i)}
                  onClick={() => {
                    flyTo(r.landmark)
                    setOpen(false)
                  }}
                >
                  <span className="search-result-main">
                    <span className="search-result-name">
                      {r.unlocked ? '✓ ' : ''}
                      {r.landmark.name}
                    </span>
                    {r.landmark.nameEn && (
                      <span className="search-result-en">{r.landmark.nameEn}</span>
                    )}
                  </span>
                  <span className="search-result-meta">
                    <span className="search-result-cat">
                      {categoryLabel(r.landmark.category)}
                      {district ? ` · ${district.name}` : ''}
                    </span>
                    {r.distanceM !== null && (
                      <span className="search-result-dist">
                        {r.distanceM < 1000
                          ? `${Math.round(r.distanceM)} m`
                          : `${(r.distanceM / 1000).toFixed(1)} km`}
                      </span>
                    )}
                  </span>
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}
