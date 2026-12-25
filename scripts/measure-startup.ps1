# Measures release binary startup time to visible main window and idle RAM (Section 16).
# Usage: powershell -File scripts/measure-startup.ps1 [-TimeoutSeconds 15] [-SettleSeconds 3] [-DryRun]

param(
  [int]$TimeoutSeconds = 15,
  [int]$SettleSeconds = 3,
  [switch]$DryRun
)

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$exe = Join-Path $root 'apps\desktop\src-tauri\target\release\valo-sens-lab.exe'

Write-Host "=== Valo Sens Lab — Startup & Idle RAM Measurement ==="
Write-Host "Date: $(Get-Date -Format 'yyyy-MM-ddTHH:mm:ssK')"
Write-Host "OS: $([System.Environment]::OSVersion.VersionString)"
Write-Host "Binary: $exe"

if (-not (Test-Path $exe)) {
  Write-Host "Status: Unavailable (run pnpm tauri build --no-bundle first)"
  exit 1
}

if ($DryRun) {
  Write-Host "DryRun: binary exists ($([math]::Round((Get-Item $exe).Length / 1MB, 2)) MB); launch skipped."
  exit 0
}

$sw = [System.Diagnostics.Stopwatch]::StartNew()
$proc = Start-Process -FilePath $exe -PassThru
$windowReadyMs = $null

try {
  while ($sw.Elapsed.TotalSeconds -lt $TimeoutSeconds) {
    $proc.Refresh()
    if ($proc.HasExited) {
      throw "Process exited early with code $($proc.ExitCode)"
    }
    if ($proc.MainWindowHandle -ne [IntPtr]::Zero -and -not [string]::IsNullOrEmpty($proc.MainWindowTitle)) {
      $windowReadyMs = $sw.ElapsedMilliseconds
      break
    }
    Start-Sleep -Milliseconds 50
  }

  if ($null -eq $windowReadyMs) {
    Write-Host "Window ready: Timed out after ${TimeoutSeconds}s"
  } else {
    Write-Host ("Window ready: {0} ms (title: '{1}')" -f $windowReadyMs, $proc.MainWindowTitle)
  }

  Start-Sleep -Seconds $SettleSeconds
  $proc.Refresh()
  $wsMb = [math]::Round($proc.WorkingSet64 / 1MB, 2)
  $privMb = [math]::Round($proc.PrivateMemorySize64 / 1MB, 2)
  Write-Host ("Idle RAM (after {0}s settle): working set {1} MB | private {2} MB (note: WebView2 child processes not summed)" -f $SettleSeconds, $wsMb, $privMb)
} finally {
  if ($proc -and -not $proc.HasExited) {
    Stop-Process -Id $proc.Id -Force
    Write-Host "Cleanup: closed process PID $($proc.Id)"
  }
}
