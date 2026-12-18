# Run with Windows PowerShell 5.1 after node build.mjs. ZH_SOURCE must point
# to a pristine community directory. Test only copies in an isolated folder.
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$dir = Join-Path "$root\dist" ("test folder " + [guid]::NewGuid().ToString("N"))
New-Item -Path $dir -ItemType Directory | Out-Null
$ui = 'alecaframe-zh-cn.js'
$items = 'alecaframe-zh-cn-items.js'
$addon = Join-Path $dir 'AlecaFrame-ZH-Plus'
Copy-Item -LiteralPath "$root\dist\AlecaFrame-ZH-Plus" -Destination $dir -Recurse
Copy-Item -LiteralPath "$env:ZH_SOURCE\$ui","$env:ZH_SOURCE\$items" -Destination $dir
New-Item -Path "$dir\Start-AlecaFrame-ZH.ps1" -ItemType File | Out-Null
function Get-Digest($path) { (Get-FileHash -LiteralPath $path).Hash }
function Assert-Same($actual, $expected) { if ($actual -ne $expected) { throw "Expected $expected but got $actual" } }
function Assert-Rejected($mode) {
  $before = Get-Digest "$dir\$ui"
  $rejected = $false
  try { & "$addon\Manage.ps1" -Mode $mode } catch { $rejected = $true }
  Assert-Same $rejected $true
  Assert-Same (Get-Digest "$dir\$ui") $before
}
$original = Get-Digest "$dir\$ui"
$updated = Get-Digest "$addon\$ui"
foreach ($step in 'Install','Install','Restore','Restore') {
  & "$addon\Manage.ps1" -Mode $step
  if ($step -eq 'Install') { Assert-Same (Get-Digest "$dir\$ui") $updated }
  else { Assert-Same (Get-Digest "$dir\$ui") $original }
  Assert-Same (Get-Digest "$dir\$ui.plus.bak") $original
}
Add-Content -LiteralPath "$dir\$ui" -Value 'local changes'
Assert-Rejected Install
Assert-Rejected Restore
Copy-Item -LiteralPath "$env:ZH_SOURCE\$ui" -Destination $dir -Force
Add-Content -LiteralPath "$addon\$ui" -Value 'changed package'
Assert-Rejected Install
Copy-Item -LiteralPath "$root\dist\AlecaFrame-ZH-Plus\$ui" -Destination $addon -Force
Add-Content -LiteralPath "$dir\$ui.plus.bak" -Value 'changed backup'
Assert-Rejected Install
Write-Host 'PASS: install, repeat, restore, repeat, edited target x2, release, backup.'
