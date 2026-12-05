const fs = require('fs')
const { execFileSync } = require('child_process')

const tiles = JSON.parse(fs.readFileSync('P:/Tools/hk-names/hk-tiles.json', 'utf8'))
let ok = 0
let fail = 0

for (const t of tiles) {
  const out = `t14-${t.x}-${t.y}.pbf`
  const url = `https://tiles.openfreemap.org/planet/20261122_124456_pt/14/${t.x}/${t.y}.pbf`
  try {
    execFileSync('curl', ['-s', '--max-time', '90', url, '-o', `P:/Tools/hk-names/${out}`], {
      stdio: 'ignore',
    })
    const size = fs.statSync(`P:/Tools/hk-names/${out}`).size
    if (size > 1000) {
      ok++
      console.log(`  ${t.name.padEnd(6)} ${t.x}/${t.y} ${(size / 1024).toFixed(0)}KB`)
    } else {
      fail++
      fs.unlinkSync(`P:/Tools/hk-names/${out}`)
      console.log(`  ${t.name.padEnd(6)} ${t.x}/${t.y} 空瓦片`)
    }
  } catch (e) {
    fail++
    console.log(`  ${t.name.padEnd(6)} ${t.x}/${t.y} 失敗`)
  }
}
console.log(`\n成功 ${ok} / 失敗或空 ${fail}`)
