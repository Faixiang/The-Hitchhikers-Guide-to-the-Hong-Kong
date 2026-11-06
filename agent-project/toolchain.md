# 专用安卓开发套件 · 需求契约

> 你配置套件时按这份清单对齐；配置完跑 `scripts\check-toolchain.ps1`，输出全 `PASS` 即接管成功。
> 所有路径均可改——改完只需同步 `PROJECT.json` 的 `toolchain` 段与两个脚本顶部常量。

## 1. 已验证可用的当前布局（M0 基线）

| 组件 | 路径 | 状态 |
|---|---|---|
| JDK | `C:\Program Files\Eclipse Adoptium\jdk-21.0.12.101-hotspot` | ✅ Temurin 21.0.12.1，含 `jdk.compiler` |
| Android SDK | `P:\Android\Sdk` | ✅ cmdline-tools 11076708 |
| sdkmanager | `P:\Android\Sdk\cmdline-tools\latest\bin\sdkmanager.bat` | ✅ 8 项 license 已接受 |
| platform-tools | `P:\Android\Sdk\platform-tools` | ✅ `adb.exe` |
| platforms | `P:\Android\Sdk\platforms\android-35` | ✅ `android.jar` |
| build-tools | `P:\Android\Sdk\build-tools\35.0.0` | ✅ `aapt2.exe` |
| `gradle\wrapper\gradle-wrapper.jar` / `gradlew.bat` / `gradlew` | ✅ 自包含，不依赖 `P:\Tools` |
| Gradle | `P:\Tools\gradle-8.11.1\bin\gradle.bat` | ⚠️ 仅兜底（wrapper 优先） |
| Gradle 缓存 | `P:\gradle-home` | ✅ 依赖已缓存 |
| ASCII 构建路径 | `P:\wanyou-guide` → `U:\香港萬游指南-Beta\app-src` | ✅ 目录联结 |

M0 已跑通：`clean assembleDebug` + 46 单测全绿 + `aapt2 dump badging` 正常。

## 2. 套件需要提供的环境变量

脚本会自己设，但如果你想让套件全局生效，请配置为系统/用户级环境变量：

```powershell
JAVA_HOME         = C:\Program Files\Eclipse Adoptium\jdk-21.0.12.101-hotspot
ANDROID_HOME      = P:\Android\Sdk
ANDROID_SDK_ROOT  = P:\Android\Sdk
GRADLE_USER_HOME  = P:\gradle-home
PATH             += P:\Android\Sdk\platform-tools;P:\Android\Sdk\cmdline-tools\latest\bin;P:\Tools\gradle-8.11.1\bin
```

## 3. 版本约束（不要升级，会破坏基线）

| 组件 | 版本 | 原因 |
|---|---|---|
| Gradle | **8.11.1** | 已生成 wrapper，版本锁定在 `gradle-wrapper.properties` |
| AGP | **8.7.3** | compileSdk 35 的最高支持线；升 36 需连带升 AGP+Gradle，会破坏已验证基线 |
| Kotlin | **2.1.0** | 与 KSP `2.1.0-1.0.29` 配套 |
| JDK | **21** | Kotlin/AGP 均支持；`jdk.compiler` 也是 REA 的 jadx 后端要求 |

## 4. 可选增强（想要我真跑 UI 与打卡流程就装这些）

```powershell
& "P:\Android\Sdk\cmdline-tools\latest\bin\sdkmanager.bat" --sdk_root="P:\Android\Sdk" `
    "emulator" "system-images;android-35;google_apis;x86_64"
```

装完后我能做：

- `emulator -avd <name>` 启动 → `adb install app-debug.apk` → 截图验收 UI
- `adb emu geo fix <lng> <lat>` 注入模拟位置 → 验证「进入半径 → 弹确认卡 → 探索度 +1」
- 用 REA 的 `list_adb_devices` / `capture_adb_screen` 直接观察运行时

注意：模拟器需开启 WHPX/Hyper-V，且再占约 8GB P 盘空间。

## 5. 逆向分析侧（可选，已就绪）

做 MG Aide 参考分析时用 REA MCP，它需要两个外部件（已装好，勿删）：

| 组件 | 路径 |
|---|---|
| jadx-headless-mcp 0.7.1 JAR | `P:\Tools\rea\jadx-headless-mcp-0.7.1-all.jar`（sha256 已对上 REA 审计值） |
| apktool launcher | `P:\Tools\rea\apktool.cmd`（apktool 3.0.3） |

`mcp.json` 里已加对应 `env`；若被 `pi update` 重置，回滚命令：

```powershell
Copy-Item -LiteralPath "P:\AgentHub\pi-backup\20261106-232300\mcp.json" `
          -Destination "C:\Users\faixi\.pi\agent\mcp.json" -Force
```

## 6. 接管验收清单

配置完成后逐条确认：

- [ ] `check-toolchain.ps1` 输出 17 项全部 `PASS`（2 项 `WARN` 属正常：无设备、无模拟器）
- [ ] `build.ps1` 输出 `BUILD SUCCESSFUL`（会自动优先用 `gradlew.bat`）
- [ ] `build.ps1 -Task verify` 输出 `tests=46 failures=0`
- [ ] `P:\wanyou-guide\app\build\outputs\apk\debug\app-debug.apk` 存在且 > 50MB
- [ ] （可选）`adb devices` 能看到设备 / 模拟器
- [ ] （可选）`adb install` 后 App 能启动并显示地图

任何一项 `FAIL`，把 `logs\` 下最新一份记录发我，我按报错定位。
