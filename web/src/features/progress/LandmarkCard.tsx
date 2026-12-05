import { t, type Lang } from '../../i18n'
import { categoryLabel } from '../../core/model/Model'
import { categoryColor } from '../map/poiLayer'
import { findDistrict } from '../../core/data/districts'
import type { Landmark } from '../../core/model/District'

/**
 * 地標卡片（v1.0 §2.3 / 旅遊化 §2）。
 *
 * 這是**旅遊內容的主要入口**：
 * - 顯示地標名稱（中/英）、分類、描述、所屬地區
 * - 顯示解鎖狀態與探索度授予值
 * - 提供「解鎖」動作（手動補登通道）
 *
 * 與 v0.2 的 POI 卡片差異：
 * - 對象是「地標」而非「POI」
 * - 打卡 → 解鎖（語意改變）
 * - 顯示「解鎖可得的探索度」與「會解鎖哪個地區」
 */

export interface LandmarkCardProps {
  landmark: Landmark
  /** 是否已解鎖。 */
  unlocked: boolean
  /** 從使用者目前位置到地標的距離（公尺）；null 表示未取得定位。 */
  distanceM: number | null
  /** 是否正在追蹤定位。 */
  tracking: boolean
  /** 執行解鎖。 */
  onUnlock: () => void
  /** 取消解鎖。 */
  onUndo?: () => void
  /** 關閉卡片。 */
  onClose: () => void
  lang?: Lang
}

export function LandmarkCard({
  landmark,
  unlocked,
  distanceM,
  tracking,
  onUnlock,
  onUndo,
  onClose,
  lang = 'zh-Hant',
}: LandmarkCardProps) {
  const district = findDistrict(landmark.district)
  const districtNames = landmark.unlocks
    .map((code) => findDistrict(code)?.name)
    .filter((n): n is string => typeof n === 'string')

  return (
    <article className="poi-card landmark-card">
      <header className="poi-card-head">
        <div>
          <h3 className="poi-card-name">{landmark.name}</h3>
          {landmark.nameEn && lang !== 'en' && (
            <p className="poi-card-en">{landmark.nameEn}</p>
          )}
        </div>
        <button
          type="button"
          className="panel-close"
          onClick={onClose}
          aria-label={t('common.close', lang)}
        >
          ✕
        </button>
      </header>

      <p className="poi-card-meta">
        <span
          className="checkin-card-dot"
          style={{ background: categoryColor(landmark.category) }}
          aria-hidden="true"
        />
        <span>{categoryLabel(landmark.category)}</span>
        {district && (
          <>
            <span className="checkin-card-sep">·</span>
            <span>{district.name}</span>
          </>
        )}
        {distanceM !== null && (
          <>
            <span className="checkin-card-sep">·</span>
            <span>{Math.round(distanceM)} m</span>
          </>
        )}
      </p>

      {landmark.description && <p className="poi-card-desc">{landmark.description}</p>}

      <div className="landmark-card-grant">
        <span>{t('unlock.grant', lang, { amount: landmark.grant })}</span>
        {districtNames.length > 0 && (
          <>
            <span className="checkin-card-sep">·</span>
            <span>{t('unlock.districts', lang, { names: districtNames.join('、') })}</span>
          </>
        )}
      </div>

      {unlocked ? (
        <>
          <p className="landmark-card-state landmark-card-state-done">
            ✓ {t('unlock.alreadyUnlocked', lang)}
          </p>
          {onUndo && (
            <button
              type="button"
              className="poi-action poi-action-undo"
              onClick={onUndo}
            >
              {t('checkin.undo', lang)}
            </button>
          )}
        </>
      ) : (
        <button type="button" className="poi-action" onClick={onUnlock}>
          {tracking ? t('unlock.confirm', lang) : t('unlock.manualUnlock', lang)}
        </button>
      )}
    </article>
  )
}
