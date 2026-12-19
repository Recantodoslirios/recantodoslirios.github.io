# Reduz uma foto para o site (lado maior até $Max px, JPEG qualidade $Q) e grava no destino.
#   powershell -ExecutionPolicy Bypass -File ferramentas\otimizar-foto.ps1 -Origem foto.jpg -Destino assets\img\nome.jpg
param([Parameter(Mandatory)][string]$Origem, [Parameter(Mandatory)][string]$Destino, [int]$Max = 1800, [int]$Q = 82)
Add-Type -AssemblyName System.Drawing
$img = [System.Drawing.Image]::FromFile((Resolve-Path -LiteralPath $Origem))
try {
  # respeita a orientação gravada pela câmera (EXIF 0x0112)
  if ($img.PropertyIdList -contains 0x0112) {
    switch ($img.GetPropertyItem(0x0112).Value[0]) {
      3 { $img.RotateFlip('Rotate180FlipNone') } 6 { $img.RotateFlip('Rotate90FlipNone') } 8 { $img.RotateFlip('Rotate270FlipNone') }
    }
  }
  # 1.0 (e não 1): com um inteiro, o PowerShell escolhe Min(int, int) e arredonda a escala para 1
  $s = [math]::Min(1.0, [double]$Max / [math]::Max($img.Width, $img.Height))
  $w = [int][math]::Round($img.Width * $s); $h = [int][math]::Round($img.Height * $s)
  $bmp = New-Object System.Drawing.Bitmap $w, $h
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.InterpolationMode = 'HighQualityBicubic'; $g.SmoothingMode = 'HighQuality'; $g.PixelOffsetMode = 'HighQuality'
  $g.DrawImage($img, 0, 0, $w, $h)
  $enc = [System.Drawing.Imaging.ImageCodecInfo]::GetImageEncoders() | Where-Object { $_.MimeType -eq 'image/jpeg' }
  $p = New-Object System.Drawing.Imaging.EncoderParameters 1
  $p.Param[0] = New-Object System.Drawing.Imaging.EncoderParameter ([System.Drawing.Imaging.Encoder]::Quality), ([long]$Q)
  $dir = Split-Path -Parent $Destino; if ($dir -and -not (Test-Path $dir)) { New-Item -ItemType Directory -Force $dir | Out-Null }
  $bmp.Save($Destino, $enc, $p)
  $g.Dispose(); $bmp.Dispose()
  "{0}  {1}x{2}  {3:N0} KB" -f (Split-Path -Leaf $Destino), $w, $h, ((Get-Item $Destino).Length / 1KB)
} finally { $img.Dispose() }
