param(
  [string]$OutputDirectory = (Join-Path $PSScriptRoot '..\public\icon')
)

Add-Type -AssemblyName System.Drawing

$resolvedOutput = [System.IO.Path]::GetFullPath($OutputDirectory)
[System.IO.Directory]::CreateDirectory($resolvedOutput) | Out-Null

function New-RoundedRectangle {
  param(
    [float]$X,
    [float]$Y,
    [float]$Width,
    [float]$Height,
    [float]$Radius
  )

  $diameter = $Radius * 2
  $path = [System.Drawing.Drawing2D.GraphicsPath]::new()
  $path.AddArc($X, $Y, $diameter, $diameter, 180, 90)
  $path.AddArc($X + $Width - $diameter, $Y, $diameter, $diameter, 270, 90)
  $path.AddArc($X + $Width - $diameter, $Y + $Height - $diameter, $diameter, $diameter, 0, 90)
  $path.AddArc($X, $Y + $Height - $diameter, $diameter, $diameter, 90, 90)
  $path.CloseFigure()
  return $path
}

foreach ($size in @(16, 32, 48, 96, 128)) {
  $bitmap = [System.Drawing.Bitmap]::new($size, $size)
  $graphics = [System.Drawing.Graphics]::FromImage($bitmap)
  $graphics.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
  $graphics.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
  $graphics.Clear([System.Drawing.Color]::Transparent)

  $background = New-RoundedRectangle 0 0 $size $size ($size * 0.18)
  $graphics.FillPath(
    [System.Drawing.SolidBrush]::new([System.Drawing.ColorTranslator]::FromHtml('#F4F7F6')),
    $background
  )

  $leftLens = New-RoundedRectangle ($size * 0.12) ($size * 0.34) ($size * 0.33) ($size * 0.26) ($size * 0.07)
  $rightLens = New-RoundedRectangle ($size * 0.55) ($size * 0.34) ($size * 0.33) ($size * 0.26) ($size * 0.07)
  $graphics.FillPath(
    [System.Drawing.SolidBrush]::new([System.Drawing.ColorTranslator]::FromHtml('#CDE8E1')),
    $leftLens
  )
  $graphics.FillPath(
    [System.Drawing.SolidBrush]::new([System.Drawing.ColorTranslator]::FromHtml('#F2B4A9')),
    $rightLens
  )

  $stroke = [Math]::Max(1.4, $size * 0.065)
  $pen = [System.Drawing.Pen]::new(
    [System.Drawing.ColorTranslator]::FromHtml('#202223'),
    $stroke
  )
  $pen.StartCap = [System.Drawing.Drawing2D.LineCap]::Round
  $pen.EndCap = [System.Drawing.Drawing2D.LineCap]::Round
  $pen.LineJoin = [System.Drawing.Drawing2D.LineJoin]::Round
  $graphics.DrawPath($pen, $leftLens)
  $graphics.DrawPath($pen, $rightLens)
  $graphics.DrawLine($pen, $size * 0.45, $size * 0.43, $size * 0.55, $size * 0.43)
  $graphics.DrawLine($pen, $size * 0.12, $size * 0.42, $size * 0.04, $size * 0.38)
  $graphics.DrawLine($pen, $size * 0.88, $size * 0.42, $size * 0.96, $size * 0.38)

  $accentPen = [System.Drawing.Pen]::new(
    [System.Drawing.ColorTranslator]::FromHtml('#D84632'),
    [Math]::Max(1, $size * 0.025)
  )
  $graphics.DrawLine($accentPen, $size * 0.61, $size * 0.67, $size * 0.82, $size * 0.67)

  $path = Join-Path $resolvedOutput ('{0}.png' -f $size)
  $bitmap.Save($path, [System.Drawing.Imaging.ImageFormat]::Png)

  $accentPen.Dispose()
  $pen.Dispose()
  $leftLens.Dispose()
  $rightLens.Dispose()
  $background.Dispose()
  $graphics.Dispose()
  $bitmap.Dispose()
}
