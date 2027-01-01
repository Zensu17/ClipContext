<#
.SYNOPSIS
  Modular installer for ClipContext AI Agent Plugin and standalone MCP Server.
.PARAMETER Mode
  Install mode: plugin (Antigravity Plugin + MCP), mcp (standalone mcp_config.json), or uninstall.
.PARAMETER DataDir
  Optional custom ClipContext library directory (sets CLIPCONTEXT_DATA_DIR).
#>
param(
  [ValidateSet("plugin", "mcp", "uninstall")]
  [string]$Mode = "",
  [string]$DataDir = ""
)

$ErrorActionPreference = "Stop"

$RepoRoot = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path
$McpDir = Join-Path $RepoRoot "mcp-server"
$McpEntry = (Join-Path $McpDir "dist\index.js") -replace "\\", "/"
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

function Ensure-McpBuilt {
  if (-not (Test-Path (Join-Path $McpDir "node_modules"))) {
    Write-Host "Installing mcp-server dependencies..." -ForegroundColor Yellow
    Push-Location $McpDir
    npm ci
    Pop-Location
  }
  if (-not (Test-Path (Join-Path $McpDir "dist\index.js"))) {
    Write-Host "Building mcp-server..." -ForegroundColor Yellow
    Push-Location $McpDir
    npm run build
    Pop-Location
  }
}

function Build-ServerEntry {
  $entry = [ordered]@{
    command = "node"
    args    = @("--no-warnings", $McpEntry)
  }
  if ($DataDir.Trim()) {
    $entry["env"] = [ordered]@{
      CLIPCONTEXT_DATA_DIR = ($DataDir.Trim() -replace "\\", "/")
    }
  }
  return $entry
}

if ($Mode -eq "plugin") {
  Ensure-McpBuilt
  New-Item -ItemType Directory -Force -Path $PluginDest | Out-Null
  Copy-Item -Path (Join-Path $PluginSrc "*") -Destination $PluginDest -Recurse -Force

  $pluginMcp = [ordered]@{
    mcpServers = [ordered]@{
      clipcontext = (Build-ServerEntry)
    }
  }
  $pluginMcp | ConvertTo-Json -Depth 6 | Set-Content -Path (Join-Path $PluginDest "mcp_config.json") -Encoding UTF8
  Write-Host "Installed ClipContext plugin to: $PluginDest" -ForegroundColor Green
  Write-Host "Run /mcp in Antigravity CLI (or reload Plugins) to activate all 11 tools."
}
elseif ($Mode -eq "mcp") {
  Ensure-McpBuilt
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
  Write-Host "Uninstall complete." -ForegroundColor Green
}
