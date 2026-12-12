# Exam tickets and fee statements

Students sign in at **Hall ticket** (`/erp#hall-ticket`) or **Fees & dues** (`/erp#fees`) in Campus Hub. Each account can have one current PDF of each kind. The university issues the original document. Athenaeum displays its availability window and delivers the original bytes. The app cannot establish exam clearance, collect payments or show a live balance.

## Administrator setup

Use Node 22.21 or newer from the `athenaeum-app` directory on a trusted workstation with the project's ignored `.env.local`. The scripts need `NEXT_PUBLIC_SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`. Keep the service key on the server and administrator machines.

```sh
node --env-file=.env.local --experimental-strip-types scripts/setup-campus-documents.mjs
```

This creates missing private buckets `exam-tickets` and `fee-statements`, restricted to PDFs up to 4 MiB each. It checks existing configuration without modifying policies or files. Keep direct browser access disabled for both buckets. Check that any custom Storage policies are scoped to their intended buckets.

## Import one document

1. Confirm the recipient and contents against the issuing office's records. Only import trusted PDFs. File envelope and checksum checks cannot verify authorship or detect every malicious document.
2. Store a JSON manifest and its PDF **outside the repository**. The example uses fictitious data. Use the recipient's Supabase Auth UUID and confirmed email. The path to the PDF is relative to the manifest. Set `kind` to `hall-ticket` or `fee-statement`.
3. Set `expiry` to the last calendar day the download is available in Asia/Kolkata. This date controls access in Campus Hub. It does not change dates printed on the document.

```json
{
  "kind": "hall-ticket",
  "account": "00000000-0000-4000-8000-000000000000",
  "email": "recipient@example.invalid",
  "pdf": "issued.pdf",
  "expiry": "2030-01-31"
}
```

```sh
node --env-file=.env.local --experimental-strip-types scripts/import-campus-document.mjs /secure/path/manifest.json
```

The import checks the account, email, file and bucket. It reads back the stored PDF and verifies its SHA-256 digest, revision, size and expiry. A second import refuses to overwrite the same document. To replace it intentionally, verify the recipient and type again and append `--replace`. If verification fails after writing, inspect the stored object before retrying.

## Access and withdrawal

The app verifies the session for both status and download. It derives the storage path from the authenticated account. A changed revision requires a refresh before download.

Expiry stops new downloads without erasing files. For a withdrawal, remove only the matching `<account UUID>/current.pdf` object in the relevant private bucket under the university's retention policy. Include this check during account removal. Previously downloaded copies remain on the recipient's device.
