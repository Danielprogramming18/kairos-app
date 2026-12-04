Add-Type -AssemblyName System.Drawing
foreach ($spec in @(@('pwa-192x192.png',192),@('pwa-512x512.png',512),@('pwa-maskable-512x512.png',512),@('apple-touch-icon.png',180))) {
 $size=[int]$spec[1]
 $bitmap=[System.Drawing.Bitmap]::new($size,$size)
 $g=[System.Drawing.Graphics]::FromImage($bitmap)
 $g.SmoothingMode=[System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
 $g.Clear([System.Drawing.ColorTranslator]::FromHtml('#102f31'))
 $g.TranslateTransform([single]($size*.2),[single]($size*.2))
 $g.ScaleTransform([single]($size*.006),[single]($size*.006))
 $cream=[System.Drawing.SolidBrush]::new([System.Drawing.ColorTranslator]::FromHtml('#f4f0e9'))
 $gold=[System.Drawing.SolidBrush]::new([System.Drawing.ColorTranslator]::FromHtml('#d5ab58'))
 $g.FillPolygon($gold,[System.Drawing.PointF[]]@([System.Drawing.PointF]::new(50,0),[System.Drawing.PointF]::new(60,23),[System.Drawing.PointF]::new(50,48),[System.Drawing.PointF]::new(40,23)))
 $g.FillPolygon($cream,[System.Drawing.PointF[]]@([System.Drawing.PointF]::new(4,8),[System.Drawing.PointF]::new(26,20),[System.Drawing.PointF]::new(48,69),[System.Drawing.PointF]::new(48,93)))
 $g.FillPolygon($cream,[System.Drawing.PointF[]]@([System.Drawing.PointF]::new(96,8),[System.Drawing.PointF]::new(74,20),[System.Drawing.PointF]::new(52,69),[System.Drawing.PointF]::new(52,93)))
 $bitmap.Save((Join-Path (Get-Location) ('public/'+$spec[0])),[System.Drawing.Imaging.ImageFormat]::Png)
 $g.Dispose();$bitmap.Dispose();$cream.Dispose();$gold.Dispose()
}
Copy-Item -LiteralPath 'public/pwa-512x512.png' -Destination 'public/kairos-intro/kairos-intro-assets/kairos-intro-logo.png'
