# STATUS · 香港萬游指南 (Beta)

最后更新：2026-11-07

## 当前状态：`mvp-buildable`

可编译、可单测、未上机。打卡闭环在代码层完整，运行时未验证。

| 里程碑 | 内容 | 状态 |
|---|---|---|
| M1 | 骨架 + 主题 + DI | ✅ `assembleDebug` 通过 |
| M2 | `core:model` / `core:poi` / `core:geo` | ✅ 20 单测 |
| M3 | `core:explore` 探索度引擎 | ✅ 26 单测 |
| M4 | `feature:map` MapLibre + POI 图层 | ⚠️ 编译通过，**未上机看渲染** |
| M5 | `feature:checkin` 自动 + 手动打卡 | ⚠️ 逻辑单测通过，**未上机跑真流程** |
| M6 | `feature:progress` + `feature:settings` | ✅ 编译通过，未上机 |

## 验证基线（不许下降）

```
assembleDebug           BUILD SUCCESSFUL（经 gradlew.bat，自包含）
unit tests              46 / 0 failures
  GeoMathTest            8
  PoiDatasetParserTest  12
  ExploreCalculatorTest 11
  CheckInEngineTest     11
  CheckInWriterTest      4
aapt2 badging           hk.wanyou.guide · min26 · target35 · 3 permissions
APK                     59.31 MB
```

## 已完成的环境加固

- ✅ **Gradle Wrapper 8.11.1**（2026-11-07）：构建不再依赖 `P:\Tools\gradle-8.11.1`；已实测移开该目录仍能构建成功。`build.ps1` 默认走 `gradlew.bat`，`-NoWrapper` 可强制回退。

## 待办

### P0 · 上线阻塞

1. **OSM 公共瓦片换掉** —— `tile.openstreetmap.org` 不允许生产级用量。方案：Protomaps PMTiles 单文件（香港约 30–60MB）或自托管瓦片。影响 `feature:map` 的 Style 构建与 `core:data` 的瓦片源设置。

### P1 · 验证缺口

2. **真机/模拟器跑通打卡流程** —— 需要 `emulator` + `system-image`（见 `toolchain.md` 第 4 节），或用你手上的真机 + 开发者选项「模拟位置」。
3. **地图渲染确认** —— MapLibre 的 raster Style 在真机上的表现未知（POI 图层是否正常着色、点击命中是否准确）。

### P2 · 内容与体验

4. **POI 从 28 补到 55** —— 种子数据在 `app-src\app\src\main\assets\poi\hk_v1.json`。
5. **清单导入导出打磨** —— 目前导入走 SAF、导出写 `getExternalFilesDir`，还没有分享入口。
6. **首次打卡激励文案** —— 策划书 4.5 写了「你的香港开始了」，代码未实现。

## 阻塞 / 风险

| 项 | 说明 |
|---|---|
| 非 ASCII 路径 | AGP 硬性拒绝 `香港萬游指南-Beta`；构建依赖 `P:\wanyou-guide` 联结，删了要重建 |
| 无设备 | 所有运行时结论目前都是「编译通过」，不是「跑通」 |
| compileSdk 35 vs 计划 36 | 取稳降级，已记入 `PROJECT.json.lockedDecisions` |

## 下次开工第一件事

```powershell
U:\香港萬游指南-Beta\agent-project\scripts\check-toolchain.ps1
```
