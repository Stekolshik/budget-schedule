# Генератор иконки приложения: неоновое кольцо на тёмном фоне.
# Запуск из корня проекта: powershell -NoProfile -ExecutionPolicy Bypass -File scripts/make-icons.ps1
Add-Type -AssemblyName System.Drawing

$root = Join-Path (Split-Path $PSScriptRoot -Parent) "android/app/src/main/res"

function New-Pen([System.Drawing.Color]$col, [double]$w) {
  $p = New-Object System.Drawing.Pen($col, $w)
  $p.StartCap = [System.Drawing.Drawing2D.LineCap]::Round
  $p.EndCap   = [System.Drawing.Drawing2D.LineCap]::Round
  $p
}

# кольцо: сегменты (старт°, дуга°) из -90 (верх), по часовой
$segments = @(
  @{ s = -90; e = 115; c = [System.Drawing.Color]::FromArgb(255, 255, 46, 136) },   # розовый
  @{ s =  25; e =  95; c = [System.Drawing.Color]::FromArgb(255, 178, 107, 255) },  # фиолетовый
  @{ s = 120; e = 100; c = [System.Drawing.Color]::FromArgb(255, 0, 229, 255) },    # циан
  @{ s = 220; e =  50; c = [System.Drawing.Color]::FromArgb(255, 42, 255, 128) }    # остаток
)

function New-Ring([int]$size, [double]$rFrac, [double]$wFrac) {
  $bmp = New-Object System.Drawing.Bitmap($size, $size)
  $script:g = [System.Drawing.Graphics]::FromImage($bmp)
  $script:g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
  $bg = New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::FromArgb(255, 7, 7, 15))
  $script:g.FillRectangle($bg, 0, 0, $size, $size)

  $c = $size / 2.0
  $r = $size * $rFrac
  $w = $size * $wFrac
  $rect = [float]($c - $r), [float]($c - $r), [float](2 * $r), [float](2 * $r)

  $trackCol = [System.Drawing.Color]::FromArgb(30, 120, 140, 255)
  $track = New-Pen $trackCol $w
  $script:g.DrawEllipse($track, $rect[0], $rect[1], $rect[2], $rect[3])
  $track.Dispose()

  foreach ($seg in $segments) {
    $glow = New-Pen ([System.Drawing.Color]::FromArgb(30, $seg.c.R, $seg.c.G, $seg.c.B)) ($w * 1.45)
    $script:g.DrawArc($glow, $rect[0], $rect[1], $rect[2], $rect[3], [float]$seg.s, [float]$seg.e)
    $glow.Dispose()
  }
  foreach ($seg in $segments) {
    $pen = New-Pen $seg.c $w
    $script:g.DrawArc($pen, $rect[0], $rect[1], $rect[2], $rect[3], [float]$seg.s, [float]$seg.e)
    $pen.Dispose()
  }
  $script:g.Dispose()
  $bmp
}

function Save-Resized($src, [string]$rel, [int]$s) {
  $path = Join-Path $root $rel
  $dst = New-Object System.Drawing.Bitmap($src, $s, $s)
  $dst.Save($path, [System.Drawing.Imaging.ImageFormat]::Png)
  $dst.Dispose()
  Write-Host "ok $rel ($s px)"
}

$legacy = New-Ring 1024 0.38 0.12
$foreground = New-Ring 1024 0.27 0.085

$launcherDensities = @{ 'mipmap-mdpi' = 48; 'mipmap-hdpi' = 72; 'mipmap-xhdpi' = 96; 'mipmap-xxhdpi' = 144; 'mipmap-xxxhdpi' = 192 }
$fgDensities       = @{ 'mipmap-mdpi' = 108; 'mipmap-hdpi' = 162; 'mipmap-xhdpi' = 216; 'mipmap-xxhdpi' = 324; 'mipmap-xxxhdpi' = 432 }

foreach ($d in $launcherDensities.Keys) {
  Save-Resized $legacy "$d/ic_launcher.png" $launcherDensities[$d]
  Save-Resized $legacy "$d/ic_launcher_round.png" $launcherDensities[$d]
}
foreach ($d in $fgDensities.Keys) {
  Save-Resized $foreground "$d/ic_launcher_foreground.png" $fgDensities[$d]
}

$legacy.Dispose()
$foreground.Dispose()
Write-Host "Иконки готовы."
