$ErrorActionPreference = 'Stop'
# Dot-source this, then: Connect-Page 'http...'; Invoke-Js '...'; Save-Shot 'x.png'
Add-Type -TypeDefinition @'
using System; using System.IO; using System.Text; using System.Threading; using System.Net.WebSockets; using System.Text.RegularExpressions;
public class Cdp {
  ClientWebSocket ws = new ClientWebSocket(); int id = 0;
  public Cdp(string url) { ws.Options.KeepAliveInterval = TimeSpan.FromSeconds(20); if (!ws.ConnectAsync(new Uri(url), CancellationToken.None).Wait(8000)) throw new Exception("connect timeout"); }
  public string Send(string method, string prms, int timeoutMs) {
    int my = ++id; byte[] b = Encoding.UTF8.GetBytes("{\"id\":" + my + ",\"method\":\"" + method + "\",\"params\":" + prms + "}");
    CancellationTokenSource cts = new CancellationTokenSource(timeoutMs);
    ws.SendAsync(new ArraySegment<byte>(b), WebSocketMessageType.Text, true, cts.Token).Wait();
    byte[] buf = new byte[1 << 18];
    while (true) {
      MemoryStream ms = new MemoryStream(); WebSocketReceiveResult r;
      do { var t = ws.ReceiveAsync(new ArraySegment<byte>(buf), cts.Token); t.Wait(); r = t.Result; ms.Write(buf, 0, r.Count); } while (!r.EndOfMessage);
      string s = Encoding.UTF8.GetString(ms.ToArray());
      if (s.StartsWith("{\"id\":" + my + ",")) return s;
    }
  }
  public void Shot(string prms, string path) {
    string s = Send("Page.captureScreenshot", prms, 20000); Match m = Regex.Match(s, "\"data\":\"([^\"]+)\"");
    if (!m.Success) throw new Exception(s.Substring(0, Math.Min(300, s.Length)));
    File.WriteAllBytes(path, Convert.FromBase64String(m.Groups[1].Value));
  }
}
'@
$script:Port = 9341
function Connect-Page($url, $w, $h, $scale, $theme = 'light') {
  $all = Invoke-RestMethod "http://127.0.0.1:$Port/json" -TimeoutSec 5; $t = @(foreach ($x in $all) { if ($x.type -eq 'page' -and $x.url -match '^(about:blank|https?://|file:)') { $x } })[0]
  $script:c = New-Object Cdp $t.webSocketDebuggerUrl
  [void]$c.Send('Page.enable', '{}', 5000)
  [void]$c.Send('Emulation.setDeviceMetricsOverride', "{`"width`":$w,`"height`":$h,`"deviceScaleFactor`":$scale,`"mobile`":false}", 5000)
  [void]$c.Send('Emulation.setEmulatedMedia', "{`"features`":[{`"name`":`"prefers-color-scheme`",`"value`":`"$theme`"}]}", 5000)
  if ($url) { [void]$c.Send('Page.navigate', "{`"url`":`"$url`"}", 15000); Start-Sleep -Milliseconds 1500 }
}
function Invoke-Js([string]$js, $timeout = 30000) {
  $r = $c.Send('Runtime.evaluate', (@{ expression = $js; awaitPromise = $true; returnByValue = $true; userGesture = $true } | ConvertTo-Json -Compress), $timeout) | ConvertFrom-Json
  if ($r.result.exceptionDetails) { throw ("JS: " + $r.result.exceptionDetails.exception.description) }
  $r.result.result.value
}
function Wait-Js([string]$js, $sec = 20) {
  $sw = [Diagnostics.Stopwatch]::StartNew()
  while ($sw.Elapsed.TotalSeconds -lt $sec) { if (Invoke-Js "!!($js)") { return $true }; Start-Sleep -Milliseconds 200 }
  Write-Output "TIMEOUT waiting for: $js"
}
function Save-Shot($path) { $c.Shot('{"format":"png"}', $path) }
