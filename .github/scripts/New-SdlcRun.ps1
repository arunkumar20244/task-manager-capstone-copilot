[CmdletBinding(SupportsShouldProcess = $true, ConfirmImpact = "Medium")]
param(
  [Parameter(Mandatory = $true)]
  [ValidatePattern("^[A-Za-z0-9][A-Za-z0-9._-]{0,79}$")]
  [string]$RunId,

  [switch]$Continue
)

$ErrorActionPreference = "Stop"
Set-StrictMode -Version Latest

$repoRoot = (Resolve-Path -LiteralPath (Join-Path $PSScriptRoot "..\..")).Path
$generatedRuns = Join-Path $repoRoot "ai-pipeline\generatedDocs\runs"
$evidenceRuns = Join-Path $repoRoot "ai-pipeline\evidence\runs"
$generatedRun = Join-Path $generatedRuns $RunId
$evidenceRun = Join-Path $evidenceRuns $RunId

foreach ($directory in @($generatedRuns, $evidenceRuns)) {
  if (-not (Test-Path -LiteralPath $directory -PathType Container)) {
    throw "Required runs directory does not exist: $directory"
  }
}

$existingPaths = @(
  @($generatedRun, $evidenceRun) | Where-Object {
    Test-Path -LiteralPath $_
  }
)
if ($existingPaths.Count -gt 0 -and -not $Continue) {
  throw "Run '$RunId' already exists. Confirm it belongs to the same story, then rerun with -Continue."
}

foreach ($directory in $existingPaths) {
  $item = Get-Item -LiteralPath $directory -Force
  if (-not $item.PSIsContainer -or ($item.Attributes -band [IO.FileAttributes]::ReparsePoint)) {
    throw "Existing run path must be a regular directory, not a file or link: $directory"
  }
}

if ($PSCmdlet.ShouldProcess("run '$RunId'", "create or resume generated-documents and evidence directories")) {
  [void][IO.Directory]::CreateDirectory($generatedRun)
  [void][IO.Directory]::CreateDirectory((Join-Path $evidenceRun "activity"))
  Write-Host "Run initialized: ai-pipeline/generatedDocs/runs/$RunId"
  Write-Host "Run evidence: ai-pipeline/evidence/runs/$RunId"
}
