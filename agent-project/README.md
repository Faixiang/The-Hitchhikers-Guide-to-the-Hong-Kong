# agent-project · 我的专案档

这是本工作空间里**属于 agent 自己的部分**：项目定义、工具链契约、状态、日志。
`docs/` 和 `web/` 是交付物，这里是我维护它们的方式。

## 文件

| 文件 | 作用 |
|---|---|
| `PROJECT.json` | 机器可读的工程定义：模块表、工具链路径、锁定决策、验证基线、已知风险 |
| `toolchain.md` | **Web 开发套件的需求契约** —— 换机器或怀疑环境被动过时照这份对齐 |
| `STATUS.md` | 当前进度、待办、阻塞项 |
| `logs/` | 每次验证的落盘记录 |

## 三条常用命令

```powershell
# 1. 类型检查
cd U:\香港萬游指南-Beta\web; npm run typecheck

# 2. 单元测试
cd U:\香港萬游指南-Beta\web; npm run test

# 3. 完整验证（typecheck + 单测 + build）
cd U:\香港萬游指南-Beta\web; npm run verify
```

## 不变的约定

1. **源码真源在 `web/`。** 纯静态站点，无后端，无构建路径绕行（Vite 不像 AGP 那样拒绝非 ASCII 路径）。
2. **核心逻辑在 `src/core/`，无 DOM 依赖**，可直接用 Vitest 跑等价单测。基线 46 条（源自 Android 版）。
3. **地图数据只用免费可署名源**：OSM/Protomaps（ODbL）、地政总署 CSDI（建筑高度）、运输署 GTFS（公共交通）。署名不可隐藏。
4. **路线规划在浏览器内用 Valhalla WASM 完成**，不引入后端服务。
5. **探索度口径锁定**：分母 = 本地清单中 `enabled = true` 的 POI。改口径需同步 `docs/产品策划书.md` 与 `src/core/explore` 单测。

## 历史

Android App 版已于 v0.2 转向 Web 版：

- 源码完整保留在 git `8c1f77b`（57 个文件），磁盘已删除，可随时恢复：
  ```powershell
  cd U:\香港萬游指南-Beta
  git checkout 8c1f77b -- app-src/
  ```
- 该版基线：46 单测 / 0 失败，`assembleDebug` 通过，APK 59.31 MB
- 其 `toolchain.md`（Android SDK / Gradle / 目录联结契约）已被本文档取代
