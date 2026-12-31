[CmdletBinding(SupportsShouldProcess = $true, ConfirmImpact = "High")]
param(
  [Parameter(Mandatory = $true)]
  [ValidateSet("Setup", "Verify", "Docs", "Final", "Evidence")]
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

  $script:LastCommandExitCode = $null
  $output = & $Executable @Arguments
  $exitCode = $LASTEXITCODE
  $script:LastCommandExitCode = $exitCode
  if ($exitCode -ne 0) {
    throw "$Executable failed with exit code $exitCode."
  }
  return $output
}

function Write-ActivityEvent {
  param(
    [Parameter(Mandatory = $true)]
    [string]$Event,

    [Parameter(Mandatory = $true)]
    [string]$Stage,

    [string]$Outcome,

    [string]$CheckId,

    [string[]]$Files = @(),

    [int]$ExitCode = -1
  )

  $arguments = @(
    ".github\scripts\activity-log.mjs",
    "--run-id", $RunId,
    "--stage", $Stage,
    "--event", $Event
  )
  if ($PSBoundParameters.ContainsKey("Outcome")) {
    $arguments += @("--outcome", $Outcome)
  }
  if ($PSBoundParameters.ContainsKey("CheckId")) {
    $arguments += @("--check-id", $CheckId)
  }
  foreach ($filePath in $Files) {
    $arguments += @("--file", $filePath)
  }
  if ($ExitCode -ge 0) {
    $arguments += @("--exit-code", "$ExitCode")
  }
  & node @arguments | Out-Host
  if ($LASTEXITCODE -ne 0) {
    throw "Activity logging failed for $Event on stage $Stage."
  }
}

function Invoke-LoggedCheck {
  param(
    [Parameter(Mandatory = $true)]
    [string]$CheckId,

    [Parameter(Mandatory = $true)]
    [string]$Stage,

    [Parameter(Mandatory = $true)]
    [scriptblock]$Action
  )

  Write-ActivityEvent -Event "check-start" -Stage $Stage -CheckId $CheckId
  $script:LastCommandExitCode = $null
  try {
    $output = & $Action
  }
  catch {
    $checkFailure = $_
    try {
      if ($null -ne $script:LastCommandExitCode) {
        Write-ActivityEvent -Event "check-end" -Stage $Stage -CheckId $CheckId -Outcome "failed" -ExitCode $script:LastCommandExitCode
      }
      else {
        Write-ActivityEvent -Event "check-end" -Stage $Stage -CheckId $CheckId -Outcome "failed"
      }
    }
    catch {
      throw "Check failed and its failure could not be recorded in the activity log."
    }
    throw $checkFailure
  }
  Write-ActivityEvent -Event "check-end" -Stage $Stage -CheckId $CheckId -Outcome "passed" -ExitCode 0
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
        Write-ActivityEvent -Event "phase-start" -Stage "setup"
        try {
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
          Write-ActivityEvent -Event "phase-end" -Stage "setup" -Outcome "completed"
          Write-Host "Created $targetBranch from origin/$BaseBranch."
        }
        catch {
          try {
            Write-ActivityEvent -Event "phase-end" -Stage "setup" -Outcome "failed"
          }
          catch {
            throw "Setup failed and its failure could not be recorded in the activity log."
          }
          throw
        }
      }
      elseif (-not $WhatIfPreference) {
        Write-ActivityEvent -Event "approval" -Stage "setup" -Outcome "rejected"
      }
    }

    "Verify" {
      if ($WhatIfPreference) {
        Write-Host "What if: would run build and tests for run $RunId; no activity event was written."
        break
      }
      Write-Host "Running build and test checks for run $RunId."
      try {
        Invoke-LoggedCheck -CheckId "build" -Stage "verification" -Action {
          Invoke-CheckedCommand -Executable "npm" -Arguments @("run", "build")
          Write-ActivityEvent -Event "artifact" -Stage "verification" -Files @(".github/dist/pipeline-manifest.json")
        } | Out-Host
      }
      catch {
        Write-ActivityEvent -Event "check-end" -Stage "verification" -CheckId "tests" -Outcome "not-run"
        throw
      }
      Invoke-LoggedCheck -CheckId "tests" -Stage "verification" -Action {
        Invoke-CheckedCommand -Executable "npm" -Arguments @("test")
      } | Out-Host
      Write-Host "Build and test checks passed."
    }

    "Docs" {
      $runDirectory = "ai-pipeline/generatedDocs/runs/$RunId"
      if ($WhatIfPreference) {
        Write-Host "What if: would validate documents for run $RunId; no activity event was written."
        break
      }
      Write-Host "Validating documents for run $RunId."
      Invoke-LoggedCheck -CheckId "document-validation" -Stage "verification" -Action {
        if (-not (Test-Path -LiteralPath $runDirectory -PathType Container)) {
          throw "Run directory does not exist: $runDirectory"
        }
        Invoke-CheckedCommand -Executable "npm" -Arguments @("run", "validate:docs", "--", $runDirectory)
      } | Out-Host
      Write-Host "Document validation passed."
    }

    "Final" {
      $runDirectory = "ai-pipeline/generatedDocs/runs/$RunId"
      if ($WhatIfPreference) {
        Write-Host "What if: would run build, tests, and document validation for run $RunId; no activity event was written."
        break
      }

      Write-Host "Running final build, test, and document checks for run $RunId."
      try {
        Invoke-LoggedCheck -CheckId "build" -Stage "verification" -Action {
          Invoke-CheckedCommand -Executable "npm" -Arguments @("run", "build")
          Write-ActivityEvent -Event "artifact" -Stage "verification" -Files @(".github/dist/pipeline-manifest.json")
        } | Out-Host
      }
      catch {
        Write-ActivityEvent -Event "check-end" -Stage "verification" -CheckId "tests" -Outcome "not-run"
        Write-ActivityEvent -Event "check-end" -Stage "verification" -CheckId "document-validation" -Outcome "not-run"
        throw
      }
      try {
        Invoke-LoggedCheck -CheckId "tests" -Stage "verification" -Action {
          Invoke-CheckedCommand -Executable "npm" -Arguments @("test")
        } | Out-Host
      }
      catch {
        Write-ActivityEvent -Event "check-end" -Stage "verification" -CheckId "document-validation" -Outcome "not-run"
        throw
      }
      Invoke-LoggedCheck -CheckId "document-validation" -Stage "verification" -Action {
        if (-not (Test-Path -LiteralPath $runDirectory -PathType Container)) {
          throw "Run directory does not exist: $runDirectory"
        }
        Invoke-CheckedCommand -Executable "npm" -Arguments @("run", "validate:docs", "--", $runDirectory)
      } | Out-Host
      Write-Host "Final build, tests, and document validation passed."
    }

    "Evidence" {
      if (-not $Stage -or $Stage -notmatch "^[A-Za-z0-9][A-Za-z0-9._-]{0,39}$") {
        throw "Evidence requires -Stage with 1-40 safe letters, digits, dots, underscores, or hyphens."
      }
      if ($File.Count -eq 0) {
        throw "Evidence requires one or more repository-relative -File paths."
      }

      if ($PSCmdlet.ShouldProcess("ai-pipeline/evidence/runs/$RunId", "capture SHA-256 metadata for $($File.Count) selected file(s)")) {
        Invoke-LoggedCheck -CheckId "evidence-capture" -Stage $Stage -Action {
          $arguments = @("run", "capture:evidence", "--", "--run-id", $RunId, "--stage", $Stage)
          foreach ($filePath in $File) {
            $arguments += @("--file", $filePath)
          }
          Invoke-CheckedCommand -Executable "npm" -Arguments $arguments
        } | Out-Host
      }
      elseif (-not $WhatIfPreference) {
        Write-ActivityEvent -Event "approval" -Stage $Stage -Outcome "rejected"
      }
    }
  }
}
finally {
  Pop-Location
}
