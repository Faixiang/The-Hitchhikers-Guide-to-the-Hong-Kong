# Web 开发套件 · 需求契约

> Web 版的工具链契约。Android 时代的套件契约已随工程删除（git `8c1f77b` 可回溯）。

## 1. 已验证可用的当前布局

| 组件 | 路径 / 版本 | 状态 |
|---|---|---|
| Node | `P:\Program Files\nodejs` · v24.18.0 | ✅ |
| npm | 11.16.0（走 `registry.npmmirror.com`） | ✅ |
| pnpm | 12.15.0 | ✅ 可用 |
| Git | 2.56.1（`P:\Program Files\Git\cmd`） | ✅ 不在默认 PATH，需显式加 |
| 构建工具 | Vite 5.4.21 | ✅ 已装于 `web/node_modules` |
| 测试 | Vitest 2.x | ✅ |
| 地图库 | MapLibre GL JS 5 | ✅ 已装 |
| esbuild 原生二进制 | `node_modules/@esbuild/win32-x64` | ✅ 已验证可用 |

## 2. 驱动命令前必须设 PATH

```bash
export PATH="C:\Windows\system32;C:\Windows;P:\Program Files\nodejs;P:\npm-global:$PATH"
```

否则会话内 `node` 可能来自别处注入的版本。

## 3. 常用命令

```powershell
cd U:\香港萬游指南-Beta\web

npm run dev        # 本地开发服务器
npm run typecheck  # 类型检查
npm run test       # 单元测试
npm run build      # 生产构建
npm run verify     # typecheck + test + build（改动后必跑）
```

## 4. 版本约束

| 组件 | 版本 | 原因 |
|---|---|---|
| Node | **24.x** | Vite 5 与 Vitest 2 均已验证 |
| TypeScript | **5.6.x** | `tsconfig` 已按 5.6 写死 strict 选项 |
| React | **18.3.x** | 不升 19，避免破坏类型与生态兼容 |
| Vite | **5.4.x** | 已验证 esbuild 0.21.5 二进制可用 |

## 5. 地图数据资产（全部免费，可署名）

| 资产 | 来源 | 托管 |
|---|---|---|
| 矢量底图 | Protomaps Basemap PMTiles（OSM / ODbL） | 待定（HF / GitHub Releases / CF Pages） |
| 3D 建筑 | `hk-buildings` PMTiles（地政总署 CSDI，34.2 万栋含高度） | Hugging Face Bucket |
| 公共交通 | 运输署 GTFS（双周更新）+ MTR 实时 API | 待下载 |
| 路线引擎 | Valhalla WASM | npm（`valhalla-wasm` / `routewasm`） |

**routing tiles 需离线构建**（Geofabrik 香港 OSM extract + 运输署 GTFS → `valhalla_build_tiles`），不在运行时生成。

## 6. 验收清单

- [ ] `npm run verify` 全绿，**退出码 0**
  - typecheck 无任何 TS 错误输出
  - 单测全部通过，**总数 ≥ 46**（当前 54）
  - `vite build` 成功产出 `dist/`
- [ ] **失败可感知**：注入类型错误后 `npm run typecheck` 退出码非 0；
      注入失败测试后 `npm run test` 退出码非 0
  > 修复前 typecheck/build 报错但返回 0，CI 会假绿。改 npm scripts 时务必回归此项。
- [ ] 核心逻辑单测数 **≥ 46**（Android 版基线，逐条等价移植）
- [ ] 移动端与桌面端布局均已实际验证
- [ ] OSM / 地政总署 / 运输署署名在关于页与设置页可见

任何一项不通过，先看 `git status` 与最近一次 `npm run verify` 输出再改。
