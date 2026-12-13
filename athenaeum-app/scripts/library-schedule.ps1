[CmdletBinding()]
param(
    [Parameter(Mandatory)][ValidateSet('Install', 'Status', 'Remove', 'UpdateIntervalReport')][string]$Action,
    [ValidateSet('audit', 'preview', 'apply')][string]$Mode = 'audit',
    [ValidateRange(5, 1440)][int]$Minutes = 15
)

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$name = 'Athenaeum-Library-Inventory'
$description = "Athenaeum library job in $root"
$existing = Get-ScheduledTask -TaskPath '\' | Where-Object TaskName -EQ $name
if ($existing -and ($existing.Description -ne $description -or $existing.Actions.WorkingDirectory -ne $root)) {
    throw 'Task name is owned by another installation.'
}

if ($Action -eq 'Status') {
    if (!$existing) { Write-Output 'Not installed'; return }
    $info = Get-ScheduledTaskInfo -InputObject $existing
    if ($existing.Actions.Arguments -notmatch ' (audit|preview|apply)$') { throw 'Unrecognized job mode.' }
    $jobMode = $Matches[1]
    $interval = [Xml.XmlConvert]::ToTimeSpan($existing.Triggers.Repetition.Interval)
    $path = Join-Path $root ".inventory-schedule/$jobMode.json"
    $outcome = 'No matching receipt'
    if (Test-Path -LiteralPath $path) {
        try {
            $receipt = Get-Content -Raw -LiteralPath $path | ConvertFrom-Json
            $delta = ([datetimeoffset]$receipt.started).LocalDateTime - $info.LastRunTime
            if ($receipt.mode -eq $jobMode -and [math]::Abs($delta.TotalSeconds) -lt 60) {
                $outcome = $receipt.state
            }
        } catch {
            $outcome = 'Unreadable receipt'
        }
    }
    $health = if ($existing.State -eq 'Disabled') { 'Disabled' }
        elseif ($existing.State -eq 'Running') { 'Running' }
        elseif ($info.LastRunTime.Year -lt 2000) {
            $first = [datetimeoffset]$existing.Triggers.StartBoundary
            if ([datetimeoffset]::Now -gt $first.AddMinutes(4)) { 'Overdue' }
            else { 'Awaiting first run' }
        }
        elseif ((Get-Date) -gt $info.LastRunTime.Add($interval).AddMinutes(4)) { 'Overdue' }
        elseif ($info.LastTaskResult -ne 0 -or $outcome -notin 'verified','current','applied','preview') { 'Check job' }
        else { 'Healthy' }
    [pscustomobject]@{
        Mode = $jobMode
        Minutes = $interval.TotalMinutes
        Health = $health
        Outcome = $outcome
        Task = $name
        State = $existing.State
        LastRun = $info.LastRunTime
        Result = $info.LastTaskResult
        NextRun = $info.NextRunTime
    }
    return
}

if ($Action -eq 'UpdateIntervalReport') {
    if (!$existing -or $existing.State -ne 'Ready') { throw 'An idle schedule is required.' }
    $minutesActual = [Xml.XmlConvert]::ToTimeSpan($existing.Triggers.Repetition.Interval).TotalMinutes
    if ($minutesActual -lt 5 -or $minutesActual -gt 1440 -or $minutesActual % 1 -ne 0) {
        throw 'Unsupported schedule interval.'
    }
    $prefix = '--experimental-strip-types --env-file-if-exists=.env.local scripts/run-inventory-job.mjs'
    $old = $existing.Actions
    if (@($old).Count -ne 1 -or $old.Arguments -notmatch ' (audit|preview|apply)$') {
        throw 'Unexpected action.'
    }
    $savedMode = $Matches[1]
    $updated = "$prefix --interval=$minutesActual $savedMode"
    if ($old.Arguments -eq $updated) { return }
    if ($old.Arguments -ne "$prefix $savedMode") { throw 'Unexpected job arguments.' }
    $actionWithInterval = New-ScheduledTaskAction -Execute $old.Execute -WorkingDirectory $root -Argument $updated
    Set-ScheduledTask -TaskName $name -TaskPath '\' -Action $actionWithInterval
    return
}

if ($Action -eq 'Remove') {
    if ($existing) {
        if ($existing.State -eq 'Running') { throw 'Wait for the current cycle to finish.' }
        Unregister-ScheduledTask -InputObject $existing -Confirm:$false
    }
    return
}

if ($existing) { throw 'Already installed. Remove the existing schedule before changing it.' }
$node = (Get-Command node.exe -CommandType Application | Select-Object -First 1).Source
# Validate using the same Node binary, working directory and environment as the task.
Push-Location -LiteralPath $root
try {
    & $node --experimental-strip-types --env-file-if-exists=.env.local scripts/run-inventory-job.mjs --interval=$Minutes --check $Mode.ToLowerInvariant()
    if ($LASTEXITCODE -ne 0) { throw 'Schedule configuration failed validation.' }
} finally {
    Pop-Location
}
$user = [System.Security.Principal.WindowsIdentity]::GetCurrent().Name
$principal = New-ScheduledTaskPrincipal -UserId $user -LogonType Interactive -RunLevel Limited
$arguments = "--experimental-strip-types --env-file-if-exists=.env.local scripts/run-inventory-job.mjs --interval=$Minutes $($Mode.ToLowerInvariant())"
$job = New-ScheduledTaskAction -Execute $node -WorkingDirectory $root -Argument $arguments
$trigger = New-ScheduledTaskTrigger -Once -At (Get-Date).AddMinutes(1) -RepetitionInterval (New-TimeSpan -Minutes $Minutes)
$settings = New-ScheduledTaskSettingsSet -StartWhenAvailable -MultipleInstances IgnoreNew -ExecutionTimeLimit (New-TimeSpan -Minutes 4) -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries
Register-ScheduledTask -TaskName $name -TaskPath '\' -Description $description -Action $job -Trigger $trigger -Settings $settings -Principal $principal
