# Library inventory sync

The worker reads one trusted CSV export and registers additions through Athenaeum’s existing inventory transaction. Run it on a server with access to the export. A browser tab and the Next.js server are unnecessary for the worker.

**Scope** — The source must describe verified physical copies ready for registration. Athenaeum owns its holds and loans. It does not infer returns, delete omitted copies, move accessions between titles or overwrite catalogue metadata. An export from another circulation system that includes unavailable copies needs to be filtered upstream. No external provider is connected by default.

## Feed contract

Use the [same columns and edition rules as Print inventory](library-inventory.md). One file represents one batch of at most 200 copies and 256 KiB. The worker rejects an invalid batch in full. Large institutions can publish bounded batches through separate, consistently scoped worker configurations.

Choose one source.

- **Local or mounted CSV** — Point `LIBRARY_SYNC_FILE` to an absolute CSV path outside the repository. Publish each complete file by atomic replacement. A process writing directly to a watched file could pause partway through a valid-looking export.
- **HTTPS** — Set `LIBRARY_SYNC_URL` to a trusted endpoint that returns HTTP 200 and UTF-8 `text/csv`. A source-specific read-only bearer token may be supplied in `LIBRARY_SYNC_TOKEN`. Redirects and partial responses are rejected. Do not embed credentials in a URL. The worker checks the bytes twice before a write, so use a stable export without changing timestamps.

## Server configuration

Run from `athenaeum-app` with Node 22.21 or a compatible newer runtime, installed dependencies and migrations through [0007](../supabase/migrations/0007_library_inventory.sql). The command loads the local environment file if present. Keep all worker settings private and provide secrets through the server environment.

| Setting | Purpose |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Athenaeum project URL |
| `SUPABASE_SERVICE_ROLE_KEY` | Existing server credential. Never send it to the feed or browser. |
| `LIBRARY_SYNC_ADMIN` | UUID of the existing authorized campus administrator responsible for this feed. The database checks the role on every plan and commit. |
| `LIBRARY_SYNC_FILE` or `LIBRARY_SYNC_URL` | Exactly one source, as described above |
| `LIBRARY_SYNC_TOKEN` | Optional credential for the configured HTTPS source only |
| `LIBRARY_SYNC_MAX_ADD` | Maximum additions in one transaction, 1–200. Defaults to 20. |
| `LIBRARY_SYNC_CHECKPOINT` | Optional absolute path ending in `.inventory.json` on persistent local storage. Enables full export checks across restarts. |
| `LIBRARY_SYNC_SECONDS` | Base delay after a completed cycle in watch mode, 60–86400 seconds. Defaults to 900. |

## Operation

| Command | Effect |
| --- | --- |
| `npm run sync:library` | Check a delivery once without writing. Compare the predicted totals with the export. |
| `npm run sync:library -- --apply` | Recheck and add eligible copies once. Suitable for a scheduled job. |
| `npm run sync:library -- --watch` | Observe repeated deliveries without applying them. |
| `npm run sync:library -- --apply --watch` | Run continuous additive sync until interrupted or access is revoked. |

Use a single scheduling method per feed. The watch loop waits for each cycle to finish. Repeated failures double the wait up to eight times the base delay. A successful check resets it. Ctrl+C or SIGTERM stops subsequent cycles. An in-flight database operation may complete.

The worker writes JSON lines to stdout. `current` means every submitted copy is registered, `preview` reports proposed additions and `applied` reports confirmed inserts. `copies` counts additions, `editions` counts new editions and `skipped` counts matched copies. With no checkpoint configured, after the first successful applied or current cycle, `absentSincePrevious` counts accessions missing from the preceding successful delivery in the same process. A restart clears that comparison.

## Automatic scheduling

The Windows task runs independently of the web app. The computer must be available and the installing user signed in. A local task does not provide continuous cloud hosting. It uses the installed Node executable, this checkout, its dependencies and the app's private `.env.local` file. Keep them in place and only run schedules from a trusted checkout.

| Mode | What each run does |
| --- | --- |
| `audit` (default) | Read the Supabase library snapshot without a reader. Compare the five digital editions in `supabase/library/open-books.json` by URL and metadata, and report aggregate physical stock. Requires only the database settings. |
| `preview` | Validate a configured feed and calculate proposed additions without applying them. |
| `apply` | Import one cumulative delivery. Requires a confirmed checkpoint and an authorized administrator. Never initializes or removes stock. |

From PowerShell in `athenaeum-app`, the following commands check the database, install a recurring read-only task and inspect it.

```powershell
npm run job:library -- audit
./scripts/library-schedule.ps1 -Action Install -Mode audit -Minutes 15
./scripts/library-schedule.ps1 -Action Status
```

The first trigger is one minute after installation. The interval is 5–1440 minutes. Windows skips overlapping launches and limits a run to four minutes. A failed run is recorded and the next trigger retries from a fresh plan. This interval is separate from the watch loop's delay. Use only one scheduler for each feed.

### Switching to automatic imports

1. Configure a stable cumulative source and run `npm run job:library -- preview`. Check the output against the original delivery. A manual check writes only a local receipt.
2. Follow the checkpoint initialization steps below. Run `npm run job:library -- --check apply` to validate the local settings and saved baseline. This check does not contact Supabase.
3. To replace a schedule, run `./scripts/library-schedule.ps1 -Action Remove` while idle, then `./scripts/library-schedule.ps1 -Action Install -Mode apply -Minutes 15`. Removal preserves the checkpoint and receipts. An existing task is never silently replaced.
4. Inspect status after the first run. If access is revoked, remove the schedule until an authorized administrator is available. An external timer keeps firing even when one run returns `forbidden`.

### Checking the result in Athenaeum

Campus administrators can open **Library → Print inventory** to see the last scheduled check. The time is shown in IST. An audit compares digital titles and reports print availability at that moment. A preview estimates additions. Only a confirmed import reports copies added.

The refresh button reads the last result without starting another job. The open panel checks once a minute while the tab is visible and again when the tab becomes visible. Closing the panel stops these checks. A failed refresh leaves the registration draft intact.

The app and worker must share the same private `.inventory-schedule` directory and Supabase project. Scheduled jobs replace `latest.json` atomically. Manual npm runs leave that result untouched. If the deployment cannot see a matching file, the panel reports that no scheduled result is available on this server. The admin API returns only the timestamp, mode, outcome and relevant counts.

The panel shows the age of the result using the application server's clock. It flags **Scheduled check overdue** once the time since completion exceeds the reported interval plus four minutes. For a 15-minute task that means more than 19 minutes without a new result. The previous outcome remains visible, including any unresolved import warning. A new result clears the overdue warning even if the new check itself reports a problem.

The panel measures time since the last completed report. Windows status measures time since the task started. Use `./scripts/library-schedule.ps1 -Action Status` on the host to check the actual trigger, especially if a task was disabled, removed or changed outside the installer. A server without a receipt cannot infer a missed first run.

### Investigating missing or changed titles

In **Library → Print inventory**, expand **Compare live titles**. This makes a read-only query for the digital editions listed in [open-books.json](../supabase/library/open-books.json). The results use the same URL matching and field comparison as the scheduled audit. The comparison has its own timestamp. Use **Check again** to update it. A scheduled refresh leaves the open comparison and any unfinished copy entry in place.

- **Missing** means no current record has the exact reference URL. Check whether the link changed before adding another edition.
- **Changed** shows the reference and live values for each differing title, author list, category or course code. Several differences on one edition still count as one changed title.
- **Matched** means the reference URL and all four fields agree. Additional catalogue entries outside the reference list do not affect the result.

A discrepancy can disappear between a scheduled run and a live check. Compare their timestamps before investigating. Neither check edits stock or catalogue records. Administrators can use the live comparison even when this server cannot access the scheduler's report.

### Existing Windows schedules

For tasks created before interval reporting, run `./scripts/library-schedule.ps1 -Action UpdateIntervalReport` once while the task is idle. This copies the installed interval into the worker arguments and preserves the mode, trigger and account. The next run publishes the interval. Existing reports without a known interval show their age without an overdue warning. Manual npm checks do not refresh the scheduled timestamp.

### Reading results

The latest scheduled summary is stored in `.inventory-schedule/<mode>.json`. Manual npm runs use `.inventory-schedule/manual/`. Files contain UTC timestamps, states and aggregate counts. Windows status shows local time. Exit code 0 means success, 1 means a failed or blocked check, and 2 means invalid invocation, failed preflight or a receipt that could not be saved. Check the database before replaying a job whose receipt failed.

- **drift** — Review missing or changed digital titles against the manifest. Extra catalogue entries are allowed. The audit never repairs or deletes records.
- **Overdue** — Check sign-in, power and the task trigger. Status allows an additional four minutes after the expected run.
- **Check job** — Inspect the exit code and corresponding receipt. An old or unmatched receipt cannot establish that the latest task succeeded.

## Protect a complete export across restarts

Use this option for a cumulative list of copies. A rotating batch or a list that excludes books during checkout will trigger the omission check. Use a distinct checkpoint for each stable batch. Every worker for the same batch must use the same path and setting. Omitting the setting selects ordinary additive sync.

1. Set `LIBRARY_SYNC_CHECKPOINT` to a new file path such as `/var/lib/athenaeum/science.inventory.json`. Use an existing private directory outside the web root and repository on a persistent local disk. The worker needs exclusive creation and atomic rename support.
2. Run `npm run sync:library`. Verify the first export is complete against the library's own records. The worker cannot detect omissions in the first delivery.
3. Run `npm run sync:library -- --apply --initialize` once. This can insert copies. It records membership only after the database confirms the delivery. Initialization refuses an existing checkpoint and cannot run in watch mode.
4. Schedule `npm run sync:library -- --apply` or run the watcher with `--apply --watch`. Leave initialization out of the schedule. Preview remains read-only.

`baselineCopies` counts previously confirmed accessions at the start of a check. A zero on preview indicates no baseline. `absentSincePrevious` counts omissions even if new rows keep the total unchanged. An incomplete export blocks the entire write. Reordering is harmless. Neither a withdrawal nor an external loan can be inferred from a missing row.

State contains hashes of the source and database identity and of each accession. The checksum catches accidental corruption. Restrict directory access because hashes of predictable copy numbers can be guessed. A change of source path, full URL or database requires a separate reviewed baseline. Rotating a bearer token does not change the identity.

### Checkpoint recovery

- **incomplete** — Restore the missing rows and replay. For an intentional scope change, stop the old schedule, reconcile the inventory and initialize a new path. Existing stock stays registered.
- **checkpoint_missing** or **checkpoint_exists** — Check the path, storage mount and initialization flag. Restore the last verified state if it was lost. Never initialize automatically on a missing mount.
- **unresolved_delivery** — A prior write may have succeeded. Restore the complete attempted export, including the pending copies. Run apply again, with initialization only if the first baseline is still absent. The worker checks the database before retrying and skips existing copies.
- **checkpoint_invalid** or **checkpoint_mismatch** — Confirm the source, database and state file. Restore a matching verified backup. Keep the adjacent `.pending` file with the checkpoint until reconciliation succeeds.
- **checkpoint_busy** or **checkpoint_unlock_failed** — Wait for the other writer. After a crash, confirm all writers have stopped before removing a stale `.lock` file. The worker never expires a lock automatically.
- **checkpoint_unavailable** or **checkpoint_write_failed** — Check disk space and permissions. A database write may already have succeeded. Preserve pending state and replay the complete delivery.

## Recovery

- **blocked** — Correct the reported lines and publish a complete replacement.
- **limit** — The proposed additions exceed the configured ceiling. Check the file and use a reviewed batch in Print inventory.
- **changed** or **source_changed** — The catalogue or delivery changed during the operation. Retry from a fresh preview.
- **failed** — Check source access and database availability. For an unconfirmed write, replay the same export. Already registered copies are skipped and active loans remain unchanged.
- **forbidden** — The responsible administrator no longer has access. The watcher stops with a nonzero exit status.

One-shot runs exit nonzero for unsuccessful outcomes. No scheduler is installed by the command. The optional **Refresh availability every minute** control on a reader’s shelf checks Supabase while the library tab is visible. It neither starts the worker nor grants access to a source feed.
