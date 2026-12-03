# 项目规则：香港萬遊指南（Beta）

> 本文件由 agent 维护，覆盖本目录范围内的默认工作方式。全局规则见 `~/.pi/agent/AGENTS.md`，冲突时以本文件为准。

## 1. 这是什么

`香港萬遊指南`（Beta）—— 以**香港城市地图（2D+3D）**为核心的响应式网页，叠加打卡与探索度系统。

主线是地图本身：自由缩放浏览、3D 建筑与地形、地点检索、驾车/步行/公共交通路线规划。
打卡是叠加在地图上的收集层：到达打卡 → 探索度进度 → 点亮地图。

> 形态已于 v0.2 从 Android App 转为 Web。旧 Android 工程已归档进 git（`8c1f77b`），磁盘上已删除。

## 2. 目录职责

| 路径 | 职责 | 是否可改 |
|---|---|---|
| `agent-project/` | **agent 自己的专案档**：项目定义、状态、脚本、日志 | ✅ 只由 agent 维护 |
| `docs/` | 产品策划书、参考拆解文档 | ✅ |
| `web/` | **Web 工程源码（唯一真源）** | ✅ |
| `decompiled/` | MG Aide 的 apktool 反编译产物（参考资料） | ❌ 只读 |
| `MG_Aide_8.6.001.apk` / `hNqaaElq_*.apk.1(1).1` | 参考 APK | ❌ 只读，不得修改 |

## 3. 构建与验证

```
cd U:\香港萬游指南-Beta\web
npm run verify     # typecheck + 单测 + build
npm run dev        # 本地开发
```

- Node `P:\Program Files\nodejs` · npm 走 `registry.npmmirror.com`
- 驱动命令前先设 PATH：`C:\Windows\system32;C:\Windows;P:\Program Files\nodejs;P:\npm-global`
- `node_modules` 与 `dist` 不入库（`web/.gitignore`）

## 4. 硬性边界

1. **不复制 MG Aide 的代码、素材、POI 数据或私有接口**（`api-mgaide.mgtown.cn`、猫耳FM 相关域名一律不接）。
2. POI 与文案必须自建；坐标必须实地核对，误差 > 50m 不入库。
3. 地图底座固定 **MapLibre GL JS + 矢量瓦片**；香港坐标不做 GCJ-02 偏移。
4. 地图数据只用**免费且可署名**来源：OSM/Protomaps（ODbL，须署名）、地政总署 CSDI 建筑数据、运输署 GTFS。**不接需要 API key 的商业地图服务**。
5. 路线规划用 **Valhalla WASM 在浏览器内计算**，不引入后端服务。
6. 存储保持**本地优先**（localStorage + JSON 导入导出），不做账号体系与云同步。
7. 探索度口径（分母 = 本地清单中 `enabled = true` 的 POI）**不得改动**；改口径需同步策划书与单测。
8. 新增定位权限必须在页面明示用途；不做持续后台定位。
9. 删除文件走回收站；不动 `C:\Windows`、`C:\Program Files`、`C:\ProgramData`。
10. 装包/下载一律落 P 盘；C 盘空间紧张，不得堆积缓存。

## 5. 验收标准

任何改动后必须：

1. `cd web; npm run verify` 通过（typecheck + 单测 + build）
2. **核心逻辑单测数不得低于 46**（Android 版基线，Web 版逐条等价移植）
3. 涉及探索度/打卡判定的改动，必须同时更新 `src/core/explore` 单测
4. 移动端与桌面端布局均需实际验证，不得只做「能编译」

## 6. 路线图

分 6 个阶段，详见 `docs/产品策划书.md` §6.0：

```
S1  地图底座 + 3D 建筑 + 地形
S2  POI 图层 + 探索度面板
S3  检索 + 驾车/步行路线
S4  公共交通路线 + 移动端打卡
S5  桌面 PLANNED 通道 + 设置 + PWA
S6  响应式双布局
```

## 7. 与参考工程的关系

MG Aide 仅作**机制参考**。拆解结论见 `docs/MG-Aide-探索度机制拆解.md`，其中第 6 节列出 7 处刻意不照搬的设计。修改本工程时不要向它「对齐」。
