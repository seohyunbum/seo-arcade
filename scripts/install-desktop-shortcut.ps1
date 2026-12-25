# 바탕화면에 「SEO 오락실」 아이콘을 만듭니다 (Edge 앱 창으로 배포 주소를 엽니다).
$ErrorActionPreference = "Stop"
$edge = @(${env:ProgramFiles(x86)}, $env:ProgramFiles, $env:LOCALAPPDATA) |
    ForEach-Object { Join-Path $_ "Microsoft\Edge\Application\msedge.exe" } |
    Where-Object { Test-Path -LiteralPath $_ } | Select-Object -First 1
if (-not $edge) { throw "Microsoft Edge를 찾을 수 없습니다." }
$link = Join-Path ([Environment]::GetFolderPath("Desktop")) "SEO 오락실.lnk"
$s = (New-Object -ComObject WScript.Shell).CreateShortcut($link)
$s.TargetPath = $edge
$s.Arguments = "--app=https://seohyunbum.github.io/seo-arcade/ --start-maximized"
$s.WorkingDirectory = $PSScriptRoot
$s.IconLocation = (Join-Path $PSScriptRoot "desktop.ico") + ",0"
$s.Description = "아이와 함께 만든 게임 여덟 개"
$s.WindowStyle = 3
$s.Save()
Write-Output "만들었습니다: $link"
