# Measures frontend bundle, binary, and installer sizes (Section 16).
# Usage: pwsh -File scripts/measure-size.ps1 (or powershell -ExecutionPolicy Bypass -File scripts/measure-size.ps1)

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot

function Get-GzipBytes([string]$path) {
  $bytes = [System.IO.File]::ReadAllBytes($path)
  $ms = New-Object System.IO.MemoryStream
  $gz = New-Object System.IO.Compression.GZipStream($ms, [System.IO.Compression.CompressionMode]::Compress)
  $gz.Write($bytes, 0, $bytes.Length)
  $gz.Dispose()
  $len = $ms.ToArray().Length
  $ms.Dispose()
  return $len
}

Write-Host "=== Valo Sens Lab — Size Report ==="
Write-Host "Date: $(Get-Date -Format 'yyyy-MM-ddTHH:mm:ssK')"

$assetsDir = Join-Path $root 'apps\desktop\dist\assets'
if (Test-Path $assetsDir) {
  $files = Get-ChildItem $assetsDir -File
  $jsRaw = 0; $jsGz = 0; $jsCount = 0
  $cssRaw = 0; $cssGz = 0; $cssCount = 0
  $mapCount = 0
  foreach ($f in $files) {
    if ($f.Extension -eq '.js') {
      $jsCount++; $jsRaw += $f.Length; $jsGz += Get-GzipBytes $f.FullName
    } elseif ($f.Extension -eq '.css') {
      $cssCount++; $cssRaw += $f.Length; $cssGz += Get-GzipBytes $f.FullName
    } elseif ($f.Extension -eq '.map') {
      $mapCount++
    }
  }
  $totRaw = $jsRaw + $cssRaw
  $totGz = $jsGz + $cssGz
  Write-Host ("Assets: {0} JS, {1} CSS, {2} .map" -f $jsCount, $cssCount, $mapCount)
  Write-Host ("JS:    {0:N0} B ({1:N2} KB) | gzip {2:N0} B ({3:N2} KB)" -f $jsRaw, ($jsRaw / 1KB), $jsGz, ($jsGz / 1KB))
  Write-Host ("CSS:   {0:N0} B ({1:N2} KB) | gzip {2:N0} B ({3:N2} KB)" -f $cssRaw, ($cssRaw / 1KB), $cssGz, ($cssGz / 1KB))
  Write-Host ("Total: {0:N0} B ({1:N2} KB) | gzip {2:N0} B ({3:N2} KB)" -f $totRaw, ($totRaw / 1KB), $totGz, ($totGz / 1KB))
} else {
  Write-Host "Assets: Unavailable (run pnpm build first)"
}

foreach ($cfg in @('debug', 'release')) {
  $exe = Join-Path $root "apps\desktop\src-tauri\target\$cfg\valo-sens-lab.exe"
  if (Test-Path $exe) {
    $len = (Get-Item $exe).Length
    Write-Host ("Executable ($cfg): {0:N0} B ({1:N2} MB)" -f $len, ($len / 1MB))
  } else {
    Write-Host "Executable ($cfg): Unavailable"
  }
}

$bundleDir = Join-Path $root 'apps\desktop\src-tauri\target\release\bundle'
if (Test-Path $bundleDir) {
  $installers = Get-ChildItem $bundleDir -Recurse -File | Where-Object { $_.Extension -in '.exe', '.msi' }
  if ($installers) {
    foreach ($inst in $installers) {
      Write-Host ("Installer: {0} — {1:N0} B ({2:N2} MB)" -f $inst.Name, $inst.Length, ($inst.Length / 1MB))
    }
  } else {
    Write-Host "Installer: None found in bundle directory"
  }
} else {
  Write-Host "Installer: Unavailable (run pnpm tauri build with NSIS/WiX installed)"
}
