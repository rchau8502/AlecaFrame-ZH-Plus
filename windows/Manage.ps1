[CmdletBinding()]
param(
  [Parameter(Mandatory)][ValidateSet('Install','Restore')][string]$Mode,
  [string]$Folder
)
$ErrorActionPreference = 'Stop'
if (!$Folder) { $Folder = Split-Path -Parent $PSScriptRoot }
$original = '@ORIGINAL@'
$previousPlus = 'a56a838e4744c9c0b925b28c9e046a54eb86512b64e4d3c1e063d44d7b99ea46'
$updated = '@UPDATED@'
function Get-VerifiedHash([string]$Path) {
  $entry = Get-Item -LiteralPath $Path -Force
  if ($entry.PSIsContainer -or ($entry.Attributes -band [IO.FileAttributes]::ReparsePoint)) {
    throw "文件路径异常，已停止。"
  }
  $hash = [Security.Cryptography.SHA256]::Create()
  try {
    $stream = [IO.File]::OpenRead($entry.FullName)
    try { return [BitConverter]::ToString($hash.ComputeHash($stream)).Replace('-', '') }
    finally { $stream.Dispose() }
  } finally { $hash.Dispose() }
}
$target = Join-Path $Folder 'alecaframe-zh-cn.js'
$items = Join-Path $Folder 'alecaframe-zh-cn-items.js'
$source = Join-Path $PSScriptRoot 'alecaframe-zh-cn.js'
$backup = "$target.plus.bak"
if (!(Test-Path -LiteralPath (Join-Path $Folder 'Start-AlecaFrame-ZH.ps1') -PathType Leaf)) {
  throw "请把整个 AlecaFrame-ZH-Plus 文件夹放入社区补丁目录，和 Start-AlecaFrame-ZH.ps1 并列。"
}
if ((Get-Item -LiteralPath $Folder).Attributes -band [IO.FileAttributes]::ReparsePoint) { throw '目录不能是链接。' }
$current = Get-VerifiedHash $target
if ($Mode -eq 'Install') {
  if ((Get-VerifiedHash $source) -ne $updated -or (Get-VerifiedHash $items) -ne '@ITEMS@') {
    throw '增强文件或词典版本不匹配，没有覆盖任何文件。'
  }
  if ($current -eq $updated -and (Get-VerifiedHash $backup) -eq $original) { Write-Host '已安装此版本。'; return }
  if ($current -notin @($original, $previousPlus)) { throw '社区补丁版本不匹配，已保留现有文件。' }
  if (!(Test-Path -LiteralPath $backup)) {
    if ($current -ne $original) { throw '未找到社区原版备份，已取消升级。' }
    [IO.File]::Copy($target,$backup,$false)
  }
  $expected = $updated
} else {
  if ($current -eq $original) { Write-Host '已经是社区原版。'; return }
  if ($current -ne $updated) { throw '文件已被其他程序更改，未覆盖。' }
  $source = $backup
  $expected = $original
}
if ((Get-VerifiedHash $backup) -ne $original) { throw '备份校验失败，未覆盖。' }
$temp = Join-Path $Folder ([IO.Path]::GetRandomFileName())
try {
  [IO.File]::Copy($source,$temp,$false)
  if ((Get-VerifiedHash $temp) -ne $expected -or (Get-VerifiedHash $target) -ne $current) { throw '写入前校验失败。' }
  # Windows PowerShell 5.1 converts a null string argument into an empty path.
  $previous = Join-Path $Folder ([IO.Path]::GetRandomFileName())
  [IO.File]::Replace($temp,$target,$previous)
  if ((Get-VerifiedHash $previous) -ne $current) { throw "原文件已被并发修改，另存于 $previous" }
  if ((Get-VerifiedHash $target) -ne $expected) { throw '写入后校验失败，请检查备份。' }
  Remove-Item -LiteralPath $previous
} finally {
  if (Test-Path -LiteralPath $temp -PathType Leaf) { Remove-Item -LiteralPath $temp }
}
if ($Mode -eq 'Install') { Write-Host '中文增强已安装。下次启动社区补丁时生效。' }
else { Write-Host '已还原社区补丁。' }
