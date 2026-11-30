$ErrorActionPreference = "Stop"
Add-Type -AssemblyName System.Drawing

$list = @()
foreach ($name in [System.Drawing.Printing.PrinterSettings]::InstalledPrinters) {
  $ps = New-Object System.Drawing.Printing.PrinterSettings
  $ps.PrinterName = $name
  $list += [PSCustomObject]@{
    Name = $name
    Default = [bool]$ps.IsDefaultPrinter
    PrinterStatus = if ($ps.IsValid) { "Ready" } else { "Invalid" }
  }
}

if ($list.Count -eq 0) {
  $list += [PSCustomObject]@{
    Name = "Default"
    Default = $true
    PrinterStatus = "Normal"
  }
}

$list | ConvertTo-Json -Compress
