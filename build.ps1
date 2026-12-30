$ErrorActionPreference = 'Stop'
Push-Location $PSScriptRoot
try {
  node test.cjs
  if ($LASTEXITCODE -ne 0) { throw "Tests failed" }
  Add-Type -AssemblyName System.IO.Compression.FileSystem
  $archive = Join-Path $PSScriptRoot "Site-Trees.build.zip"
  [System.IO.Compression.ZipFile]::CreateFromDirectory((Join-Path $PSScriptRoot "src"), $archive)
  [System.IO.File]::Copy($archive, (Join-Path $PSScriptRoot "Site-Trees.xpi"), $true)
  Remove-Item -LiteralPath $archive
} finally {
  Pop-Location
}

