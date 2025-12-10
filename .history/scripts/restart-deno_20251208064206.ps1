# scripts/restart-deno.ps1
param(
    [int]$Port = 8787  # nhớ trùng port với Deno.serve
)

# Thư mục chứa Deno server (thư mục "deno-server" nằm cùng level với scripts)
$serverDir = Join-Path $PSScriptRoot "..\deno-server"

Write-Host "=== Restart Deno server (port $Port) ==="

# Tìm process đang chiếm port
$connection = Get-NetTCPConnection -LocalPort $Port -ErrorAction SilentlyContinue |
              Select-Object -First 1

if ($connection) {
    $pid = $connection.OwningProcess
    Write-Host "Port $Port is in use by PID $pid. Killing..."

    try {
        Stop-Process -Id $pid -Force -ErrorAction Stop
        Start-Sleep -Seconds 1
        Write-Host "Killed process $pid."
    }
    catch {
        Write-Host ("Failed to kill process {0}: {1}" -f $pid, $_.Exception.Message)
    }
}
else {
    Write-Host "Port $Port is free, no process using it."
}

# Chạy lại Deno server
Write-Host "Starting Deno server (deno task dev)..."
Set-Location $serverDir
deno task dev
