$ErrorActionPreference = "Stop"
Add-Type -AssemblyName System.Drawing

$rootDir = Split-Path -Parent $PSScriptRoot
$tplDir = Join-Path $rootDir "storage\templates"
if (!(Test-Path $tplDir)) {
  New-Item -ItemType Directory -Path $tplDir -Force | Out-Null
}

# Standar Photostrip: 5 cm x 15 cm (2 x 6 inci) = 600 x 1800 px @ 300 DPI (1 Strip isi 3 Foto)
# Dicetak 2 Strip berdampingan pada 1 Kertas 4R (10 cm x 15 cm / 4 x 6 inci = 1200 x 1800 px) -> Total 6 Foto Berbeda
$stripLayout = @{
  w = 600; h = 1800; footerY = 1625; headerY = 68; isStrip = $true
  slots = @(
    @{ x = 62; y = 155; w = 476; h = 415; r = 4 },
    @{ x = 62; y = 635; w = 476; h = 415; r = 4 },
    @{ x = 62; y = 1115; w = 476; h = 415; r = 4 }
  )
}

function Color-FromHex([string]$hex, [int]$alpha = 255) {
  $clean = $hex.TrimStart('#')
  $r = [Convert]::ToInt32($clean.Substring(0,2), 16)
  $g = [Convert]::ToInt32($clean.Substring(2,2), 16)
  $b = [Convert]::ToInt32($clean.Substring(4,2), 16)
  return [System.Drawing.Color]::FromArgb($alpha, $r, $g, $b)
}

function New-RoundedRectPath([int]$x, [int]$y, [int]$w, [int]$h, [int]$r) {
  $path = New-Object System.Drawing.Drawing2D.GraphicsPath
  $d = $r * 2
  if ($d -le 0) {
    $path.AddRectangle((New-Object System.Drawing.Rectangle($x, $y, $w, $h)))
    return $path
  }
  $path.AddArc($x, $y, $d, $d, 180, 90)
  $path.AddArc($x + $w - $d, $y, $d, $d, 270, 90)
  $path.AddArc($x + $w - $d, $y + $h - $d, $d, $d, 0, 90)
  $path.AddArc($x, $y + $h - $d, $d, $d, 90, 90)
  $path.CloseFigure()
  return $path
}

function Draw-SketchBrushFrame($g, $s, [string]$hexColor) {
  $colMain = Color-FromHex $hexColor 245
  $colSoft = Color-FromHex $hexColor 150
  $penThick = New-Object System.Drawing.Pen($colMain, 6.5)
  $penThin  = New-Object System.Drawing.Pen($colSoft, 2.8)
  $penInner = New-Object System.Drawing.Pen($colMain, 2.2)

  $x = [float]$s.x; $y = [float]$s.y; $w = [float]$s.w; $h = [float]$s.h
  $g.DrawRectangle($penThick, $x - 3, $y - 3, $w + 6, $h + 6)
  $g.DrawRectangle($penInner, $x + 5, $y + 5, $w - 10, $h - 10)
  $g.DrawLine($penThin, $x - 12, $y - 8, $x + $w + 14, $y - 5)
  $g.DrawLine($penThin, $x - 10, $y + $h + 9, $x + $w + 12, $y + $h + 6)
  $g.DrawLine($penThin, $x - 9, $y - 10, $x - 6, $y + $h + 12)
  $g.DrawLine($penThin, $x + $w + 9, $y - 8, $x + $w + 6, $y + $h + 10)
  $g.DrawLine($penThick, $x - 10, $y, $x + 28, $y - 6)
  $g.DrawLine($penThick, $x + $w - 28, $y + $h + 6, $x + $w + 10, $y + $h)

  $penThick.Dispose(); $penThin.Dispose(); $penInner.Dispose()
}

function Draw-ElegantLuxuryFrame($g, $s, [string]$hexGold, [string]$hexAccent) {
  $colGold = Color-FromHex $hexGold 245
  $colSoft = Color-FromHex $hexAccent 190
  $penOuter = New-Object System.Drawing.Pen($colGold, 4.5)
  $penInner = New-Object System.Drawing.Pen($colSoft, 1.8)
  $brushGold = New-Object System.Drawing.SolidBrush($colGold)

  $x = [float]$s.x; $y = [float]$s.y; $w = [float]$s.w; $h = [float]$s.h
  $g.DrawRectangle($penOuter, $x - 2, $y - 2, $w + 4, $h + 4)
  $g.DrawRectangle($penInner, $x + 10, $y + 10, $w - 20, $h - 20)
  $g.DrawRectangle($penInner, $x - 9, $y - 9, $w + 18, $h + 18)

  $corners = @(
    @($x, $y, 1, 1),
    @(($x + $w), $y, -1, 1),
    @($x, ($y + $h), 1, -1),
    @(($x + $w), ($y + $h), -1, -1)
  )
  foreach ($corner in $corners) {
    $cx = [float]$corner[0]; $cy = [float]$corner[1]; $dx = [float]$corner[2]; $dy = [float]$corner[3]
    $g.DrawLine($penOuter, $cx, $cy + ($dy * 16), $cx + ($dx * 16), $cy)
    $g.FillEllipse($brushGold, $cx + ($dx * 10) - 4, $cy + ($dy * 10) - 4, 8, 8)
  }

  $penOuter.Dispose(); $penInner.Dispose(); $brushGold.Dispose()
}

function Draw-SparkleStar($g, [float]$cx, [float]$cy, [float]$radius, [System.Drawing.Color]$col) {
  $inner = $radius * 0.22
  [System.Drawing.PointF[]]$pts = @(
    [System.Drawing.PointF]::new($cx, $cy - $radius),
    [System.Drawing.PointF]::new($cx + $inner, $cy - $inner),
    [System.Drawing.PointF]::new($cx + $radius, $cy),
    [System.Drawing.PointF]::new($cx + $inner, $cy + $inner),
    [System.Drawing.PointF]::new($cx, $cy + $radius),
    [System.Drawing.PointF]::new($cx - $inner, $cy + $inner),
    [System.Drawing.PointF]::new($cx - $radius, $cy),
    [System.Drawing.PointF]::new($cx - $inner, $cy - $inner)
  )
  $b = New-Object System.Drawing.SolidBrush($col)
  $g.FillPolygon($b, $pts)
  $b.Dispose()
}

function Draw-BotanicalSprig($g, [float]$cx, [float]$cy, [float]$dirX, [float]$dirY, [System.Drawing.Color]$col) {
  $penStem = New-Object System.Drawing.Pen($col, 2.8)
  $brushFill = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(200, $col.R, $col.G, $col.B))

  $g.DrawBezier(
    $penStem,
    $cx, $cy,
    $cx + ($dirX * 25), $cy + ($dirY * 15),
    $cx + ($dirX * 50), $cy + ($dirY * 45),
    $cx + ($dirX * 75), $cy + ($dirY * 70)
  )

  for ($i = 1; $i -le 3; $i++) {
    $lx = $cx + ($dirX * 20 * $i)
    $ly = $cy + ($dirY * 18 * $i)
    $g.FillEllipse($brushFill, $lx - 10, $ly - 6, 20, 11)
    $g.FillEllipse($brushFill, $lx - 6, $ly - 12, 11, 20)
  }

  $penStem.Dispose(); $brushFill.Dispose()
}

# 12 Template Photostrip 5x15 cm (2x6 inci) 3-Pose (Dicetak 2 Strip = 6 Foto Berbeda di Kertas 4R)
$templatesToBuild = @(
  @{ id="png_strip3_wedding_gold"; name="Royal Champagne Botanical"; category="Wedding & Elegant"; layoutId="strip-3"; c1="#121110"; c2="#1c1917"; border="#d4af37"; text="#fef08a"; style="elegant-botanical"; slotColors=@("#d4af37","#f3e5ab","#d4af37"); badge="THE ROYAL COLLECTION" },
  @{ id="png_strip3_street_doodle"; name="Monochrome Street Doodle"; category="Artistic & Expressive"; layoutId="strip-3"; c1="#090a0c"; c2="#111318"; border="#38bdf8"; text="#ffffff"; style="street-sketch"; slotColors=@("#67e8f9","#ffffff","#f472b6"); badge="STUDIO EXPRESS" },
  @{ id="png_strip3_ivory_editorial"; name="Editorial Vogue Ivory"; category="Wedding & Elegant"; layoutId="strip-3"; c1="#f7f4ef"; c2="#ede8df"; border="#1c1917"; text="#1c1917"; style="editorial-luxury"; slotColors=@("#1c1917","#78350f","#1c1917"); badge="FINE ART EDITION" },
  @{ id="png_strip3_celestial_noir"; name="Celestial Midnight Gold"; category="Wedding & Elegant"; layoutId="strip-3"; c1="#0b1120"; c2="#172554"; border="#fbbf24"; text="#fef3c7"; style="celestial-gold"; slotColors=@("#fbbf24","#e2e8f0","#fbbf24"); badge="STARLIGHT MEMORIES" },
  @{ id="png_strip3_sakura_pink"; name="Rose Gold Watercolor"; category="Cute & Pastel"; layoutId="strip-3"; c1="#fff1f2"; c2="#ffe4e6"; border="#be123c"; text="#881337"; style="elegant-botanical"; slotColors=@("#fda4af","#e11d48","#fda4af"); badge="LA VIE EN ROSE" },
  @{ id="png_strip3_kodak_film"; name="Analog Cinema 35mm"; category="Retro & Film"; layoutId="strip-3"; c1="#0a0a0a"; c2="#171717"; border="#f59e0b"; text="#fbbf24"; style="film-strip"; slotColors=@("#f59e0b","#fbbf24","#f59e0b"); badge="KODAK PORTRA 400" },
  @{ id="png_strip3_emerald_gala"; name="Emerald Velvet & Gold"; category="Wedding & Elegant"; layoutId="strip-3"; c1="#042f2e"; c2="#064e3b"; border="#d4af37"; text="#fef08a"; style="celestial-gold"; slotColors=@("#d4af37","#a7f3d0","#d4af37"); badge="EMERALD SOIREE" },
  @{ id="png_strip3_cashmere_latte"; name="Warm Cashmere Editorial"; category="Wedding & Elegant"; layoutId="strip-3"; c1="#f5ebe6"; c2="#e6d5c3"; border="#78350f"; text="#451a03"; style="editorial-luxury"; slotColors=@("#78350f","#1c1917","#78350f"); badge="TIMELESS STORIES" },
  @{ id="png_strip3_pearl_silk"; name="Pearl Silk Minimalist"; category="Korean Aesthetic"; layoutId="strip-3"; c1="#f8fafc"; c2="#e2e8f0"; border="#334155"; text="#0f172a"; style="editorial-luxury"; slotColors=@("#475569","#0f172a","#475569"); badge="PURE AESTHETIC" },
  @{ id="png_strip3_urban_pop"; name="Neon Pop Sketch"; category="Artistic & Expressive"; layoutId="strip-3"; c1="#0f172a"; c2="#1e1b4b"; border="#38bdf8"; text="#f8fafc"; style="street-sketch"; slotColors=@("#2dd4bf","#facc15","#f472b6"); badge="GOOD VIBES ONLY" },
  @{ id="png_strip3_crimson_gala"; name="Crimson Velvet Gold"; category="Wedding & Elegant"; layoutId="strip-3"; c1="#450a0a"; c2="#2a0404"; border="#fbbf24"; text="#fde68a"; style="elegant-botanical"; slotColors=@("#fbbf24","#fca5a5","#fbbf24"); badge="ROYAL GALA" },
  @{ id="png_strip3_botanical_sage"; name="Botanical Garden Sage"; category="Korean Aesthetic"; layoutId="strip-3"; c1="#ecfdf5"; c2="#d1fae5"; border="#059669"; text="#064e3b"; style="elegant-botanical"; slotColors=@("#059669","#b45309","#059669"); badge="GARDEN MEMORIES" }
)

$metadataList = @()

foreach ($tpl in $templatesToBuild) {
  $lay = $stripLayout
  $W = $lay.w
  $H = $lay.h

  $bmp = New-Object System.Drawing.Bitmap($W, $H, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
  $g.TextRenderingHint = [System.Drawing.Text.TextRenderingHint]::AntiAliasGridFit

  $col1 = Color-FromHex $tpl.c1 255
  $col2 = Color-FromHex $tpl.c2 255
  $rectFull = New-Object System.Drawing.Rectangle(0, 0, $W, $H)
  $gradBrush = New-Object System.Drawing.Drawing2D.LinearGradientBrush($rectFull, $col1, $col2, 65.0)
  $g.FillRectangle($gradBrush, $rectFull)
  $gradBrush.Dispose()

  $borderCol = Color-FromHex $tpl.border 255
  $textCol = Color-FromHex $tpl.text 255

  if ($tpl.style -eq "street-sketch") {
    $penWhite = New-Object System.Drawing.Pen((Color-FromHex "#ffffff" 220), 6)
    $penPink  = New-Object System.Drawing.Pen((Color-FromHex "#f472b6" 220), 5)

    $g.DrawEllipse($penWhite, -45, -35, 195, 195)
    $g.DrawLine($penWhite, 35, 25, 42, 70)
    $g.DrawLine($penWhite, 75, 20, 82, 65)
    $g.DrawArc($penWhite, 5, 15, 115, 110, 15, 135)

    $brushWhite = New-Object System.Drawing.SolidBrush((Color-FromHex "#ffffff" 240))
    $g.FillEllipse($brushWhite, $W - 260, $H - 230, 340, 340)
    $brushWhite.Dispose()

    [System.Drawing.PointF[]]$ptsZigLeft = @(
      [System.Drawing.PointF]::new(-10, [float]($H * 0.48)),
      [System.Drawing.PointF]::new(48, [float]($H * 0.51)),
      [System.Drawing.PointF]::new(-5, [float]($H * 0.53)),
      [System.Drawing.PointF]::new(55, [float]($H * 0.56)),
      [System.Drawing.PointF]::new(-5, [float]($H * 0.59)),
      [System.Drawing.PointF]::new(65, [float]($H * 0.62))
    )
    $penBrushZig = New-Object System.Drawing.Pen((Color-FromHex "#ffffff" 235), 18)
    $penBrushZig.StartCap = [System.Drawing.Drawing2D.LineCap]::Round
    $penBrushZig.EndCap = [System.Drawing.Drawing2D.LineCap]::Round
    $penBrushZig.LineJoin = [System.Drawing.Drawing2D.LineJoin]::Round
    $g.DrawLines($penBrushZig, $ptsZigLeft)
    $penBrushZig.Dispose()

    $splatterBrush = New-Object System.Drawing.SolidBrush((Color-FromHex "#f472b6" 215))
    foreach ($sp in @( @(18, 560, 16), @(36, 585, 10), @(14, 605, 8), @(42, 615, 12), @(($W - 38), 220, 14), @(($W - 22), 245, 9) )) {
      $g.FillEllipse($splatterBrush, $sp[0], $sp[1], $sp[2], $sp[2])
    }
    $splatterBrush.Dispose()

    $g.DrawBezier($penPink, 10, $H - 40, 60, $H - 150, 90, $H - 40, 130, $H - 95)
    $g.DrawLine($penPink, 112, $H - 98, 132, $H - 96)
    $g.DrawLine($penPink, 132, $H - 96, 128, $H - 75)

    $penWhite.Dispose(); $penPink.Dispose()
  }
  elseif ($tpl.style -eq "elegant-botanical" -or $tpl.style -eq "celestial-gold") {
    $penHalo = New-Object System.Drawing.Pen((Color-FromHex $tpl.border 75), 2.5)
    $penHaloThin = New-Object System.Drawing.Pen((Color-FromHex $tpl.border 40), 1.2)
    $g.DrawEllipse($penHalo, -120, -120, 360, 360)
    $g.DrawEllipse($penHaloThin, -140, -140, 400, 400)
    $g.DrawEllipse($penHalo, $W - 240, $H - 240, 360, 360)
    $g.DrawEllipse($penHaloThin, $W - 260, $H - 260, 400, 400)

    $g.DrawRectangle($penHalo, 22, 22, $W - 44, $H - 44)
    $g.DrawRectangle($penHaloThin, 30, 30, $W - 60, $H - 60)

    $dustBrush = New-Object System.Drawing.SolidBrush((Color-FromHex $tpl.border 140))
    for ($i = 0; $i -lt 45; $i++) {
      $dx = ($i * 197) % ($W - 50) + 25
      $dy = ($i * 317) % ($H - 50) + 25
      $sz = ($i % 3) + 3
      $g.FillEllipse($dustBrush, $dx, $dy, $sz, $sz)
    }
    $dustBrush.Dispose()
    $penHalo.Dispose(); $penHaloThin.Dispose()
  }
  elseif ($tpl.style -eq "editorial-luxury") {
    $penEd = New-Object System.Drawing.Pen((Color-FromHex $tpl.border 180), 3)
    $penEdThin = New-Object System.Drawing.Pen((Color-FromHex $tpl.border 80), 1)
    $g.DrawRectangle($penEd, 24, 24, $W - 48, $H - 48)
    $g.DrawRectangle($penEdThin, 34, 34, $W - 68, $H - 68)
    $penEd.Dispose(); $penEdThin.Dispose()
  }
  elseif ($tpl.style -eq "film-strip") {
    $holeBrush = New-Object System.Drawing.SolidBrush((Color-FromHex "#ffffff" 220))
    for ($y = 40; $y -lt ($H - 40); $y += 58) {
      $g.FillRectangle($holeBrush, 16, $y, 22, 32)
      $g.FillRectangle($holeBrush, $W - 38, $y, 22, 32)
    }
    $holeBrush.Dispose()
  }

  # Punch out 3 transparent photo slots
  $g.CompositingMode = [System.Drawing.Drawing2D.CompositingMode]::SourceCopy
  $transparentBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(0, 0, 0, 0))
  foreach ($s in $lay.slots) {
    $path = New-RoundedRectPath $s.x $s.y $s.w $s.h $s.r
    $g.FillPath($transparentBrush, $path)
    $path.Dispose()
  }
  $transparentBrush.Dispose()

  # Foreground overlapping borders & ornaments
  $g.CompositingMode = [System.Drawing.Drawing2D.CompositingMode]::SourceOver
  for ($idx = 0; $idx -lt $lay.slots.Count; $idx++) {
    $s = $lay.slots[$idx]
    $slotHex = $tpl.slotColors[$idx % $tpl.slotColors.Count]

    if ($tpl.style -eq "street-sketch") {
      Draw-SketchBrushFrame $g $s $slotHex
      if ($idx -eq 1) {
        Draw-SparkleStar $g ($s.x + $s.w + 8) ($s.y + $s.h * 0.5) 28 (Color-FromHex "#67e8f9" 230)
      }
    } else {
      Draw-ElegantLuxuryFrame $g $s $slotHex $tpl.border
      $accCol = Color-FromHex $slotHex 235
      if ($idx % 2 -eq 0) {
        Draw-BotanicalSprig $g ($s.x - 4) ($s.y + 10) 1 1 $accCol
        Draw-SparkleStar $g ($s.x + $s.w - 4) ($s.y + $s.h - 4) 18 $accCol
      } else {
        Draw-BotanicalSprig $g ($s.x + $s.w + 4) ($s.y + 10) -1 1 $accCol
        Draw-SparkleStar $g ($s.x + 4) ($s.y + $s.h - 4) 18 $accCol
      }
    }
  }

  # Tilted signature overlapping between Pose 2 and Pose 3
  $sTarget = $lay.slots[1]
  $g.TranslateTransform(($sTarget.x + $sTarget.w - 135), ($sTarget.y + $sTarget.h - 14))
  $g.RotateTransform(-14)
  $sigFont = New-Object System.Drawing.Font("Georgia", 24, ([System.Drawing.FontStyle]::Bold -bor [System.Drawing.FontStyle]::Italic))
  $sigBrush = New-Object System.Drawing.SolidBrush($textCol)
  $g.DrawString("Memories", $sigFont, $sigBrush, 0, 0)
  $sigFont.Dispose(); $sigBrush.Dispose()
  $g.ResetTransform()

  # Top header
  $sf = New-Object System.Drawing.StringFormat
  $sf.Alignment = [System.Drawing.StringAlignment]::Center
  $sf.LineAlignment = [System.Drawing.StringAlignment]::Center
  $textBrush = New-Object System.Drawing.SolidBrush($textCol)
  $fontHeader = New-Object System.Drawing.Font("Georgia", 19, [System.Drawing.FontStyle]::Bold)
  $g.DrawString($tpl.badge, $fontHeader, $textBrush, [float]($W / 2), [float]$lay.headerY, $sf)
  $fontHeader.Dispose(); $textBrush.Dispose(); $sf.Dispose()

  $fileName = "$($tpl.id).png"
  $filePath = Join-Path $tplDir $fileName
  $bmp.Save($filePath, [System.Drawing.Imaging.ImageFormat]::Png)
  $g.Dispose(); $bmp.Dispose()

  $metadataList += [PSCustomObject]@{
    id = $tpl.id
    name = $tpl.name
    category = $tpl.category
    layoutId = "strip-3"
    overlayUrl = "/storage/templates/$fileName"
    bgColor = $tpl.c1
    textColor = $tpl.text
    borderColor = $tpl.border
    createdAt = (Get-Date).ToString("o")
  }
}

$jsonPath = Join-Path $tplDir "custom_templates.json"
$jsonContent = $metadataList | ConvertTo-Json -Depth 5
[System.IO.File]::WriteAllText($jsonPath, $jsonContent, (New-Object System.Text.UTF8Encoding($false)))
Write-Output "GENERATED_PHOTOSTRIP_TEMPLATES: $($metadataList.Count)"
