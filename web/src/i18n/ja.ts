import type { Messages } from './zh-Hant'

/**
 * 日本語文案（テスト版）。
 *
 * 自建 POI は日本語名を持たないため、繁体字 + 英語にフォールバックする
 * （フォールバック規則は i18n/index.ts の resolvePoiName を参照）。
 */
export const ja: Messages = {
  'app.title': '香港万遊指南',
  'app.tagline': '香港を、少しずつ灯していく地図に。',
  'app.beta': 'Beta',

  'progress.title': '探索度',
  'progress.caption': 'あなたの香港',
  'progress.footnote': '探索度はランドマークから付与され、地区のしきい値に達すると地図が解錠されます',
  'progress.empty': '地点リストを読み込んでいません',
  'progress.hide': '探索度を隠す',
  'progress.show': '探索度 {percent}',
  'progress.expandHint': '探索度 {percent}（タップで展開）',
  'unlock.dialogLabel': '新しいランドマークを発見',
  'unlock.discovered': '新しいランドマークを発見',
  'unlock.grant': '探索度 +{amount}',
  'unlock.districts': '解錠可能：{names}',
  'unlock.confirm': '解錠',
  'unlock.alreadyUnlocked': '解錠済み',
  'unlock.manualUnlock': '手動で解錠',
  'unlock.districtUnlocked': '{name} を解錠しました！',
  'progress.landmarks': 'ランドマーク',
  'progress.explore': '探索度',
  'progress.hideHint': '探索度パネルを隠す',

  'search.placeholder': '地点・カテゴリ・地区を検索',
  'search.label': '地点を検索',
  'search.clear': '検索をクリア',
  'search.noResult': '「{query}」は見つかりません',
  'search.panelLabel': '地点検索',

  'checkin.title': 'チェックイン',
  'checkin.undo': 'チェックインを取り消す',
  'checkin.arrived': '到着しましたか？',
  'checkin.skip': 'スキップ',
  'checkin.weakAccuracy': '位置精度が弱いため、「手動」として記録されます。',
  'checkin.dialogLabel': '到着確認',
  'checkin.firstTip': 'あなたの香港が始まりました',

  'location.enable': '位置情報を有効化',
  'location.tracking': '測位中',
  'location.hint':
    '有効にすると、到着時にチェックインを促します。位置情報は有効な間だけ動作します。',
  'location.denied': '位置情報の権限が拒否されました',
  'location.unavailable': 'このブラウザは位置情報をサポートしていません',
  'location.noSignal': '位置情報を取得できません',
  'location.timeout': '測位がタイムアウトしました',

  'view.to3d': '3D に切り替え',
  'view.to2d': '2D に切り替え',
  'view.3d': '3D',
  'view.2d': '2D',

  'map.layers': 'ラベル',
  'map.layersMinimal': 'ラベル：主要のみ',
  'map.layersAll': 'ラベル：すべて',
  'map.layersNone': 'ラベル：非表示',
  'map.language': '言語',

  'settings.title': '設定',
  'settings.open': '設定',
  'settings.close': '閉じる',
  'settings.storage': 'データ保存',
  'settings.storageWarn':
    'データはこの端末のこのブラウザにのみ保存され、サーバーには送信されません。\nブラウザデータの消去、端末の変更、プライベートモード的使用ではチェックイン記録が失われます。\n定期的にバックアップを書き出してください。',
  'settings.checkInCount': 'チェックイン記録',
  'settings.checkInCountUnit': '{count} 件',
  'settings.dataset': '地点リスト',
  'settings.custom': 'カスタム',

  'settings.backup': 'バックアップ',
  'settings.export': 'バックアップを書き出す',
  'settings.import': 'バックアップを読み込む',
  'settings.importHint':
    '読み込みは既存記録と統合され、上書きしません。同一地点は最も古い初回チェックインを保持します。',
  'settings.chooseFile': 'バックアップファイルを選択',
  'settings.resetDataset': '内蔵の地点リストに戻す',
  'settings.exportFailed': '書き出しに失敗しました',

  'settings.checkin': 'チェックイン',
  'settings.accuracy': '位置精度のしきい値（m）',
  'settings.accuracyHint':
    'この精度を超えると手動チェックインのみ可能になります。150 を推奨（範囲 {min}–{max}）。',
  'settings.save': '保存',
  'settings.manualOnly': '手動チェックインのみ',
  'settings.manualOnlyHint': '自動到着検知を無効にする',
  'settings.notANumber': '数値を入力してください',
  'settings.cannotReadFile': 'ファイルを読み取れません',
  'settings.accuracySaved': '保存しました：{value} m',
  'settings.accuracyClamped': '{value} m に調整しました（範囲 {min}–{max}）',

  'settings.clear': 'データ消去',
  'settings.clearCheckIns': 'チェックイン記録をすべて消去',
  'settings.clearConfirm': '{count} 件のチェックイン記録をすべて消去しますか？この操作は取り消せません。',
  'settings.clearCancel': 'キャンセル',
  'settings.clearConfirmBtn': '消去する',
  'settings.cleared': 'チェックイン記録を消去しました',

  'settings.imported': '{count} 件のチェックイン記録を読み込みました',
  'settings.importedAdded': '{count} 地点を追加',
  'settings.importedDataset': 'カスタム地点リストを適用しました',
  'settings.importBadJson': 'ファイルが有効な JSON ではありません',
  'settings.importBadRoot': 'ファイル形式が不正です（ルートはオブジェクトである必要があります）',
  'settings.importNoVersion': 'formatVersion フィールドがありません',
  'settings.importNewerVersion':
    'バックアップのバージョン（v{version}）が対応版（v{supported}）より新しいです。アプリを更新してください。',
  'settings.importNoCheckIns': 'checkIns フィールドがないか、形式が不正です',

  'settings.mapDisplay': '地図表示',
  'settings.show3d': '3D 建物',
  'settings.showDining': '飲食ラベル',
  'settings.showShopping': '買い物ラベル',
  'settings.hideVillage': '村屋を非表示',
  'settings.hideVillageHint': '名称のない3階以下の独立した建物を非表示にし、名称のある建物は残す',
  'settings.showAllBuildings': 'すべての建物を表示',
  'settings.showDistricts': '18区を色分け',
  'settings.showDistrictsHint': '各区を固有色で塗り、境界線を描く',
  'settings.dimOutside': '香港以外を淡くする',
  'settings.dimOutsideHint': '香港管轄域の外側を淡くし、香港に焦点を当てる',

  'settings.theme': 'テーマ',
  'settings.themeAuto': '自動（時刻による）',
  'settings.themeLight': 'ライト',
  'settings.themeDark': 'ダーク',
  'settings.dayStart': '昼の開始',
  'settings.nightStart': '夜の開始',
  'settings.hourUnit': '{hour}:00',

  'settings.language': '言語',
  'settings.langZhHant': '繁體中文',
  'settings.langZhHans': '简体中文',
  'settings.langEn': 'English',
  'settings.langJa': '日本語',

  'settings.about': 'このアプリについて',
  'settings.aboutLine': '香港万遊指南 Beta · 香港を、少しずつ灯していく地図に。',
  'settings.creditOsm': '地図データ © OpenStreetMap 貢献者（ODbL）',
  'settings.creditLands': '建物データ：香港特別行政区政府 地政総署',
  'settings.creditTerrain': '地形：Nextzen Elevation Tiles',
  'settings.creditBasemap': 'ベースマップ：OpenFreeMap',
  'settings.disclaimer':
    '本アプリは MG Aide とは無関係であり、そのコード・素材・データは使用していません。',

  'category.landmark': 'ランドマーク',
  'category.temple': '寺院',
  'category.market': '市場',
  'category.food': '飲食店',
  'category.view': '展望',
  'category.trail': '登山道',

  'common.close': '閉じる',
  'common.error': 'エラー',
  'common.datasetLoadFailed': '地点リストを読み込めません',
  'common.rootNotFound': '#root コンテナが見つかりません',
}
