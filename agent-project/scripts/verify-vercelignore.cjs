/**
 * 驗證 .vercelignore 的排除規則。
 *
 * 目的：確認部署時需要的檔案**不會被排除**，
 * 而 90 MB 的非部署內容**確實被排除**。
 *
 * 依 Vercel 行為：.vercelignore 語法同 .gitignore。
 */
const fs = require('fs')
const path = require('path')

const root = path.join(__dirname, '..', '..')
const ignorePath = path.join(root, '.vercelignore')

const rules = fs
  .readFileSync(ignorePath, 'utf8')
  .split('\n')
  .map((l) => l.trim())
  .filter((l) => l.length > 0 && !l.startsWith('#'))

/**
 * 將 gitignore 樣式的規則編譯成 matcher。
 */
function compile(pattern) {
  // 去掉開頭的 /（表示相對於根目錄）
  let p = pattern.replace(/^\//, '')
  const dirOnly = p.endsWith('/')
  p = p.replace(/\/$/, '')

  // 處理 ** 與 *
  const source = p
    .split('**')
    .map((part) =>
      part
        .split('*')
        .map((seg) => seg.replace(/[.+?^${}()|[\]\\]/g, '\\$&'))
        .join('[^/]*'),
    )
    .join('.*')

  const re = new RegExp(`^${source}(/.*)?$`)
  return { re, dirOnly, pattern }
}

const compiled = rules.map(compile)

/**
 * 判斷路徑是否被排除。
 */
function isIgnored(relPath) {
  for (const { re, dirOnly } of compiled) {
    if (re.test(relPath)) {
      if (!dirOnly) return true
      // 目錄規則：命中目錄本身或其下內容
      return true
    }
  }
  return false
}

/** 部署必需（絕對不能被排除）。 */
const REQUIRED = [
  'vercel.json',
  'web/package.json',
  'web/package-lock.json',
  'web/index.html',
  'web/vite.config.ts',
  'web/tsconfig.json',
  'web/tsconfig.app.json',
  'web/tsconfig.node.json',
  'web/src/main.tsx',
  'web/src/App.tsx',
  'web/src/i18n/index.ts',
  'web/src/design/tokens.ts',
  'web/public/data/landmarks.json',
  'web/public/data/district-info.json',
  'web/public/data/hk-districts.json',
  'web/public/data/hk-jurisdiction.json',
  'web/public/data/official-name-index.json',
  'web/public/poi/hk_v1.json',
  'web/public/favicon.svg',
]

/** 非部署內容（應該被排除）。 */
const SHOULD_EXCLUDE = [
  'decompiled/AndroidManifest.xml',
  'agent-project/STATUS.md',
  'docs/項目匯報.md',
  'MG_Aide_8.6.001.apk',
  'hNqaaElq_MG Aide_8.6.001.apk.1(1).1',
  'desktop.ini',
  'web/dist/index.html',
  'web/node_modules/react/index.js',
  '.env.local',
  '.playwright-mcp/page-1.yml',
]

let failed = 0

console.log('=== 部署必需檔案（必須上傳）===')
for (const f of REQUIRED) {
  const ignored = isIgnored(f)
  if (ignored) {
    console.log(`  ❌ 被排除：${f}`)
    failed++
  } else {
    console.log(`  ✅ ${f}`)
  }
}

console.log('\n=== 非部署內容（應排除）===')
for (const f of SHOULD_EXCLUDE) {
  const ignored = isIgnored(f)
  if (ignored) {
    console.log(`  ✅ 已排除：${f}`)
  } else {
    console.log(`  ❌ 未排除：${f}`)
    failed++
  }
}

console.log(
  failed === 0
    ? '\n✅ 全部通過 —— .vercelignore 不會影響部署'
    : `\n❌ ${failed} 項有問題`,
)
process.exit(failed === 0 ? 0 : 1)
