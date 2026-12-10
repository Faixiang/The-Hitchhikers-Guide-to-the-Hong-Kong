import { t, type Lang } from '../../i18n'
import { UnlockPanel } from '../progress/UnlockPanel'
import { DistrictOverview } from '../district/DistrictOverview'
import { DistrictPage } from '../district/DistrictPage'
import { LandscapePage } from '../district/LandscapePage'
import type { UnlockProgress, DistrictRow } from '../../core/explore/UnlockProgress'
import type { DistrictInfo } from '../../core/data/districtInfo'
import type { Landmark } from '../../core/model/District'

/**
 * 內容面板（v1.2）。
 *
 * 承載「要閱讀的內容」：探索度、十八區總覽、地區頁、景觀分類。
 * 與「工具列」（定位/標註/語言/設定）分開 —— 內容不該混在工具列裡。
 *
 * 這個元件只負責**內容**，外框（底部抽屜或側欄）由呼叫端決定。
 */

export interface ContentPanelProps {
  /** 語言。 */
  lang: Lang
  /** 全域解鎖進度。 */
  progress: UnlockProgress
  /** 十八區進度列。 */
  districts: DistrictRow[]
  /** 地區旅遊資訊。 */
  districtInfos: Map<string, DistrictInfo>
  /** 地標清單。 */
  landmarks: readonly Landmark[]
  /** 已解鎖的地標 id 集合。 */
  unlockedIds: ReadonlySet<string>
  /** 目前檢視：null = 探索度 / '__overview__' = 總覽 / '__landscape__' = 景觀分類 / 區碼 = 地區頁。 */
  view: string | null
  /** 切換檢視。 */
  onChangeView: (view: string | null) => void
  /** 景觀分類目前選的類型。 */
  landscapeType: 'urban' | 'nature'
  /** 切換景觀類型。 */
  onChangeLandscapeType: (type: 'urban' | 'nature') => void
  /** 選取地標（會關閉面板）。 */
  onSelectLandmark: (landmark: Landmark) => void
  /** 關閉。 */
  onClose: () => void
}

export function ContentPanel({
  lang,
  progress,
  districts,
  districtInfos,
  landmarks,
  unlockedIds,
  view,
  onChangeView,
  landscapeType,
  onChangeLandscapeType,
  onSelectLandmark,
  onClose,
}: ContentPanelProps) {
  // 地區頁的資料
  const districtRow = view && view !== '__overview__' && view !== '__landscape__'
    ? districts.find((r) => r.district.id === view)
    : undefined
  const districtInfo = districtRow ? districtInfos.get(districtRow.district.id) : undefined
  const districtLandmarks = districtRow
    ? landmarks.filter((l) => l.district === districtRow.district.id)
    : []

  return (
    <div className="content-panel">
      {view === '__landscape__' && (
        <LandscapePage
          landmarks={landmarks}
          unlockedIds={unlockedIds}
          selected={landscapeType}
          onSelectType={onChangeLandscapeType}
          onSelectLandmark={onSelectLandmark}
          onClose={() => onChangeView(null)}
          lang={lang}
        />
      )}

      {view === '__overview__' && (
        <DistrictOverview
          rows={districts}
          infos={districtInfos}
          unlockedIds={unlockedIds}
          onSelectDistrict={(id) => onChangeView(id)}
          onClose={() => onChangeView(null)}
          lang={lang}
        />
      )}

      {view !== '__overview__' && view !== '__landscape__' && districtRow && districtInfo && (
        <DistrictPage
          info={districtInfo}
          landmarks={districtLandmarks}
          unlockedIds={unlockedIds}
          earned={districtRow.earned}
          required={districtRow.required}
          districtUnlocked={districtRow.unlocked}
          onSelectLandmark={onSelectLandmark}
          onClose={() => onChangeView(null)}
          lang={lang}
        />
      )}

      {view === null && (
        <UnlockPanel
          progress={progress}
          districts={districts}
          onSelectDistrict={(id) => onChangeView(id)}
          onShowOverview={() => onChangeView('__overview__')}
          onShowLandscape={() => onChangeView('__landscape__')}
          onClose={onClose}
          lang={lang}
        />
      )}
    </div>
  )
}

/** 內容面板的標題（底部抽屜的把手旁顯示）。 */
export function contentPanelTitle(view: string | null, lang: Lang): string {
  if (view === '__overview__') return t('district.overview', lang)
  if (view === '__landscape__') return t('landscape.title', lang)
  if (view === null) return t('progress.title', lang)
  return t('progress.title', lang)
}
