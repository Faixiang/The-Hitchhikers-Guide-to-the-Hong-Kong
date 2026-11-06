# Toolchain self-check for the wanyou-guide project.
# Read-only: reports what is present / missing, writes one log file.
# All output kept ASCII so Windows PowerShell 5.1 cannot mangle it.

$ErrorActionPreference = "Continue"

$ProjectRoot = "U:\香港萬游指南-Beta"
$AppSrc      = Join-Path $ProjectRoot "app-src"
$AsciiPath   = "P:\wanyou-guide"
$JavaHome    = "C:\Program Files\Eclipse Adoptium\jdk-21.0.12.101-hotspot"
$SdkRoot     = "P:\Android\Sdk"
$GradleBat   = "P:\Tools\gradle-8.11.1\bin\gradle.bat"
$GradleHome  = "P:\gradle-home"

$env:JAVA_HOME         = $JavaHome
$env:ANDROID_HOME      = $SdkRoot
$env:ANDROID_SDK_ROOT  = $SdkRoot
$env:GRADLE_USER_HOME  = $GradleHome
$env:PATH              = "C:\Windows\system32;C:\Windows;P:\Program Files\nodejs;P:\npm-global;$SdkRoot\platform-tools;$GradleHome;$SdkRoot\cmdline-tools\latest\bin"

$results = New-Object System.Collections.Generic.List[object]

function Add-Check {
    param([string]$Name, [string]$Status, [string]$Detail)
    $results.Add([pscustomobject]@{ Name = $Name; Status = $Status; Detail = $Detail }) | Out-Null
}

function Test-FileCheck {
    param([string]$Name, [string]$Path)
    if (Test-Path -LiteralPath $Path) {
        Add-Check $Name "PASS" $Path
        return $true
    }
    Add-Check $Name "FAIL" "missing: $Path"
    return $false
}

# --- 1. JDK -----------------------------------------------------------------
if (Test-Path -LiteralPath "$JavaHome\bin\java.exe") {
    $ver = (& "$JavaHome\bin\java.exe" -version 2>&1 | Select-Object -First 1) -join ""
    Add-Check "jdK-21" "PASS" $ver.Trim()
    $modules = (& "$JavaHome\bin\java.exe" --list-modules 2>&1 | Select-String "jdk.compiler")
    if ($modules) { Add-Check "jdk.compiler" "PASS" "present (needed by REA jadx)" }
    else { Add-Check "jdk.compiler" "FAIL" "jdk.compiler not found - REA jadx will not run" }
} else {
    Add-Check "jdk-21" "FAIL" "missing: $JavaHome\bin\java.exe"
    Add-Check "jdk.compiler" "FAIL" "skipped: no java"
}

# --- 2. Android SDK ---------------------------------------------------------
Test-FileCheck "sdk-root"        $SdkRoot | Out-Null
Test-FileCheck "platform-tools"  "$SdkRoot\platform-tools\adb.exe" | Out-Null
Test-FileCheck "platform-35"     "$SdkRoot\platforms\android-35\android.jar" | Out-Null
Test-FileCheck "build-tools-35"  "$SdkRoot\build-tools\35.0.0\aapt2.exe" | Out-Null
Test-FileCheck "sdkmanager"      "$SdkRoot\cmdline-tools\latest\bin\sdkmanager.bat" | Out-Null

# --- 3. Gradle --------------------------------------------------------------
if (Test-Path -LiteralPath (Join-Path $AsciiPath "gradlew.bat")) {
    Add-Check "gradle-wrapper" "PASS" "gradlew.bat present (project is self-contained)"
} else {
    Add-Check "gradle-wrapper" "FAIL" "gradlew.bat missing - run: gradle wrapper --gradle-version 8.11.1"
}
if (Test-Path -LiteralPath $GradleBat) {
    Add-Check "gradle-fallback" "PASS" $GradleBat
} else {
    Add-Check "gradle-fallback" "WARN" "machine gradle missing; wrapper must work on its own"
}
if (Test-Path -LiteralPath $GradleHome) {
    Add-Check "gradle-home" "PASS" $GradleHome
} else {
    Add-Check "gradle-home" "FAIL" "missing: $GradleHome (first build will re-download)"
}

# --- 4. Sources -------------------------------------------------------------
Test-FileCheck "app-src"         (Join-Path $AppSrc "settings.gradle.kts") | Out-Null
Test-FileCheck "local.properties" (Join-Path $AppSrc "local.properties") | Out-Null
Test-FileCheck "poi-seed"        (Join-Path $AppSrc "app\src\main\assets\poi\hk_v1.json") | Out-Null

# --- 5. ASCII build path (load-bearing) ------------------------------------
if (Test-Path -LiteralPath (Join-Path $AsciiPath "settings.gradle.kts")) {
    Add-Check "ascii-build-path" "PASS" "$AsciiPath -> app-src junction OK"
} else {
    Add-Check "ascii-build-path" "FAIL" "junction missing. recreate: cmd /c mklink /J `"$AsciiPath`" `"$AppSrc`""
}

# --- 6. APK -----------------------------------------------------------------
$apk = Join-Path $AsciiPath "app\build\outputs\apk\debug\app-debug.apk"
if (Test-Path -LiteralPath $apk) {
    $mb = [math]::Round((Get-Item -LiteralPath $apk).Length / 1MB, 2)
    $status = if ($mb -gt 50) { "PASS" } else { "WARN" }
    Add-Check "apk-output" $status "$mb MB at $apk"
} else {
    Add-Check "apk-output" "WARN" "not built yet (run build.ps1)"
}

# --- 7. Devices (optional) --------------------------------------------------
$adb = "$SdkRoot\platform-tools\adb.exe"
if (Test-Path -LiteralPath $adb) {
    $devices = (& $adb devices 2>&1) -join "`n"
    if ($devices -match "`tdevice") {
        Add-Check "adb-device" "PASS" "device attached"
    } else {
        Add-Check "adb-device" "WARN" "no device/emulator (runtime checks unavailable)"
    }
} else {
    Add-Check "adb-device" "WARN" "adb missing"
}

# --- 8. Emulator (optional) -------------------------------------------------
if (Test-Path -LiteralPath "$SdkRoot\emulator\emulator.exe") {
    Add-Check "emulator" "PASS" "installed"
} else {
    Add-Check "emulator" "WARN" "not installed (see toolchain.md section 4)"
}

# --- report -----------------------------------------------------------------
$lines = New-Object System.Collections.Generic.List[string]
$lines.Add("=== wanyou-guide toolchain check  $(Get-Date -Format 'yyyy-MM-dd HH:mm:ss') ===") | Out-Null
foreach ($r in $results) {
    $line = "{0,-18} {1,-5} {2}" -f $r.Name, $r.Status, $r.Detail
    $lines.Add($line) | Out-Null
}
$fail = @($results | Where-Object { $_.Status -eq "FAIL" }).Count
$warn = @($results | Where-Object { $_.Status -eq "WARN" }).Count
$pass = @($results | Where-Object { $_.Status -eq "PASS" }).Count
$lines.Add("") | Out-Null
$lines.Add("PASS=$pass  WARN=$warn  FAIL=$fail  TOTAL=$($results.Count)") | Out-Null
if ($fail -eq 0) { $lines.Add("RESULT: toolchain READY") | Out-Null }
else { $lines.Add("RESULT: toolchain INCOMPLETE - fix FAIL rows above") | Out-Null }

$text = $lines -join "`r`n"
Write-Output $text

$logDir = Join-Path $PSScriptRoot "..\logs"
New-Item -ItemType Directory -Force -Path $logDir | Out-Null
$logFile = Join-Path $logDir ("toolchain-{0}.log" -f (Get-Date -Format "yyyyMMdd-HHmmss"))
Set-Content -LiteralPath $logFile -Value $text -Encoding UTF8
Write-Output ""
Write-Output "log: $logFile"

if ($fail -gt 0) { exit 1 } else { exit 0 }
