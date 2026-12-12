[CmdletBinding()]
param(
    [Parameter(Mandatory)][ValidateSet('Install', 'Status', 'Remove')][string]$Action,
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
    [pscustomobject]@{
        Task = $name
        State = $existing.State
        LastRun = $info.LastRunTime
        Result = $info.LastTaskResult
        NextRun = $info.NextRunTime
    }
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
    & $node --experimental-strip-types --env-file-if-exists=.env.local scripts/run-inventory-job.mjs --check $Mode.ToLowerInvariant()
    if ($LASTEXITCODE -ne 0) { throw 'Schedule configuration failed validation.' }
} finally {
    Pop-Location
}
$user = [System.Security.Principal.WindowsIdentity]::GetCurrent().Name
$principal = New-ScheduledTaskPrincipal -UserId $user -LogonType Interactive -RunLevel Limited
$arguments = "--experimental-strip-types --env-file-if-exists=.env.local scripts/run-inventory-job.mjs $($Mode.ToLowerInvariant())"
$job = New-ScheduledTaskAction -Execute $node -WorkingDirectory $root -Argument $arguments
$trigger = New-ScheduledTaskTrigger -Once -At (Get-Date).AddMinutes(1) -RepetitionInterval (New-TimeSpan -Minutes $Minutes)
$settings = New-ScheduledTaskSettingsSet -StartWhenAvailable -MultipleInstances IgnoreNew -ExecutionTimeLimit (New-TimeSpan -Minutes 4) -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries
Register-ScheduledTask -TaskName $name -TaskPath '\' -Description $description -Action $job -Trigger $trigger -Settings $settings -Principal $principal
