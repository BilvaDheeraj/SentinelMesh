param([switch]$Migrate)

$ErrorActionPreference = "Stop"
$Root = Split-Path -Parent $MyInvocation.MyCommand.Path
$BackendDir = Join-Path $Root "backend"
$FrontendDir = Join-Path $Root "frontend"
$BackendEnv = Join-Path $BackendDir ".env"
$CreatedEnv = $false

if (-not (Test-Path $BackendEnv)) {
    Copy-Item (Join-Path $BackendDir ".env.example") $BackendEnv
    # Default to local SQLite when running without Docker Compose
    (Get-Content $BackendEnv) -replace "postgresql\+asyncpg://postgres:password@localhost:5432/sentinelmesh", "sqlite+aiosqlite:///./sentinelmesh.db" | Set-Content $BackendEnv
    $CreatedEnv = $true
}

if (-not (Test-Path (Join-Path $FrontendDir ".env.local"))) {
    Copy-Item (Join-Path $FrontendDir ".env.example") (Join-Path $FrontendDir ".env.local")
}

if (-not (Test-Path (Join-Path $FrontendDir "node_modules"))) {
    Write-Host "[SentinelMesh] Installing frontend dependencies..." -ForegroundColor Cyan
    Push-Location $FrontendDir
    npm ci
    Pop-Location
}

$EnvText = Get-Content $BackendEnv -Raw
$UsingSqlite = $EnvText -match "sqlite\+aiosqlite"
$SqliteDbExists = Test-Path (Join-Path $BackendDir "sentinelmesh.db")

if ($Migrate -or $CreatedEnv -or ($UsingSqlite -and -not $SqliteDbExists)) {
    Write-Host "[SentinelMesh] Initializing database..." -ForegroundColor Cyan
    Push-Location $BackendDir
    python -m app.db.migrations
    Pop-Location
}

Write-Host "[SentinelMesh] Starting Backend (http://localhost:8000) & Frontend Turbopack (http://localhost:3000)..." -ForegroundColor Green
$backendProc = Start-Process -FilePath "python" -ArgumentList "-m", "uvicorn", "app.main:app", "--reload", "--reload-dir", "app", "--port", "8000" -WorkingDirectory $BackendDir -PassThru -NoNewWindow
$frontendProc = Start-Process -FilePath "npm.cmd" -ArgumentList "run", "dev" -WorkingDirectory $FrontendDir -PassThru -NoNewWindow

try {
    Wait-Process -Id $backendProc.Id, $frontendProc.Id
} finally {
    if (-not $backendProc.HasExited) { Stop-Process -Id $backendProc.Id -Force }
    if (-not $frontendProc.HasExited) { Stop-Process -Id $frontendProc.Id -Force }
}
