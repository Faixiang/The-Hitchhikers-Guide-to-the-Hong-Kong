import type { Area, Attraction, Catalog, Station } from '../explore/Exploration'
import { PoiCategory } from '../model/Model'
import { northPointPilot } from './northPointPilot'

/**
 * 香港島測試目錄。2026-12-18 地政總署 GeoInfo Map 搜尋結果及官方 HK1980 → WGS84 轉換。
 * 校對清單與片區生成規則見 agent-project/data/island-pilot-sources.md。
 * 片區為策劃示意，並非官方界線；點位與半徑未經實地核對，禁止當作正式定位證明。
 */
interface PilotArea extends Pick<Area, 'id' | 'district' | 'ring' | 'nameKey'> {
  station?: Pick<Station, 'id' | 'nameKey' | 'lat' | 'lng' | 'exits'>
  spots: Pick<Attraction, 'id' | 'nameKey' | 'clueKey' | 'category' | 'lat' | 'lng'>[]
}

const additions: PilotArea[] = [
  // 堅尼地城
  {
    id: 'kt', district: 'A', nameKey: 'island.area.kt',
    ring: [
      [114.1264355, 22.2812474], [114.1266502, 22.2805063], [114.1272365, 22.2799638],
      [114.1280375, 22.2797652], [114.1285518, 22.279648], [114.1293528, 22.2798466],
      [114.1327095, 22.281744], [114.1332959, 22.2822865], [114.1335105, 22.2830276],
      [114.1332959, 22.2837687], [114.1316553, 22.2856918], [114.131069, 22.2862343],
      [114.1304001, 22.2864001], [114.128, 22.284], [114.1278617, 22.284],
      [114.1266502, 22.2819886], [114.1264355, 22.2812474],
    ],
    station: {
      id: 'kt-station', nameKey: 'island.station.kt', lat: 22.281211431, lng: 114.128396511,
      exits: [
        { lat: 22.281130202, lng: 114.128551792 }, // A
        { lat: 22.281780648, lng: 114.129366651 }, // B
        { lat: 22.281247446, lng: 114.128037475 }, // C
      ],
    },
    spots: [
      {
        id: 'hki-test-belcher', category: PoiCategory.VIEW, lat: 22.284950661, lng: 114.130268015,
        nameKey: 'island.spot.belcher', clueKey: 'island.clue.belcher',
      },
      {
        id: 'hki-test-lo-pan', category: PoiCategory.TEMPLE, lat: 22.283027598, lng: 114.131908535,
        nameKey: 'island.spot.lo-pan', clueKey: 'island.clue.lo-pan',
      },
    ],
  },
  // 西營盤
  {
    id: 'syp', district: 'A', nameKey: 'island.area.syp',
    ring: [
      [114.1399022, 22.2875814], [114.1401742, 22.286254], [114.1403888, 22.2855129],
      [114.1419612, 22.2838154], [114.1425476, 22.2832729], [114.1433485, 22.2830743],
      [114.1441495, 22.2832729], [114.1448772, 22.283544], [114.1454636, 22.2840865],
      [114.1456782, 22.2848276], [114.1460367, 22.2871215], [114.1462399, 22.289623],
      [114.1460253, 22.2903641], [114.1454389, 22.2909066], [114.1450623, 22.291],
      [114.1442137, 22.291], [114.143837, 22.2909066], [114.1407031, 22.288865],
      [114.1401168, 22.2883225], [114.1399022, 22.2875814],
    ],
    station: {
      id: 'syp-station', nameKey: 'island.station.syp', lat: 22.285513649, lng: 114.142698173,
      exits: [
        { lat: 22.287121457, lng: 114.144434752 }, // A1
        { lat: 22.287726466, lng: 114.14422113 }, // A2
        { lat: 22.286479721, lng: 114.141737273 }, // B1
        { lat: 22.286253964, lng: 114.141776144 }, // B2
        { lat: 22.287581408, lng: 114.141504108 }, // B3
        { lat: 22.284556537, lng: 114.143348544 }, // C
      ],
    },
    spots: [
      {
        id: 'hki-test-facade', category: PoiCategory.LANDMARK, lat: 22.284827605, lng: 114.144076248,
        nameKey: 'island.spot.facade', clueKey: 'island.clue.facade',
      },
      {
        id: 'hki-test-sun-yat-sen', category: PoiCategory.VIEW, lat: 22.289622981, lng: 114.144637958,
        nameKey: 'island.spot.sun-yat-sen', clueKey: 'island.clue.sun-yat-sen',
      },
    ],
  },
  // 上環
  {
    id: 'sw', district: 'A', nameKey: 'island.area.sw',
    ring: [
      [114.1490441, 22.2839076], [114.1491872, 22.2834135], [114.1495781, 22.2830518],
      [114.1501121, 22.2829194], [114.150646, 22.2830518], [114.1538285, 22.28503],
      [114.1541777, 22.2853281], [114.1545686, 22.2856898], [114.1547117, 22.2861838],
      [114.1547408, 22.2866173], [114.1545977, 22.2871114], [114.1543451, 22.2873451],
      [114.154, 22.287], [114.154, 22.2876079], [114.1533984, 22.288],
      [114.152, 22.288], [114.1525093, 22.2885093], [114.1521491, 22.2885986],
      [114.1514174, 22.2884174], [114.151, 22.288], [114.1507483, 22.2882517],
      [114.1503249, 22.2881468], [114.1497909, 22.2880144], [114.1494, 22.2876527],
      [114.149257, 22.2871586], [114.1490441, 22.2839076],
    ],
    station: {
      id: 'sw-station', nameKey: 'island.station.sw', lat: 22.286599016, lng: 114.152013464,
      exits: [
        { lat: 22.286346195, lng: 114.1522561 }, // A1
        { lat: 22.286129452, lng: 114.15220762 }, // A2
        { lat: 22.286048344, lng: 114.153333259 }, // E1
        { lat: 22.285885787, lng: 114.153294472 }, // E2
        { lat: 22.286183848, lng: 114.153643754 }, // E3
        { lat: 22.286617322, lng: 114.153672794 }, // E4
        { lat: 22.286581193, lng: 114.153624281 }, // E5
        { lat: 22.286680294, lng: 114.152032857 }, // B
        { lat: 22.287032504, lng: 114.152129832 }, // C
        { lat: 22.287610467, lng: 114.152149138 }, // D
      ],
    },
    spots: [
      {
        id: 'hki-test-western-market', category: PoiCategory.MARKET, lat: 22.287158648, lng: 114.150324914,
        nameKey: 'island.spot.western-market', clueKey: 'island.clue.western-market',
      },
      {
        id: 'hki-test-man-mo', category: PoiCategory.TEMPLE, lat: 22.283907586, lng: 114.15011205,
        nameKey: 'island.spot.man-mo', clueKey: 'island.clue.man-mo',
      },
    ],
  },
  // 中環
  {
    id: 'central', district: 'A', nameKey: 'island.area.central',
    ring: [
      [114.1530813, 22.2812441], [114.1532048, 22.2808174], [114.1552043, 22.2771513],
      [114.1555419, 22.2768389], [114.156003, 22.2767246], [114.1564642, 22.2768389],
      [114.161849, 22.2806053], [114.1621866, 22.2809177], [114.1623101, 22.2813443],
      [114.1621866, 22.281771], [114.161849, 22.2820834], [114.1583362, 22.2835008],
      [114.157875, 22.2836152], [114.1574139, 22.2835008], [114.1535424, 22.2819832],
      [114.1532048, 22.2816708], [114.1530813, 22.2812441],
    ],
    station: {
      id: 'central-station', nameKey: 'island.station.central', lat: 22.282147681, lng: 114.157681032,
      exits: [
        { lat: 22.281804461, lng: 114.157215317 }, // D1
        { lat: 22.281948937, lng: 114.157098856 }, // D2
        { lat: 22.28122687, lng: 114.160563047 }, // J1
        { lat: 22.28102823, lng: 114.160902686 }, // J2
        { lat: 22.281272054, lng: 114.160873548 }, // J3
        { lat: 22.282761787, lng: 114.157875017 }, // A
        { lat: 22.282490837, lng: 114.157613061 }, // B
        { lat: 22.282201834, lng: 114.157419033 }, // C
        { lat: 22.281976154, lng: 114.158156521 }, // E
        { lat: 22.281858806, lng: 114.158593189 }, // F
        { lat: 22.28176839, lng: 114.15764227 }, // G
        { lat: 22.281633057, lng: 114.158748472 }, // H
        { lat: 22.281172583, lng: 114.15956361 }, // K
        { lat: 22.281344349, lng: 114.161387817 }, // L
      ],
    },
    spots: [
      {
        id: 'hki-test-tai-kwun', category: PoiCategory.LANDMARK, lat: 22.281244142, lng: 114.154003592,
        nameKey: 'island.spot.tai-kwun', clueKey: 'island.clue.tai-kwun',
      },
      {
        id: 'hki-test-gardens', category: PoiCategory.TRAIL, lat: 22.277577972, lng: 114.156003021,
        nameKey: 'island.spot.gardens', clueKey: 'island.clue.gardens',
      },
    ],
  },
  // 金鐘
  {
    id: 'adm', district: 'A', nameKey: 'island.area.adm',
    ring: [
      [114.1616011, 22.278545], [114.1617182, 22.2781407], [114.162038, 22.2778448],
      [114.1624749, 22.2777365], [114.1647648, 22.2777186], [114.1660747, 22.2777819],
      [114.1665116, 22.2778902], [114.1668315, 22.2781861], [114.1669485, 22.2785904],
      [114.1669675, 22.2810325], [114.166, 22.282], [114.165348, 22.2822173],
      [114.162038, 22.2792451], [114.1617182, 22.2789492], [114.1616011, 22.278545],
    ],
    station: {
      id: 'adm-station', nameKey: 'island.station.adm', lat: 22.279421078, lng: 114.164347507,
      exits: [
        { lat: 22.278527076, lng: 114.164764821 }, // C1
        { lat: 22.278996676, lng: 114.16485211 }, // C2
        { lat: 22.279520469, lng: 114.165075239 }, // A
        { lat: 22.27938493, lng: 114.164017601 }, // B
        { lat: 22.27871678, lng: 114.16560898 }, // D
        { lat: 22.278933546, lng: 114.166065012 }, // E
        { lat: 22.278590383, lng: 114.166074741 }, // F
      ],
    },
    spots: [
      {
        id: 'hki-test-tea', category: PoiCategory.LANDMARK, lat: 22.278544951, lng: 114.162474877,
        nameKey: 'island.spot.tea', clueKey: 'island.clue.tea',
      },
      {
        id: 'hki-test-tamar', category: PoiCategory.VIEW, lat: 22.281799873, lng: 114.166099724,
        nameKey: 'island.spot.tamar', clueKey: 'island.clue.tamar',
      },
    ],
  },
  // 山頂
  {
    id: 'peak', district: 'A', nameKey: 'island.area.peak',
    ring: [
      [114.1482796, 22.2712466], [114.1484943, 22.2705055], [114.1490806, 22.269963],
      [114.1499636, 22.2696831], [114.1507646, 22.2694846], [114.1515656, 22.2696831],
      [114.1521519, 22.2702257], [114.1523665, 22.2709668], [114.1521519, 22.2717079],
      [114.1515656, 22.2722504], [114.1506826, 22.2725302], [114.1498816, 22.2727288],
      [114.1490806, 22.2725302], [114.1484943, 22.2719877], [114.1482796, 22.2712466],
    ],
    spots: [
      {
        id: 'hki-test-tower', category: PoiCategory.LANDMARK, lat: 22.27124659, lng: 114.149881591,
        nameKey: 'island.spot.tower', clueKey: 'island.clue.tower',
      },
      {
        id: 'hki-test-lions', category: PoiCategory.VIEW, lat: 22.270966784, lng: 114.150764583,
        nameKey: 'island.spot.lions', clueKey: 'island.clue.lions',
      },
    ],
  },
  // 灣仔
  {
    id: 'wc', district: 'B', nameKey: 'island.area.wc',
    ring: [
      [114.1692176, 22.2803155], [114.1694322, 22.2795744], [114.1718642, 22.2735688],
      [114.1724505, 22.2730263], [114.1732515, 22.2728277], [114.1740525, 22.2730263],
      [114.1746388, 22.2735688], [114.1748534, 22.2743099], [114.1749444, 22.2768297],
      [114.1748473, 22.2778231], [114.1748182, 22.2780308], [114.1746036, 22.2787719],
      [114.1722068, 22.2810566], [114.1716205, 22.2815991], [114.1708195, 22.2817977],
      [114.1700185, 22.2815991], [114.1694322, 22.2810566], [114.1692176, 22.2803155],
    ],
    station: {
      id: 'wc-station', nameKey: 'island.station.wc', lat: 22.277552161, lng: 114.172634101,
      exits: [
        { lat: 22.278030799, lng: 114.173216274 }, // A1
        { lat: 22.277823095, lng: 114.173245389 }, // A2
        { lat: 22.276829726, lng: 114.173342444 }, // A3
        { lat: 22.277416717, lng: 114.173274508 }, // A4
        { lat: 22.277100645, lng: 114.173293922 }, // A5
        { lat: 22.27738058, lng: 114.172663216 }, // B1
        { lat: 22.277272212, lng: 114.172653516 }, // B2
        { lat: 22.278039822, lng: 114.172905774 }, // C
        { lat: 22.276414296, lng: 114.172469184 }, // D
      ],
    },
    spots: [
      {
        id: 'hki-test-post', category: PoiCategory.LANDMARK, lat: 22.274309915, lng: 114.173251507,
        nameKey: 'island.spot.post', clueKey: 'island.clue.post',
      },
      {
        id: 'hki-test-arts', category: PoiCategory.LANDMARK, lat: 22.28031548, lng: 114.170819508,
        nameKey: 'island.spot.arts', clueKey: 'island.clue.arts',
      },
    ],
  },
  // 銅鑼灣
  {
    id: 'cwb', district: 'B', nameKey: 'island.area.cwb',
    ring: [
      [114.1816284, 22.2785455], [114.1817455, 22.2781412], [114.1820653, 22.2778453],
      [114.1835109, 22.2774854], [114.1839478, 22.2773771], [114.1843847, 22.2774854],
      [114.1901001, 22.2791995], [114.1904199, 22.2794954], [114.190537, 22.2798997],
      [114.1904199, 22.2803039], [114.1901001, 22.2805998], [114.1896632, 22.2807082],
      [114.1894713, 22.2807356], [114.188, 22.28], [114.187, 22.28],
      [114.187, 22.281], [114.1868954, 22.2811046], [114.1844914, 22.281449],
      [114.1827836, 22.2812865], [114.1823468, 22.2811782], [114.1820269, 22.2808823],
      [114.1819099, 22.280478], [114.1816284, 22.2785455],
    ],
    station: {
      id: 'cwb-station', nameKey: 'island.station.cwb', lat: 22.280188993, lng: 114.184239122,
      exits: [
        { lat: 22.280640513, lng: 114.184491432 }, // 進出口
        { lat: 22.280577309, lng: 114.18425855 }, // D1
        { lat: 22.280288331, lng: 114.184219721 }, // D2
        { lat: 22.280459908, lng: 114.184316763 }, // D3
        { lat: 22.280414759, lng: 114.184239134 }, // D4
        { lat: 22.279845824, lng: 114.184336137 }, // F1
        { lat: 22.279881957, lng: 114.184112964 }, // F2
        { lat: 22.278545486, lng: 114.182502173 }, // A
        { lat: 22.280161958, lng: 114.182851555 }, // B
        { lat: 22.280478033, lng: 114.182783646 }, // C
        { lat: 22.280378597, lng: 114.185054207 }, // E
      ],
    },
    spots: [
      {
        id: 'hki-test-library', category: PoiCategory.LANDMARK, lat: 22.279899674, lng: 114.189663219,
        nameKey: 'island.spot.library', clueKey: 'island.clue.library',
      },
      {
        id: 'hki-test-lee-garden', category: PoiCategory.LANDMARK, lat: 22.278185593, lng: 114.183947759,
        nameKey: 'island.spot.lee-garden', clueKey: 'island.clue.lee-garden',
      },
    ],
  },
  // 大坑
  {
    id: 'taihang', district: 'B', nameKey: 'island.area.taihang',
    ring: [
      [114.1907688, 22.2787707], [114.1908794, 22.2783889], [114.1911814, 22.2781094],
      [114.191594, 22.2780071], [114.1920067, 22.2781094], [114.1933555, 22.278904],
      [114.1936576, 22.2791835], [114.1937681, 22.2795652], [114.1936576, 22.279947],
      [114.1936003, 22.28], [114.193, 22.28], [114.193, 22.2803147],
      [114.1929429, 22.2803288], [114.1925303, 22.2802265], [114.1911814, 22.2794319],
      [114.1908794, 22.2791525], [114.1907688, 22.2787707],
    ],
    spots: [
      {
        id: 'hki-test-dragon', category: PoiCategory.LANDMARK, lat: 22.27877068, lng: 114.191594045,
        nameKey: 'island.spot.dragon', clueKey: 'island.clue.dragon',
      },
      {
        id: 'hki-test-lin-fa', category: PoiCategory.TEMPLE, lat: 22.279565248, lng: 114.192942876,
        nameKey: 'island.spot.lin-fa', clueKey: 'island.clue.lin-fa',
      },
    ],
  },
  // 跑馬地
  {
    id: 'hv', district: 'B', nameKey: 'island.area.hv',
    ring: [
      [114.1783676, 22.274256], [114.1785822, 22.2735149], [114.1791686, 22.2729724],
      [114.1815748, 22.27141], [114.1823758, 22.2712114], [114.1831768, 22.27141],
      [114.1837631, 22.2719525], [114.1839777, 22.2726936], [114.1837631, 22.2734347],
      [114.1831768, 22.2739773], [114.1807705, 22.2755396], [114.1799696, 22.2757382],
      [114.1791686, 22.2755396], [114.1785822, 22.2749971], [114.1783676, 22.274256],
    ],
    spots: [
      {
        id: 'hki-test-racing', category: PoiCategory.LANDMARK, lat: 22.274256, lng: 114.179969555,
        nameKey: 'island.spot.racing', clueKey: 'island.clue.racing',
      },
      {
        id: 'hki-test-recreation', category: PoiCategory.VIEW, lat: 22.272693634, lng: 114.182375801,
        nameKey: 'island.spot.recreation', clueKey: 'island.clue.recreation',
      },
    ],
  },
  // 太古
  {
    id: 'tk', district: 'C', nameKey: 'island.area.tk',
    ring: [
      [114.2117776, 22.2860911], [114.2119922, 22.28535], [114.2136317, 22.2837151],
      [114.2142181, 22.2831725], [114.215019, 22.2829739], [114.2168239, 22.2829374],
      [114.2176248, 22.283136], [114.2182112, 22.2836785], [114.2186094, 22.2847711],
      [114.218824, 22.2855122], [114.2186094, 22.2862533], [114.2172128, 22.2889899],
      [114.2166264, 22.2895325], [114.2158255, 22.289731], [114.2150245, 22.2895325],
      [114.2125786, 22.2873747], [114.2119922, 22.2868322], [114.2117776, 22.2860911],
    ],
    station: {
      id: 'tk-station', nameKey: 'island.station.tk', lat: 22.284654483, lng: 114.216484315,
      exits: [
        { lat: 22.285070202, lng: 114.215193854 }, // A1
        { lat: 22.284835336, lng: 114.215484897 }, // A2
        { lat: 22.285927761, lng: 114.216649636 }, // D1
        { lat: 22.285873539, lng: 114.216804879 }, // D2
        { lat: 22.285512211, lng: 114.217222032 }, // E1
        { lat: 22.285313609, lng: 114.216930867 }, // E2
        { lat: 22.285349746, lng: 114.216872655 }, // E3
        { lat: 22.28445616, lng: 114.215019022 }, // B
        { lat: 22.284419603, lng: 114.216823873 }, // C
      ],
    },
    spots: [
      {
        id: 'hki-test-quarry-park', category: PoiCategory.VIEW, lat: 22.288248833, lng: 114.215825469,
        nameKey: 'island.spot.quarry-park', clueKey: 'island.clue.quarry-park',
      },
      {
        id: 'hki-test-island-east', category: PoiCategory.LANDMARK, lat: 22.286091082, lng: 114.213379547,
        nameKey: 'island.spot.island-east', clueKey: 'island.clue.island-east',
      },
    ],
  },
  // 筲箕灣
  {
    id: 'skw', district: 'C', nameKey: 'island.area.skw',
    ring: [
      [114.2266315, 22.2795308], [114.2266409, 22.2786729], [114.2268555, 22.2779318],
      [114.2274419, 22.2773893], [114.2282429, 22.2771907], [114.2286698, 22.2772267],
      [114.2297372, 22.2773437], [114.2305382, 22.2775423], [114.2311245, 22.2780848],
      [114.2319109, 22.2793218], [114.2321256, 22.2800629], [114.2314376, 22.2826278],
      [114.2313298, 22.283], [114.2282575, 22.283], [114.2268461, 22.2802719],
      [114.2266315, 22.2795308],
    ],
    station: {
      id: 'skw-station', nameKey: 'island.station.skw', lat: 22.279232579, lng: 114.228951388,
      exits: [
        { lat: 22.278952679, lng: 114.228796034 }, // A1
        { lat: 22.278708892, lng: 114.228669802 }, // A2
        { lat: 22.278672905, lng: 114.22824285 }, // A3
        { lat: 22.279187193, lng: 114.229669407 }, // B1
        { lat: 22.279801213, lng: 114.229863702 }, // B2
        { lat: 22.279530818, lng: 114.228233461 }, // B3
        { lat: 22.280415312, lng: 114.229815418 }, // D1
        { lat: 22.2797383, lng: 114.228932169 }, // D2
        { lat: 22.278825946, lng: 114.229737194 }, // C
      ],
    },
    spots: [
      {
        id: 'hki-test-aldrich', category: PoiCategory.VIEW, lat: 22.282627811, lng: 114.229835658,
        nameKey: 'island.spot.aldrich', clueKey: 'island.clue.aldrich',
      },
      {
        id: 'hki-test-skw-temple', category: PoiCategory.TEMPLE, lat: 22.280062885, lng: 114.230523622,
        nameKey: 'island.spot.skw-temple', clueKey: 'island.clue.skw-temple',
      },
    ],
  },
  // 柴灣
  {
    id: 'cw', district: 'C', nameKey: 'island.area.cw',
    ring: [
      [114.2338831, 22.2642124], [114.2340978, 22.2634713], [114.2346841, 22.2629288],
      [114.2360131, 22.262549], [114.2368141, 22.2623504], [114.2376151, 22.262549],
      [114.2382014, 22.2630915], [114.2388327, 22.2646626], [114.2397558, 22.2677869],
      [114.2399704, 22.268528], [114.2397558, 22.2692691], [114.2391695, 22.2698116],
      [114.2383685, 22.2700102], [114.2375675, 22.2698116], [114.2369812, 22.2692691],
      [114.2340978, 22.2649535], [114.2338831, 22.2642124],
    ],
    station: {
      id: 'cw-station', nameKey: 'island.station.cw', lat: 22.264582052, lng: 114.237105495,
      exits: [
        { lat: 22.263832616, lng: 114.23681411 }, // A
        { lat: 22.264121607, lng: 114.236785127 }, // B
        { lat: 22.264943238, lng: 114.237212374 }, // C
        { lat: 22.265403715, lng: 114.237445425 }, // D
        { lat: 22.263895884, lng: 114.236668605 }, // E
      ],
    },
    spots: [
      {
        id: 'hki-test-law-uk', category: PoiCategory.LANDMARK, lat: 22.264212389, lng: 114.235485077,
        nameKey: 'island.spot.law-uk', clueKey: 'island.clue.law-uk',
      },
      {
        id: 'hki-test-chai-wan-park', category: PoiCategory.TRAIL, lat: 22.268527972, lng: 114.238368504,
        nameKey: 'island.spot.chai-wan-park', clueKey: 'island.clue.chai-wan-park',
      },
    ],
  },
  // 黃竹坑
  {
    id: 'wch', district: 'D', nameKey: 'island.area.wch',
    ring: [
      [114.1648536, 22.2474437], [114.1650487, 22.2467699], [114.1655818, 22.2462767],
      [114.1663099, 22.2460962], [114.1670381, 22.2462767], [114.1687454, 22.2467554],
      [114.1708117, 22.2483359], [114.1713447, 22.2488291], [114.1715398, 22.2495029],
      [114.1713447, 22.2501766], [114.1708117, 22.2506698], [114.1700835, 22.2508503],
      [114.1693554, 22.2506698], [114.1661153, 22.2489086], [114.1655818, 22.2486106],
      [114.1650487, 22.2481174], [114.1648536, 22.2474437],
    ],
    station: {
      id: 'wch-station', nameKey: 'island.station.wch', lat: 22.247976572, lng: 114.167988184,
      exits: [
        { lat: 22.248139108, lng: 114.167697142 }, // A1
        { lat: 22.248184276, lng: 114.167949367 }, // A2
        { lat: 22.247741709, lng: 114.166843478 }, // B
        { lat: 22.24792239, lng: 114.16801729 }, // C
      ],
    },
    spots: [
      {
        id: 'hki-test-cooked-food', category: PoiCategory.FOOD, lat: 22.247443663, lng: 114.166309944,
        nameKey: 'island.spot.cooked-food', clueKey: 'island.clue.cooked-food',
      },
      {
        id: 'hki-test-wch-ground', category: PoiCategory.VIEW, lat: 22.249502857, lng: 114.170083536,
        nameKey: 'island.spot.wch-ground', clueKey: 'island.clue.wch-ground',
      },
    ],
  },
  // 香港仔
  {
    id: 'ab', district: 'D', nameKey: 'island.area.ab',
    ring: [
      [114.1528822, 22.249366], [114.1530968, 22.2486249], [114.1536831, 22.2480824],
      [114.1544841, 22.2478838], [114.1556967, 22.2481729], [114.1564977, 22.2483715],
      [114.157084, 22.248914], [114.1572987, 22.2496551], [114.157084, 22.2503963],
      [114.1564977, 22.2509388], [114.1556967, 22.2511374], [114.1544841, 22.2508482],
      [114.1536831, 22.2506496], [114.1530968, 22.2501071], [114.1528822, 22.249366],
    ],
    spots: [
      {
        id: 'hki-test-ab-temple', category: PoiCategory.TEMPLE, lat: 22.249655145, lng: 114.155696715,
        nameKey: 'island.spot.ab-temple', clueKey: 'island.clue.ab-temple',
      },
      {
        id: 'hki-test-ab-market', category: PoiCategory.MARKET, lat: 22.249366001, lng: 114.154484116,
        nameKey: 'island.spot.ab-market', clueKey: 'island.clue.ab-market',
      },
    ],
  },
  // 赤柱
  {
    id: 'st', district: 'D', nameKey: 'island.area.st',
    ring: [
      [114.2081325, 22.2181271], [114.2083472, 22.2173859], [114.2087643, 22.217],
      [114.209, 22.217], [114.21, 22.218], [114.21, 22.219],
      [114.211, 22.219], [114.212, 22.218], [114.212, 22.217],
      [114.213, 22.217], [114.2131131, 22.2168869], [114.2138817, 22.2170775],
      [114.214468, 22.21762], [114.2146826, 22.2183611], [114.2144976, 22.219],
      [114.214, 22.219], [114.214, 22.2195353], [114.2138817, 22.2196448],
      [114.2130807, 22.2198434], [114.2097345, 22.2196093], [114.2089335, 22.2194107],
      [114.2083472, 22.2188682], [114.2081325, 22.2181271],
    ],
    spots: [
      {
        id: 'hki-test-murray', category: PoiCategory.LANDMARK, lat: 22.218127054, lng: 114.20973449,
        nameKey: 'island.spot.murray', clueKey: 'island.clue.murray',
      },
      {
        id: 'hki-test-old-police', category: PoiCategory.LANDMARK, lat: 22.218361141, lng: 114.2130807,
        nameKey: 'island.spot.old-police', clueKey: 'island.clue.old-police',
      },
    ],
  },
  // 石澳
  {
    id: 'so', district: 'D', nameKey: 'island.area.so',
    ring: [
      [114.2505237, 22.2305573], [114.2507384, 22.2298161], [114.2513247, 22.2292736],
      [114.2525013, 22.2286253], [114.254, 22.229], [114.255, 22.228],
      [114.256, 22.228], [114.256, 22.23], [114.254, 22.23],
      [114.254, 22.231], [114.252, 22.231], [114.252, 22.232],
      [114.252011, 22.232011], [114.2513247, 22.2318409], [114.2507384, 22.2312984],
      [114.2505237, 22.2305573],
    ],
    spots: [
      {
        id: 'hki-test-so-temple', category: PoiCategory.TEMPLE, lat: 22.230557255, lng: 114.252125683,
        nameKey: 'island.spot.so-temple', clueKey: 'island.clue.so-temple',
      },
      {
        id: 'hki-test-headland', category: PoiCategory.VIEW, lat: 22.228778738, lng: 114.25535331,
        nameKey: 'island.spot.headland', clueKey: 'island.clue.headland',
      },
    ],
  },
]

// 保留舊北角的目標 ID、住宅片綁定與測試半徑。新片區不推定住宅或車站。
export const islandPilot: Catalog = {
  areas: [...northPointPilot.areas, ...additions.map(({ id, district, ring, nameKey }): Area =>
    ({ id, district, ring, nameKey, kind: 'exploration' }))],
  stations: [...northPointPilot.stations, ...additions.flatMap(({ id, district, station }): Station[] =>
    station ? [{ ...station, kind: 'station', district, radiusM: 30, reveals: [id] }] : [])],
  attractions: [...northPointPilot.attractions, ...additions.flatMap(({ id, district, spots }) =>
    spots.map((spot): Attraction => ({
      ...spot, kind: 'attraction', district, areaId: id, radiusM: 30, hintRadiusM: 65,
    })))],
}

export const explorationAreas = islandPilot.areas.filter(area => area.kind === 'exploration')
