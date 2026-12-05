/**
 * 十八區定義 —— 地區的解鎖門檻與地標清單。
 *
 * 資料來源：
 * - 名稱／區碼：地政總署十八區邊界（public/data/hk-districts.json）
 * - 地標：public/data/landmarks.json（由 agent-project/scripts/assign-poi-districts.cjs 輔助分區）
 *
 * ⚠️ 門檻與地標數量為 v1.0 初始值，後續可依實際遊玩節奏調整。
 */

import type { District } from '../model/District'

/**
 * 十八區。
 *
 * `requiredExplore` 的設計原則：**每區門檻 = 該區地標數 × 2**，
 * 意即「解鎖一區需要探索該區約一半以上的地標」，
 * 讓每區的解鎖都有實質工作量，但不要求 100% 收集。
 *
 * 未湊齊地標的區（門檻暫定 2），待 POI 擴量後再調整。
 */
export const DISTRICTS: readonly District[] = [
  {
    id: 'A',
    name: '中西區',
    nameEn: 'Central & Western',
    requiredExplore: 5,
    landmarks: ['hki-central-market', 'hki-hk-park', 'hki-lkf', 'hki-peak', 'hki-sai-wan-shed'],
  },
  {
    id: 'B',
    name: '灣仔區',
    nameEn: 'Wan Chai',
    requiredExplore: 2,
    landmarks: ['hki-blue-house'],
  },
  {
    id: 'C',
    name: '東區',
    nameEn: 'Eastern',
    requiredExplore: 3,
    landmarks: ['hki-victoria-park', 'hki-yick-cheong'],
  },
  {
    id: 'D',
    name: '南區',
    nameEn: 'Southern',
    requiredExplore: 2,
    landmarks: ['hki-shek-o', 'hki-stanley'],
  },
  {
    id: 'E',
    name: '油尖旺區',
    nameEn: 'Yau Tsim Mong',
    requiredExplore: 5,
    landmarks: ['kln-avenue-of-stars', 'kln-clock-tower', 'kln-fruit-market', 'kln-temple-street'],
  },
  {
    id: 'F',
    name: '深水埗區',
    nameEn: 'Sham Shui Po',
    requiredExplore: 5,
    landmarks: ['kln-apliu-street', 'ssp-fu-wing-street', 'ssp-lai-chi-kok-park', 'ssp-nam-cheong-street', 'ssp-shek-kip-mei'],
  },
  {
    id: 'G',
    name: '九龍城區',
    nameEn: 'Kowloon City',
    requiredExplore: 3,
    landmarks: ['klc-hoi-fun', 'klc-sung-wong-toi'],
  },
  {
    id: 'H',
    name: '黃大仙區',
    nameEn: 'Wong Tai Sin',
    requiredExplore: 4,
    landmarks: ['kln-chi-lin', 'kln-wong-tai-sin'],
  },
  {
    id: 'J',
    name: '觀塘區',
    nameEn: 'Kwun Tong',
    requiredExplore: 2,
    landmarks: ['kt-lam-tin', 'kt-lei-yue-mun'],
  },
  {
    id: 'K',
    name: '荃灣區',
    nameEn: 'Tsuen Wan',
    requiredExplore: 2,
    landmarks: ['tw-tai-mo-shan'],
  },
  {
    id: 'L',
    name: '屯門區',
    nameEn: 'Tuen Mun',
    requiredExplore: 4,
    landmarks: ['tm-castle', 'tm-lam-tei', 'tm-pu-wei-tou'],
  },
  {
    id: 'M',
    name: '元朗區',
    nameEn: 'Yuen Long',
    requiredExplore: 5,
    landmarks: ['yl-kat-hing-wai', 'yl-park', 'yl-tin-hau-temple'],
  },
  {
    id: 'N',
    name: '北區',
    nameEn: 'North',
    requiredExplore: 3,
    landmarks: ['nt-nam-chung', 'nt-shek-wu-hui', 'nt-sheung-shui'],
  },
  {
    id: 'P',
    name: '大埔區',
    nameEn: 'Tai Po',
    requiredExplore: 3,
    landmarks: ['nt-lam-tsuen', 'out-tap-mun'],
  },
  {
    id: 'Q',
    name: '西貢區',
    nameEn: 'Sai Kung',
    requiredExplore: 4,
    landmarks: ['nt-sai-kung', 'sk-sai-kung-town', 'sk-tai-mong-tsai', 'sk-yim-tin-tsai'],
  },
  {
    id: 'R',
    name: '沙田區',
    nameEn: 'Sha Tin',
    requiredExplore: 2,
    landmarks: ['nt-ten-thousand-buddhas'],
  },
  {
    id: 'S',
    name: '葵青區',
    nameEn: 'Kwai Tsing',
    requiredExplore: 3,
    landmarks: ['sk-kwai-chung', 'sk-kwai-fong', 'sk-tsing-yi-estate'],
  },
  {
    id: 'T',
    name: '離島區',
    nameEn: 'Islands',
    requiredExplore: 9,
    landmarks: ['nt-big-buddha', 'nt-ngong-ping', 'nt-tai-o', 'out-cheung-chau', 'out-mui-wo', 'out-peng-chau', 'out-sok-kwu-wan'],
  },
]

/** 以區碼查地區。 */
export function findDistrict(id: string): District | undefined {
  return DISTRICTS.find((d) => d.id === id)
}
