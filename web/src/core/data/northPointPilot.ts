import type { Catalog } from '../explore/Exploration'
import { PoiCategory } from '../model/Model'

/**
 * 北角實測前的測試資料，禁止用作正式到訪證明。片區為編輯示意，非行政界線。
 * 2026-12-16 地政總署 GeoInfo Map /gs/api/v1.0.0/locationSearch（東區同名項），
 * HK1980 → WGS84：www.geodetic.gov.hk/transform/v2/?inSys=hkgrid&outSys=wgsgeog
 * 車站取港鐵北角站及 A1–A4、B1–B4 進出口；碼頭取東區北角渡輪碼頭，非南丫島北角。
 * 判定半徑及精度僅供測試，須實地校準。住宅片不配置計分目標。
 */
export const northPointPilot: Catalog = {
  areas: [
    { id: 'np', nameKey: 'manage.northPoint', kind: 'exploration', district: 'C', ring: [
      [114.1965, 22.2906], [114.199, 22.29025], [114.2012, 22.29035],
      [114.20135, 22.292], [114.2028, 22.29325], [114.2027, 22.29385],
      [114.19975, 22.29425], [114.1985, 22.29265], [114.1965, 22.29165],
      [114.1965, 22.2906],
    ] },
    { id: 'np-home', nameKey: 'island.home', kind: 'residential', district: 'C', ring: [
      [114.2012, 22.29035], [114.2023, 22.29055], [114.2025, 22.29175],
      [114.20135, 22.292], [114.2012, 22.29035],
    ] },
  ],
  stations: [{
    id: 'np-station', kind: 'station', nameKey: 'np.station', district: 'C',
    lat: 22.291177731, lng: 114.200387189, radiusM: 38, reveals: ['np', 'np-home'],
    exits: [
      { lat: 22.292216268, lng: 114.200280618 }, { lat: 22.291900199, lng: 114.200261157 },
      { lat: 22.292035657, lng: 114.200270884 }, { lat: 22.291620243, lng: 114.200309631 },
      { lat: 22.291042262, lng: 114.200455094 }, { lat: 22.291042229, lng: 114.200678286 },
      { lat: 22.291114447, lng: 114.200862675 }, { lat: 22.290708093, lng: 114.200697638 },
    ],
  }],
  attractions: [
    { id: 'np-tram', kind: 'attraction', areaId: 'np', district: 'C', category: PoiCategory.MARKET,
      nameKey: 'np.tram', clueKey: 'np.tramClue', lat: 22.291240541, lng: 114.197639146,
      radiusM: 40, hintRadiusM: 85 },
    { id: 'np-pier', kind: 'attraction', areaId: 'np', district: 'C', category: PoiCategory.VIEW,
      nameKey: 'np.pier', clueKey: 'np.pierClue', lat: 22.293814747, lng: 114.199873308,
      radiusM: 38, hintRadiusM: 78 },
    { id: 'np-promenade', kind: 'attraction', areaId: 'np', district: 'C', category: PoiCategory.VIEW,
      nameKey: 'np.promenade', clueKey: 'np.promenadeClue', lat: 22.293597711, lng: 114.201901447,
      radiusM: 45, hintRadiusM: 88 },
    { id: 'np-market', kind: 'attraction', areaId: 'np', district: 'C', category: PoiCategory.MARKET,
      nameKey: 'np.market', clueKey: 'np.marketClue', lat: 22.29232476, lng: 114.199407267,
      radiusM: 32, hintRadiusM: 62 },
  ],
}
