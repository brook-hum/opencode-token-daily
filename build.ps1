# build.ps1 — build the three editions (Lite / Standard / Ultra) from one codebase.
# Flow per edition: write edition.py (build-time constant) → PyInstaller → zip.
# Output: dist\OpenCodeTokenDaily-{Lite,Standard,Ultra}-<version>.zip
# The zip contains a single OpenCodeTokenDaily.exe (same name in all three),
# double-click to run — same habit as beta4.

$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
Set-Location $root

# ---- version from server.py ----
$m = Select-String -Path "server.py" -Pattern '^VERSION = "(.+?)"' | Select-Object -First 1
if (-not $m) { throw "VERSION not found in server.py" }
$version = $m.Matches[0].Groups[1].Value
Write-Output "version: $version"

# ---- locate pyinstaller ----
$pyi = Get-Command pyinstaller -ErrorAction SilentlyContinue
$pyiCmd = if ($pyi) { "pyinstaller" } else { "py -m PyInstaller" }

$editions = @(
    @{ key = "lite";     name = "Lite" },
    @{ key = "standard"; name = "Standard" },
    @{ key = "ultra";    name = "Ultra" }
)

$built = @()
foreach ($e in $editions) {
    Write-Output ""
    Write-Output "==> $($e.name) ($($e.key))"

    Set-Content -Path "edition.py" -Value "EDITION = `"$($e.key)`"" -Encoding ASCII
    $check = Get-Content "edition.py" -Raw
    if ($check -notmatch [regex]::Escape($e.key)) { throw "edition.py write failed" }

    Invoke-Expression "$pyiCmd --noconfirm OpenCodeTokenDaily.spec"
    if ($LASTEXITCODE -ne 0) { throw "PyInstaller failed for $($e.name)" }

    $exe = Join-Path $root "dist\OpenCodeTokenDaily.exe"
    if (-not (Test-Path $exe)) { throw "exe missing after build: $exe" }

    $zip = Join-Path $root "dist\OpenCodeTokenDaily-$($e.name)-$version.zip"
    if (Test-Path $zip) { Remove-Item $zip -Force }
    Compress-Archive -Path $exe -DestinationPath $zip -CompressionLevel Optimal
    $size = (Get-Item $zip).Length
    Write-Output ("    -> {0}  ({1:N2} MB)" -f (Split-Path $zip -Leaf), ($size / 1MB))
    $built += $zip
}

# ---- restore default edition for source runs ----
Set-Content -Path "edition.py" -Value 'EDITION = "standard"' -Encoding ASCII

Write-Output ""
Write-Output "built:"
$built | ForEach-Object { Write-Output "  $_" }
