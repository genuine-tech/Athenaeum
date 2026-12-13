# Athenaeum completion checklist

The target is the enhanced academic resource platform in the [build specification](MASTER_BUILD_SPEC%20%281%29.md), plus the campus features already in this repository. A phase is done when its exit checks have evidence. Counts of commits and pages do not measure completion.

| Phase | State | Exit checks |
| --- | --- | --- |
| 1. Academic demo database | Complete | Five subjects, 30 labeled resources, working files, real embeddings, repeatable setup and three retrieval checks |
| 2. Upload and Resource Vault | Open | Fresh database setup, supported formats, duplicate handling, moderation, version changes and filtered semantic ranking tested together |
| 3. Tutor and study aids | Open | Ask three questions, verify citations against actual passages, check summaries, quizzes and provider failures |
| 4. Accounts and faculty | Open | Sign-up, recovery, profile editing, student and staff permissions tested with isolated accounts |
| 5. Academic records | Open | Staff maintain attendance, grades, notices and timetables. Students see only permitted data |
| 6. Student services | Open | Verify issued documents, fee statements and placement applications with authorized records |
| 7. Frontend consistency | Open | Review primary student and staff journeys, typography, themes, navigation and empty states |
| 8. Accessibility and performance | Open | Keyboard, screen reader, reduced motion, mobile and load checks on the main journeys |
| 9. Release testing | Open | Automated end-to-end checks on a fresh deployment, permissions, errors and backup recovery |
| 10. Deployment and handoff | Open | Verify deployed URL, environment, migration order, operating instructions and demo walkthrough |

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

Next, verify a new upload through the normal application flow, including moderation, duplicate detection, version changes and filtered retrieval. The demo importer bypasses that flow.
