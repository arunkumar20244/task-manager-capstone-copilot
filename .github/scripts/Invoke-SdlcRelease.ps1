[CmdletBinding(SupportsShouldProcess = $true, ConfirmImpact = "High")]
param(
  [Parameter(Mandatory = $true)]
  [ValidateSet("Commit", "Push", "PullRequest", "PullRequestStatus", "UpdatePullRequest")]
  [string]$Action,

  [Parameter(Mandatory = $true)]
  [ValidatePattern("^[A-Za-z0-9][A-Za-z0-9._-]{0,79}$")]
  [string]$RunId,

  [string[]]$Files = @(),

  [string]$Message,

  [string]$Remote = "origin",

  [string]$BaseBranch,

  [string]$Title,

  [string]$PullRequest,

  [switch]$Draft
)

$ErrorActionPreference = "Stop"
Set-StrictMode -Version Latest

$repoRoot = (Resolve-Path -LiteralPath (Join-Path $PSScriptRoot "..\..")).Path
$secretPathPattern = '(^|[\\/._-])(env|secret|secrets|token|tokens|credential|credentials|password|passwd|api[-_]?key|access[-_]?key|auth[-_]?token|private[-_]?key|id_(rsa|ed25519)|ssh|aws|kubeconfig|netrc|npmrc)([\\/._-]|$)'
$evidencePathPattern = '(^|[\\/])ai-pipeline[\\/]evidence[\\/]runs[\\/][^\\/]+[\\/](activity[\\/][^\\/]+\.json|[^\\/]+\.json)$'

function Invoke-Checked {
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

function Write-ReleaseActivity {
  param(
    [Parameter(Mandatory = $true)]
    [ValidateSet("check-start", "check-end")]
    [string]$Event,

    [Parameter(Mandatory = $true)]
    [ValidateSet("release-commit", "release-push", "pull-request", "pull-request-update", "pull-request-ci")]
    [string]$CheckId,

    [string]$Outcome,

    [int]$ExitCode = -1
  )

  $arguments = @(
    ".github\scripts\activity-log.mjs",
    "--run-id", $RunId,
    "--stage", "pr-doc-sync",
    "--event", $Event,
    "--check-id", $CheckId
  )
  if ($Outcome) { $arguments += @("--outcome", $Outcome) }
  if ($ExitCode -ge 0) { $arguments += @("--exit-code", "$ExitCode") }
  [void](Invoke-Checked -Executable "node" -Arguments $arguments)
}

function Write-ReleaseApproval {
  param(
    [Parameter(Mandatory = $true)]
    [ValidateSet("release-commit-stage", "release-commit", "release-push", "pull-request", "pull-request-update")]
    [string]$Stage,

    [Parameter(Mandatory = $true)]
    [ValidateSet("approved", "rejected")]
    [string]$Outcome
  )

  $arguments = @(
    ".github\scripts\activity-log.mjs",
    "--run-id", $RunId,
    "--stage", $Stage,
    "--event", "approval",
    "--outcome", $Outcome
  )
  [void](Invoke-Checked -Executable "node" -Arguments $arguments)
}

function Invoke-LoggedReleaseAction {
  param(
    [Parameter(Mandatory = $true)]
    [ValidateSet("release-commit", "release-push", "pull-request", "pull-request-update", "pull-request-ci")]
    [string]$CheckId,

    [Parameter(Mandatory = $true)]
    [scriptblock]$ActionBlock
  )

  Write-ReleaseActivity -Event "check-start" -CheckId $CheckId
  try {
    & $ActionBlock
  }
  catch {
    $actionFailure = $_
    try {
      Write-ReleaseActivity -Event "check-end" -CheckId $CheckId -Outcome "failed"
    }
    catch {
      throw "Release action failed and its failure could not be recorded in the activity log."
    }
    throw $actionFailure
  }
  try {
    Write-ReleaseActivity -Event "check-end" -CheckId $CheckId -Outcome "passed" -ExitCode 0
  }
  catch {
    throw "Release action '$CheckId' succeeded, but its outcome could not be recorded in the activity log."
  }
}

function Assert-CleanWorktree {
  $status = @(Invoke-Checked -Executable "git" -Arguments @(
    "status", "--porcelain", "--untracked-files=all"
  ))
  if ($status.Count -gt 0) {
    throw "Working tree must be clean before this action. Review and commit or preserve changes first."
  }
}

function Resolve-BaseBranch {
  param([string]$RequestedBranch)

  if (-not [string]::IsNullOrWhiteSpace($RequestedBranch)) {
    $resolvedBranch = $RequestedBranch
  }
  else {
    [void](Invoke-Checked -Executable "gh" -Arguments @("auth", "status"))
    $resolvedBranch = (Invoke-Checked -Executable "gh" -Arguments @(
      "repo", "view", "--json", "defaultBranchRef", "--jq", ".defaultBranchRef.name"
    ) | Out-String).Trim()
  }
  if ([string]::IsNullOrWhiteSpace($resolvedBranch)) {
    throw "Could not resolve the repository base branch. Supply -BaseBranch explicitly."
  }
  [void](Invoke-Checked -Executable "git" -Arguments @("check-ref-format", "--branch", $resolvedBranch))
  return $resolvedBranch
}

function Get-CompletedPrSummary {
  param(
    [Parameter(Mandatory = $true)]
    [string]$SummaryPath
  )

  $summary = Get-Content -LiteralPath $SummaryPath -Raw
  foreach ($heading in @(
    "## Summary",
    "## Changes Made",
    "## Test Evidence",
    "## Known Limitations",
    "## Reviewer Checklist"
  )) {
    if (-not $summary.Contains($heading)) {
      throw "PR summary is missing the required template section: $heading"
    }
  }

  $templatePath = Join-Path $repoRoot ".github\templates\pr-summary.md"
  $template = Get-Content -LiteralPath $templatePath -Raw
  foreach ($placeholder in [regex]::Matches($template, '<[^>\r\n]+>').Value) {
    if ($summary.Contains($placeholder)) {
      throw "PR summary still contains the template placeholder: $placeholder"
    }
  }
  return $summary
}

function Get-PullRequestAndChecks {
  param(
    [Parameter(Mandatory = $true)]
    [string]$Reference,

    [string]$ExpectedHead
  )

  [void](Invoke-Checked -Executable "gh" -Arguments @("auth", "status"))
  $pullRequest = (Invoke-Checked -Executable "gh" -Arguments @(
    "pr", "view", $Reference,
    "--json", "url,state,headRefName,headRefOid,baseRefName,mergedAt,mergeCommit"
  ) | Out-String | ConvertFrom-Json)
  if ($ExpectedHead -and $pullRequest.headRefName -ne $ExpectedHead) {
    throw "Fetched pull request head does not match the requested branch."
  }

  $checkOutput = & gh pr checks $Reference --json name,bucket
  $checkExitCode = $LASTEXITCODE
  if ($checkExitCode -notin @(0, 1, 8)) {
    throw "gh pr checks failed with exit code $checkExitCode."
  }
  $checks = @()
  if (-not [string]::IsNullOrWhiteSpace(($checkOutput | Out-String))) {
    $checks = @(($checkOutput | Out-String | ConvertFrom-Json))
  }

  $outcome = "passed"
  if ($checks.Count -eq 0 -or @($checks | Where-Object { $_.bucket -eq "pending" }).Count -gt 0) {
    $outcome = "blocked"
  }
  elseif (@($checks | Where-Object { $_.bucket -in @("fail", "cancel") }).Count -gt 0) {
    $outcome = "failed"
  }
  elseif (@($checks | Where-Object { $_.bucket -notin @("pass", "skipping") }).Count -gt 0) {
    $outcome = "blocked"
  }

  if (
    ($outcome -eq "passed" -and $checkExitCode -ne 0) -or
    ($outcome -eq "blocked" -and $checkExitCode -notin @(0, 8)) -or
    ($outcome -eq "failed" -and $checkExitCode -notin @(0, 1))
  ) {
    throw "GitHub check exit code $checkExitCode conflicts with the returned check states."
  }

  return [pscustomobject]@{
    PullRequest = $pullRequest
    Checks = $checks
    CheckOutcome = $outcome
    CheckExitCode = $checkExitCode
  }
}

function Get-PushedBranch {
  $branch = (Invoke-Checked -Executable "git" -Arguments @("branch", "--show-current") | Out-String).Trim()
  if (-not $branch) {
    throw "A named current branch is required."
  }
  $upstream = (Invoke-Checked -Executable "git" -Arguments @(
    "rev-parse", "--abbrev-ref", "--symbolic-full-name", "@{u}"
  ) | Out-String).Trim()
  if (-not $upstream.Contains("/")) {
    throw "The current branch must track a pushed remote branch."
  }
  $remoteName, $remoteBranch = $upstream -split "/", 2
  if ($remoteBranch -ne $branch) {
    throw "Local branch '$branch' tracks '$upstream' instead of its same-named remote branch."
  }
  $head = (Invoke-Checked -Executable "git" -Arguments @("rev-parse", "HEAD") | Out-String).Trim()
  $remoteHead = (Invoke-Checked -Executable "git" -Arguments @("rev-parse", "@{u}") | Out-String).Trim()
  if ($head -ne $remoteHead) {
    throw "Local HEAD differs from $upstream. Push or synchronize the branch before continuing."
  }
  return @{ Name = $branch; Remote = $remoteName; RemoteBranch = $remoteBranch }
}

Push-Location -LiteralPath $repoRoot
try {
  switch ($Action) {
    "Commit" {
      if ($Files.Count -eq 0) {
        throw "Commit requires explicit repository-relative -Files."
      }
      if ([string]::IsNullOrWhiteSpace($Message)) {
        throw "Commit requires -Message."
      }
      if ($Message.Contains("`n") -or $Message.Contains("`r")) {
        throw "Commit message must be a single line; the script adds the required trailer."
      }

      $normalizedFiles = [System.Collections.Generic.List[string]]::new()
      foreach ($file in $Files) {
        if ([string]::IsNullOrWhiteSpace($file) -or [IO.Path]::IsPathRooted($file)) {
          throw "Commit paths must be non-empty repository-relative file paths."
        }
        if ($file -match $secretPathPattern) {
          throw "Refusing to commit a sensitive path: $file"
        }
        if ($file -match '(^|[\\/])ai-pipeline[\\/]evidence[\\/]runs([\\/]|$)' -and $file -notmatch $evidencePathPattern) {
          throw "Only explicit JSON manifests or activity metadata may be committed from the evidence tree: $file"
        }
        $absolute = [IO.Path]::GetFullPath((Join-Path $repoRoot $file))
        $rootPrefix = [IO.Path]::GetFullPath($repoRoot).TrimEnd([IO.Path]::DirectorySeparatorChar) + [IO.Path]::DirectorySeparatorChar
        if (-not $absolute.StartsWith($rootPrefix, [StringComparison]::OrdinalIgnoreCase)) {
          throw "Commit path must remain inside the repository: $file"
        }
        $relative = $absolute.Substring($rootPrefix.Length)
        if (-not (Test-Path -LiteralPath $absolute -PathType Leaf)) {
          throw "Commit path must exist as a file: $file"
        }
        $resolvedFile = (Resolve-Path -LiteralPath $absolute).Path
        if (-not $resolvedFile.StartsWith($rootPrefix, [StringComparison]::OrdinalIgnoreCase)) {
          throw "Commit path resolves outside the repository: $file"
        }
        $normalizedFiles.Add($relative)
      }

      & git diff --cached --quiet
      if ($LASTEXITCODE -eq 1) {
        throw "The Git index already contains staged changes. Commit or unstage them before using this script."
      }
      if ($LASTEXITCODE -ne 0) {
        throw "Could not inspect the Git index."
      }

      $changed = @(Invoke-Checked -Executable "git" -Arguments (@(
        "status", "--porcelain", "--untracked-files=all", "--"
      ) + $normalizedFiles.ToArray()))
      if ($changed.Count -eq 0) {
        throw "None of the selected files has a working-tree change."
      }

      if (-not $PSCmdlet.ShouldProcess(($normalizedFiles -join ", "), "stage only the selected files")) {
        if (-not $WhatIfPreference) {
          Write-ReleaseApproval -Stage "release-commit-stage" -Outcome "rejected"
        }
        return
      }
      Write-ReleaseApproval -Stage "release-commit-stage" -Outcome "approved"
      [void](Invoke-Checked -Executable "git" -Arguments (@("add", "--") + $normalizedFiles.ToArray()))
      [void](Invoke-Checked -Executable "git" -Arguments @("diff", "--cached", "--check"))
      Write-Host "Review the exact staged diff before approving the commit:"
      & git --no-pager diff --cached
      if ($LASTEXITCODE -ne 0) {
        throw "Could not display the staged diff."
      }

      if (-not $PSCmdlet.ShouldProcess(($normalizedFiles -join ", "), "create a commit")) {
        if (-not $WhatIfPreference) {
          Write-ReleaseApproval -Stage "release-commit" -Outcome "rejected"
        }
        Write-Host "Changes remain staged; no commit was created."
        return
      }
      Write-ReleaseApproval -Stage "release-commit" -Outcome "approved"
      Invoke-LoggedReleaseAction -CheckId "release-commit" -ActionBlock {
        [void](Invoke-Checked -Executable "git" -Arguments @(
          "commit", "-m", $Message,
          "-m", "Co-authored-by: Copilot <223556219+Copilot@users.noreply.github.com>"
        ))
      }
      Invoke-Checked -Executable "git" -Arguments @("status", "--short", "--branch") | Out-Host
      $commit = (Invoke-Checked -Executable "git" -Arguments @("log", "-1", "--format=%H %s") | Out-String).Trim()
      Write-Host "Created commit: $commit"
    }

    "Push" {
      $effectiveBaseBranch = Resolve-BaseBranch -RequestedBranch $BaseBranch
      Assert-CleanWorktree
      $branch = (Invoke-Checked -Executable "git" -Arguments @("branch", "--show-current") | Out-String).Trim()
      if (-not $branch -or $branch -eq $effectiveBaseBranch) {
        throw "Refusing to push the base branch or a detached HEAD."
      }
      $remoteUrl = (Invoke-Checked -Executable "git" -Arguments @("remote", "get-url", $Remote) | Out-String).Trim()
      $target = "$remoteUrl ($branch; base $effectiveBaseBranch)"
      if (-not $PSCmdlet.ShouldProcess($target, "publish the current branch")) {
        if (-not $WhatIfPreference) {
          Write-ReleaseApproval -Stage "release-push" -Outcome "rejected"
        }
        return
      }
      Write-ReleaseApproval -Stage "release-push" -Outcome "approved"
      $branchInfo = Invoke-LoggedReleaseAction -CheckId "release-push" -ActionBlock {
        [void](Invoke-Checked -Executable "git" -Arguments @(
          "fetch", "--quiet", $Remote, "+refs/heads/$effectiveBaseBranch:refs/remotes/$Remote/$effectiveBaseBranch"
        ))
        & git merge-base --is-ancestor "refs/remotes/$Remote/$effectiveBaseBranch" "HEAD"
        if ($LASTEXITCODE -eq 1) {
          throw "The current branch is not based on the latest $Remote/$effectiveBaseBranch. Rebase or merge it before publishing."
        }
        if ($LASTEXITCODE -ne 0) {
          throw "Could not verify the current branch against $Remote/$effectiveBaseBranch."
        }
        [void](Invoke-Checked -Executable "git" -Arguments @("push", "--set-upstream", $Remote, $branch))
        Get-PushedBranch
      }
      Write-Host "Verified pushed branch: $($branchInfo.Remote)/$($branchInfo.RemoteBranch)"
    }

    "PullRequest" {
      if ([string]::IsNullOrWhiteSpace($Title)) {
        throw "PullRequest requires -Title."
      }

      $runDirectory = Join-Path $repoRoot "ai-pipeline\generatedDocs\runs\$RunId"
      $prSummary = Join-Path $runDirectory "pr-summary.md"
      if (-not (Test-Path -LiteralPath $prSummary -PathType Leaf)) {
        throw "Run PR summary does not exist: ai-pipeline/generatedDocs/runs/$RunId/pr-summary.md"
      }
      [void](Invoke-Checked -Executable "npm" -Arguments @(
        "run", "validate:docs", "--", "ai-pipeline/generatedDocs/runs/$RunId"
      ))
      $summary = Get-CompletedPrSummary -SummaryPath $prSummary

      Assert-CleanWorktree
      $branchInfo = Get-PushedBranch
      [void](Invoke-Checked -Executable "gh" -Arguments @("auth", "status"))
      $repoInfo = (Invoke-Checked -Executable "gh" -Arguments @(
        "repo", "view", "--json", "nameWithOwner,defaultBranchRef"
      ) | Out-String | ConvertFrom-Json)
      $effectiveBaseBranch = Resolve-BaseBranch -RequestedBranch $BaseBranch
      if ($branchInfo.Name -eq $effectiveBaseBranch) {
        throw "The current branch and PR base cannot be the same."
      }
      if ($branchInfo.Name -eq $repoInfo.defaultBranchRef.name) {
        throw "Refusing to create a pull request from the repository's default branch."
      }
      [void](Invoke-Checked -Executable "git" -Arguments @(
        "ls-remote", "--exit-code", $branchInfo.Remote, "refs/heads/$effectiveBaseBranch"
      ))
      $existingPrs = (Invoke-Checked -Executable "gh" -Arguments @(
        "pr", "list", "--head", $branchInfo.Name, "--state", "all", "--json", "url,state"
      ) | Out-String | ConvertFrom-Json)
      if (@($existingPrs).Count -gt 0) {
        throw "A pull request already exists for branch '$($branchInfo.Name)'. Inspect it with -Action PullRequestStatus."
      }

      $arguments = @(
        "pr", "create", "--base", $effectiveBaseBranch, "--head", $branchInfo.Name,
        "--title", $Title, "--body-file", $prSummary
      )
      if ($Draft) { $arguments += "--draft" }
      if (-not $PSCmdlet.ShouldProcess(
        "$($repoInfo.nameWithOwner): $($branchInfo.Name) -> $effectiveBaseBranch; title: $Title",
        "create a pull request using the run's pr-summary.md template"
      )) {
        if (-not $WhatIfPreference) {
          Write-ReleaseApproval -Stage "pull-request" -Outcome "rejected"
        }
        return
      }
      Write-ReleaseApproval -Stage "pull-request" -Outcome "approved"
      $result = Invoke-LoggedReleaseAction -CheckId "pull-request" -ActionBlock {
        $createdUrl = (Invoke-Checked -Executable "gh" -Arguments $arguments | Out-String).Trim()
        $pr = (Invoke-Checked -Executable "gh" -Arguments @(
          "pr", "view", $branchInfo.Name, "--json", "url,title,state,headRefName,baseRefName,body"
        ) | Out-String | ConvertFrom-Json)
        if ($pr.headRefName -ne $branchInfo.Name -or $pr.baseRefName -ne $effectiveBaseBranch -or $pr.title -ne $Title) {
          throw "Pull request read-back did not match the requested head, base, and title. Inspect $createdUrl."
        }
        if ($createdUrl -notmatch '^https://' -or $createdUrl -ne $pr.url) {
          throw "Pull request command URL did not match the verified HTTPS URL returned by GitHub."
        }
        $submittedBody = ($summary -replace "`r`n", "`n").Trim()
        $verifiedBody = ($pr.body -replace "`r`n", "`n").Trim()
        if ($submittedBody -ne $verifiedBody) {
          throw "Pull request body read-back did not match the run's pr-summary.md."
        }
        [pscustomobject]@{ Url = $pr.url; State = $pr.state; Head = $pr.headRefName; Base = $pr.baseRefName }
      }
      Write-Host "Pull request verified: $($result.Url)"
      Write-Host "State: $($result.State); head: $($result.Head); base: $($result.Base)"
      Write-Host "PR body source: ai-pipeline/generatedDocs/runs/$RunId/pr-summary.md"
    }

    "PullRequestStatus" {
      if ($PullRequest) {
        $statusReference = $PullRequest
        $expectedHead = $null
      }
      else {
        $branchInfo = Get-PushedBranch
        $statusReference = $branchInfo.Name
        $expectedHead = $branchInfo.Name
      }
      if ($WhatIfPreference) {
        Write-Host "What if: would fetch pull request and CI status for $statusReference; no activity event was written."
        return
      }
      Write-ReleaseActivity -Event "check-start" -CheckId "pull-request-ci"
      try {
        $status = Get-PullRequestAndChecks -Reference $statusReference -ExpectedHead $expectedHead
      }
      catch {
        $statusFailure = $_
        try {
          Write-ReleaseActivity -Event "check-end" -CheckId "pull-request-ci" -Outcome "failed"
        }
        catch {
          throw "Pull request status could not be fetched and its failure could not be recorded."
        }
        throw $statusFailure
      }
      Write-ReleaseActivity -Event "check-end" -CheckId "pull-request-ci" `
        -Outcome $status.CheckOutcome -ExitCode $status.CheckExitCode
      $pullRequest = $status.PullRequest
      Write-Host "Pull request: $($pullRequest.url)"
      Write-Host "State: $($pullRequest.state); head: $($pullRequest.headRefName) @ $($pullRequest.headRefOid); base: $($pullRequest.baseRefName)"
      if ($pullRequest.mergedAt) {
        Write-Host "Merged at: $($pullRequest.mergedAt); merge commit: $($pullRequest.mergeCommit.oid)"
      }
      Write-Host "CI outcome: $($status.CheckOutcome)"
      if ($status.Checks.Count -eq 0) {
        Write-Host "No CI checks were returned."
      }
      else {
        $status.Checks | ForEach-Object { Write-Host ("{0}: {1}" -f $_.name, $_.bucket) }
      }
    }

    "UpdatePullRequest" {
      $runDirectory = Join-Path $repoRoot "ai-pipeline\generatedDocs\runs\$RunId"
      $prSummary = Join-Path $runDirectory "pr-summary.md"
      if (-not (Test-Path -LiteralPath $prSummary -PathType Leaf)) {
        throw "Run PR summary does not exist: ai-pipeline/generatedDocs/runs/$RunId/pr-summary.md"
      }
      [void](Invoke-Checked -Executable "npm" -Arguments @(
        "run", "validate:docs", "--", "ai-pipeline/generatedDocs/runs/$RunId"
      ))
      $summary = Get-CompletedPrSummary -SummaryPath $prSummary

      Assert-CleanWorktree
      $branchInfo = Get-PushedBranch
      [void](Invoke-Checked -Executable "gh" -Arguments @("auth", "status"))
      $repoInfo = (Invoke-Checked -Executable "gh" -Arguments @(
        "repo", "view", "--json", "defaultBranchRef"
      ) | Out-String | ConvertFrom-Json)
      $effectiveBaseBranch = Resolve-BaseBranch -RequestedBranch $BaseBranch
      if ($branchInfo.Name -eq $effectiveBaseBranch) {
        throw "The current branch and PR base cannot be the same."
      }
      if ($branchInfo.Name -eq $repoInfo.defaultBranchRef.name) {
        throw "Refusing to update a pull request from the repository's default branch."
      }
      [void](Invoke-Checked -Executable "git" -Arguments @(
        "ls-remote", "--exit-code", $branchInfo.Remote, "refs/heads/$effectiveBaseBranch"
      ))
      $pr = (Invoke-Checked -Executable "gh" -Arguments @(
        "pr", "view", $branchInfo.Name, "--json", "url,title,state,headRefName,baseRefName"
      ) | Out-String | ConvertFrom-Json)
      if ($pr.headRefName -ne $branchInfo.Name -or $pr.baseRefName -ne $effectiveBaseBranch) {
        throw "Existing pull request read-back did not match the requested head and base."
      }
      if ($pr.state -ne "OPEN") {
        throw "Only an open pull request may be updated."
      }

      if (-not $PSCmdlet.ShouldProcess(
        $pr.url,
        "replace the pull request body with the run's pr-summary.md"
      )) {
        if (-not $WhatIfPreference) {
          Write-ReleaseApproval -Stage "pull-request-update" -Outcome "rejected"
        }
        return
      }
      Write-ReleaseApproval -Stage "pull-request-update" -Outcome "approved"
      Invoke-LoggedReleaseAction -CheckId "pull-request-update" -ActionBlock {
        [void](Invoke-Checked -Executable "gh" -Arguments @(
          "pr", "edit", $branchInfo.Name, "--body-file", $prSummary
        ))
        $verified = (Invoke-Checked -Executable "gh" -Arguments @(
          "pr", "view", $branchInfo.Name, "--json", "url,title,state,headRefName,baseRefName,body"
        ) | Out-String | ConvertFrom-Json)
        if (
          $verified.headRefName -ne $branchInfo.Name -or
          $verified.baseRefName -ne $effectiveBaseBranch -or
          $verified.url -ne $pr.url -or
          (($verified.body -replace "`r`n", "`n").Trim() -ne ($summary -replace "`r`n", "`n").Trim())
        ) {
          throw "Pull request body read-back did not match the run's pr-summary.md."
        }
        Write-Host "Pull request body verified: $($verified.url)"
      }
    }
  }
}
finally {
  Pop-Location
}
