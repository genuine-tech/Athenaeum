# Digital library

Open **Campus → Digital library** at `/erp#library`. Guests see a labelled sample. Selecting **Sign in to open your library** returns the reader to the live catalogue. A signed-in request never uses sample data, even during an outage.

## Reading and borrowing

- **Read online** opens a publisher or author site in a new tab. Online reading leaves all six shelf slots free. Athenaeum stores bibliographic metadata and links only.
- **Place hold** assigns one physical copy for 24 hours. The shelf lists the pickup deadline in India Standard Time. A reader may hold or borrow only one copy per title.
- **Cancel hold** releases a copy immediately. Uncollected holds expire automatically when the database evaluates availability. No scheduled job is required.
- To issue a book, staff compare the copy number on the book with the reader’s shelf, then enter that number and the **Desk reference** in **Circulation desk**. Select **Issue for 14 days** and confirm.
- A reader can extend a loan once by 14 days through the original due date. Overdue loans require a return. Staff use the same reference and copy number to **Record return**. A new hold uses a fresh reference.
- Faculty and administrators can run the desk. Another staff member must process their personal loans. A deleted reader’s outstanding loan stays unavailable. A library operator can retrieve the reference by accession in the protected copies table to record its physical return.

These limits are application defaults. A server operator can configure [additive stock sync](inventory-sync.md) from a trusted CSV export. The desk does not calculate fines.

## Registering stock

Campus administrators can [add verified copies and import print editions](library-inventory.md) from **Print inventory**. Both entry methods show a preview before saving and preserve existing loans.

## Setting up a separate environment

1. Set up campus profiles and subjects, including the protected role mapping in migration 0005. Apply [0006](../supabase/migrations/0006_library_circulation.sql) once. It creates new tables and functions inside one transaction. Apply [0007](../supabase/migrations/0007_library_inventory.sql) next to enable the inventory preview and save operations.
2. Use the project’s server-only environment for imports. Keep the service role key out of source control, browser bundles, logs and command arguments.
3. From `athenaeum-app`, import the [course reading list](../supabase/library/open-books.json). All listed course codes must exist. A repeated run skips existing links and preserves edited records.

```sh
node --env-file=.env.local scripts/library.mjs online
node --env-file=.env.local scripts/library.mjs list
```

For a verified physical edition, create or select a matching row in `library_books`. Record the title, authors and category, plus ISBN, course code, call number and rack when known. Leave `read_url` null for a print-only edition. Never assume an online text represents physical inventory.

```sh
node --env-file=.env.local scripts/library.mjs copy <title-uuid> <unique-accession>
```

The copy command only inserts. A duplicate accession fails without changing an existing hold or loan.

## Verification

`npm test` runs the migration against disposable PostgreSQL in PGlite and checks permissions, expiration, account deletion, limits, renewal retries and overdue returns. It requires no live credentials.

For an integration check, use a controlled test project with two student accounts, a separate staff account and one test copy. Submit two holds concurrently. Expect one HTTP 200 and one 409. Verify that the other reader cannot view or cancel the winning hold. Cancel it, reassign it, reload, issue from the desk, renew twice and confirm only one extension. Return the copy and check that availability returns to one. Remove only the test fixtures.
