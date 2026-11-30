param(
  [Parameter(Mandatory=$true)][string]$ImagePath,
  [string]$PrinterName = "Default",
  [int]$Copies = 1,
  [string]$PaperSize = "4R"
)

$ErrorActionPreference = "Stop"
Add-Type -AssemblyName System.Drawing

if (!(Test-Path -LiteralPath $ImagePath)) {
  throw "File gambar tidak ditemukan: $ImagePath"
}

$numCopies = [Math]::Max(1, [Math]::Min(20, $Copies))
$img = [System.Drawing.Image]::FromFile($ImagePath)

try {
  $pd = New-Object System.Drawing.Printing.PrintDocument
  $pd.DocumentName = "Photobox_Print_$(Get-Date -Format 'HHmmss')"

  # Gunakan StandardPrintController agar tidak memunculkan pop-up status dialog Windows
  $pd.PrintController = New-Object System.Drawing.Printing.StandardPrintController

  # Pilih printer jika bukan 'Default'
  if (![string]::IsNullOrWhiteSpace($PrinterName) -and $PrinterName -ne "Default") {
    $pd.PrinterSettings.PrinterName = $PrinterName
    if (!$pd.PrinterSettings.IsValid) {
      throw "Printer '$PrinterName' tidak valid atau tidak ditemukan di Windows."
    }
  }

  # Set orientasi halaman mengikuti proporsi gambar
  if ($img.Width -gt $img.Height) {
    $pd.DefaultPageSettings.Landscape = $true
  } else {
    $pd.DefaultPageSettings.Landscape = $false
  }

  # Cari ukuran kertas 4R / 4x6 / A6 jika didukung driver printer
  if ($PaperSize -eq "4R" -or $PaperSize -eq "STRIP_2X6") {
    foreach ($ps in $pd.PrinterSettings.PaperSizes) {
      if ($ps.PaperName -match "4\s*x\s*6|4R|10\s*x\s*15|Hagaki|A6") {
        $pd.DefaultPageSettings.PaperSize = $ps
        break
      }
    }
  }

  $pd.DefaultPageSettings.Margins = New-Object System.Drawing.Printing.Margins(0, 0, 0, 0)
  $pd.OriginAtMargins = $false

  # Gunakan multi-page loop di dalam PrintPage agar driver printer inkjet (seperti EPSON L3250/L3210)
  # pasti mencetak sejumlah $numCopies lembar walaupun driver mengabaikan PrinterSettings.Copies
  $script:printedCount = 0

  $pd.add_PrintPage({
    param($sender, $e)
    $bounds = $e.PageBounds
    $imgRatio = [double]$img.Width / [double]$img.Height
    $pageRatio = [double]$bounds.Width / [double]$bounds.Height

    if ($imgRatio -gt $pageRatio) {
      $drawWidth = [float]$bounds.Width
      $drawHeight = [float]($bounds.Width / $imgRatio)
      $drawX = [float]0
      $drawY = [float](($bounds.Height - $drawHeight) / 2.0)
    } else {
      $drawHeight = [float]$bounds.Height
      $drawWidth = [float]($bounds.Height * $imgRatio)
      $drawX = [float](($bounds.Width - $drawWidth) / 2.0)
      $drawY = [float]0
    }

    $e.Graphics.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
    $e.Graphics.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::HighQuality
    $e.Graphics.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
    $e.Graphics.DrawImage($img, $drawX, $drawY, $drawWidth, $drawHeight)

    $script:printedCount++
    if ($script:printedCount -lt $numCopies) {
      $e.HasMorePages = $true
    } else {
      $e.HasMorePages = $false
    }
  })

  $actualPrinter = $pd.PrinterSettings.PrinterName
  $pd.Print()
  $pd.Dispose()
  Write-Output "PRINT_OK (${actualPrinter} - ${numCopies} lembar)"
} finally {
  $img.Dispose()
}
