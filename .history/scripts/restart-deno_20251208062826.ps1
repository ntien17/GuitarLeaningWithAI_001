# scripts/restart-deno.ps1
$port = 8787       # nhớ trùng với port trong Deno.serve
$serverDir = Join-Path $PSScriptRoot "..\deno-server"

Write-Host "🔍 Checking port $port ..." -ForegroundColor Cyan

# Tìm process đang chiếm port
$connection = Get-NetTCPConnection -LocalPort $port -ErrorAction SilentlyContinue |
             Select-Object -First 1

if ($connection) {
    $pid = $connection.OwningProcess
    Write-Host "⚠ Port $port is in use by PID $pid. Killing..." -ForegroundColor Yellow
    try {
        Stop-Process -Id $pid -Force -ErrorAction Stop
        Start-Sleep -Seconds 1
        Write-Host "✅ Killed process $pid" -ForegroundColor Green
    } catch {
        Write-Host "❌ Failed to kill process $pid: $($_.Exception.Message)" -ForegroundColor Red
    }
} else {
    Write-Host "✅ Port $port is free" -ForegroundColor Green
}

# Chạy lại Deno server
Write-Host "🚀 Starting Deno server (deno task dev)..." -ForegroundColor Cyan
Set-Location $serverDir
deno task dev
