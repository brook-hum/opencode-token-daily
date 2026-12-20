# build-lab.ps1 — pack each plugin in lab-plugins/ into a release zip.
# Output: dist-lab/<id>-v<version>.zip  (files at zip ROOT, manifest.json included)
# The lab server installs a zip by extracting it directly, so the manifest must
# live at the archive root — do NOT wrap files in a folder.

$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$src = Join-Path $root "lab-plugins"
$out = Join-Path $root "dist-lab"
New-Item -ItemType Directory -Force -Path $out | Out-Null

# stage into a temp dir so only plugin files are archived (no package.json etc.)
$stage = Join-Path $root ".lab-stage"
if (Test-Path $stage) { Remove-Item $stage -Recurse -Force }
New-Item -ItemType Directory -Force -Path $stage | Out-Null

Get-ChildItem $src -Directory | ForEach-Object {
    $dir = $_
    $manifestPath = Join-Path $dir.FullName "manifest.json"
    if (-not (Test-Path $manifestPath)) { Write-Warning "skip $($dir.Name): no manifest"; return }

    $manifest = Get-Content $manifestPath -Raw | ConvertFrom-Json
    $id = [string]$manifest.id
    $ver = [string]$manifest.version
    if ($id -ne $dir.Name) { throw "manifest id '$id' != folder '$($dir.Name)'" }

    $zipName = "$id-v$ver.zip"
    $zipPath = Join-Path $out $zipName

    $stageDir = Join-Path $stage $id
    New-Item -ItemType Directory -Force -Path $stageDir | Out-Null
    Copy-Item (Join-Path $dir.FullName "*") $stageDir -Recurse -Force

    if (Test-Path $zipPath) { Remove-Item $zipPath -Force }
    Compress-Archive -Path (Join-Path $stageDir "*") -DestinationPath $zipPath -CompressionLevel Optimal

    # sanity: manifest.json must be at zip root
    Add-Type -AssemblyName System.IO.Compression.FileSystem
    $zip = [System.IO.Compression.ZipFile]::OpenRead($zipPath)
    try {
        $names = $zip.Entries | ForEach-Object { $_.FullName -replace "\\", "/" }
        if ($names -notcontains "manifest.json") { throw "$zipName : manifest.json not at zip root" }
        $entryJs = [string]$manifest.entry.js
        if ($names -notcontains $entryJs) { throw "$zipName : entry '$entryJs' missing" }
    } finally { $zip.Dispose() }

    $size = (Get-Item $zipPath).Length
    Write-Output ("{0}  {1:N1} KB" -f $zipName, ($size / 1KB))
}

Remove-Item $stage -Recurse -Force -ErrorAction SilentlyContinue
Write-Output "done -> $out"