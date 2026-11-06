# 项目规则：香港萬游指南（Beta）

> 本文件由 agent 维护，覆盖本目录范围内的默认工作方式。全局规则见 `~/.pi/agent/AGENTS.md`，冲突时以本文件为准。

## 1. 这是什么

`香港萬游指南`（Beta）—— 以「探索度 / 打卡」为核心玩法的香港深度游 Android App。
包名 `hk.wanyou.guide`，先做打卡闭环 MVP：POI 清单 → 地图 → 到达打卡 → 全局 + 分区域探索度。

## 2. 目录职责

| 路径 | 职责 | 是否可改 |
|---|---|---|
| `agent-project/` | **agent 自己的专案档**：项目定义、状态、工具链契约、脚本、日志 | ✅ 只由 agent 维护 |
| `docs/` | 产品策划书、参考拆解文档 | ✅ |
| `app-src/` | Android 工程源码（唯一真源） | ✅ |
| `decompiled/` | MG Aide 的 apktool 反编译产物（参考资料） | ❌ 只读 |
| `MG_Aide_8.6.001.apk` / `hNqaaElq_*.apk.1(1).1` | 参考 APK | ❌ 只读，不得修改 |

## 3. 构建（必须走 ASCII 路径）

AGP 拒绝非 ASCII 项目路径，因此构建通过目录联结进行：

```
P:\wanyou-guide  →  U:\香港萬游指南-Beta\app-src
```

- 构建：`agent-project\scripts\build.ps1`（**优先用 `gradlew.bat`，自包含**）
- 自检：`agent-project\scripts\check-toolchain.ps1`
- 手动构建：`cd P:\wanyou-guide; .\gradlew.bat assembleDebug`
- SDK `P:\Android\Sdk` · `GRADLE_USER_HOME=P:\gradle-home`
- `P:\Tools\gradle-8.11.1` 仅作兜底，wrapper 不依赖它
- 若联结丢失：`cmd /c mklink /J "P:\wanyou-guide" "U:\香港萬游指南-Beta\app-src"`
- 升级 Gradle 版本时改 `gradle\wrapper\gradle-wrapper.properties`，不要依赖本机安装

## 4. 硬性边界

1. **不复制 MG Aide 的代码、素材、POI 数据或私有接口**（`api-mgaide.mgtown.cn`、猫耳FM 相关域名一律不接）。
2. POI 与文案必须自建；坐标必须实地核对，误差 > 50m 不入库。
3. 地图底座固定 MapLibre + OSM；香港坐标不做 GCJ-02 偏移。
4. 新增权限必须写进 `docs/产品策划书.md` 并说明用途；禁止引入后台常驻定位。
5. 探索度口径（分母 = 本地清单中 `enabled = true` 的 POI）不得改动；改口径需同步策划书与单测。
6. 删除文件走回收站；不动 `C:\Windows`、`C:\Program Files`、`C:\ProgramData`。
7. 装包/下载一律落 P 盘；C 盘仅剩约 60GB，不得堆积缓存。

## 5. 验收标准

任何改动后必须：

1. `agent-project\scripts\build.ps1 -Task verify` 通过（clean assembleDebug + 三个 JVM 模块单测）
2. 单测数不得下降（当前基线 46 个、0 失败）
3. 涉及探索度/打卡判定的改动，必须同时补或改 `core:explore` 单测

## 6. 与参考工程的关系

MG Aide 仅作**机制参考**。拆解结论见 `docs/MG-Aide-探索度机制拆解.md`，其中第 6 节列出 7 处刻意不照搬的设计。修改本工程时不要向它「对齐」。
