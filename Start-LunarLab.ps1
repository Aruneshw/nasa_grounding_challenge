param([switch]$NoOpen, [switch]$Build)
$ErrorActionPreference = "Stop"
try {
    Set-Location -LiteralPath $PSScriptRoot
    if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
        throw "Node.js 22 LTS or newer is required. Install Node.js with npm from https://nodejs.org (per-user install is supported), reopen this launcher, and try again."
    }
    $launcherArgs = @((Join-Path $PSScriptRoot "scripts/launch.mjs"))
    if ($NoOpen) { $launcherArgs += "--no-open" }
    if ($Build) { $launcherArgs += "--build" }
    & node @launcherArgs
    if ($LASTEXITCODE -ne 0) { throw "Lunar Lab exited with code $LASTEXITCODE. Review the setup error above." }
} catch {
    Write-Host $_ -ForegroundColor Red
    Read-Host "Press Enter to close"
    exit 1
}
