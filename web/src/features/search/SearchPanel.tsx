import { useCallback, useMemo, useRef, useState } from 'react'
import type { Map as MapLibreMap } from 'maplibre-gl'
import { searchPois, type SearchResult } from './searchPois'
import { t, type Lang } from '../../i18n'
import { categoryLabel, type PoiDataset } from '../../core/model/Model'

/**
 * 搜尋面板（S3）。
 *
 * 互動設計：
 * - 輸入即搜（即時過濾），不需按送出
 * - 鍵盤上下鍵切換選取、Enter 飛到該地點、Esc 清空
 * - 點擊結果 → 地圖飛過去並選取
 * - 空查詢時列出全部地點（依距離或名稱），供瀏覽用
 */

export interface SearchPanelProps {
  dataset: PoiDataset | null
  /** 地圖實例；用於飛行定位。 */
  map: MapLibreMap | null
  /** 選取某個 POI 時回呼（供外部顯示詳情卡）。 */
  onSelect: (poi: SearchResult['poi']) => void
  /** 使用者位置（選用），用於距離排序。 */
  userLocation?: { lat: number; lng: number } | null
  /** 顯示語言。 */
  lang?: Lang
}

/** 飛行定位時的縮放級別。 */
const FLY_ZOOM = 16

export function SearchPanel({
  dataset,
  map,
  onSelect,
  userLocation = null,
  lang = 'zh-Hant',
}: SearchPanelProps) {
  const [query, setQuery] = useState('')
  const [activeIndex, setActiveIndex] = useState(-1)
  const [open, setOpen] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)

  const results = useMemo(
    () => searchPois(dataset, { query, center: userLocation, limit: 20 }),
    [dataset, query, userLocation],
  )

  const flyTo = useCallback(
    (poi: SearchResult['poi']) => {
      if (!map) return
      map.flyTo({
        center: [poi.lng, poi.lat],
        zoom: Math.max(map.getZoom(), FLY_ZOOM),
        duration: 900,
      })
      onSelect(poi)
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
          flyTo(target.poi)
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
          aria-controls="search-results"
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
        <ul className="search-results" id="search-results" role="listbox">
          {results.length === 0 && (
            <li className="search-empty" role="option" aria-selected={false}>
              {t('search.noResult', lang, { query })}
            </li>
          )}
          {results.map((r, i) => (
            <li key={r.poi.id} role="option" aria-selected={i === activeIndex}>
              <button
                type="button"
                className={i === activeIndex ? 'search-result is-active' : 'search-result'}
                onMouseEnter={() => setActiveIndex(i)}
                onClick={() => {
                  flyTo(r.poi)
                  setOpen(false)
                }}
              >
                <span className="search-result-main">
                  <span className="search-result-name">{r.poi.name}</span>
                  {r.poi.nameEn && <span className="search-result-en">{r.poi.nameEn}</span>}
                </span>
                <span className="search-result-meta">
                  <span className="search-result-cat">{categoryLabel(r.poi.category)}</span>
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
          ))}
        </ul>
      )}
    </section>
  )
}
