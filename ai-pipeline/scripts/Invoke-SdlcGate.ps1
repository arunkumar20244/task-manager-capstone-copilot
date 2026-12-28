[CmdletBinding(SupportsShouldProcess = $true, ConfirmImpact = "High")]
param(
  [Parameter(Mandatory = $true)]
  [ValidateSet("Setup", "Verify", "Docs", "Evidence")]
  [string]$Gate,

  [Parameter(Mandatory = $true)]
  [ValidatePattern("^[A-Za-z0-9][A-Za-z0-9._-]{0,79}$")]
  [string]$RunId,

  [string]$BaseBranch,

  [string]$Stage,

  [string[]]$File = @()
)

$ErrorActionPreference = "Stop"
Set-StrictMode -Version Latest

function Invoke-CheckedCommand {
  param(
    [Parameter(Mandatory = $true)]
    [string]$Executable,

    [Parameter(Mandatory = $true)]
    [string[]]$Arguments
  )

  $output = & $Executable @Arguments
  $exitCode = $LASTEXITCODE
  if ($exitCode -ne 0) {
    throw "$Executable failed with exit code $exitCode."
  }
  return $output
}

function Test-GitRef {
  param(
    [Parameter(Mandatory = $true)]
    [string]$Reference
  )

  & git show-ref --verify --quiet $Reference
  $exitCode = $LASTEXITCODE
  if ($exitCode -eq 0) {
    return $true
  }
  if ($exitCode -eq 1) {
    return $false
  }
  throw "git could not inspect reference '$Reference' (exit code $exitCode)."
}

$repoRoot = (Resolve-Path -LiteralPath (Join-Path $PSScriptRoot "..\..")).Path
Push-Location -LiteralPath $repoRoot
try {
  switch ($Gate) {
    "Setup" {
      if (-not $BaseBranch) {
        throw "Setup requires -BaseBranch set to the repository's actual default branch."
      }

      [void](Invoke-CheckedCommand -Executable "git" -Arguments @("remote", "get-url", "origin"))
      [void](Invoke-CheckedCommand -Executable "git" -Arguments @("check-ref-format", "--branch", $BaseBranch))
      $targetBranch = "feat/$RunId"
      [void](Invoke-CheckedCommand -Executable "git" -Arguments @("check-ref-format", "--branch", $targetBranch))

      $currentBranch = (Invoke-CheckedCommand -Executable "git" -Arguments @("branch", "--show-current") | Out-String).Trim()
      if ($currentBranch -eq $targetBranch) {
        Write-Host "Already on $targetBranch; no branch changes made."
        break
      }

      $status = @(Invoke-CheckedCommand -Executable "git" -Arguments @("status", "--porcelain", "--untracked-files=all"))
      if ($status.Count -gt 0) {
        throw "Working tree is not clean. Preserve or commit the changes on the correct branch before setup."
      }
      if (Test-GitRef -Reference "refs/heads/$targetBranch") {
        throw "Local branch $targetBranch already exists. Inspect it and switch manually; no branch changes made."
      }

      if ($PSCmdlet.ShouldProcess("$BaseBranch -> $targetBranch", "fetch origin, fast-forward the base branch, and create the feature branch")) {
        [void](Invoke-CheckedCommand -Executable "git" -Arguments @("fetch", "origin"))
        if (Test-GitRef -Reference "refs/remotes/origin/$targetBranch") {
          throw "Remote branch origin/$targetBranch already exists. Inspect it before continuing."
        }

        if (Test-GitRef -Reference "refs/heads/$BaseBranch") {
          [void](Invoke-CheckedCommand -Executable "git" -Arguments @("switch", $BaseBranch))
        }
        else {
          [void](Invoke-CheckedCommand -Executable "git" -Arguments @("switch", "--track", "--create", $BaseBranch, "origin/$BaseBranch"))
        }
        [void](Invoke-CheckedCommand -Executable "git" -Arguments @("pull", "--ff-only", "origin", $BaseBranch))
        [void](Invoke-CheckedCommand -Executable "git" -Arguments @("switch", "--create", $targetBranch))
        Write-Host "Created $targetBranch from origin/$BaseBranch."
      }
    }

    "Verify" {
      if ($WhatIfPreference) {
        Write-Host "What if: would run npm run verify for run $RunId."
        break
      }
      Write-Host "Running build and test checks for run $RunId."
      Invoke-CheckedCommand -Executable "npm" -Arguments @("run", "verify") | Out-Host
      Write-Host "Build and test checks passed."
    }

    "Docs" {
      $runDirectory = "ai-pipeline/generatedDocs/runs/$RunId"
      if (-not (Test-Path -LiteralPath $runDirectory -PathType Container)) {
        throw "Run directory does not exist: $runDirectory"
      }
      if ($WhatIfPreference) {
        Write-Host "What if: would validate documents for run $RunId."
        break
      }
      Write-Host "Validating documents for run $RunId."
      Invoke-CheckedCommand -Executable "npm" -Arguments @("run", "validate:docs", "--", $runDirectory) | Out-Host
      Write-Host "Document validation passed."
    }

    "Evidence" {
      if (-not $Stage -or $Stage -notmatch "^[A-Za-z0-9][A-Za-z0-9._-]{0,39}$") {
        throw "Evidence requires -Stage with 1-40 safe letters, digits, dots, underscores, or hyphens."
      }
      if ($File.Count -eq 0) {
        throw "Evidence requires one or more repository-relative -File paths."
      }

      $arguments = @("run", "capture:evidence", "--", "--run-id", $RunId, "--stage", $Stage)
      foreach ($filePath in $File) {
        $arguments += @("--file", $filePath)
      }
      if ($PSCmdlet.ShouldProcess("ai-pipeline/evidence/runs/$RunId", "capture SHA-256 metadata for $($File.Count) selected file(s)")) {
        Invoke-CheckedCommand -Executable "npm" -Arguments $arguments | Out-Host
      }
    }
  }
}
finally {
  Pop-Location
}
