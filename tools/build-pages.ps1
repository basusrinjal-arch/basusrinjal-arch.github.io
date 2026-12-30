# Builds /projects/<slug>/index.html, its link picture and /projects/style.css from index.html.
# Run after changing a project, a case study, or the page's styles:
#   powershell -ExecutionPolicy Bypass -File tools\build-pages.ps1
# Link sites remember pictures by address, so raise -Og when a picture should change.
param([int]$Og = 1, [int]$SitePort = 8935)
$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot -Parent; $utf8 = New-Object Text.UTF8Encoding $false
$chrome = @("$env:ProgramFiles\Google\Chrome\Application\chrome.exe", "${env:ProgramFiles(x86)}\Google\Chrome\Application\chrome.exe") | Where-Object { Test-Path $_ } | Select-Object -First 1
if (-not $chrome) { throw 'Google Chrome was not found.' }
. "$PSScriptRoot\chrome.ps1"
$script:Port = 9342
$profileDir = Join-Path $env:TEMP "portfolio-build-$PID"
$server = Start-Process powershell -PassThru -WindowStyle Hidden -ArgumentList "-NoProfile", "-ExecutionPolicy", "Bypass", "-File", "`"$PSScriptRoot\serve.ps1`"", "-Port", $SitePort
$browser = Start-Process $chrome -PassThru -ArgumentList '--headless=new', '--remote-debugging-port=9342', "`"--user-data-dir=$profileDir`"", '--no-first-run', '--hide-scrollbars', '--force-prefers-reduced-motion', '--force-color-profile=srgb', 'about:blank'
try {
  foreach ($i in 1..40) { try { [void](Invoke-WebRequest "http://127.0.0.1:$SitePort/robots.txt" -UseBasicParsing -TimeoutSec 2); [void](Invoke-RestMethod "http://127.0.0.1:9342/json" -TimeoutSec 2); break } catch { Start-Sleep -Milliseconds 300 } }
  $home1 = "http://127.0.0.1:$SitePort/"; $tpl = [IO.File]::ReadAllText("$PSScriptRoot\page-template.js", $utf8)
  Connect-Page $home1 1200 630 1
  $load = { param($q) [void]$c.Send('Page.navigate', "{`"url`":`"$home1`?b=$q`"}", 15000); Start-Sleep -Milliseconds 700
    [void](Wait-Js "document.readyState==='complete' && document.fonts.status==='loaded' && document.querySelectorAll('.proj').length" 20); [void](Invoke-Js ($tpl + ';1')) }
  & $load 'x'
  $css = Invoke-Js "document.querySelector('head style').textContent.trim()"
  [void](New-Item -ItemType Directory -Force "$root\projects")
  [IO.File]::WriteAllText("$root\projects\style.css", "/* Copied from index.html by tools/build-pages.ps1. */`n$css`n", $utf8)
  foreach ($x in ((Invoke-Js "DATA.projects.map(p=>p.id+' '+p.page.slug).join('|')") -split '\|')) {
    $id, $slug = $x -split ' '; $dir = "$root\projects\$slug"; [void](New-Item -ItemType Directory -Force $dir)
    & $load $id
    $html = Invoke-Js "buildPage('$id',$Og)"
    [IO.File]::WriteAllText("$dir\index.html", $html, $utf8)
    [void](Invoke-Js "showOg('$id')"); Save-Shot "$dir\og-$Og.png"
    "$slug  $([math]::Round($html.Length/1KB)) KB"
  }
  & $load "3d"
  [void](New-Item -ItemType Directory -Force "$root\projects\3d-views")
  [IO.File]::WriteAllText("$root\projects\3d-views\index.html", (Invoke-Js "build3d()"), $utf8)
  "3d-views"
} finally {
  try { [void]$c.Send('Browser.close', '{}', 3000) } catch {}
  if (-not $browser.WaitForExit(5000)) { Stop-Process -Id $browser.Id -Force }
  Stop-Process -Id $server.Id -Force -ErrorAction SilentlyContinue
  Start-Sleep 1; Remove-Item -Recurse -Force $profileDir -ErrorAction SilentlyContinue
}
