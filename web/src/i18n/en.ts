import type { Messages } from './zh-Hant'

/** English messages. */
export const en: Messages = {
  'app.title': 'Hong Kong Wanyou Guide',
  'app.tagline': 'Turn Hong Kong into a map you can light up, one place at a time.',
  'app.beta': 'Beta',

  'progress.title': 'Exploration',
  'progress.caption': 'Your Hong Kong',
  'progress.footnote': 'Exploration = places checked in ÷ places listed',
  'progress.empty': 'Place list not loaded yet',
  'progress.hide': 'Hide exploration',
  'progress.show': 'Exploration {percent}',
  'progress.expandHint': 'Exploration {percent} (tap to expand)',
  'progress.hideHint': 'Hide exploration panel',

  'search.placeholder': 'Search places, categories or districts',
  'search.label': 'Search places',
  'search.clear': 'Clear search',
  'search.noResult': 'No results for "{query}"',
  'search.panelLabel': 'Place search',

  'checkin.title': 'Check in',
  'checkin.undo': 'Undo check-in',
  'checkin.arrived': 'Arrived?',
  'checkin.skip': 'Skip',
  'checkin.weakAccuracy': 'Weak location signal. This check-in will be recorded as "manual".',
  'checkin.dialogLabel': 'Arrival confirmation',
  'checkin.firstTip': 'Your Hong Kong begins',

  'location.enable': 'Enable location',
  'location.tracking': 'Locating',
  'location.hint':
    'When enabled, the app prompts you to check in on arrival. Location runs only while enabled.',
  'location.denied': 'Location permission denied',
  'location.unavailable': 'This browser does not support geolocation',
  'location.noSignal': 'Cannot obtain a location signal',
  'location.timeout': 'Location timed out',

  'view.to3d': 'Switch to 3D',
  'view.to2d': 'Switch to 2D',
  'view.3d': '3D',
  'view.2d': '2D',

  'map.layers': 'Labels',
  'map.layersMinimal': 'Labels: essential',
  'map.layersAll': 'Labels: all',
  'map.layersNone': 'Labels: hidden',
  'map.language': 'Language',

  'settings.title': 'Settings',
  'settings.open': 'Settings',
  'settings.close': 'Close',
  'settings.storage': 'Data storage',
  'settings.storageWarn':
    'Data is stored only in this browser on this device and is never uploaded to any server.\nClearing browser data, switching devices or using private mode will lose your check-ins.\nExport a backup regularly.',
  'settings.checkInCount': 'Check-ins',
  'settings.checkInCountUnit': '{count}',
  'settings.dataset': 'Place list',
  'settings.custom': 'Custom',

  'settings.backup': 'Backup',
  'settings.export': 'Export backup',
  'settings.import': 'Import backup',
  'settings.importHint':
    'Importing merges with existing records rather than overwriting; the earliest first check-in is kept for each place.',
  'settings.chooseFile': 'Choose backup file',
  'settings.resetDataset': 'Restore built-in place list',
  'settings.exportFailed': 'Export failed',

  'settings.checkin': 'Check-in',
  'settings.accuracy': 'Location accuracy threshold (m)',
  'settings.accuracyHint':
    'Above this accuracy only manual check-in is allowed. 150 recommended (range {min}–{max}).',
  'settings.save': 'Save',
  'settings.manualOnly': 'Manual check-in only',
  'settings.manualOnlyHint': 'Turn off automatic arrival detection',
  'settings.notANumber': 'Please enter a number',
  'settings.cannotReadFile': 'Cannot read the file',
  'settings.accuracySaved': 'Saved: {value} m',
  'settings.accuracyClamped': 'Adjusted to {value} m (range {min}–{max})',

  'settings.clear': 'Clear data',
  'settings.clearCheckIns': 'Clear all check-ins',
  'settings.clearConfirm': 'Clear all {count} check-ins? This cannot be undone.',
  'settings.clearCancel': 'Cancel',
  'settings.clearConfirmBtn': 'Clear',
  'settings.cleared': 'Check-ins cleared',

  'settings.imported': 'Imported {count} check-ins',
  'settings.importedAdded': '{count} new places',
  'settings.importedDataset': 'Custom place list applied',
  'settings.importBadJson': 'The file is not valid JSON',
  'settings.importBadRoot': 'Malformed file (root must be an object)',
  'settings.importNoVersion': 'Missing formatVersion field',
  'settings.importNewerVersion':
    'Backup version (v{version}) is newer than supported (v{supported}). Please update the app.',
  'settings.importNoCheckIns': 'Missing or malformed checkIns field',

  'settings.mapDisplay': 'Map display',
  'settings.show3d': '3D buildings',
  'settings.showDining': 'Dining labels',
  'settings.showShopping': 'Shopping labels',
  'settings.hideVillage': 'Hide village houses',
  'settings.hideVillageHint': 'Hide unnamed detached houses of 3 storeys or fewer; named buildings are kept',
  'settings.showAllBuildings': 'Show all buildings',
  'settings.showDistricts': 'Colour the 18 districts',
  'settings.showDistrictsHint': 'Fill each district with its own colour and draw the boundary lines',
  'settings.dimOutside': 'Dim outside Hong Kong',
  'settings.dimOutsideHint': 'Dim areas beyond the Hong Kong jurisdiction to keep focus on the city',

  'settings.theme': 'Theme',
  'settings.themeAuto': 'Auto (by time)',
  'settings.themeLight': 'Light',
  'settings.themeDark': 'Dark',
  'settings.dayStart': 'Day starts',
  'settings.nightStart': 'Night starts',
  'settings.hourUnit': '{hour}:00',

  'settings.language': 'Language',
  'settings.langZhHant': '繁體中文',
  'settings.langZhHans': '简体中文',
  'settings.langEn': 'English',
  'settings.langJa': '日本語',

  'settings.about': 'About',
  'settings.aboutLine':
    'Hong Kong Wanyou Guide Beta · Turn Hong Kong into a map you can light up, one place at a time.',
  'settings.creditOsm': 'Map data © OpenStreetMap contributors (ODbL)',
  'settings.creditLands': 'Building data: Lands Department, HKSAR Government',
  'settings.creditTerrain': 'Terrain: Nextzen Elevation Tiles',
  'settings.creditBasemap': 'Basemap: OpenFreeMap',
  'settings.disclaimer':
    'This app is not affiliated with MG Aide; none of its code, assets or data are used.',

  'category.landmark': 'Landmark',
  'category.temple': 'Temple',
  'category.market': 'Market',
  'category.food': 'Food',
  'category.view': 'Viewpoint',
  'category.trail': 'Trail',

  'common.close': 'Close',
  'common.error': 'Error',
  'common.datasetLoadFailed': 'Cannot load the place list',
  'common.rootNotFound': '#root container not found',
}
