import test from "node:test";
import assert from "node:assert/strict";
import { copyFile, mkdir, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";

test("Windows schedule status distinguishes missing, stale, failed and current checks",
  { skip: process.platform !== "win32" }, async t => {
    const cwd = await mkdtemp(join(tmpdir(), "library status "));
    t.after(() => rm(cwd, { force: true, recursive: true }));
    await mkdir(join(cwd, "scripts"));
    await mkdir(join(cwd, ".inventory-schedule"));
    await copyFile("scripts/library-schedule.ps1", join(cwd, "scripts/library-schedule.ps1"));
    // Shadow only read commands. The status script never registers a task.
    const result = spawnSync("powershell.exe", ["-NoProfile", "-NonInteractive", "-Command", `
      $ErrorActionPreference = 'Stop'
      $now = Get-Date
      $job = [pscustomobject]@{
        TaskName = 'Athenaeum-Library-Inventory'
        State = 'Ready'
        Description = "Athenaeum library job in $pwd"
        Actions = @{ WorkingDirectory = $pwd.Path; Arguments = 'job audit' }
        Triggers = @{ Repetition = @{ Interval = 'PT15M' }; StartBoundary = $now.AddMinutes(-1).ToString('o') }
      }
      $run = @{ LastRunTime = $now; LastTaskResult = 0 }
      function Get-ScheduledTask { param($TaskPath) $job }
      function Get-ScheduledTaskInfo { param($InputObject) $run }
      function Assert-LibraryHealth($expected) {
        $actual = (./scripts/library-schedule.ps1 -Action Status).Health
        if ($actual -ne $expected) { throw "Expected $expected, received $actual" }
      }
      Assert-LibraryHealth 'Check job'
      $report = @{ mode = 'audit'; state = 'verified'; started = $now.ToUniversalTime().ToString('o') }
      $report | ConvertTo-Json | Set-Content .inventory-schedule/audit.json
      Assert-LibraryHealth 'Healthy'
      $run.LastTaskResult = 1
      Assert-LibraryHealth 'Check job'
      $run.LastTaskResult = 0
      $run.LastRunTime = $now.AddMinutes(-5)
      Assert-LibraryHealth 'Check job'
      $run.LastRunTime = $now.AddMinutes(-20)
      Assert-LibraryHealth 'Overdue'
      $run.LastRunTime = [datetime]'1999-11-30'
      Assert-LibraryHealth 'Awaiting first run'
      $job.Triggers.StartBoundary = $now.AddMinutes(-6).ToString('o')
      Assert-LibraryHealth 'Overdue'
      $job.State = 'Disabled'
      Assert-LibraryHealth 'Disabled'
      $job.State = 'Running'
      Assert-LibraryHealth 'Running'
    `], { cwd, encoding: "utf8", timeout: 20000 });
    assert.equal(result.status, 0, result.stderr);
  });

test("upgrading a Windows report preserves the installed mode and refuses custom actions",
  { skip: process.platform !== "win32" }, () => {
    const result = spawnSync("powershell.exe", ["-NoProfile", "-NonInteractive", "-Command", `
      $ErrorActionPreference = 'Stop'
      $prefix = '--experimental-strip-types --env-file-if-exists=.env.local scripts/run-inventory-job.mjs'
      $job = [pscustomobject]@{
        TaskName = 'Athenaeum-Library-Inventory'
        State = 'Ready'
        Description = "Athenaeum library job in $pwd"
        Actions = @{ WorkingDirectory = $pwd.Path; Execute = 'node.exe'; Arguments = "$prefix preview" }
        Triggers = @{ Repetition = @{ Interval = 'PT30M' } }
      }
      function Get-ScheduledTask { param($TaskPath) $job }
      function New-ScheduledTaskAction {
        param($Execute, $WorkingDirectory, $Argument)
        if ($Execute -ne 'node.exe' -or $WorkingDirectory -ne $pwd.Path) { throw 'Action changed' }
        return $Argument
      }
      function Set-ScheduledTask {
        param($TaskName, $TaskPath, $Action)
        if ($TaskName -ne $job.TaskName -or $args.Count) { throw 'Unexpected update' }
        $job.Actions.Arguments = $Action
        return 'updated'
      }
      $updated = ./scripts/library-schedule.ps1 -Action UpdateIntervalReport
      if ($updated -ne 'updated' -or $job.Actions.Arguments -ne "$prefix --interval=30 preview") {
        throw 'Wrong cadence or mode'
      }
      if (./scripts/library-schedule.ps1 -Action UpdateIntervalReport) { throw 'Repeated update' }
      $job.Actions.Arguments = 'custom.exe audit'
      try {
        ./scripts/library-schedule.ps1 -Action UpdateIntervalReport
        throw 'Unexpected success'
      } catch {
        if ($_.Exception.Message -ne 'Unexpected job arguments.') { throw }
        Write-Output 'Custom action preserved'
      }
    `], { encoding: "utf8", timeout: 20000 });
    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stdout, /Custom action preserved/);
  });
