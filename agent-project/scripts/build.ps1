# Build / verify driver for the wanyou-guide project.
#   build.ps1                -> assembleDebug
#   build.ps1 -Task verify   -> clean + assembleDebug + JVM unit tests
#   build.ps1 -Task test     -> JVM unit tests only
#   build.ps1 -Task clean    -> clean
#   build.ps1 -NoWrapper     -> force the P:\Tools gradle binary instead of gradlew
# ASCII-only output on purpose (PowerShell 5.1 encoding safety).

param(
    [ValidateSet("build", "verify", "test", "clean")]
    [string]$Task = "build",
    [switch]$NoWrapper
)

$ErrorActionPreference = "Continue"

$AppSrc     = "U:\香港萬游指南-Beta\app-src"
$AsciiPath  = "P:\wanyou-guide"
$JavaHome   = "C:\Program Files\Eclipse Adoptium\jdk-21.0.12.101-hotspot"
$SdkRoot    = "P:\Android\Sdk"
$GradleBat  = "P:\Tools\gradle-8.11.1\bin\gradle.bat"
$GradleHome = "P:\gradle-home"

$env:JAVA_HOME        = $JavaHome
$env:ANDROID_HOME     = $SdkRoot
$env:ANDROID_SDK_ROOT = $SdkRoot
$env:GRADLE_USER_HOME = $GradleHome
$env:PATH             = "C:\Windows\system32;C:\Windows;P:\Program Files\nodejs;P:\npm-global;$SdkRoot\platform-tools"

# --- preflight --------------------------------------------------------------
if (-not (Test-Path -LiteralPath "$JavaHome\bin\java.exe")) {
    Write-Output "FATAL: JDK not found at $JavaHome"
    exit 2
}

# ASCII path is load-bearing: AGP refuses non-ASCII project paths.
if (-not (Test-Path -LiteralPath (Join-Path $AsciiPath "settings.gradle.kts"))) {
    Write-Output "ascii build path missing, recreating junction..."
    & cmd /c "mklink /J `"$AsciiPath`" `"$AppSrc`"" 2>&1 | Out-Null
    if (-not (Test-Path -LiteralPath (Join-Path $AsciiPath "settings.gradle.kts"))) {
        Write-Output "FATAL: cannot create junction $AsciiPath -> $AppSrc"
        exit 2
    }
}

# Prefer the project's own wrapper (self-contained, version pinned in the repo).
# Fall back to the machine-wide Gradle only if the wrapper is unavailable.
$wrapperBat = Join-Path $AsciiPath "gradlew.bat"
if (-not $NoWrapper -and (Test-Path -LiteralPath $wrapperBat)) {
    $gradleCmd  = $wrapperBat
    $gradleKind = "wrapper (gradlew.bat)"
    $gradlePre  = @()
} elseif (Test-Path -LiteralPath $GradleBat) {
    $gradleCmd  = $GradleBat
    $gradleKind = "machine gradle (P:\\Tools)"
    $gradlePre  = @("-p", $AsciiPath)
} else {
    Write-Output "FATAL: neither gradlew.bat nor $GradleBat found"
    exit 2
}

$localProps = Join-Path $AppSrc "local.properties"
$expected = "sdk.dir=P\:\\Android\\Sdk"
$current = if (Test-Path -LiteralPath $localProps) { (Get-Content -LiteralPath $localProps -Raw).Trim() } else { "" }
if ($current -ne $expected) {
    Set-Content -LiteralPath $localProps -Value $expected -Encoding ASCII
    Write-Output "local.properties repaired"
}

# --- task mapping ----------------------------------------------------------
$gradleArgs = switch ($Task) {
    "build"  { @("assembleDebug") }
    "test"   { @(":core:geo:test", ":core:explore:test", ":core:poi:test") }
    "verify" { @("clean", "assembleDebug", ":core:geo:test", ":core:explore:test", ":core:poi:test") }
    "clean"  { @("clean") }
}

Write-Output "=== task: $Task ==="
Write-Output "gradle : $gradleKind -> $gradleCmd"
Write-Output "project: $AsciiPath"
Write-Output "args   : $($gradleArgs -join ' ')"
Write-Output ""

$started = Get-Date
Push-Location $AsciiPath
$output = & $gradleCmd @gradlePre @gradleArgs --console=plain 2>&1
$exit = $LASTEXITCODE
Pop-Location
$output | ForEach-Object { Write-Output $_ }

# --- summary ---------------------------------------------------------------
$tail = ($output -join "`n")
$success = $tail -match "BUILD SUCCESSFUL"

$line = New-Object System.Collections.Generic.List[string]
$line.Add("=== build summary $(Get-Date -Format 'yyyy-MM-dd HH:mm:ss') ===") | Out-Null
$line.Add("task    : $Task") | Out-Null
$line.Add("result  : $(if ($success) { 'SUCCESS' } else { 'FAILED' })") | Out-Null
$line.Add("exit    : $exit") | Out-Null
$line.Add("elapsed : $([math]::Round(((Get-Date) - $started).TotalSeconds, 1))s") | Out-Null

# unit test tally (JVM modules write JUnit XML)
$total = 0; $failed = 0
foreach ($mod in @("core\geo", "core\explore", "core\poi")) {
    $dir = Join-Path $AsciiPath "$mod\build\test-results\test"
    if (-not (Test-Path -LiteralPath $dir)) { continue }
    Get-ChildItem -LiteralPath $dir -Filter "*.xml" -ErrorAction SilentlyContinue | ForEach-Object {
        try {
            [xml]$x = Get-Content -LiteralPath $_.FullName
            $total  += [int]$x.testsuite.tests
            $failed += ([int]$x.testsuite.failures + [int]$x.testsuite.errors)
        } catch { }
    }
}
if ($total -gt 0) {
    $line.Add("tests   : $total / failures=$failed") | Out-Null
    if ($failed -gt 0) { $line.Add("RESULT  : TESTS FAILING") | Out-Null }
}

$apk = Join-Path $AsciiPath "app\build\outputs\apk\debug\app-debug.apk"
if (Test-Path -LiteralPath $apk) {
    $mb = [math]::Round((Get-Item -LiteralPath $apk).Length / 1MB, 2)
    $line.Add("apk     : $mb MB  $apk") | Out-Null
}

$summary = $line -join "`r`n"
Write-Output ""
Write-Output $summary

$logDir = Join-Path $PSScriptRoot "..\logs"
New-Item -ItemType Directory -Force -Path $logDir | Out-Null
$logFile = Join-Path $logDir ("build-{0}-{1}.log" -f $Task, (Get-Date -Format "yyyyMMdd-HHmmss"))
Set-Content -LiteralPath $logFile -Value (($output -join "`r`n") + "`r`n`r`n" + $summary) -Encoding UTF8
Write-Output ""
Write-Output "log: $logFile"

if (-not $success) { exit 1 }
if ($failed -gt 0) { exit 1 }
exit 0
