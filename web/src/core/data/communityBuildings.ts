import type { Landmark, DistrictCode } from '../model/District'
import { PoiCategory } from '../model/Model'
import { t, type Lang } from '../../i18n'
import type { MessageKey } from '../../i18n/zh-Hant'

interface CommunityBuilding {
  id: string
  district: DistrictCode
  lat: number
  lng: number
  nameKey: MessageKey
  clueKey: MessageKey
  source: string
  videoId: string
}

/**
 * 民間建築試點：只作旅遊地標，非到站或景點驗證目標。
 * 位置來自地政總署，未實地核實。來源核對見 agent-project/data/community-buildings.md。
 */
export const communityBuildings: readonly CommunityBuilding[] = [
  {
    id: 'local-pmq', district: 'A', lat: 22.283375055, lng: 114.151849074,
    nameKey: 'local.pmq', clueKey: 'local.pmq.clue',
    source: 'https://www.heritage.gov.hk/tc/about-us/revitalisation-scheme/pmq/index.html',
    videoId: 'H7jzGnQD9Z0',
  },
  {
    id: 'local-fringe', district: 'A', lat: 22.280332299, lng: 114.155866768,
    nameKey: 'local.fringe', clueKey: 'local.fringe.clue',
    source: 'https://zh.wikipedia.org/wiki/藝穗會',
    videoId: 'pHjUHmWXoc8',
  },
  {
    id: 'local-press', district: 'A', lat: 22.28339297, lng: 114.150917536,
    nameKey: 'local.press', clueKey: 'local.press.clue',
    source: 'https://www.heritage.gov.hk/tc/about-us/revitalisation-scheme/hong-kong-news-expo/index.html',
    videoId: '8zcsHWiqvHA',
  },
  {
    id: 'local-pawn', district: 'B', lat: 22.276314926, lng: 114.171392155,
    nameKey: 'local.pawn', clueKey: 'local.pawn.clue',
    source: 'https://zh.wikipedia.org/wiki/和昌大押',
    videoId: '0jyp6jmK_tA',
  },
  {
    id: 'local-haw', district: 'B', lat: 22.275456061, lng: 114.195251703,
    nameKey: 'local.haw', clueKey: 'local.haw.clue',
    source: 'https://www.heritage.gov.hk/tc/revitalisation-scheme/batch-iii-of-revitalisation-scheme/virtual-tour-on-batch-iii-historic-buildings/haw-par-mansion/index.html',
    videoId: 'KrXb6GTOBJk',
  },
  {
    id: 'local-mallory', district: 'B', lat: 22.277272265, lng: 114.176622067,
    nameKey: 'local.mallory', clueKey: 'local.mallory.clue',
    source: 'https://mallory.ura-vb.org.hk/',
    videoId: 'jSe3zxcC2Co',
  },
  {
    id: 'local-oi', district: 'C', lat: 22.288803588, lng: 114.192924527,
    nameKey: 'local.oi', clueKey: 'local.oi.clue',
    source: 'https://www.apo.hk/tc/web/apo/oi.html',
    videoId: '-UuvbVf28_s',
  },
  {
    id: 'local-woodside', district: 'C', lat: 22.281115624, lng: 114.211456995,
    nameKey: 'local.woodside', clueKey: 'local.woodside.clue',
    source: 'https://www.gohk.gov.hk/tc/spots/spot_detail.php?spot=Woodside+Biodiversity+Education+Centre',
    videoId: 'KHTTjDDWiNU',
  },
  {
    id: 'local-tai-on', district: 'C', lat: 22.28264831, lng: 114.221752711,
    nameKey: 'local.tai-on', clueKey: 'local.tai-on.clue',
    source: 'https://zh.wikipedia.org/wiki/太安樓',
    videoId: 'LxW_s_Yw3ac',
  },
  {
    id: 'local-bethanie', district: 'D', lat: 22.262141853, lng: 114.135348578,
    nameKey: 'local.bethanie', clueKey: 'local.bethanie.clue',
    source: 'https://www.amo.gov.hk/tc/historic-buildings/monuments/hong-kong-island/monuments_103/index.html',
    videoId: 'NGg5oT-TELI',
  },
  {
    id: 'local-farm', district: 'D', lat: 22.260731828, lng: 114.135262814,
    nameKey: 'local.farm', clueKey: 'local.farm.clue',
    source: 'https://www.pokfulamfarm.org.hk/',
    videoId: 'Po-zhRARdPQ',
  },
  {
    id: 'local-stanley-post', district: 'D', lat: 22.218198545, lng: 114.213274638,
    nameKey: 'local.stanley-post', clueKey: 'local.stanley-post.clue',
    source: 'https://www.hongkongpost.hk/tc/about_us/corp_info/history/spo/index.html',
    videoId: 'UFWfpEkQHl8',
  },
]

export function communityLandmarks(lang: Lang): Landmark[] {
  return communityBuildings.map(b => ({
    id: b.id, district: b.district, lat: b.lat, lng: b.lng,
    name: t(b.nameKey, lang), nameEn: t(b.nameKey, 'en'),
    description: t(b.clueKey, lang), category: PoiCategory.LANDMARK,
    landscape: 'urban', grant: 0, unlocks: [], radius: 0,
  }))
}
