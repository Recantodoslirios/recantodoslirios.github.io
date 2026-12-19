# Servidor local para visualizar o site no computador (sem instalar nada).
#   powershell -ExecutionPolicy Bypass -File ferramentas\servidor-local.ps1
# Depois abra http://localhost:8080 no navegador. Ctrl+C para parar.
# Observação: formulários (Netlify Forms) e a sincronização iCal só funcionam no site publicado.
param([int]$Porta = 8080)
$root = Split-Path -Parent $PSScriptRoot
$mime = @{ '.html'='text/html; charset=utf-8'; '.css'='text/css; charset=utf-8'; '.js'='application/javascript; charset=utf-8';
  '.json'='application/json; charset=utf-8'; '.yml'='text/yaml; charset=utf-8'; '.png'='image/png'; '.jpg'='image/jpeg';
  '.jpeg'='image/jpeg'; '.webp'='image/webp'; '.svg'='image/svg+xml'; '.mp4'='video/mp4'; '.txt'='text/plain; charset=utf-8'; '.ico'='image/x-icon' }
$l = New-Object System.Net.HttpListener
$l.Prefixes.Add("http://localhost:$Porta/")
$l.Start()
Write-Host "Recanto dos Lírios rodando em http://localhost:$Porta  (Ctrl+C para parar)"
try {
  while ($l.IsListening) {
    $ctx = $l.GetContext(); $req = $ctx.Request; $res = $ctx.Response
    try {
      $rel = [Uri]::UnescapeDataString($req.Url.AbsolutePath).TrimStart('/').Replace('/', '\')
      $path = [IO.Path]::GetFullPath((Join-Path $root $rel))
      if (-not $path.StartsWith($root)) { $res.StatusCode = 403; $res.Close(); continue }
      if (Test-Path $path -PathType Container) { $path = Join-Path $path 'index.html' }
      $status = 200
      if ($req.HttpMethod -ne 'GET' -and $req.HttpMethod -ne 'HEAD') { $res.StatusCode = 405; $res.Close(); continue }
      if (-not (Test-Path $path -PathType Leaf)) { $path = Join-Path $root '404.html'; $status = 404 }
      $bytes = [IO.File]::ReadAllBytes($path)
      $ext = [IO.Path]::GetExtension($path).ToLower()
      $res.StatusCode = $status
      $res.ContentType = if ($mime[$ext]) { $mime[$ext] } else { 'application/octet-stream' }
      $res.Headers.Add('Cache-Control', 'no-cache')
      $res.ContentLength64 = $bytes.Length
      $res.OutputStream.Write($bytes, 0, $bytes.Length)
    } catch { $res.StatusCode = 500 }
    $res.Close()
  }
} finally { $l.Stop() }
