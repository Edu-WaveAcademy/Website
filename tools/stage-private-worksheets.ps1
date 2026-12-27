# Copy the approved non-public files into an ignored, flat Drive upload staging folder.
$ErrorActionPreference = 'Stop'
$intake = Join-Path $PSScriptRoot '../.tmp/study-material-intake'
$staging = Join-Path $PSScriptRoot '../.tmp/worksheet-private-upload'
$samples = Join-Path $PSScriptRoot '../samples'
New-Item -ItemType Directory -Path $staging -Force | Out-Null
$keys = @()
foreach ($row in (Import-Csv (Join-Path $intake 'catalog.csv'))) {
  $subject = $row.Subject.ToLowerInvariant().Replace(' ', '-')
  if ($subject -eq 'english-communication' -and $row.PaperNumber -eq '3') { continue }
  $type = if ($row.MaterialType -eq 'Sample Papers') { "paper-$($row.PaperNumber)" }
    else { 'bank-' + ($row.Topic.ToLowerInvariant() -replace '[^a-z0-9]+', '-').Trim('-') }
  $name = "class-$($row.Class)-$subject-$type.pdf"
  if (Test-Path -LiteralPath (Join-Path $samples $name)) { continue }
  if ($keys -contains $name) { throw "Duplicate entry: $name" }
  $keys += $name
  $source = Join-Path (Join-Path $intake 'Sorted PDFs') $row.SortedPath
  $target = Join-Path $staging $name
  Copy-Item -LiteralPath $source -Destination $target
  if ((Get-FileHash -LiteralPath $target).Hash -ne $row.SHA256) { throw "Hash mismatch: $name" }
}
$actual = @(Get-ChildItem -File -LiteralPath $staging)
if ($keys.Count -ne 83 -or $actual.Count -ne $keys.Count -or @($actual | Where-Object { $keys -notcontains $_.Name }).Count) {
  throw 'Unexpected file count or filenames; inspect staging before upload.'
}
Write-Output "Verified $($keys.Count) private PDFs in $staging."
