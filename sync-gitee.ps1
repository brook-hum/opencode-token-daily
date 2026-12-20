# sync-gitee.ps1 — mirror the GitHub lab repo (opencode-token-daily-lab) to Gitee.
# Run after publishing plugin releases/commits to GitHub:
#   powershell -ExecutionPolicy Bypass -File sync-gitee.ps1
# Token: $env:GITEE_TOKEN, or the file ~/.gitee-token (personal access token,
# scope: projects). The token is only used for this push and never stored in
# any remote URL or file inside the repo.

$ErrorActionPreference = "Stop"

$githubRepo = "https://github.com/brook-hum/opencode-token-daily-lab.git"
$giteeRepo = "https://gitee.com/brook-hum/opencode-token-daily-lab.git"

# ---- token ----
$token = $env:GITEE_TOKEN
if (-not $token) {
    $tokenFile = Join-Path $env:USERPROFILE ".gitee-token"
    if (Test-Path $tokenFile) { $token = (Get-Content $tokenFile -Raw).Trim() }
}
if (-not $token) { throw "Gitee token missing: set `$env:GITEE_TOKEN or ~/.gitee-token" }

# ---- temp clone of GitHub lab repo ----
# ($env:TEMP can be an 8.3 short path on this machine; build from USERPROFILE.)
$tempBase = Join-Path $env:USERPROFILE "AppData\Local\Temp"
$work = Join-Path $tempBase ("octd-lab-sync-" + [Guid]::NewGuid().ToString("N").Substring(0, 8))
$proxyRule = "url.https://gh-proxy.com/https://github.com/.insteadOf"
$hadProxy = $null -ne (git config --global --get $proxyRule 2>$null)
$env:GIT_TERMINAL_PROMPT = "0"
$env:GCM_INTERACTIVE = "never"
try {
    if ($hadProxy) { git config --global --unset $proxyRule }
    git clone --quiet $githubRepo $work
    if ($LASTEXITCODE -ne 0) { throw "clone failed" }
} finally {
    if ($hadProxy) { git config --global --add $proxyRule "https://github.com/" }
}

try {
    Set-Location $work
    # token stays in this one-off URL only
    git push --quiet "https://brook-hum:$token@gitee.com/brook-hum/opencode-token-daily-lab.git" main:main
    if ($LASTEXITCODE -ne 0) { throw "gitee push failed" }
    $sha = (git rev-parse --short HEAD)
    Write-Output "synced GitHub lab repo ($sha) -> $giteeRepo"
} finally {
    Set-Location $env:USERPROFILE
    for ($i = 0; $i -lt 5 -and (Test-Path -LiteralPath $work); $i++) {
        try {
            Get-ChildItem $work -Recurse -Force -ErrorAction SilentlyContinue |
                ForEach-Object { try { $_.Attributes = 'Normal' } catch { } }
            [System.IO.Directory]::Delete($work, $true)
        } catch {
            Start-Sleep -Seconds 1
        }
    }
    if (Test-Path -LiteralPath $work) { Write-Warning "temp dir left behind: $work" }
}
