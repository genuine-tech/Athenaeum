# Athenaeum completion checklist

The target is the enhanced academic resource platform in the [build specification](MASTER_BUILD_SPEC%20%281%29.md), plus the campus features already in this repository. A phase is done when its exit checks have evidence. Counts of commits and pages do not measure completion.

| Phase | State | Exit checks |
| --- | --- | --- |
| 1. Academic demo database | Complete | Five subjects, 30 labeled resources, working files, real embeddings, repeatable setup and three retrieval checks |
| 2. Upload and Resource Vault | Complete | Fresh database setup, supported formats, duplicate handling, moderation, version changes and filtered semantic ranking tested together |
| 3. Tutor and study aids | Complete | Ask three questions, verify citations against actual passages, check summaries, quizzes and provider failures |
| 4. Accounts and faculty | Complete | Sign-up, recovery, profile editing, student and staff permissions tested with isolated accounts |
| 5. Academic records | Complete | Staff maintain attendance, grades, notices and timetables. Students see only permitted data |
| 6. Student services | Complete | Verify issued documents, fee statements and placement applications with authorized records |
| 7. Frontend consistency | Complete | Review primary student and staff journeys, typography, themes, navigation and empty states |
| 8. Accessibility and performance | Complete | Keyboard, screen reader, reduced motion, mobile and load checks on the main journeys |
| 9. Release testing | Complete | Automated end-to-end checks on a fresh deployment, permissions, errors and backup recovery |
| 10. Deployment and handoff | Deployed; automated release checks pass | Production URL, build, response headers, catalogue, semantic search and signed-out access checks pass. Student and staff account, inbox, hosted upload, device and recovery sign-off remain pending |

## Scope and dependencies

The library audit is running locally. The university inventory feed, official student records and institutional documents require authorized sources. Keep demo materials separate from official records. Do not fabricate users, grades, payment history or faculty approvals. Optional future channels in the specification are outside the release scope.

## Baseline · 13 December 2026

The initial live check found five subjects and zero Vault resources. The preferred vector search RPC was absent. The app also supports the earlier chunk search RPC. The prior build passed 77 automated tests, heavily concentrated on the library.

## Phase 1 verification · 13 December 2026

The local production build used the live Supabase project. The public Vault and Analytics returned 30 ready demo resources across five subjects. The collection contains 40 PDF pages, 30 Gemini embeddings and 24 flashcard decks. A repeat import and a separate verification found zero outstanding changes.

The live search function ranked a stored vector against itself at 1.0, returned zero rows for an excluded type and denied a direct anonymous call. Three questions ranked the expected PDF first without keyword fallback.

| Topic | Top match | Similarity |
| --- | --- | --- |
| Repairing an unbalanced tree | AVL trees and double rotations | 0.716 |
| Avoiding update anomalies | Normalization from functional dependencies to BCNF | 0.739 |
| Evicting a memory page | Virtual memory and page replacement | 0.708 |

All seven migrations ran in a fresh local PostgreSQL test database with pgvector and simulated Supabase roles. The production build, strict lint, TypeScript and 81 tests passed. Smoke checks covered 11 routes at 390 and 1366 pixels. Hosted deployment remains open.

## Phase 2 verification · 13 December 2026

Migration 0008 is installed in Supabase. A temporary student used the local production API against live Storage, Auth, PostgreSQL and Gemini. The API rejected a mislabeled PDF with 415. A new CN301 lecture PDF was classified as notes with 0.95 confidence. A question about poison reverse ranked it first with 0.765 similarity under subject and type filters. Other filters excluded the file. Student approval returned 403.

An identical PDF linked to the original as a duplicate. Archiving the copy removed it from search. A revised PDF linked to the original edition without a duplicate flag, and the original's freshness fell to 0.3. The test account and three uploads were removed. The signed-out demo verification again found 30 resources and all three expected top matches.

Fresh local PostgreSQL tests covered the eight migrations, simulated faculty approval, invalid embeddings, late jobs, permissions and rollback. File validation tests covered PDF, PNG, JPEG, DOCX and PPTX, with Office text extraction tested separately. Only PDFs went through live Gemini in this phase. No real faculty approval was issued. Include signed-in faculty browser checks in phase 4 and non-PDF live uploads in release testing.

The production build, 93 tests, strict lint, TypeScript and 11 routes at both viewport widths passed.

## Phase 3 verification · 13 December 2026

The original AVL answer listed eight retrieved resources for one cited lesson. Tutor now checks that each supporting quote occurs in the numbered passage and generates the resource markers on the server. This verifies provenance. A matching excerpt alone cannot guarantee that every model inference is correct.

The local production app used live Supabase and Gemini. Three subject-scoped answers cited only the expected lesson. Every supporting excerpt matched text extracted from the downloaded PDF. Manual review confirmed left at 10 then right at 30 for the AVL question, the shared course determining Teaching for the lossless join, and FIFO evicting A while LRU evicts B for the page trace. An unrelated baking question returned no sources.

To repeat the checks from `athenaeum-app`, install PyMuPDF in the Python environment, start the app and run the following command with the local server URL. The test assumes the demo catalogue and uses Gemini quota.

```bash
node --env-file=.env.local scripts/demo/verify-tutor.mjs http://127.0.0.1:3002 --pdf
```

Gemini produced an AVL summary, six quiz questions and ten DS101 syllabus flashcards. Repeat requests returned the same saved records. With a blank Gemini key in an isolated process, a cached summary remained available, an uncached summary returned 503 and Tutor distinguished related materials from an unavailable answer. This simulated missing configuration, not provider rate limits.

The build, 98 tests, strict lint, TypeScript and 11 routes at mobile and desktop widths passed. The initial hosted deployment had not yet been completed at this phase. See Phase 10 for the release evidence.

## Phase 4 verification · 13 December 2026

The local production build now includes a password reset request and link callback, password confirmation, expired-link recovery and a return to sign-in. New passwords use an eight-character minimum in the app. Existing passwords still work for sign-in.

Live Supabase tests used temporary student accounts. User-editable metadata did not grant staff access. Tests covered sign-in, profile and semester changes, forbidden role changes, activity, one-time recovery via a generated token, sign-in with the new password, session refresh and sign-out. The temporary users and profiles were removed.

Chromium tests with simulated Auth responses covered signup, profile persistence after reload, student and faculty moderation routing and a reset link in a new tab at 390 and 1366 pixels. They checked the PKCE challenge, mismatched passwords, successful completion and expired links. No real faculty account was promoted and no test email was sent. Hosted signup and recovery delivery, redirects and real staff sign-in remain release checks.

The build, strict lint, TypeScript, 99 automated tests and the two-width application smoke checks passed. See [account setup](README.md#account-setup-and-recovery) for test commands.

## Phase 5 verification · 13 December 2026

Migration 0009 is installed in Supabase. The local production app now supports publishing and editing results, weekly classes and notices, plus corrections to saved attendance. Staff access follows the existing campus-wide faculty and administrator roles. Rosters are based on profile department and semester. An authoritative enrollment feed and instructor-specific course assignments are outside this implementation.

A temporary student on live Supabase could load their own campus and attendance views. All four staff registers rejected the student. Staff writes were denied to both the student and guests. The database refused direct student execution and rejected an unauthorized actor. Temporary profiles were removed. No test grades, attendance, announcements or classes were published to the live project.

Isolated PostgreSQL tests verified staff writes, stale revision handling, duplicate grades, publisher attribution and room, instructor and cohort conflict detection. Chromium tests with simulated API responses exercised all four forms and student visibility at 390 and 1366 pixels, including correcting a conflict and confirming edits again. Actual institutional data and a real staff session remain release checks.

All nine migrations ran on a fresh test database. The production build, strict lint, TypeScript, 105 tests and 11-route smoke checks passed.

## Phase 6 verification · 13 December 2026

Migration 0010 is installed in Supabase. A rolled-back database transaction verified a new application, recovery of the original receipt after closure and rejection of a second applicant after closure. The live placement API listed zero drives and refused a nonexistent opening. No application was submitted to an employer.

The local production server delivered two marked test PDFs from live private storage to their owner. Both matched the uploaded bytes. Guests, another student, stale revisions and expired documents were blocked. Both temporary students and both PDFs were removed. Actual institutional issuance, payment processing and recruiter integration were outside these checks.

Chromium with simulated responses covered application review, cancellation, recovery after a lost response, receipt search, revision mismatches and successful downloads. Both 390 and 1366 pixel layouts passed. All ten migrations ran on a fresh database. The production build, strict lint, TypeScript, 108 tests and the two-width smoke checks passed.

## Phase 7 verification · 13 December 2026

Reviewed the Vault, Copilot, upload, campus services, analytics, profile and moderation in light and dark themes. Navigation now groups related tools and Analytics limits the queue shortcut to staff. The faculty queue uses the campus heading style, responsive rows, filter-specific empty states and confirmation before decisions.

Run `python -B scripts/verify_frontend.py` from `athenaeum-app` with the local production server at `http://127.0.0.1:3002` or set `APP_URL`. Chromium tests use simulated accounts and submissions. They checked student and faculty navigation, the queue and confirmation controls at 320, 390, 768, 960 and 1366 pixels in both themes, plus retry, cancellation and conflicting decisions. No real moderation action was taken.

The production build, strict lint, TypeScript and 108 automated tests passed. Academic records and student services browser checks passed, as did 11-route smoke checks at 390 and 1366 pixels and six live read endpoints.

## Phase 8 verification · 14 December 2026

The local production build passed 108 automated tests, strict lint, TypeScript and student/faculty browser regression checks. Use `npm ci` in `athenaeum-app`, start a production build and set `APP_URL` if the server is outside port 3002. The browser checks require Python Playwright and Chromium.

- `python -B scripts/verify_accessibility.py` checked 11 signed-out routes at 390 and 1366 CSS pixels in both themes. All 44 combinations passed axe-core 4.13.0 checks for the selected WCAG A and AA rules, distinct page titles, keyboard skip focus and document width. At 1× pixel density the home illustration transferred 23,072 bytes on mobile and 59,746 bytes on desktop, down from 401,140 bytes in each baseline capture. These measurements cover the image transfer on a local server.
- `python -B scripts/verify_constellation.py` requires a seeded Vault. The live run exposed 30 resources in the keyboard picker. Chromium reported accessible roles and names for motion, selection and opening. The test opened a resource with Enter, preserved the view query, checked the canvas resolution cap and measured no redraws while off screen or paused by reduced motion.

These checks cover keyboard operation and browser accessibility semantics. Manual testing with a screen reader and real-device network measurements remain release checks. The results do not establish WCAG conformance.

## Phase 9 verification · 14 December 2026

A fresh Git archive of the application at `1ce2a2e` passed a locked dependency install and local production build. This phase added tests and documentation without changing application code. The [release suite](athenaeum-app/docs/release-testing.md) passed all eight groups against the isolated local server. The expanded automated suite passed 111 tests, strict lint and TypeScript.

Live checks matched five subjects and 30 published resources across the Vault and Analytics. Semantic search found the expected Dijkstra lesson without keyword fallback. Guest reads and writes respected access restrictions. Injected 503s recovered at 390 and 1366 pixels with filters, preview focus, Study Desk return navigation and prior analytics figures preserved.

A temporary student uploaded real synthetic DOCX, PPTX, PNG and JPEG files through the local API connected to Supabase and Gemini. All four matched their stored bytes and reached ready status with 0.95 confidence and one 768-dimensional vector each. The drill removed the generated rows, vectors, files and account. A mislabeled PNG was refused before storage.

An isolated PGlite restore recovered indexed passages removed after the snapshot and retained role restrictions. No hosted project was restored. Browser checks used simulated staff and email sessions.

## Phase 10 · Production deployment · 15 December 2026

[Athenaeum is deployed](https://athenaeum-campus.vercel.app) on Vercel. The initial production build used the application at `bb590ba`. The current frontend release was pushed to `main` at `6008b04`, and Vercel reported a successful production deployment. The [handoff guide](athenaeum-app/docs/production.md) covers environment setup, migration order, exact authentication redirects, release verification, rollback and a demo.

Public checks confirmed readiness, 30 published resources across five subjects, guest views for campus records, placement and attendance, and access to the Dijkstra resource. Semantic search ranked that lesson first among 20 distinct results with excerpts and no keyword fallback. Empty search returned 400. Guest requests for academic records, hall tickets, fee statements, inventory and profile activity returned 401.

The live `/api/analytics/overview` endpoint returned HTTP 200 with 30 total and ready resources, five subjects, five subject breakdowns and no coverage gaps. Production Auth public settings report email sign-in enabled with confirmation required. The public settings response does not expose the configured redirect allow-list or confirm email delivery.

The live form is capped at 4 MiB for multipart uploads. The 25 MiB self-hosted limit still applies to processing stored documents. The Phase 9 live upload and private-document tests used a local server connected to Supabase. They do not certify the hosted upload pipeline.

The [GitHub-hosted production run](https://github.com/genuine-tech/Athenaeum/actions/runs/49244154595) passed readiness and response headers, signed-out checks, semantic ranking and all eight release groups against the production origin. Linux passed 110 isolated tests. The two Windows-only tests [passed on a separate hosted runner](https://github.com/genuine-tech/Athenaeum/actions/runs/49244297895). The [current main release workflow](https://github.com/genuine-tech/Athenaeum/actions/runs/49505483130) passed live readiness, semantic search, isolated tests and hosted browser journeys at `6008b04`. A second read-only check against the campus domain confirmed response headers, five subjects, 30 published resources, filters, signed-out restrictions and semantic results without keyword fallback. The production build and TypeScript check also passed locally.

Pending sign-off includes confirming both production redirect entries, email delivery and sign-in with authorized student and staff accounts, hosted document and upload behavior, real-device accessibility and hosted recovery arrangements. The documented upload drill creates temporary Supabase users and briefly public synthetic files and is restricted to an authorized test project. The local environment's Supabase project identifier is present in the production client bundle, so I left the write-enabled drill unrun against production. An isolated test project is needed for that check. Automated browser journeys use intercepted account, staff and email scenarios and do not replace these checks.
