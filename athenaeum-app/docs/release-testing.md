# Release verification

Use a clean checkout of the candidate commit. Run commands from `athenaeum-app` with Node 22.21 or compatible, npm, Python and Playwright Chromium. Supply the project's Supabase URL, anonymous key, server service key and Gemini key through a private environment. Keep server keys out of browser variables, tracked files and logs.

## Clean build

```sh
npm ci
npm test
npx --no-install eslint . --max-warnings 0
npm run build
npx --no-install tsc --noEmit
npm run start -- --hostname 127.0.0.1 --port 3029
```

Use a separate terminal in the same application folder for the following commands. Install Python Playwright in an isolated environment and run `python -m playwright install chromium` if needed.

```sh
python -B scripts/verify_release.py
```

The suite defaults to port 3029. To repeat it on a hosted candidate, set `APP_URL` to the trusted HTTPS origin. Use a seeded project with at least two ready resources. Avoid publishing during the comparison of Analytics and Vault counts. The runner collects failures and exits unsuccessfully if any check fails or exceeds five minutes.

The HTTP checks read the catalogue and guest campus views and send invalid or signed-out requests. Account, recovery and staff browser tests intercept authentication and use simulated records. Vault and Analytics browser tests inject a single temporary error before retrying live reads. The constellation check opens a resource and the accessibility suite checks two widths in each theme.

## Optional external checks

Use these separately from the default suite. They can incur Gemini usage. The search probe expects the academic demo's shortest-path lesson.

```sh
node scripts/verify-release.mjs --semantic
```

The upload drill **writes to Supabase**. Only use an authorized test project with the local server at port 3029 connected to the same project as `.env.local`. Install python-docx, python-pptx and Pillow 10.1 or later in the isolated Python environment.

```sh
node --env-file=.env.local scripts/verify-upload-release.mjs --live
```

The drill creates a temporary student and submits synthetic DOCX, PPTX, PNG and JPEG notes. Files can briefly be public. Pass one or more extensions after `--live` to narrow the run. The check compares downloaded bytes, classification and embedding dimensions. It removes the student's generated resources, chunks, files and account. If interrupted, inspect the test project's audit records for the run and reconcile only its generated IDs before retrying.

## Recovery evidence

The fresh database test runs every migration in PGlite, creates synthetic records and snapshots the instance. It removes indexed passages from the in-memory source, restores the snapshot into a separate instance and compares counts and search results. Guest and authenticated roles must still be denied private functions.

This exercise covers the database fixture. For hosted recovery, use an isolated restore target and the provider's backup procedures. Verify Auth identities, permissions, object storage and database links together. Never overwrite the running project during a drill. Confirm email recovery delivery, staff sign-in, physical screen-reader behavior and real-device performance separately before public handoff.
