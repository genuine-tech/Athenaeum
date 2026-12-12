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
