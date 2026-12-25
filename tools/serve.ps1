# Shows the site on this computer only: http://127.0.0.1:<Port>/
param([int]$Port = 8935)
$root = Split-Path $PSScriptRoot -Parent
$l = New-Object System.Net.HttpListener; $l.Prefixes.Add("http://127.0.0.1:$Port/"); $l.Start(); Write-Host "http://127.0.0.1:$Port/"
$mime = @{ '.html' = 'text/html; charset=utf-8'; '.js' = 'text/javascript; charset=utf-8'; '.css' = 'text/css; charset=utf-8'; '.png' = 'image/png'; '.jpg' = 'image/jpeg'; '.mp4' = 'video/mp4'; '.xml' = 'application/xml'; '.txt' = 'text/plain' }
while ($l.IsListening) {
  $ctx = $l.GetContext()
  try {
    $f = [IO.Path]::GetFullPath((Join-Path $root ([Uri]::UnescapeDataString($ctx.Request.Url.LocalPath)).TrimStart('/')))
    if (Test-Path $f -PathType Container) { $f = Join-Path $f 'index.html' }
    if ($f.StartsWith($root + '\') -and (Test-Path $f -PathType Leaf)) {
      $b = [IO.File]::ReadAllBytes($f); $t = $mime[[IO.Path]::GetExtension($f)]; if (-not $t) { $t = 'application/octet-stream' }
      $ctx.Response.ContentType = $t; $ctx.Response.ContentLength64 = $b.Length; $ctx.Response.OutputStream.Write($b, 0, $b.Length)
    } else { $ctx.Response.StatusCode = 404 }
  } catch {} finally { try { $ctx.Response.Close() } catch {} }
}
