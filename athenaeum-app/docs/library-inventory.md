# Registering physical library copies

Open **Campus → Digital library → Print inventory** with a campus administrator account. Faculty can issue and return books at the circulation desk. Students and guests have no stock registration controls.

**Register only verified copies that are ready to lend.** Each new copy becomes available for holds immediately. For repeated deliveries, use the [inventory sync worker](inventory-sync.md). Neither method imports existing loans, changes a reader’s account or removes stock.

## Register copies of an existing title

1. Select **Existing title** and choose the exact edition. Check the author and the current number of copies.
2. Enter one physical accession number per line. Leading zeroes are preserved. Copy numbers are case-sensitive. Blank lines are ignored.
3. Select **Preview changes**. Compare the numbers with the physical books. Use **Back to entry** to make corrections.
4. Select **Register** with the displayed copy count. The receipt and catalogue refresh after the save.

Use this method for a title without an ISBN. A link to an online edition alone provides no evidence of physical holdings.

## Load print editions from a spreadsheet

Select **Import CSV → Download template**. Use one row per copy. Export as comma-separated UTF-8 text, at most 200 copies and 256 KiB per batch. Format accession and ISBN columns as text before entering values. This preserves leading zeroes and avoids spreadsheet conversion to scientific notation.

| Column | Required | Meaning |
| --- | --- | --- |
| `accession` | Yes | Unique physical copy number, up to 80 characters |
| `isbn` | Yes | ISBN-10 or ISBN-13 with a valid check digit |
| `title` | Yes | Title of the print edition |
| `authors` | Yes | Author names in one field |
| `category` | Yes | Catalogue category |
| `course_code` | Optional | Exact code of an existing campus subject |
| `call_no` | Optional | Classification or call number |
| `rack` | Optional | Shelf location shared by copies of the edition |

Quote fields containing commas. Double any quotation mark inside a quoted field. Repeat the same edition details for every copy of one ISBN. New ISBNs are stored in 13-digit form. Searching by either equivalent form finds the title. A valid check digit does not verify ownership or bibliographic accuracy.

An export that already includes Athenaeum title UUIDs can use just `book_id,accession`. Leave all edition fields blank when using a title UUID. Never include patron information, authentication data or circulation history.

## Check the preview

- **New edition** creates the title once and adds the listed copies.
- **Add copy** links a new accession to an existing edition.
- **Already registered** leaves the copy and any hold or loan untouched.

Search narrows the preview only. Registering applies the whole reviewed batch. Any conflict blocks the entire batch. A copy number belonging to a different book cannot be reassigned through this screen.

If the catalogue changes before saving, preview the batch again. If a connection drops during saving, preview the same file or copy list before retrying. Records that were already saved will appear as unchanged. If the receipt is visible but the totals could not refresh, use **Refresh** on My shelf.

## Deployment and regression checks

Apply [0007](../supabase/migrations/0007_library_inventory.sql) after the [circulation migration](../supabase/migrations/0006_library_circulation.sql). The route requires the existing server-side Supabase configuration. No browser service key or additional role is needed.

The inventory endpoint accepts `text/csv`. POST returns a read-only plan. PUT recomputes the plan for the authenticated administrator and checks the quoted revision in `If-Match`. An outdated plan returns 412, a missing revision returns 428, and validation issues return 422. Both title and copy inserts share a transaction.

Run `npm test` from `athenaeum-app` for isolated parser, ISBN, preview and PostgreSQL tests. The database tests create disposable roles and tables in memory.
