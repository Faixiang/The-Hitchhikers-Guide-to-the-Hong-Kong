# 街坊建築 · 港島地標測試來源

2026-12-18 蒐集，2026-12-19 核對。此清單為測試點位，不是官方認證的旅遊景點或通行指引。

- 選點參考公開 YouTube 搜尋結果的影片標題、頻道與摘要，另查建築或機構網頁核對背景。未逐部播放影片，不以影片作座標依據。不複製影片、相片或原文；連結由使用者自行開啟。
- 地政總署 [GeoInfo Map](https://www.map.gov.hk/gs/api/v1.0.0/locationSearch?q=赤柱郵政局) 按地名／地址搜尋，以下列 HK1980 東距與北距經[官方轉換](https://www.geodetic.gov.hk/transform/v2/?inSys=hkgrid&outSys=wgsgeog&e=840021&n=808838)取得 WGS84，逐筆比對專案十八區邊界。程式資料見 `web/src/core/data/communityBuildings.ts`，文案見 `web/src/i18n/`。
- 各點只作指南地標，可獨立隱藏、恢復及批量解鎖，不設定位到訪或景點授分。片內篩選依測試多邊形，不因同區而納入。未實地核對位置、開放狀況、無障礙或攝影限制。

| 區 | 地標 | 查詢位置 | HK1980 E / N | 片區命中 | 背景 | 公開分享 |
|---|---|---|---|---|---|---|
| 中西區 | 元創方 PMQ | 元創方 | 833689 / 816055 | — | [發展局文物保育專員辦事處](https://www.heritage.gov.hk/tc/about-us/revitalisation-scheme/pmq/index.html) | [Miko](https://www.youtube.com/watch?v=H7jzGnQD9Z0) |
| 中西區 | 藝穗會（舊牛奶公司倉庫） | 藝穗會 | 834103 / 815718 | 中環 | [維基百科](https://zh.wikipedia.org/wiki/藝穗會) | [Rechang Hsu](https://www.youtube.com/watch?v=pHjUHmWXoc8) |
| 中西區 | 香港新聞博覽館（舊街市） | 香港新聞博覽館 | 833593 / 816057 | 上環 | [發展局文物保育專員辦事處](https://www.heritage.gov.hk/tc/about-us/revitalisation-scheme/hong-kong-news-expo/index.html) | [陶夢生活](https://www.youtube.com/watch?v=8zcsHWiqvHA) |
| 灣仔區 | 和昌大押 | 莊士敦道62號 | 835703 / 815273 | 灣仔 | [維基百科](https://zh.wikipedia.org/wiki/和昌大押) | [Kit Yiu](https://www.youtube.com/watch?v=0jyp6jmK_tA) |
| 灣仔區 | 虎豹別墅 | 虎豹別墅 | 838162 / 815178 | — | [發展局文物保育專員辦事處](https://www.heritage.gov.hk/tc/revitalisation-scheme/batch-iii-of-revitalisation-scheme/virtual-tour-on-batch-iii-historic-buildings/haw-par-mansion/index.html) | [YC CHAN](https://www.youtube.com/watch?v=KrXb6GTOBJk) |
| 灣仔區 | 茂蘿街7號 M7 | 茂蘿街７號 | 836242 / 815379 | — | [M7 官方網站](https://mallory.ura-vb.org.hk/) | [黑面媽 x 波包日記](https://www.youtube.com/watch?v=jSe3zxcC2Co) |
| 東區 | 油街實現（前遊艇會會所） | 油街實現 | 837922 / 816656 | — | [藝術推廣辦事處](https://www.apo.hk/tc/web/apo/oi.html) | [香港景點 EC](https://www.youtube.com/watch?v=-UuvbVf28_s) |
| 東區 | 林邊紅屋（林邊生物多樣性自然教育中心） | 林邊生物多樣性自然教育中心 | 839832 / 815805 | — | [民政事務總署](https://www.gohk.gov.hk/tc/spots/spot_detail.php?spot=Woodside+Biodiversity+Education+Centre) | [CoolYee日常](https://www.youtube.com/watch?v=KHTTjDDWiNU) |
| 東區 | 西灣河太安樓 | 太安樓 | 840893 / 815975 | — | [維基百科](https://zh.wikipedia.org/wiki/太安樓) | [KC-walk](https://www.youtube.com/watch?v=LxW_s_Yw3ac) |
| 南區 | 伯大尼修院 | 伯大尼修院 | 831987.8827 / 813704.1351 | — | [古物古蹟辦事處](https://www.amo.gov.hk/tc/historic-buildings/monuments/hong-kong-island/monuments_103/index.html) | [Happy Ha 開心情報台](https://www.youtube.com/watch?v=NGg5oT-TELI) |
| 南區 | 薄鳧林牧場（舊牛奶公司宿舍） | 薄鳧林牧場 | 831979 / 813548 | — | [薄鳧林牧場](https://www.pokfulamfarm.org.hk/) | [南區生活 Southern Life](https://www.youtube.com/watch?v=Po-zhRARdPQ) |
| 南區 | 赤柱郵政局 | 赤柱郵政局 | 840021 / 808838 | 赤柱 | [香港郵政](https://www.hongkongpost.hk/tc/about_us/corp_info/history/spo/index.html) | [沈大師遊山玩水](https://www.youtube.com/watch?v=UFWfpEkQHl8) |

## 校對備註

- 和昌大押：採用已核對的莊士敦道 60–66 號範圍內的 62 號地址定位，並非公眾入口。西灣河太安樓採用東區結果，排除中西區同名大廈，僅介紹臨街商舖及公共位置所見外觀。
- 虎豹別墅不等同已拆卸的萬金油花園；伯大尼修院屬校舍。實際開放、預約及導賞依營運機構公布。
- 暫緩北角皇都戲院：[港文化18區](https://had18.huluhk.org/article-detail.php?id=87)及[社群分享](https://www.youtube.com/watch?v=boY-dvez8U4)有背景資料，但本輪未能以政府地址搜尋確認相符的定位點，不以附近樓宇或店舖替代。
