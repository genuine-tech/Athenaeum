# Athenaeum completion checklist

The target is the enhanced academic resource platform in the [build specification](MASTER_BUILD_SPEC%20%281%29.md), plus the campus features already in this repository. A phase is done when its exit checks have evidence. Counts of commits and pages do not measure completion.

| Phase | State | Exit checks |
| --- | --- | --- |
| 1. Academic demo database | In progress | Five subjects, 30 labeled resources, working files, real embeddings, repeatable setup and three retrieval checks |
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
