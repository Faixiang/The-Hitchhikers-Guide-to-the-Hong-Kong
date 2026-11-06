# agent-project · 我的专案档

这是本工作空间里**属于 agent 自己的部分**：项目定义、工具链契约、状态、脚本、日志。
`docs/` 和 `app-src/` 是交付物，这里是我维护它们的方式。

## 文件

| 文件 | 作用 |
|---|---|
| `PROJECT.json` | 机器可读的工程定义：模块表、工具链路径、锁定决策、验证基线、已知风险 |
| `toolchain.md` | **专用安卓开发套件的需求契约** —— 你配置套件时照这份清单对齐即可 |
| `STATUS.md` | 当前进度、待办、阻塞项 |
| `scripts/check-toolchain.ps1` | 自检：JDK / SDK / Gradle / 联结 / 包 / 设备，缺什么报什么 |
| `scripts/build.ps1` | 构建与验证：`-Task build` / `-Task verify` |
| `logs/` | 每次自检与构建的落盘记录 |

## 三条常用命令

```powershell
# 1. 环境自检（首次接入 / 换机器 / 怀疑套件被动过）
U:\香港萬游指南-Beta\agent-project\scripts\check-toolchain.ps1

# 2. 只构建
U:\香港萬游指南-Beta\agent-project\scripts\build.ps1

# 3. 完整验证（clean + assembleDebug + 三个 JVM 模块单测）
U:\香港萬游指南-Beta\agent-project\scripts\build.ps1 -Task verify

# 备用：强制走本机 Gradle（不用 wrapper）
U:\香港萬游指南-Beta\agent-project\scripts\build.ps1 -NoWrapper
```

## 不变的约定

1. **源码真源在 `app-src/`，构建路径在 `P:\wanyou-guide`（ASCII 联结）。**
   AGP 拒绝非 ASCII 项目路径，这个联结是承重的，删了要重建：
   ```powershell
   cmd /c mklink /J "P:\wanyou-guide" "U:\香港萬游指南-Beta\app-src"
   ```
2. **构建自包含**：项目自带 Gradle Wrapper（8.11.1），不依赖 `P:\Tools\gradle-8.11.1`。已实测把该目录整个移开后仍能 `BUILD SUCCESSFUL`。
3. **验证基线是硬门槛**：46 个单测 / 0 失败。任何改动后单测数不得下降。
4. **锁定决策不可回退**（见 `PROJECT.json` 的 `lockedDecisions`）：探索度口径、打卡规则、地图底座、Hilt 装配边界。
5. **参考 APK 与 `decompiled/` 只读**，不参与构建、不复制其内容。

## 你配置专用套件时，我需要什么

最小可用（当前已在 P 盘满足）：

- JDK 21（Temurin）
- Android SDK：`platform-tools` + `platforms;android-35` + `build-tools;35.0.0`
- Gradle 8.11.1
- ASCII 构建路径

想要「专用套件」更强，请追加：`emulator` + `system-images;android-35;google_apis;x86_64`，这样我能真跑 UI 与模拟位置打卡，而不只是编译 + 单测。

详细清单与验收方式见 `toolchain.md`。
