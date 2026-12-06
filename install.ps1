$ErrorActionPreference = 'Stop'

$RepoUrl = 'https://github.com/21646533/codex-plugin-antigravity.git'
$PluginsRoot = Join-Path $env:USERPROFILE '.gemini\config\plugins'
$TargetDir = Join-Path $PluginsRoot 'codex-companion'

Write-Host '==> Installing Codex Companion plugin for Google Antigravity...' -ForegroundColor Cyan

if (-not (Get-Command git -ErrorAction SilentlyContinue)) {
  throw 'git is required to install codex-companion. Install Git and retry.'
}

if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
  throw 'Node.js (>= 18.18) is required. Install Node.js and retry.'
}

New-Item -ItemType Directory -Force -Path $PluginsRoot | Out-Null

if (Test-Path (Join-Path $TargetDir '.git')) {
  Write-Host "==> Updating existing installation at $TargetDir" -ForegroundColor Yellow
  git -C $TargetDir pull --ff-only
} elseif (Test-Path $TargetDir) {
  throw "Directory already exists without git metadata: $TargetDir. Remove or back it up first, then rerun."
} else {
  Write-Host "==> Cloning into $TargetDir" -ForegroundColor Cyan
  git clone --depth 1 $RepoUrl $TargetDir
}

Write-Host '==> Running setup health check...' -ForegroundColor Cyan
node (Join-Path $TargetDir 'scripts\codex-companion.mjs') setup --cwd (Get-Location).Path

Write-Host ''
Write-Host 'Installation complete! Antigravity will auto-discover codex-companion on your next turn.' -ForegroundColor Green
