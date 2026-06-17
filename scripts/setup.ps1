#Requires -RunAsAdministrator

Write-Host "=== AtiDock Setup ===" -ForegroundColor Cyan

# 1. Verify Docker is running
if (-not (Get-Command docker -ErrorAction SilentlyContinue)) {
    Write-Error "Docker not found. Install Docker Desktop and try again."
    exit 1
}
docker info > $null 2>&1
if ($LASTEXITCODE -ne 0) {
    Write-Error "Docker Desktop is not running. Start it and try again."
    exit 1
}

# 2. Install mkcert if missing
if (-not (Get-Command mkcert -ErrorAction SilentlyContinue)) {
    Write-Host "Installing mkcert via winget..." -ForegroundColor Yellow
    winget install FiloSottile.mkcert --silent
    $env:PATH = [System.Environment]::GetEnvironmentVariable("PATH", "Machine") + ";" +
                [System.Environment]::GetEnvironmentVariable("PATH", "User")
}

# 3. Install local CA
Write-Host "Installing local CA in Windows trust store..." -ForegroundColor Yellow
mkcert -install

# 4. Generate wildcard cert
$sslDir = Join-Path $PSScriptRoot "..\ssl"
Push-Location $sslDir
Write-Host "Generating *.test + localhost certificate..." -ForegroundColor Yellow
mkcert "*.test" "localhost"
# mkcert names output _wildcard.test+1.pem — rename to local.pem
Get-ChildItem -Filter "_wildcard*" | ForEach-Object {
    $dest = if ($_.Name -like "*-key*") { "local-key.pem" } else { "local.pem" }
    Rename-Item $_.FullName $dest -Force
}
Pop-Location

# 5. Add per-project hosts entries (Windows does not support wildcard *.test)
$hostsPath = "C:\Windows\System32\drivers\etc\hosts"
$wwwPath = Join-Path $PSScriptRoot "..\www"
$current = Get-Content $hostsPath -Raw

function Add-HostsEntry($name) {
    $entry = "127.0.0.1 $name.test"
    if ($current -notlike "*$entry*") {
        Add-Content $hostsPath "`n$entry"
        Write-Host "  Added: $entry" -ForegroundColor Green
        $current = Get-Content $hostsPath -Raw
    }
}

Write-Host "Updating hosts file for existing projects..." -ForegroundColor Yellow
if (Test-Path $wwwPath) {
    Get-ChildItem $wwwPath -Directory | Where-Object { $_.Name -notlike ".*" } | ForEach-Object {
        Add-HostsEntry $_.Name
    }
}
Write-Host "Note: for new projects added later, click '+ hosts' in the dashboard" -ForegroundColor DarkGray
Write-Host "      then run the copied command in an elevated PowerShell." -ForegroundColor DarkGray

# 6. Create .env if missing
$root = Join-Path $PSScriptRoot ".."
$envFile = Join-Path $root ".env"
$envExample = Join-Path $root ".env.example"
if (-not (Test-Path $envFile)) {
    Copy-Item $envExample $envFile
    Write-Host ".env created from .env.example" -ForegroundColor Green
}

# 7. Start all services
Write-Host "Building and starting Docker services (first run takes a few minutes)..." -ForegroundColor Yellow
Push-Location $root
docker compose up -d --build
Pop-Location

Write-Host ""
Write-Host "=== AtiDock ready! ===" -ForegroundColor Green
Write-Host "Dashboard  : http://localhost:9000"  -ForegroundColor Cyan
Write-Host "PHPMyAdmin : http://localhost:8080"  -ForegroundColor Cyan
Write-Host "MailPit    : http://localhost:8025"  -ForegroundColor Cyan
Write-Host ""
Write-Host "Add a folder to www/ and it appears at https://[name].test" -ForegroundColor White
