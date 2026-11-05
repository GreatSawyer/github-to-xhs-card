# sync.ps1 — 把根目录的 css/js 源码同步到 extension/（扩展副本）
# 用法：改动根目录 css/style.css 或 js/*.js 后，在仓库根目录运行 .\sync.ps1
# 注意：js/app.js 的 URL 参数逻辑已合并进根目录源码（网页版无参数无感知），可整目录同步；
#       extension/index.html 是独立裁剪版（本地 html2canvas/favicon），不会被同步覆盖。

$root = $PSScriptRoot
$ext = Join-Path $root 'extension'

robocopy (Join-Path $root 'css') (Join-Path $ext 'css') /MIR /NJH /NJS /NDL /NP
robocopy (Join-Path $root 'js')  (Join-Path $ext 'js')  /MIR /NJH /NJS /NDL /NP

Write-Host "`n✅ 已同步 css/ 与 js/ 到 extension/。在 chrome://extensions 点击扩展的「重新加载」生效。" -ForegroundColor Green
