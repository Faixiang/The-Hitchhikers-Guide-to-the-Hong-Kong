/**
 * 繁體中文文案 —— i18n 基準檔。
 *
 * 其他語言檔的鍵集合必須與此一致（i18n.test.ts 會驗證）。
 * 缺鍵時 t() 回退到此檔，絕不顯示 key 本身。
 */

export const zhHant = {
  // 應用與品牌
  'app.title': '香港萬遊指南',
  'app.tagline': '把香港變成一張可以一點點點亮的地圖。',
  'app.beta': 'Beta',

  // 探索度面板
  'progress.title': '探索度',
  'progress.caption': '你的香港',
  'progress.footnote': '探索度由地標授予；累積到門檻即可解鎖該區地圖',
  'progress.empty': '尚未載入地點清單',
  'progress.hide': '隱藏探索度',
  'progress.show': '探索度 {percent}',
  'progress.expandHint': '探索度 {percent}（點擊展開）',
  'unlock.dialogLabel': '發現新地標',
  'unlock.discovered': '發現新地標',
  'unlock.grant': '探索度 +{amount}',
  'unlock.districts': '可解鎖：{names}',
  'unlock.confirm': '解鎖',
  'unlock.alreadyUnlocked': '已解鎖',
  'unlock.manualUnlock': '手動解鎖',
  'district.overview': '十八區',
  'district.overviewSummary': '已解鎖 {unlocked} / {total} 區',
  'district.progress': '解鎖進度',
  'district.unlocked': '已解鎖',
  'district.landmarks': '區內地標',
  'district.hidden': '未探索',
  'district.empty': '此區尚未收錄地標',
  'district.tags': '特色',
  'district.back': '回到十八區',
  'landscape.title': '景觀分類',
  'landscape.urban': '城市肌理：天際線、唐樓、墟市、廟宇與海旁地標',
  'landscape.nature': '山海田園：山、海灘、草原、溪谷、島嶼與郊野村落',
  'landscape.count': '已探索 {unlocked} / {total}',
  'unlock.districtUnlocked': '已解鎖 {name}！',
  'unlock.locationGranted': '已到達{name}，探索度 +{amount}',
  'progress.landmarks': '地標',
  'progress.explore': '探索度',
  'progress.hideHint': '隱藏探索度面板',

  // 搜尋
  'search.placeholder': '搜尋地點、分類或區域',
  'search.label': '搜尋地點',
  'search.clear': '清除搜尋',
  'search.noResult': '找不到「{query}」',
  'search.panelLabel': '地點檢索',

  // 打卡
  'checkin.title': '打卡',
  'checkin.undo': '取消打卡',
  'checkin.arrived': '到達了？',
  'checkin.skip': '略過',
  'checkin.weakAccuracy': '定位較弱，打卡將記為「手動」。',
  'checkin.dialogLabel': '到達確認',
  'checkin.firstTip': '你的香港開始了',

  // 定位
  'location.enable': '開啟定位',
  'location.tracking': '定位中',
  'location.hint': '開啟後，系統會在你到達地點時提示打卡。定位只在你開啟時運作。',
  'location.denied': '定位權限已被拒絕',
  'location.unavailable': '此瀏覽器不支援定位',
  'location.noSignal': '無法取得定位訊號',
  'location.timeout': '定位逾時',

  // 3D 視角
  'view.to3d': '切換到 3D',
  'view.to2d': '切換回 2D',
  'view.3d': '3D',
  'view.2d': '2D',

  // 地圖顯示（快速開關）
  'map.layers': '標註',
  'map.recenter': '回到香港',
  'map.layersMinimal': '標註：精簡',
  'map.layersAll': '標註：全部',
  'map.layersNone': '標註：隱藏',
  'map.language': '語言',

  // 設定面板
  'settings.title': '設定',
  'settings.open': '設定',
  'settings.close': '關閉',
  'settings.storage': '資料儲存',
  'settings.storageWarn':
    '資料只儲存在此裝置的瀏覽器中，不會上傳到任何伺服器。\n清除瀏覽器資料、更換裝置或使用無痕模式，都會遺失打卡記錄。\n建議定期匯出備份。',
  'settings.checkInCount': '打卡記錄',
  'settings.checkInCountUnit': '{count} 筆',
  'settings.dataset': '地點清單',
  'settings.custom': '自訂',

  'settings.backup': '備份',
  'settings.export': '匯出備份',
  'settings.import': '匯入備份',
  'settings.importHint': '匯入會與現有記錄合併，不會覆蓋；同一地點保留較早的首次打卡時間。',
  'settings.chooseFile': '選擇備份檔',
  'settings.resetDataset': '還原為內建地點清單',
  'settings.exportFailed': '匯出失敗',

  'settings.checkin': '打卡',
  'settings.accuracy': '定位精度門限（公尺）',
  'settings.accuracyHint': '超過此精度只允許手動打卡。建議 150（允許範圍 {min}–{max}）。',
  'settings.save': '儲存',
  'settings.manualOnly': '僅手動打卡',
  'settings.manualOnlyHint': '關閉自動到達偵測',
  'settings.notANumber': '請輸入數字',
  'settings.cannotReadFile': '無法讀取檔案',
  'settings.accuracySaved': '已儲存：{value} 公尺',
  'settings.accuracyClamped': '已調整為 {value} 公尺（允許範圍 {min}–{max}）',

  'settings.clear': '清除資料',
  'settings.clearCheckIns': '清空打卡記錄',
  'settings.clearConfirm': '確定要清空全部 {count} 筆打卡記錄？此操作無法復原。',
  'settings.clearCancel': '取消',
  'settings.clearConfirmBtn': '確定清空',
  'settings.cleared': '已清空打卡記錄',

  'settings.imported': '已匯入 {count} 筆打卡記錄',
  'settings.importedAdded': '新增 {count} 個地點',
  'settings.importedDataset': '已套用自訂地點清單',
  'settings.importBadJson': '檔案不是合法的 JSON',
  'settings.importBadRoot': '檔案格式不符（根節點應為物件）',
  'settings.importNoVersion': '缺少 formatVersion 欄位',
  'settings.importNewerVersion': '備份檔版本（v{version}）比目前支援的（v{supported}）新，請更新應用',
  'settings.importNoCheckIns': '缺少 checkIns 欄位或格式不符',

  'settings.mapDisplay': '地圖顯示',
  'settings.show3d': '3D 建築',
  'settings.showDining': '餐飲標註',
  'settings.showShopping': '購物標註',
  'settings.hideVillage': '隱藏村屋',
  'settings.hideVillageHint': '隱藏無名且三層以下的獨立房屋，保留具名建築',
  'settings.showAllBuildings': '顯示所有建築',
  'settings.showDistricts': '十八區上色',
  'settings.showDistrictsHint': '按區域以不同顏色填色並描邊界線',
  'settings.dimOutside': '淡化香港以外',
  'settings.dimOutsideHint': '將香港管轄範圍以外的地區淡化，聚焦香港',
  'settings.showTerrain': '地形',
  'settings.showTerrainHint': '3D 視角的山巒起伏。關閉可減少網路請求，首屏更快',
  'settings.showCompass': '指南針',
  'settings.showCompassHint': '在使用者位置旁顯示當前方位（不旋轉地圖）',
  'lang.choose': '選擇語言',
  'lang.englishLabels': '英文標註',
  'lang.englishLabelsHint': '在地名旁加上英文名',
  'loader.brand': '香港萬遊指南',

  'settings.theme': '主題',
  'settings.themeAuto': '自動（依時間）',
  'settings.themeLight': '明亮',
  'settings.themeDark': '深色',
  'settings.dayStart': '日間開始',
  'settings.nightStart': '夜間開始',
  'settings.hourUnit': '{hour}:00',

  'settings.language': '語言',
  'settings.langZhHant': '繁體中文',
  'settings.langZhHans': '简体中文',
  'settings.langEn': 'English',
  'settings.langJa': '日本語',

  'settings.about': '關於',
  'settings.aboutLine': '香港萬遊指南 Beta · 把香港變成一張可以一點點點亮的地圖。',
  'settings.creditOsm': '地圖資料 © OpenStreetMap 貢獻者（ODbL）',
  'settings.creditLands': '建築資料來源：香港特區政府地政總署',
  'settings.creditTerrain': '地形：Nextzen Elevation Tiles',
  'settings.creditBasemap': '底圖：OpenFreeMap',
  'settings.disclaimer': '本應用與 MG Aide 無任何關聯；未使用其程式碼、素材或資料。',

  // 分類
  'category.landmark': '地標',
  'category.temple': '廟宇',
  'category.market': '街市',
  'category.food': '食肆',
  'category.view': '觀景',
  'category.trail': '山徑',

  // 通用
  'common.close': '關閉',
  'common.error': '錯誤',
  'common.datasetLoadFailed': '無法載入地點清單',
  'common.rootNotFound': '未找到 #root 容器',
} as const

/** 基準語言的鍵型別（其他語言檔必須符合）。 */
export type MessageKey = keyof typeof zhHant

/** 翻譯字典型別。 */
export type Messages = Record<MessageKey, string>
