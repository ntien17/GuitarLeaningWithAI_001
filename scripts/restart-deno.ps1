param(
    [int]$Port = 8787  # trùng port với Deno.serve trong index.ts
)

# Thư mục chứa Deno server (thư mục "deno-server" nằm cùng cấp với "scripts")
$serverDir = Join-Path $PSScriptRoot "..\deno-server"

Write-Host "=== Restart Deno server (port $Port) ==="

# TÌM ĐƯỜNG DẪN DENO.EXE
$defaultDenoPath = Join-Path $env:USERPROFILE ".deno\bin\deno.exe"
if (Test-Path $defaultDenoPath) {
    $denoPath = $defaultDenoPath
} else {
    # fallback: thử tìm trong PATH
    $denoCmd = Get-Command deno -ErrorAction SilentlyContinue
    if ($denoCmd) {
        $denoPath = $denoCmd.Source
    } else {
        Write-Host "❌ Không tìm thấy Deno CLI. Hãy cài bằng:"
        Write-Host "   iwr https://deno.land/install.ps1 -useb | iex"
        exit 1
    }
}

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

# Gọi đúng file deno.exe
& $denoPath task dev
