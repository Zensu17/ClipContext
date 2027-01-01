<#
.SYNOPSIS
  Modular installer for ClipContext AI Agent Plugin and standalone MCP Server.
.PARAMETER Mode
  Install mode: plugin (Antigravity Plugin + MCP), mcp (standalone mcp_config.json), or uninstall.
.PARAMETER InstallDir
  Dedicated runtime directory for the standalone MCP server (default: %LOCALAPPDATA%\ClipContext\mcp-server).
.PARAMETER DataDir
  Optional custom ClipContext library directory (sets CLIPCONTEXT_DATA_DIR).
#>
param(
  [ValidateSet("plugin", "mcp", "uninstall")]
  [string]$Mode = "",
  [string]$InstallDir = "",
  [string]$DataDir = ""
)

$ErrorActionPreference = "Stop"

$RepoRoot = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path
$McpSrcDir = Join-Path $RepoRoot "mcp-server"
if (-not $InstallDir.Trim()) {
  $InstallDir = Join-Path $env:LOCALAPPDATA "ClipContext\mcp-server"
}
$InstalledEntry = (Join-Path $InstallDir "dist\index.js") -replace "\\", "/"
$PluginSrc = Join-Path $RepoRoot "plugins\clipcontext"
$GeminiConfigDir = Join-Path $env:USERPROFILE ".gemini\config"
$PluginDest = Join-Path $GeminiConfigDir "plugins\clipcontext"
$GlobalMcpFile = Join-Path $GeminiConfigDir "mcp_config.json"

if (-not $Mode) {
  Write-Host "ClipContext Modular Installer" -ForegroundColor Cyan
  Write-Host "  1) Install Antigravity Plugin (11 MCP tools + skill + rules)"
  Write-Host "  2) Install Standalone MCP Server entry only"
  Write-Host "  3) Uninstall ClipContext Plugin / MCP entry"
  $choice = Read-Host "Choose an option [1/2/3]"
  switch ($choice) {
    "1" { $Mode = "plugin" }
    "2" { $Mode = "mcp" }
    "3" { $Mode = "uninstall" }
    default { throw "Invalid selection: $choice" }
  }
}

function Deploy-McpRuntime {
  if (-not (Test-Path (Join-Path $McpSrcDir "node_modules"))) {
    Write-Host "Installing mcp-server dependencies..." -ForegroundColor Yellow
    Push-Location $McpSrcDir
    npm ci
    if ($LASTEXITCODE -ne 0) { Pop-Location; throw "npm ci failed in mcp-server" }
    Pop-Location
  }

  Write-Host "Building mcp-server..." -ForegroundColor Yellow
  Push-Location $McpSrcDir
  npm run build
  if ($LASTEXITCODE -ne 0) { Pop-Location; throw "npm run build failed in mcp-server" }
  Pop-Location

  Write-Host "Deploying standalone MCP runtime to: $InstallDir" -ForegroundColor Cyan
  if (Test-Path $InstallDir) {
    Remove-Item -Path (Join-Path $InstallDir "dist") -Recurse -Force -ErrorAction SilentlyContinue
  }
  New-Item -ItemType Directory -Force -Path $InstallDir | Out-Null
  Copy-Item -Path (Join-Path $McpSrcDir "dist") -Destination $InstallDir -Recurse -Force
  Copy-Item -Path (Join-Path $McpSrcDir "package.json") -Destination $InstallDir -Force
  if (Test-Path (Join-Path $McpSrcDir "package-lock.json")) {
    Copy-Item -Path (Join-Path $McpSrcDir "package-lock.json") -Destination $InstallDir -Force
    Push-Location $InstallDir
    npm ci --omit=dev --no-audit --no-fund
    if ($LASTEXITCODE -ne 0) { Pop-Location; throw "npm ci --omit=dev failed in $InstallDir" }
    Pop-Location
  } else {
    Push-Location $InstallDir
    npm install --omit=dev --no-audit --no-fund
    if ($LASTEXITCODE -ne 0) { Pop-Location; throw "npm install --omit=dev failed in $InstallDir" }
    Pop-Location
  }
}

function Build-ServerEntry {
  $entry = [ordered]@{
    command = "node"
    args    = @("--no-warnings", $InstalledEntry)
  }
  if ($DataDir.Trim()) {
    $entry["env"] = [ordered]@{
      CLIPCONTEXT_DATA_DIR = ($DataDir.Trim() -replace "\\", "/")
    }
  }
  return $entry
}

if ($Mode -eq "plugin") {
  Deploy-McpRuntime
  New-Item -ItemType Directory -Force -Path $PluginDest | Out-Null
  Copy-Item -Path (Join-Path $PluginSrc "*") -Destination $PluginDest -Recurse -Force

  $pluginMcp = [ordered]@{
    mcpServers = [ordered]@{
      clipcontext = (Build-ServerEntry)
    }
  }
  $pluginMcp | ConvertTo-Json -Depth 6 | Set-Content -Path (Join-Path $PluginDest "mcp_config.json") -Encoding UTF8
  Write-Host "Installed ClipContext plugin to: $PluginDest" -ForegroundColor Green
  Write-Host "Standalone MCP runtime deployed to: $InstalledEntry" -ForegroundColor Green
  Write-Host "Run /mcp in Antigravity CLI (or reload Plugins) to activate all 11 tools."
}
elseif ($Mode -eq "mcp") {
  Deploy-McpRuntime
  New-Item -ItemType Directory -Force -Path $GeminiConfigDir | Out-Null
  if (Test-Path $GlobalMcpFile) {
    $cfg = Get-Content $GlobalMcpFile -Raw | ConvertFrom-Json
  } else {
    $cfg = [PSCustomObject]@{ mcpServers = [PSCustomObject]@{} }
  }
  if (-not $cfg.mcpServers) {
    $cfg | Add-Member -NotePropertyName "mcpServers" -NotePropertyValue ([PSCustomObject]@{}) -Force
  }
  $cfg.mcpServers | Add-Member -NotePropertyName "clipcontext" -NotePropertyValue (Build-ServerEntry) -Force
  $cfg | ConvertTo-Json -Depth 8 | Set-Content -Path $GlobalMcpFile -Encoding UTF8
  Write-Host "Added ClipContext MCP server to: $GlobalMcpFile" -ForegroundColor Green
  Write-Host "Standalone MCP runtime deployed to: $InstalledEntry" -ForegroundColor Green
  Write-Host "Run /mcp in Antigravity CLI to connect."
}
elseif ($Mode -eq "uninstall") {
  if (Test-Path $PluginDest) {
    Remove-Item -Path $PluginDest -Recurse -Force
    Write-Host "Removed plugin: $PluginDest" -ForegroundColor Yellow
  }
  if (Test-Path $GlobalMcpFile) {
    $cfg = Get-Content $GlobalMcpFile -Raw | ConvertFrom-Json
    if ($cfg.mcpServers -and $cfg.mcpServers.PSObject.Properties["clipcontext"]) {
      $cfg.mcpServers.PSObject.Properties.Remove("clipcontext")
      $cfg | ConvertTo-Json -Depth 8 | Set-Content -Path $GlobalMcpFile -Encoding UTF8
      Write-Host "Removed clipcontext entry from: $GlobalMcpFile" -ForegroundColor Yellow
    }
  }
  if (Test-Path $InstallDir) {
    Remove-Item -Path $InstallDir -Recurse -Force
    Write-Host "Removed standalone MCP runtime: $InstallDir" -ForegroundColor Yellow
  }
  Write-Host "Uninstall complete (your recordings and clipcontext.db were preserved)." -ForegroundColor Green
}
