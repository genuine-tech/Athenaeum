# MASTER_BUILD_SPEC.md
## Athenaeum — Centralized Academic Resource Management System
### AETHRA VERSE Vibe Coding Hackathon | AI Aethra Club, TCET | 4 Sept 2026

> **v2 Re-Analysis Note.** The problem statement title — "Centralized Academic Resource Management System" — was re-read word by word against the operating protocol's Phase 1/Phase 27 checklists. Two words had been under-weighted in v1: **"Centralized"** (implies institutional governance, not just crowd-sourced upload) and **"Management"** (implies a full CRUD lifecycle — create, verify, update/version, archive — not just create-and-browse). This pass also re-checked two Phase 1 items v1 had answered only implicitly: **success criteria** and **potential abuse/misuse**. Five real gaps were found and fixed below, each scoped as a small, cuttable P1 addition so the P0 demo loop is never put at risk:
> 1. **Signup role-escalation gap** — v1 let anyone self-select "faculty" or "admin" at signup. Fixed in §6, §35, and F-01.
> 2. **No content verification workflow** — "centralized" implies institutional trust, so student uploads now go through a lightweight faculty verification step; faculty/admin uploads stay auto-published so the live demo is unaffected. New F-14, §33, §34, §40.
> 3. **No resource lifecycle/versioning** — "management" implies replacing, not just detecting, outdated material. New F-16, tied into the existing freshness engine.
> 4. **No taxonomy management** — subjects were seed-only with no in-app way to add one. New F-15, minimal cost.
> 5. **No explicit abuse/misuse or success-criteria section** — both are named checklist items in the operating protocol's Phase 1 and were missing as their own sections in v1. Added to §6 and §35.
>
> Everything else in v1 held up under re-analysis and is unchanged.

> **v3 Re-Analysis Note.** This pass re-ran the operating protocol's own Phase 27 self-audit against the document itself, not just against the PS — and against the PS's *rules text in full* (judging criteria + "PPT Submission Criteria"), not just its title, which v2 had already exhausted. Two real gaps surfaced, one structural and one deliverable-format:
>
> **(1) A spec-completeness failure Phase 27/§73 exists specifically to catch.** v2 introduced F-14 (Moderation Queue), F-15 (Subject creation), and F-16 (Supersede picker), and referenced them by name in the P1-Flex prioritization table, the Upload page spec, and the execution plan — but **never gave them formal Antigravity Final Build Contract entries in §73**, unlike every other feature (F-01–F-13). Antigravity would have hit three undefined feature IDs with no PURPOSE/INPUT/PROCESS/OUTPUT/API/DB spec to build from, directly violating this document's own rule that *"Antigravity should NOT have to decide... those decisions must already be resolved in the specification."* Fixed: full contract entries added below in §73, in the same schema as F-01–F-13, and the Build Order updated to include them at their correct checkpoint. While closing this, one more small, genuine "Management" gap was folded into the F-14 entry rather than spawning a new feature ID: v2 added supersede/replace but never added a way to retire a resource that's simply gone stale with *no* replacement — fixed with zero schema changes, since the `archived` status value and `approved_by`/`approved_at` columns already existed and were simply unused by any endpoint.
>
> **(2) The PS's explicit rules text — not just its title — was never mapped.** The rules require **Presentation Time: 7 Minutes** and a **PPT with six mandatory sections** (Introduction, Motivation, Literature Survey table, Proposed Framework + diagrams "preferably via draw.io," References, Implementation). This document had a 60–90s live-demo script (§47) but nothing mapping to a slide deck, no full 7-minute stage-presentation structure, no diagram-tooling guidance matching the PS's explicit note, and the 180-minute execution plan (§49) reserved zero time for assembling the PPT at all.
>
> Fixed, same small-and-skippable philosophy as v2:
> 1. **F-14/F-15/F-16 had no formal contract entries** — added to §73; Build Order updated; F-14 extended (not duplicated) to cover archiving.
> 2. **No PPT deliverable plan** — new §77 maps all six required PPT sections to exact content already written in this document (a copy job, not new work).
> 3. **No 7-minute presentation structure** — new §78 gives a full timed script; the existing §47 demo is nested inside it rather than replaced.
> 4. **No diagram-tooling guidance** — new §79 tells the team which of this document's Mermaid diagrams to recreate in draw.io/Excalidraw and why.
> 5. **No time budgeted for PPT prep** — new §80 states where it sits relative to the 180-minute code clock.
> 6. **Judging criterion #4 ("AI Tools... are allowed") had no corresponding Q&A prep** — one new entry added to §66 distinguishing dev-tools-used-to-build (Claude, Antigravity) from AI-inside-the-product (Gemini), since judges are likely to ask.
>
> Every other product decision from v1/v2 held up under this pass; nothing about the core architecture, AI strategy, or feature set changed.

---

# 1. Executive Summary

**Athenaeum** is a centralized academic resource platform where a college's notes, PYQs, syllabi, PPTs, and assignments stop being a pile of files and become a **searchable, self-organizing, question-answering knowledge base**. Every upload is auto-classified and embedded by AI at write-time; every search and question is answered by retrieval grounded strictly in what the institution actually uploaded — with citations, not guesses. A freshness/duplicate engine flags stale or repeated material, and a faculty dashboard exposes resource gaps per subject. Built on Next.js + Supabase (Postgres/pgvector/Storage/Auth) + Gemini (free-tier Flash + embeddings), scoped to a 180-minute, 2-person build, with a Quantum Liquid Glassmorphism visual identity as the first-impression differentiator.

**One-line pitch:** *Athenaeum turns every scattered PDF, scan, and PPT a college has ever produced into one searchable brain that answers questions with real citations — not guesses.*

---

# 2. Problem Statement

**Official problem statement (verbatim category):** *"Centralized Academic Resource Management System."*

No further official elaboration was supplied beyond this title and the general hackathon rules (Section: judging criteria, PPT format). Per the evidence hierarchy, everything below the literal title is **our strategic interpretation**, explicitly labeled as such.

**Working interpretation (labeled INFERENCE):** A system that consolidates academic resources — lecture notes, question papers, syllabi, presentations, assignments, reference material — currently scattered across WhatsApp groups, personal Google Drive links, email threads, and physical handouts, into one authoritative, searchable, intelligently organized platform for a college/department.

---

# 3. Problem Decomposition

| Sub-problem | Root cause | Who experiences it | Current workaround | Why it fails |
|---|---|---|---|---|
| Resources scattered across channels | No single source of truth mandated | Students | WhatsApp groups, Drive links, email | Links die, groups get muted/exited, no search |
| No content-level search | Files organized by folder name only | Students & faculty | Ctrl+F on filenames | Can't search *inside* scanned/handwritten notes |
| Stale/duplicate material circulates | No version control on shared files | Students | Trust the senior who shared it | Old syllabus versions, duplicate uploads with no way to tell which is current |
| Manual tagging burden | Someone has to label subject/semester/type | Faculty/CRs uploading | Ad-hoc folder naming | Inconsistent, discourages uploading, resources go untagged |
| No way to ask a direct question | Static files, no interactive layer | Students studying | Ask in WhatsApp group, wait for reply | Slow, unreliable, answer not grounded in actual materials |
| No visibility into resource gaps | No aggregation across uploads | Faculty/HODs | None | A subject can silently have almost no material and nobody notices |

**Highest-value intervention points:** (1) removing the manual-tagging bottleneck via AI classification at upload time, (2) making content searchable *by meaning*, not filename, (3) giving students a grounded Q&A layer instead of blind trust in whoever shared a file last.

---

# 4. Target Users

- **Students** (primary): need to find the right, current resource fast, and get quick, trustworthy answers while studying.
- **Faculty**: need to publish official material once, know it reaches everyone, and see where resource coverage is thin.
- **Admin/HOD** (secondary): needs institution-wide visibility into resource health and usage.

# 5. Stakeholders

Students, teaching faculty, department coordinators/HODs, IT/administration (hosting & data policy), and indirectly, class representatives (CRs) who today informally perform the role Athenaeum automates.

# 6. Requirements

**Mandatory (from rules, not assumption):**
- Working project with real functionality (not UI-only) — explicit rule.
- Connected database (Firebase/Mongo/Postgres/MySQL/Supabase) — explicit rule.
- Free LLM API usage permitted and encouraged (Gemini) — explicit rule.
- Public GitHub repository — explicit rule.
- Judged on functionality, innovation, relevance, UI/UX, database implementation — explicit rule.
- No fixed tech stack — explicit rule, we choose.

**Optional opportunities (our strategic layer, clearly separated):** semantic search, RAG Q&A, auto-tagging, freshness scoring, analytics, 3D visual moments.

**Implicit requirements:** data privacy for uploaded academic content, file-type validation, responsive UI for a 7-minute live judged demo on a laptop, institutional control over which uploads count as verified/official.

**Success criteria (what "solved" looks like):** a student can find a specific, current resource faster than scrolling a WhatsApp group; an AI-answered question is checkable against a real citation in under 10 seconds; a faculty member can see, at a glance, which subjects are under-resourced; no upload requires the uploader to manually pick more than a confirm/edit tap for its tags.

**Potential abuse/misuse (explicit, not assumed away):**
| Risk | Mitigation |
|---|---|
| Self-escalating to "faculty"/"admin" at signup to gain elevated write access | "admin" removed from public signup entirely; role-gated writes enforced by RLS, not just UI (§35) |
| Spam/flooding uploads to bury real resources | Per-user upload rate limit (documented in §35); flagged accounts reviewable by faculty |
| Pirated/copyrighted textbook uploads | Explicit content policy (original notes/institutionally licensed material only) surfaced at upload time; not technically enforceable in 3 hours, stated honestly |
| Irrelevant/off-topic or inappropriate uploads | Classification call extended to return an `is_academic_content` flag; low-confidence or non-academic content routes to review instead of auto-publishing (§22) |
| Vote brigading on a single resource | One vote per user enforced at the DB level (`unique(resource_id,user_id)`), not just client-side |

---

# 7. Existing Solution Research

### 7.1 Product-level research
Google Classroom and Moodle dominate the LMS space. Institutional reporting on both consistently surfaces the same pattern: colleges adopted them specifically to stop <cite index="49-1">circulating notes and study material via WhatsApp groups</cite>, but interoperability and administration remain constrained — <cite index="47-1">"limited interoperability with an institution's LMS and student information system continues to constrain large-scale adoption"</cite> of Classroom, and Moodle is preferred at scale specifically because it keeps <cite index="48-1">all of a student's classes in one place for tracking what needs to be done</cite>. Neither platform is described in this research as offering content-level semantic search or a grounded Q&A layer over uploaded material — both remain file-and-folder systems with a course wrapper.

### 7.2 Literature survey (for PPT Section 3 — copy directly into slide table)

| Paper Title | Year | Feature Engineering | Model(s) | Performance | Limitations |
|---|---|---|---|---|---|
| KA-RAG: Integrating Knowledge Graphs and Agentic RAG for an Intelligent Educational QA Model (MDPI *Applied Sciences*) | 2025 | Course knowledge-graph construction + dense vector chunk embeddings | Knowledge Graph + Agentic RAG with a unified "ToolPlanner" agent controller | <cite index="20-1">91.4% retrieval accuracy on a graduate-level Pattern Recognition course</cite> | Evaluated on a single course; KG construction overhead; cross-subject generalization UNVERIFIED |
| Retrieval-Augmented Generation for Educational Application: A Systematic Survey (ScienceDirect) | 2025 | Course-material chunking + dense vector indexing | MoodleBot (<cite index="19-1">GPT-4 combined with Weaviate vector database, retrieving course-specific lecture notes and assignments</cite>); ChatEd (<cite index="19-1">ChatGPT integrated with PostgreSQL and Faiss for vector search</cite>) | Survey-reported <cite index="19-1">improved response accuracy and student satisfaction versus standard LLM-based chatbots</cite> (aggregate, not single-metric) | Survey aggregates heterogeneous studies; no standardized cross-system benchmark |
| Aligning LLMs for the Classroom with Knowledge-Based Retrieval: A Comparative RAG Study (arXiv) | 2025 | Vector-based vs. graph-based document retrieval for classroom QA | Comparative vector-RAG vs. graph-RAG pipelines | Comparative groundedness/accuracy trade-off reported (exact figures UNVERIFIED — VERIFY AT IMPLEMENTATION TIME) | Classroom-scale evaluation only; groundedness–fluency trade-off noted by authors |
| Aligning Open Educational Resources to New Taxonomies: How AI Can Help and in Which Scenarios (*Computers & Education*, Li, Pardos & Ren) | 2024 | OER content embedding + skill/taxonomy label alignment | Pretrained classification / similarity-matching models | Used as the AI-tagging baseline in follow-up classroom studies (<cite index="24-1">evaluated via recall@3 for top-3 skill-tag recommendations</cite>) | Taxonomy alignment is curriculum-specific (e.g. US Common Core); needs retraining per curriculum |
| Personalized Resource Recommendation Method of Student Online Learning Platform Based on LSTM and Collaborative Filtering (*Journal of Intelligent Systems*, Zhang) | 2024 | Sequential learning-behaviour features + user–item interaction matrix | LSTM + Collaborative Filtering hybrid | Reported to outperform baseline CF (exact percentage UNVERIFIED — VERIFY AT IMPLEMENTATION TIME) | Cold-start problem for new users/resources persists; needs substantial historical interaction data |
| Analysis of Personalized Learning Resource Recommendation for Universities Based on Deep Learning (ACM ICCSMT proceedings) | 2025 | Student–resource interaction graph + sequential attention | CF, DeepFM, <cite index="29-1">SASRec (2 layers of self-attention, 4 heads, 256 hidden units)</cite>, <cite index="29-1">GraphSAINT (graph neural network over the student–resource interaction graph)</cite> | Graph-based approach reported strongest among compared models (exact figures UNVERIFIED — VERIFY AT IMPLEMENTATION TIME) | University-specific dataset; cold-start and scalability not addressed |

### 7.3 Gap analysis per existing solution

| Solution | Does well | Gap for our problem |
|---|---|---|
| Google Classroom | Fast setup, familiar UI, Google-tool integration | No content-level search; no cross-course Q&A; weak admin data control (per multiple institutional sources above) |
| Moodle | Rich, customizable, institution-grade | Heavy admin overhead; content still filed, not searched by meaning; no grounded AI layer natively |
| WhatsApp/Drive (informal status quo) | Zero setup, instant sharing | No structure, no versioning, no search, content vanishes when a group is muted or a link expires |

---

# 8. Competitive Analysis

**What will most teams probably build?** A CRUD "notes upload/download" portal: login → pick subject → upload/view a file list → maybe a basic search box. Several will bolt on a generic "AI chatbot" that calls an LLM directly with no grounding, which will hallucinate on stage.

**What would make our solution look generic?** Building the same folder-and-file portal with a chatbot icon in the corner and no real retrieval underneath.

**What differentiates us immediately?** Every AI answer is grounded and cited to an actual uploaded resource — judges can click the citation and see the source. Nobody demoing a plain upload portal can show that in 90 seconds.

**What would demonstrate deeper thinking?** The freshness/duplicate detector and the faculty "coverage gap" analytics — both require reasoning *across* the whole corpus, not per-file.

**What could win Best AI Integration?** The RAG pipeline is explained end-to-end (input → embed → retrieve → generate → cite) with a stated fallback, matching how the literature-survey systems above (MoodleBot, ChatEd, KA-RAG) are architected — not a bare "call the LLM" wrapper.

**What could win Best UI/UX?** The Quantum Liquid Glass identity plus the 3D Knowledge Galaxy hero, applied to a genuinely functional product rather than decoration.

**What makes it feel like a product, not a college project?** Citations on every AI answer, a manual-override path when AI confidence is low, and an analytics view built for a *different* user role (faculty) than the core app (students) — real products serve more than one persona.

---

# 9. Identified Gap

Existing platforms **store** resources; none in this research **understand** them at the corpus level. The gap is: no institution-facing tool combines (a) zero-effort AI classification at upload, (b) meaning-based retrieval, (c) citation-grounded Q&A, and (d) freshness/duplicate policing, in one lightweight layer that doesn't require replacing the college's existing LMS.

# 10. Predicted Common Team Approaches

Basic CRUD upload/download app · generic dashboard with counts · simple ungrounded chatbot · static subject-wise file listing · form + database with no AI · a recommendation system with no real corpus to recommend from.

---

# 11. Solution Alternatives

**Concept A — Athenaeum (Selected).** AI-native resource vault: auto-classification + semantic search + grounded per-subject RAG chat + freshness/duplicate engine + faculty gap analytics.

**Concept B — PeerNotes Marketplace.** Crowdsourced, gamified resource sharing: points, leaderboards, peer star-ratings. Core tech: CRUD + simple rating aggregation, minimal AI (tag suggestion only).

**Concept C — SyllabusSync.** Maps every uploaded resource to specific syllabus topics/CO-PO outcomes automatically, tracks syllabus coverage for accreditation reporting (NBA/NAAC-style). Strong for admin, weak for day-to-day student value; needs a structured syllabus dataset we don't have.

**Concept D — StudyPath Navigator.** Personalized study-path recommender sequencing resources by exam proximity and inferred weak topics. Requires historical quiz/performance data we cannot realistically generate credible seed data for in 3 hours.

**Concept E — ResourceGuardian.** Narrow tool focused purely on duplicate/version detection and integrity-checking of uploaded files — essentially one feature of Concept A extracted standalone; low novelty ceiling and low demo range on its own.

**Concept F — CampusBrain WhatsApp Bot.** WhatsApp-first resource query bot via n8n. Evaluated and rejected — see Section 24.

### Per-concept snapshot

| | Target user | AI role | 3-hr feasibility | Demo impact | Major risk |
|---|---|---|---|---|---|
| A. Athenaeum | Students + faculty | Classification, embeddings, grounded RAG, freshness scoring | High | Very high | Classification/OCR accuracy on messy scans |
| B. PeerNotes Marketplace | Students | Light tag suggestion only | High | Medium | Low AI depth hurts Best AI Integration |
| C. SyllabusSync | Faculty/admin | Topic-mapping classification | Medium | Medium | Needs a real syllabus taxonomy dataset |
| D. StudyPath Navigator | Students | Recommendation model | Low | Medium | No credible interaction history to seed |
| E. ResourceGuardian | Admin | Similarity/duplicate detection only | High | Low | Too narrow to fill a 7-min presentation |
| F. CampusBrain (WhatsApp) | Students | Same core AI, different channel | Low | Low (poor UI/UX visibility) | n8n + WhatsApp auth risk eats the build window |

---

# 12. Solution Comparison Matrix (scored 1–10)

| Criterion | A | B | C | D | E | F |
|---|---|---|---|---|---|---|
| Problem fit | 9 | 6 | 7 | 6 | 5 | 6 |
| Innovation | 9 | 5 | 7 | 7 | 4 | 5 |
| Novelty | 9 | 5 | 7 | 7 | 4 | 5 |
| AI potential | 9 | 4 | 7 | 8 | 5 | 7 |
| Technical credibility | 8 | 6 | 7 | 6 | 6 | 5 |
| UI/UX potential | 9 | 7 | 6 | 6 | 5 | 3 |
| Demo impact | 9 | 6 | 6 | 5 | 4 | 3 |
| Real-world usefulness | 8 | 7 | 7 | 7 | 6 | 6 |
| 3-hr feasibility | 8 | 8 | 6 | 4 | 8 | 3 |
| Scalability | 7 | 7 | 6 | 6 | 6 | 6 |
| Differentiation | 9 | 5 | 7 | 7 | 4 | 5 |
| Judge appeal | 9 | 6 | 6 | 6 | 4 | 4 |
| **Total /120** | **103** | **72** | **79** | **75** | **61** | **58** |

---

# 13. Selected Winning Solution

**Athenaeum** wins on every composite dimension without being the most "futuristic-sounding" option — it is the option whose AI, database, and UI/UX layers are all *simultaneously* real and demoable within 180 minutes, using well-established building blocks (Supabase pgvector + Gemini) rather than a research-grade untested pipeline (Concept D) or a thin single-feature tool (Concept E).

# 14. Core Innovation

A per-subject, citation-grounded RAG layer sitting directly on top of a zero-effort AI classification pipeline, so that the same upload event that removes manual tagging labor also becomes the unit that later gets retrieved and cited — one AI pipeline serves both organization and answering, not two disconnected features.

# 15. Novelty Analysis

**Technical novelty:** classification and retrieval share one embedding space — a resource's auto-generated tags/summary and its chunk embeddings are produced from the same upload event, so search relevance improves as the corpus grows without separate re-indexing work.

**UX novelty:** every AI answer carries a clickable citation chip back to the exact source resource — the student can verify, not just trust.

**AI novelty beyond a normal chatbot:** the chatbot refuses to answer from general knowledge — if no uploaded resource covers the question, it says so explicitly rather than hallucinating, matching the groundedness-first pattern documented in the literature above (MoodleBot, ChatEd, KA-RAG).

**Workflow novelty:** the person uploading never manually tags anything; the system that used to require a CR to organize a WhatsApp folder now organizes itself.

**Data novelty:** the freshness/duplicate engine surfaces information no single file contains — it exists only by comparing resources against each other (embedding-similarity clustering + recency).

**Demo novelty (30–90 sec):** live upload → live AI tagging → live grounded answer with a real citation, in under a minute — most competing "AI-powered" demos will show a chat box, not a provably-grounded one.

### "Why this is not just another resource-upload app"
Because the product isn't the file storage — it's the layer that makes storage searchable by meaning, answerable with proof, and self-auditing for staleness. Remove the AI layer and what's left is a plain file portal; that is intentional, since the MVP must survive without it (see Section 19).

# 16. Unique Value Proposition

For students who waste time hunting for the right, current notes across WhatsApp and Drive, Athenaeum is a centralized academic platform that answers questions from real institutional material with citations — unlike Classroom/Moodle, which store files but don't understand them.

---

# 17. Core Features

Auto-classified upload · subject/semester/type browse & filter · semantic search · citation-grounded "Ask Athenaeum" chat · freshness & duplicate flagging · upvote trust signal · AI study-aid generation (summary/quiz) · faculty analytics dashboard · **(v2)** faculty verification/moderation queue for student uploads · **(v2)** resource versioning ("this replaces an older resource") · **(v2)** in-app subject/taxonomy creation · **(v3)** resource archiving for stale material with no replacement.

# 18. Optional Features

3D Knowledge Galaxy hero · resource constellation visualization · voice input for chat · WhatsApp channel (rejected, see §24) · multi-institution federation (future) · deep plagiarism checking (future) · production-grade malware scanning (future, see §35) · institutional email-domain-gated faculty signup (future, see §35).

---

# 19. P0 / P1 / P2 / P3 Prioritization

| Priority | Features | Rule |
|---|---|---|
| **P0 — Absolutely required** | Auth & roles · Upload · AI auto-classification · Browse/filter · Semantic search · Ask Athenaeum (grounded chat) | Project MUST work with only these |
| **P1 — Important** | Freshness/duplicate flag · Upvote/downvote · AI study-aid generation · Faculty analytics dashboard | Add only if P0 is stable |
| **P1-Flex (v2 addition)** | Faculty moderation queue (F-14) · Resource versioning/supersede (F-16) · Subject/taxonomy creation (F-15) | Each is small (10–20 min) and independently skippable; attempted only if the P1 block above finishes early — see §49 |
| **P2 — Wow/differentiating** | 3D Knowledge Galaxy hero · Resource constellation visualization · Voice input | Add only after P0+P1 work reliably; each has a kill condition |
| **P3 — Optional/future** | WhatsApp/n8n channel · Native mobile app · Multi-institution federation · Deep plagiarism detection | Not built this hackathon |

**MVP** = P0 only (fully functional, demoable, no AI-dependent single point of failure beyond classification/RAG, both of which degrade gracefully — see §44).
**Enhanced** = P0+P1.
**Wow** = P0+P1+P2.
**Recommended final build scope: Enhanced, with P2 attempted last and cut first if behind schedule.**

---

# 20. AI Strategy

AI is used only where it removes real manual labor or produces information no file contains alone: (1) classification/OCR removes manual tagging, (2) embeddings enable meaning-based search, (3) grounded generation enables trustworthy Q&A, (4) similarity clustering enables duplicate/freshness detection no single document could reveal. AI is **not** used for anything a plain database query already does well (e.g., listing resources, filtering by subject).

# 21. AI Architecture

```mermaid
flowchart LR
    Upload["Resource Upload<br/>(PDF / image / PPT)"] --> Classify["Gemini 2.5 Flash<br/>multimodal classify"]
    Classify -->|"subject, type, tags,<br/>summary, confidence"| DB1[(resources table)]
    Classify --> Chunk["Text chunking"]
    Chunk --> Embed["gemini-embedding-001<br/>(768-dim)"]
    Embed --> DB2[(resource_chunks<br/>pgvector)]
    Query["Student question"] --> QEmbed["Embed query"]
    QEmbed --> Retrieve["pgvector similarity search<br/>scoped to subject"]
    Retrieve --> DB2
    Retrieve --> Context["Top-k chunks"]
    Context --> Generate["Gemini 2.5 Flash<br/>grounded generation"]
    Generate --> Answer["Cited answer to student"]
```

# 22. AI Prompt / Reasoning Strategy

**Classification prompt (system instruction, strict JSON output):** given extracted/OCR'd text and file metadata, return `{subject_guess, resource_type, academic_year_guess, tags[], summary (≤60 words), confidence 0–1, is_academic_content boolean}`. If `confidence < 0.6` or `is_academic_content = false`, the resource is saved with `status = needs_review` and surfaced to the uploader for one-tap correction — this is the hallucination-mitigation *and* content-safety path (v2: previously only confidence was checked; `is_academic_content` closes the "irrelevant/inappropriate upload" gap identified in §6). Publication status after successful classification then branches on **uploader role**, not just AI confidence: faculty/admin uploads go straight to `status = ready`; student uploads go to `status = pending_approval` and appear in the faculty Moderation Queue (§40, F-14) until approved — this is the "centralized institutional control" fix from the v2 re-analysis.

**RAG answer prompt (system instruction):** *"Answer only using the provided context chunks. If the answer is not present in the context, say so explicitly and name which subject/resource might help instead of guessing. Always list which resource(s) you used."* Context = top-k retrieved chunks scoped to the active subject + last 4 turns of conversation history.

**Model / API choice:** `gemini-2.5-flash` for classification and generation (fast, multimodal, free-tier eligible), `gemini-embedding-001` for embeddings (free via AI Studio; 768-dim output via Matryoshka Representation Learning truncation to control storage cost) — both confirmed current and free-tier-accessible as of this research.

**Expected latency:** classification ~2–5s per upload; RAG answer ~2–4s. **Fallback:** if the Gemini call errors or times out, classification falls back to `status = needs_review` (manual tagging) and chat falls back to a plain keyword search over stored tags/summaries with a visible "AI grounding unavailable — showing keyword matches" notice. **Validation:** classification output is JSON-schema-validated before insert; malformed responses are retried once, then routed to `needs_review`.

---

# 23. Optional Multimodal Strategy

**DECISION: USE.** Gemini 2.5 Flash accepts PDFs and images directly, so scanned/handwritten notes are read without a separate OCR service. **User value:** 8/10 · **Differentiation:** 8/10 · **Demo impact:** 9/10 · **Implementation cost:** 4/10 · **Risk:** 5/10. **3-hour justification:** this is the single feature that makes the "zero manual tagging" claim true on stage; it is core to P0, not a bonus.

# 24. Optional WhatsApp Strategy

**DECISION: REJECT.** No WhatsApp/n8n workflow file was supplied, and the core intelligence (classification, search, RAG) already lives behind a clean API contract that a WhatsApp channel could call later without rebuilding anything. Adding WhatsApp now means webhook auth, session/state handling, and a second UI surface inside a 3-hour window with a 2-person team, for a channel with weak Best-UI/UX visibility in a live judged demo.

**"WHATSAPP REJECTED — INSUFFICIENT USER VALUE RELATIVE TO 3-HOUR IMPLEMENTATION COST."**

If revisited post-hackathon: `WhatsApp → n8n → existing /api/search & /api/chat routes → same DB`. No second intelligence system, per the architecture principle in the operating protocol.

# 25. Optional Voice Strategy

**DECISION: DEFER (P2).** Web Speech API mic input into the existing chat box is low-cost (~15 min) if time remains after P0/P1/3D. **User value:** 5/10 · **Differentiation:** 4/10 · **Demo impact:** 5/10 · **Implementation cost:** 2/10 · **Risk:** 2/10. Not core; cut first among P2 items if time is tight, since it adds the least demo differentiation of the three P2 candidates.

# 26. Optional Other Channel Strategy

**Browser extension / public API / SMS / email / QR access — all DECISION: REJECT** for this build. None address the core gap (search + grounded Q&A over a resource corpus) better than the web app, and each adds a distinct implementation surface with no differentiation payoff inside 180 minutes. **Public dashboard (read-only, no login) for resource browsing** — DECISION: DEFER, trivial to add post-hackathon by relaxing an RLS policy, not worth build time now.

---

# 27. Technology Selection

| Layer | Choice | Why |
|---|---|---|
| Frontend | Next.js 15 (App Router) + React + TypeScript + Tailwind CSS | One deployable app for frontend + API routes, no separate backend server to stand up |
| Animation | Framer Motion | Spring-physics hover/press states specified by the design system |
| 3D | React Three Fiber + drei | Declarative Three.js in React, fastest path to the Knowledge Galaxy hero |
| Backend | Next.js Route Handlers (serverless) | Zero extra infra; colocated with frontend |
| Database | Supabase (Postgres + pgvector + Storage + Auth) | One managed service gives relational DB, vector search, file storage, and auth simultaneously — directly satisfies the Database judging criterion with minimal setup risk |
| AI | Gemini API — `gemini-2.5-flash` + `gemini-embedding-001` | Free-tier accessible, multimodal (handles scanned notes natively), satisfies the AI & LLMs judging criterion |
| Charts | Recharts | Matches the design system's glass tooltip component already provided |
| Hosting | Vercel (app) + Supabase Cloud (data) | Fast, reliable, zero-DevOps deploy path for a 3-hour build |

Rejected: Firebase (pgvector-equivalent search is more setup work than Supabase's built-in extension), a separate Python/FastAPI service (unnecessary process to manage in 3 hours), custom vector DB (Supabase already provides one).

---

# 28. System Architecture

```
STUDENT / FACULTY / ADMIN
        ↓
Next.js Frontend (Quantum Liquid Glass UI, App Router)
        ↓
Next.js API Route Handlers (serverless)
        ↓                                   ↘
Supabase (Postgres + pgvector + Storage + Auth)   Gemini API (classify · embed · generate)
        ↑___________________________________________↙
              (retrieved chunks feed back into generation)
```

No microservices; a single Next.js deployment plus one managed data service plus one external AI API — the practical architecture the operating protocol calls for at this time budget.

# 29. Mermaid Architecture Diagram

```mermaid
flowchart TD
    subgraph Client["Browser"]
        UI["Next.js Frontend<br/>Glass UI + R3F 3D layer"]
    end
    subgraph Server["Vercel — Next.js Route Handlers"]
        A1["/api/resources/upload"]
        A2["/api/resources/[id]/process"]
        A3["/api/search/semantic"]
        A4["/api/chat"]
        A5["/api/resources/[id]/generate-aid"]
        A6["/api/analytics/overview"]
    end
    subgraph Data["Supabase"]
        AUTH["Auth"]
        DB[("Postgres:<br/>profiles, subjects,<br/>resources, resource_chunks (pgvector),<br/>chat_sessions, chat_messages,<br/>resource_feedback, generated_aids")]
        STORE["Storage bucket<br/>(resource files)"]
    end
    subgraph AI["Gemini API"]
        CLS["gemini-2.5-flash<br/>classify + generate"]
        EMB["gemini-embedding-001"]
    end

    UI -->|"auth"| AUTH
    UI --> A1 --> STORE
    A1 --> DB
    A1 --> A2
    A2 --> CLS
    A2 --> EMB
    A2 --> DB
    UI --> A3 --> EMB
    A3 --> DB
    UI --> A4 --> EMB
    A4 --> DB
    A4 --> CLS
    UI --> A5 --> CLS
    UI --> A6 --> DB
```

---

# 30. Frontend Architecture

Next.js App Router with route groups: `(public)` for landing/auth, `(app)` for the authenticated shell (Browse, Upload, Ask Athenaeum, Resource Detail, Analytics). Global providers: ThemeProvider (dark default), SupabaseSessionProvider. Data fetching via Next.js Route Handlers called through a thin typed `lib/api.ts` client — no separate state-management library needed at this scope; React Server Components for initial data, client components for interactive glass widgets and the chat stream.

# 31. Backend Architecture

Stateless serverless Route Handlers, one responsibility each (see API Specification, §34). All Gemini and Supabase service-role calls happen server-side only — API keys never reach the client. A single shared `lib/ai/gemini.ts` module wraps classify/embed/generate calls with retry + JSON-schema validation so every route reuses the same hardened path.

# 32. Database Architecture

Single Postgres instance (Supabase-managed) with the `vector` extension enabled for `resource_chunks`. Row-Level Security (RLS) enabled on every table: students can read all `ready` resources and write only their own uploads/votes; faculty can additionally see `needs_review` items for their subjects; admin/faculty-only read on analytics aggregates.

# 33. Database Schema

```sql
create extension if not exists vector;

create table profiles (
  id uuid primary key references auth.users(id),
  full_name text,
  role text check (role in ('student','faculty','admin')) default 'student',
  department text,
  semester int,
  created_at timestamptz default now()
);

create table subjects (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  code text,
  department text,
  semester int,
  created_by uuid references profiles(id),
  created_at timestamptz default now()
);

create table resources (
  id uuid primary key default gen_random_uuid(),
  uploader_id uuid references profiles(id),
  subject_id uuid references subjects(id),
  title text not null,
  resource_type text check (resource_type in ('notes','question_paper','syllabus','ppt','assignment','reference','other')),
  academic_year text,
  file_url text not null,
  file_type text,
  ai_summary text,
  ai_tags text[],
  ai_confidence numeric,
  is_academic_content boolean default true,
  status text check (status in ('processing','ready','needs_review','pending_approval','flagged','archived')) default 'processing',
  freshness_score numeric default 1.0,
  duplicate_of uuid references resources(id),
  supersedes_resource_id uuid references resources(id),
  approved_by uuid references profiles(id),
  approved_at timestamptz,
  upvotes int default 0,
  downvotes int default 0,
  created_at timestamptz default now()
);

create table resource_chunks (
  id uuid primary key default gen_random_uuid(),
  resource_id uuid references resources(id) on delete cascade,
  chunk_index int,
  content text,
  embedding vector(768)
);
create index on resource_chunks using ivfflat (embedding vector_cosine_ops);

create table chat_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references profiles(id),
  subject_id uuid references subjects(id),
  created_at timestamptz default now()
);

create table chat_messages (
  id uuid primary key default gen_random_uuid(),
  session_id uuid references chat_sessions(id) on delete cascade,
  role text check (role in ('user','assistant')),
  content text,
  cited_resource_ids uuid[],
  created_at timestamptz default now()
);

create table resource_feedback (
  id uuid primary key default gen_random_uuid(),
  resource_id uuid references resources(id) on delete cascade,
  user_id uuid references profiles(id),
  vote text check (vote in ('up','down')),
  created_at timestamptz default now(),
  unique (resource_id, user_id)
);

create table generated_aids (
  id uuid primary key default gen_random_uuid(),
  resource_id uuid references resources(id) on delete cascade,
  aid_type text check (aid_type in ('summary','quiz','flashcards')),
  content jsonb,
  created_at timestamptz default now()
);
```

Sample data: see §46 Demo Data.

---

# 34. API Specification

| Endpoint | Method | Purpose | Auth | Key errors |
|---|---|---|---|---|
| `/api/resources/upload` | POST | Upload file to Storage, insert `resources` row (`status=processing`) | Required | 413 file too large, 415 unsupported type |
| `/api/resources/[id]/process` | POST | Classify (Gemini) + chunk + embed, update row | Internal/triggered | AI timeout → `needs_review` |
| `/api/resources` | GET | List/filter by subject, type, semester | Required | — |
| `/api/search/semantic` | POST `{query, subject_id?}` | Embed query → pgvector search → ranked results | Required | Falls back to keyword `ILIKE` on AI failure |
| `/api/chat` | POST `{session_id?, subject_id, message}` | Embed → retrieve top-k → grounded generate → store | Required | Falls back to "no grounded answer available" + keyword matches |
| `/api/resources/[id]/generate-aid` | POST `{aid_type}` | Grounded summary/quiz/flashcards generation | Required | AI timeout → user-visible retry button |
| `/api/resources/[id]/vote` | POST `{vote}` | Upsert vote, recompute trust signal | Required | Duplicate vote → update, not insert |
| `/api/resources/[id]/approve` | POST `{decision}` | Approve/reject a `pending_approval` resource (supersede old version if applicable); **or** (v3) archive any `ready` resource that's gone stale with no replacement — `decision:'archive'`, reuses the existing `approved_by`/`approved_at` columns as archiver/archived-at, no schema change | Faculty/admin, or the uploader on their own resource | 403 for students / other users' resources |
| `/api/subjects` | POST `{name, code, department, semester}` | Create a new subject in the taxonomy | Faculty/admin only | 403 for students, 409 on duplicate code |
| `/api/analytics/overview` | GET | Aggregate counts, coverage gaps, activity | Faculty/admin only | 403 for students |

---

# 35. Security

Supabase Auth (email/password) issuing JWTs; RLS enforced at the database layer (not just app layer) so a leaked client token cannot read another user's private data; service-role key used only in server-side Route Handlers, never shipped to the client; all secrets in `.env.local`/Vercel env vars, never committed.

**Role-assignment fix (v2):** v1 let signup pick any role, including admin — a real privilege-escalation hole. Fixed: the public signup form offers **only** `student` or `faculty` (no `admin` option ever appears in the UI); every write endpoint checks `profiles.role` server-side via RLS policy, not the client-submitted value. Documented production hardening not built here (time-boxed out, stated honestly): restricting the `faculty` option to an institutional email-domain allowlist, or requiring an existing admin to promote an account.

**Upload safety (v2):**
- **Allowed file types & limits:** PDF, DOCX/PPTX, PNG/JPG only; capped at 25 MB per file — rejected client- and server-side outside this list.
- **Rate limiting:** capped uploads per user per hour at the API route level to prevent spam flooding (simple in-memory/DB counter — sufficient for hackathon scope; a production system would move this to an edge middleware).
- **Content-safety flag:** the same classification call (§22) returns `is_academic_content`; anything flagged `false` or low-confidence never auto-publishes.
- **Malware scanning:** genuinely out of scope for a 3-hour build — stated as **UNVERIFIED/NOT BUILT**, with ClamAV/VirusTotal-style scanning noted as the correct production follow-up rather than silently skipped.

# 36. Privacy

Only academic content is collected — no sensitive personal data beyond name/role/department needed for role-based access. Uploaded files are institution-scoped by default (not public internet). Data minimization: analytics aggregates are anonymized counts, not per-student activity feeds, unless a future opt-in is added.

---

# 37. UI/UX Design System

Adopts the supplied **Quantum Liquid Glassmorphism** system as-is for tokens, then adapts layout to an academic-resource domain (see §38–40). Dark mode is the hero experience; light mode fully supported and persisted.

# 38. Visual Design Direction

Base: `#040711` dark / `#F1F5F9` light. Accent gradient `#EA580C → #D97706`. Ambient orbs: orange top-left, purple top-right, amber bottom-center, cyan center-left — all `pointer-events:none`, behind content. Glass panels at 3px blur (outer) / 8px blur + 190% saturation (luxury metric cards), per the supplied spec values, applied to: resource cards, the chat panel, the upload dropzone, and KPI cards on analytics. `KineticGrid` canvas runs full-screen behind every authenticated page as the ambient interactive layer (55px cells, 260px influence radius, terracotta activation), per the reference component.

**Accessibility note (v2 addition):** low-opacity glass surfaces are a known real risk to text contrast. Rule enforced: body text never sits directly on outer-glass (3px blur, low opacity) — only on luxury-card glass (higher opacity) or a solid backing chip. All interactive controls keep visible focus rings, `KineticGrid`/3D layers respect `prefers-reduced-motion` (already specified), and every icon-only control (`ThemeToggle`, vote buttons) carries an `aria-label`.

# 39. 3D Strategy

| # | Page/section | Purpose | Interaction | Tech | Est. time | Perf cost | Mobile strategy | Kill condition |
|---|---|---|---|---|---|---|---|---|
| 1 | Landing hero | First-impression: this is a knowledge system, not a folder | Auto-rotating particle field, mouse parallax, click → Browse | React Three Fiber, instanced points | 30 min | Medium | Static gradient hero, no particles | If FPS drops noticeably on the demo laptop, cut first |
| 2 | Search/chat results | Show *why* results were retrieved — visualize similarity | Nodes = query + top-k chunks, edge length ∝ similarity | Lightweight R3F or Canvas2D force-layout (2D acceptable substitute) | 20 min | Low–Medium | 2D canvas fallback (no 3D needed) | If retrieval isn't returning good matches yet, ship without it |
| 3 (optional) | Upload success | Micro-delight: upload feels like it "enters the vault" | Short vault-door open animation on success toast | R3F or CSS 3D transform | 10 min | Low | CSS-only fallback | Cut first of all three if time is short |

**The app is fully functional with all three removed** — none gate P0/P1 flows.

# 40. Page-by-Page Design

**Landing** — Purpose: convert visitor → signed-in user in one glance. Layout: full-bleed KineticGrid + Knowledge Galaxy hero, one-line pitch, glass CTA button. Loading: skeleton hero while 3D mounts. Error: hero falls back to static gradient. Mobile: 3D disabled, gradient + pitch only.

**Auth (Sign in / Sign up)** — GlassPanel form, GlassInput fields, role selection on sign-up (student/faculty), Supabase Auth call, error state on bad credentials shown inline under the field.

**Browse / Dashboard** — Purpose: primary daily-use screen. Layout: left filter rail (subject/type/semester as GlassSelect), main grid of GlassLuxuryCard resource cards showing title, type badge (RiskBadge-style), freshness indicator, upvote count. Empty state: "No resources yet for this subject — be the first to upload." Loading: skeleton cards. AI: none on this screen (pure DB query).

**Upload** — GlassPanel dropzone, subject/type selectors (pre-fillable, AI can override), an optional "this replaces an existing resource" picker (F-16), live "AI is reading your file…" loading state, then shows extracted tags/summary for one-tap confirm or edit before publishing (this is the manual-override safety net referenced in §22). Faculty/admin uploads publish immediately; student uploads show a clear "Submitted — pending faculty verification" state instead of a silent success (v2 fix, F-14).

**Resource Detail** — File preview, AI summary, tags, freshness/duplicate badge if flagged, a **Verified by faculty** badge once approved, upvote/downvote, "Generate quiz from this" (P1) button, "Ask about this resource" quick-launch into chat scoped to this file, and an **Archived** badge with a link forward to the resource that superseded it, where applicable. **(v3 addition)** Faculty/admin (or the original uploader, for their own resource) also see an **Archive** button on any `ready` resource that has no `supersedes_resource_id` pointing to it yet — for retiring material that's simply obsolete rather than replaced (e.g. a discontinued elective's notes). Archiving asks for a one-line reason (optional), then calls the same `/api/resources/[id]/approve` endpoint with `decision:'archive'`. Archived resources drop out of Browse/Search/Chat retrieval by default but stay visible under a "Show archived" toggle, never hard-deleted.

**Moderation Queue (faculty/admin only, v2 addition)** — Purpose: institutional control layer implied by "Centralized" in the problem title. Layout: `GlassTable` of `pending_approval` and `needs_review` resources with AI-suggested tags visible inline, one-tap Approve/Reject per row. Empty state: "Nothing waiting for review." Loading: skeleton rows. This is what makes Athenaeum a *managed* system rather than an open upload bucket.

**Ask Athenaeum (Chat)** — Subject selector at top, chat bubble stream (GlassPanel bubbles), citation chips under assistant messages linking to Resource Detail, empty state suggests example questions per subject, error state shows the keyword-fallback notice from §22.

**Analytics (faculty/admin only)** — KPI glass cards (total resources, subjects with low coverage, most-searched topics this week), Recharts bar/line charts with the supplied glass tooltip, coverage-gap table.

**404 / role-denied** — Simple glass panel, "you don't have access to this page," link home.

---

# 41. Component Architecture

Primitives (from design system, reused as-is): `GlassPanel`, `GlassLuxuryCard`, `GlassButton`, `GlassInput`, `GlassSelect`, `RiskBadge`, `GlassTable`, `CustomGlassTooltip`, `NavigationDock`, `ThemeToggle`, `AmbientBackground`, `KineticGrid`.

Domain components built on top: `ResourceCard`, `UploadDropzone`, `AIClassificationPreview`, `SubjectFilterRail`, `ChatBubble`, `CitationChip`, `FreshnessBadge`, `KnowledgeGalaxy` (R3F), `ResourceConstellation` (R3F/Canvas), `AnalyticsKPICard`, `CoverageGapTable`, **(v2)** `ModerationQueueTable`, `VerifiedBadge`, `ArchivedBadge`, `SupersedeSelector`, `SubjectCreateForm`.

# 42. User Flows

```mermaid
flowchart LR
    Land[Landing] --> Auth[Sign up / Sign in]
    Auth --> Browse[Browse Resources]
    Browse --> Detail[Resource Detail]
    Browse --> Upload[Upload Resource]
    Upload --> AIReview["AI classification preview<br/>(confirm/edit)"]
    AIReview --> Browse
    Browse --> Chat[Ask Athenaeum]
    Chat --> Detail
    Detail --> Vote[Upvote/Downvote]
    Detail --> Aid["Generate Summary/Quiz"]
```

**First-time user:** Landing → Sign up (choose role) → empty Browse → prompted to upload or ask a seeded example question.
**Returning user:** Landing → auto-redirect to Browse (session persisted).
**Error flow:** any failed AI call surfaces a visible, honest fallback state (never a silent failure — see §44).
**Edge-case flow:** uploading a duplicate → flagged post-classification, linked to the original, uploader notified.
**Admin flow:** Sign in as faculty/admin → Analytics tab visible in nav (hidden for students via RLS + UI guard).

# 43. AI/User Interaction Flows

```mermaid
sequenceDiagram
    participant S as Student
    participant FE as Frontend
    participant API as /api/chat
    participant EMB as Embedding model
    participant DB as pgvector
    participant LLM as Gemini generate

    S->>FE: Types question, selects subject
    FE->>API: POST message
    API->>EMB: embed(question)
    EMB-->>API: query vector
    API->>DB: cosine similarity search (subject-scoped)
    DB-->>API: top-k chunks
    API->>LLM: context + question + history
    LLM-->>API: grounded answer + used sources
    API-->>FE: answer + citation chips
    FE-->>S: renders bubble with clickable citations
```

# 44. Error Handling

Every AI-dependent route has a deterministic non-AI fallback (keyword search, manual tagging) so no single external API failure blocks the demo. File upload errors show inline, specific messages (size/type). Network errors show a retry affordance, never a blank screen.

# 45. Edge Cases

Empty subject with zero resources · duplicate upload of the exact same file · extremely large scanned PDF (size-capped, user informed) · question with no relevant resource in the corpus (chat says so explicitly) · low-confidence classification (routed to manual review, never silently wrong) · simultaneous votes from the same user (upsert, not duplicate).

---

# 46. Demo Data

Seed: 5 subjects (Data Structures, DBMS, Computer Networks, Operating Systems, Machine Learning) × ~6 resources each (notes, one PYQ, one syllabus, one PPT) = ~30 resources, pre-classified and pre-embedded ahead of the live demo. One deliberate near-duplicate/outdated-syllabus pair seeded to reliably trigger the freshness flag on stage. Three pre-tested chat questions with known-good grounded answers, used as the primary demo path.

# 47. Demo Flow (60–90 seconds)

1. **(0–10s)** Land on Athenaeum — KineticGrid + Knowledge Galaxy hero, one-line pitch on screen.
2. **(10–25s)** State the problem in one sentence: resources scattered, unsearchable, unverifiable.
3. **(25–45s)** Live upload of a scanned notes PDF → AI classification preview appears in real time (subject, type, tags, summary).
4. **(45–70s)** Ask Athenaeum: type one of the three pre-tested questions → grounded, cited answer streams in; click the citation to show it links to the real resource.
5. **(70–85s)** Show the freshness flag on the seeded outdated-syllabus pair, then the faculty analytics view flagging a low-coverage subject.
6. **(85–90s)** Close on the one-line pitch and the GitHub link/QR.

# 48. Backup Demo

If live network/API fails: pre-seeded Supabase project (already populated, no live classification needed) plus a pre-recorded 90-second screen capture as the ultimate fallback. The three demo questions are chosen because they are pre-verified to retrieve correctly from the seeded corpus even offline from the *live* AI call, using cached responses stored in `generated_aids`/`chat_messages` for playback if needed.

---

# 49. 3-Hour Implementation Plan

| Window | Member 1 (Backend/AI) | Member 2 (Frontend/UI) |
|---|---|---|
| 0–10 min | Repo init, Supabase project, Gemini API key, env vars agreed | Same setup, design tokens confirmed from §38 |
| 10–30 min | Supabase schema migration (§33) + storage bucket + pgvector extension | Next.js scaffold, Tailwind config, `AmbientBackground` + `KineticGrid` wired into base layout |
| 30–60 min | Upload API route + Gemini classify function, tested via direct call | Upload page UI (dropzone, selectors, loading state), Browse page shell with `ResourceCard` |
| 60–90 min | Chunking + embedding pipeline + `/api/search/semantic` + `/api/chat` RAG route | Semantic search bar UI, Ask Athenaeum chat UI (bubbles + citation chips), Resource Detail page |
| 90–120 min | Freshness/duplicate heuristic, `/api/resources/[id]/vote`, `/api/analytics/overview` | Analytics dashboard UI, `FreshnessBadge`, voting UI |
| 120–150 min | **Both: integration** — wire frontend to live APIs, load seed data, joint bug-fixing. **If ahead of schedule only:** add F-14 Moderation Queue, F-15 Subject creation, F-16 Supersede picker (~10–20 min combined) — skip entirely otherwise, zero demo impact if skipped | |
| 150–165 min | Harden fallbacks (§44), finalize README, push public GitHub repo | `KnowledgeGalaxy` + `ResourceConstellation` (P2) — cut first if behind |
| 165–180 min | **Both:** full demo run-through ×2, Visual Quality Gate (§ below), record backup video, finalize pitch, submit | |

**(v3 note)** This table is the 180-minute *code* clock only. It does not include PPT assembly — that deliverable, its content sourcing, and where it actually fits in the day are covered separately in §80, so it doesn't silently compete with the build window above.

# 50. Team Member Task Split

**Member 1 — Backend/AI owner:** schema, storage, Gemini integration (classify/embed/generate), search/chat routes, analytics query, fallback hardening, GitHub repo hygiene.
**Member 2 — Frontend/UI owner:** design-system wiring, all pages, chat UI, 3D layer, visual polish pass, demo rehearsal choreography.
Parallel-safe because the schema (M1, first 30 min) and the design tokens/layout shell (M2, first 30 min) have no cross-dependency until the 30–60 min block.

---

# 51. Risk Matrix

| Risk | Probability | Impact | Fallback |
|---|---|---|---|
| Gemini API rate-limit/latency live on stage | Medium | High | Pre-cached responses for the 3 demo questions; keyword search fallback |
| pgvector extension friction in Supabase setup | Low–Medium | Medium | Brute-force cosine similarity in-memory over fetched embeddings if extension enable fails |
| OCR/classification accuracy on messy handwritten scans | Medium | Medium | Manual tag-override UI always available; demo uses a pre-tested clean scan |
| 3D scene perf/crash on demo hardware | Medium | Medium (visual only) | Remove 3D entirely — app fully functional without it (§39) |
| Storage/upload permission misconfiguration | Low | High | Upload path built and tested first (30–60 min block), not left for later |
| Team time overrun during integration | Medium | High | P2 features cut first; core upload→search→chat loop protected at all costs |
| Moderation queue backlog makes the live demo look "unfinished" | Low | Low | Demo presenter logs in as **faculty**, so their own upload auto-publishes; the queue is only shown deliberately, empty or pre-seeded with one sample item |

# 52. Fallback Strategies

If AI API fails → deterministic keyword/manual fallback (never a blank result). If database fails → not recoverable within 3 hours; mitigated by testing the Supabase connection first in the build order. If 3D causes performance problems → remove it, per kill conditions in §39. If WhatsApp integration is attempted despite §24's rejection → stop immediately and protect P0 instead.

---

# 53. Antigravity Project Structure

```
athenaeum/
├─ app/
│  ├─ (public)/
│  │  ├─ page.tsx                  # Landing
│  │  └─ auth/page.tsx
│  ├─ (app)/
│  │  ├─ browse/page.tsx
│  │  ├─ upload/page.tsx
│  │  ├─ resource/[id]/page.tsx
│  │  ├─ chat/page.tsx
│  │  ├─ moderation/page.tsx        # (v2) faculty/admin only
│  │  └─ analytics/page.tsx
│  └─ api/
│     ├─ resources/upload/route.ts
│     ├─ resources/[id]/process/route.ts
│     ├─ resources/[id]/vote/route.ts
│     ├─ resources/[id]/approve/route.ts   # (v2)
│     ├─ resources/[id]/generate-aid/route.ts
│     ├─ resources/route.ts
│     ├─ subjects/route.ts          # (v2)
│     ├─ search/semantic/route.ts
│     ├─ chat/route.ts
│     └─ analytics/overview/route.ts
├─ components/
│  ├─ ui/ (GlassPanel, GlassLuxuryCard, GlassButton, GlassInput, GlassSelect,
│  │        RiskBadge, GlassTable, CustomGlassTooltip, NavigationDock,
│  │        ThemeToggle, AmbientBackground, KineticGrid.jsx)
│  └─ domain/ (ResourceCard, UploadDropzone, AIClassificationPreview,
│              SubjectFilterRail, ChatBubble, CitationChip, FreshnessBadge,
│              KnowledgeGalaxy, ResourceConstellation, AnalyticsKPICard,
│              CoverageGapTable)
├─ lib/
│  ├─ supabase/ (client.ts, server.ts)
│  ├─ ai/gemini.ts
│  ├─ prompts/ (classify.prompt.ts, rag-answer.prompt.ts)
│  ├─ feature-flags.ts
│  └─ design-tokens.ts
├─ data/seed-demo-data.ts
├─ supabase/migrations/0001_init.sql
├─ tailwind.config.js
├─ .env.local
└─ README.md
```

# 54. Antigravity Implementation Instructions

Implement in this exact order: (1) run the schema in §33 against a fresh Supabase project with the `vector` extension enabled; (2) build `lib/ai/gemini.ts` with `classifyResource()`, `embedText()`, `generateAnswer()`, each with retry + JSON-schema validation; (3) build `/api/resources/upload` and `/api/resources/[id]/process` and verify end-to-end with a real test PDF before touching UI; (4) build the Browse/Upload/Detail pages against the now-working API; (5) build `/api/search/semantic` and `/api/chat`, then the Chat UI; (6) build voting, analytics, freshness heuristic; (7) apply the design system tokens across all pages; (8) add the 3D layer last, behind `lib/feature-flags.ts` toggles, so it can be disabled in one line if it threatens the demo. Do not build the 3D layer before the P0 loop works end-to-end.

# 55. Environment Variables

```
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=
GEMINI_API_KEY=
```

# 56. Dependencies

```bash
npx create-next-app@latest athenaeum --typescript --tailwind --app
cd athenaeum
npm install @supabase/supabase-js @supabase/ssr
npm install @google/generative-ai
npm install lucide-react framer-motion recharts clsx tailwind-merge
npm install three @react-three/fiber @react-three/drei
```

# 57. Testing Checklist

- [ ] Sign up / sign in as student and faculty roles
- [ ] Upload a PDF and a scanned image; both classify successfully
- [ ] Low-confidence upload routes to `needs_review` and is editable
- [ ] Browse filters correctly by subject/type/semester
- [ ] Semantic search returns relevant results for a paraphrased (non-exact-keyword) query
- [ ] Chat answer includes a working citation chip
- [ ] Chat correctly declines to answer when no resource covers the topic
- [ ] Duplicate upload triggers the freshness/duplicate flag
- [ ] Upvote/downvote persists and updates count
- [ ] Analytics page is inaccessible to a student-role account (RLS + UI guard both tested)
- [ ] App is fully usable with `feature-flags.ts` 3D toggles switched off

# 58. Deployment Plan

Push to GitHub (public repo, required by rules) → connect repo to Vercel → set the four env vars in Vercel project settings → deploy → run the Testing Checklist against the live URL → seed demo data via a one-off script against the production Supabase instance before judging.

---

# 59. Judge Optimization

*Self-assessed strategic estimate — not an official rubric, since none was provided.*

| Dimension | Score /10 |
|---|---|
| Problem understanding | 9 |
| Relevance | 9 |
| Innovation | 8 |
| Novelty | 8 |
| Technical implementation | 8 |
| AI integration | 9 |
| UI/UX | 9 |
| Functionality | 8 |
| Real-world impact | 8 |
| Scalability | 7 |
| Demo quality | 9 |
| Presentation potential | 8 |

# 60. Predicted Evaluation Score

Composite self-estimate: **~8.3/10** across the above dimensions, contingent on the P0 loop (upload → classify → search → cited chat) working live without incident.

# 61. Weaknesses

1. Classification/OCR accuracy is unverified against real messy scans until tested.
2. Cold-start: a fresh deployment has no resources, so the demo's credibility depends entirely on convincing, well-tested seed data.
3. pgvector performance/behavior at real institutional scale (thousands of resources) is UNVERIFIED beyond this hackathon's scope.

# 62. Final Improvements

1. Pre-test classification on 5–10 real sample documents *before* the live demo to lock in a known-good demo path.
2. Keep the manual tag-correction affordance visible so an AI misfire reads as "the system is careful," not "the system is broken."
3. Timebox the 3D layer strictly to the end of the build (§49) with the flat-glass fallback already proven functional first.

---

# 63. One-Line Pitch

*"Athenaeum turns every scattered PDF, scan, and PPT your college has ever produced into one searchable brain that answers questions with real citations — not guesses."*

# 64. 30-Second Pitch

Every college has the same problem: notes live in WhatsApp groups, Drive links die, and nobody knows if the syllabus PDF someone shared is even current. Athenaeum is a centralized platform where every upload is auto-tagged by AI, every question gets answered from your college's *actual* materials with a clickable citation, and outdated or duplicate resources get flagged automatically — not stored blindly.

# 65. 60-Second Pitch

Students currently trust whoever last shared a file in a WhatsApp group — no search, no verification, no way to know if it's current. Athenaeum fixes this at the source: when a resource is uploaded, Gemini reads it — even a scanned handwritten page — and classifies it by subject, type, and topic automatically, no manual tagging required. That same AI pipeline powers "Ask Athenaeum," a chat interface that answers student questions using only the institution's real uploaded material, citing exactly which resource it used — so a wrong answer is instantly checkable, and an unanswerable question is honestly labeled as unanswerable instead of hallucinated. A freshness engine compares resources against each other to catch duplicates and outdated versions automatically, and a faculty dashboard shows which subjects are under-resourced — visibility that simply doesn't exist today. It's built on Supabase and Gemini's free tier, fully functional without any of the visual extras, and designed to be handed to a real college department, not just a judging panel.

# 66. Judge Q&A

**"Why not just use existing solutions?"** Classroom and Moodle store files; institutional reporting shows they were adopted specifically to stop WhatsApp sprawl, but neither offers content-level search or grounded Q&A — they remain folder systems with a login page.

**"Why AI?"** Because manual tagging is the actual reason shared drives rot into unsearchable chaos — removing that labor is the single highest-leverage intervention identified in Section 3.

**"What is novel?"** One embedding pipeline serving both organization (classification) and answering (RAG), with citations making every AI answer independently verifiable, plus a freshness/duplicate engine that only exists by reasoning across the whole corpus.

**"What happens if AI is wrong?"** Low-confidence classifications route to manual review instead of silently publishing; RAG answers explicitly decline when nothing in the corpus supports an answer; every answer shows its source so a wrong answer is instantly checkable rather than trusted blindly.

**"Can this scale?"** Supabase Postgres + pgvector is a standard production pattern for this scale of corpus; embedding cost is low (Gemini's published per-token embedding pricing). Beyond that, true institution-scale load behavior is UNVERIFIED and would need load testing — stated honestly rather than oversold.

**"What AI tools did you use to *build* this, versus what AI does *inside* the product?"** *(v3 addition — judging criterion 4 explicitly names AI-assisted dev tools as allowed, so this is a likely question.)* Two separate things, worth keeping distinct in the answer: the product's own AI (what's being judged under criterion 3) is Gemini 2.5 Flash + `gemini-embedding-001`, doing classification, embeddings, and grounded generation, as described throughout this spec. Separately, an AI assistant (Claude) was used to research the problem space, compare solution concepts, and produce this build specification, and an AI coding agent (Antigravity) implemented it from that spec — both explicitly permitted under criterion 4. Being upfront about that distinction is more credible than implying the whole thing was hand-written under time pressure, and it's a truthful answer either way.

# 67. Why This Project Is Different

It is the only concept in Section 11 where the AI layer, the database layer, and the UI/UX layer all independently score 8+ *and* survive removal of any single non-core piece without breaking — a deliberately conservative core wrapped in an ambitious, cuttable shell.

---

# 68. Final Pre-Submission Checklist

- [ ] GitHub repo public, README complete, link ready to submit
- [ ] `.env.local` NOT committed; `.env.example` provided instead
- [ ] Demo data seeded in the production Supabase instance
- [ ] Three demo questions verified working end-to-end, live
- [ ] Backup video recorded
- [ ] 3D toggles tested both on and off
- [ ] Analytics page confirmed hidden from student accounts
- [ ] One-line / 30-sec / 60-sec pitches rehearsed
- [ ] PPT literature-survey table (§7.2) copied into slides

---

# 69. Research Sources / Evidence

All literature-survey entries and competitive claims above are drawn from live web research conducted for this document (Sept 2026): MDPI *Applied Sciences* (KA-RAG), ScienceDirect systematic RAG-in-education survey, arXiv classroom RAG comparison, *Computers & Education* (Li, Pardos & Ren, 2024), *Journal of Intelligent Systems* (Zhang, 2024), ACM ICCSMT proceedings (2025), plus institutional reporting on Google Classroom/Moodle adoption, and current Gemini API pricing/free-tier documentation. Any figure not directly cited above is explicitly marked UNVERIFIED in-line.

# 70. Assumptions & Inference Log

- The problem statement's title is the only official material provided; all elaboration in Section 2 onward is labeled strategic inference.
- No official judging-percentage rubric was supplied; Section 59 scores are self-assessment only.
- No n8n workflow file or WhatsApp requirement was supplied — WhatsApp was evaluated and rejected on its own merits (§24).
- Team size (2), duration (~180 min), and start time (~1:30 PM) are taken directly from supplied hackathon context, not inferred.

# 71. Decision Log

| Decision | Reason |
|---|---|
| Selected Athenaeum over 5 alternatives | Highest composite score (§12), only concept scoring 8+ across AI, DB, and UI/UX simultaneously |
| Supabase over Firebase | Native pgvector avoids building a separate vector-search layer under time pressure |
| Gemini 2.5 Flash over Pro | Pro is paid-only since April 2026 per current pricing research; Flash is free-tier and multimodal |
| WhatsApp channel rejected | Insufficient value relative to 3-hr cost (§24), explicit rejection wording used |
| 3D built last, behind feature flags | Protects MVP functionality per the operating protocol's non-negotiable rule |

---

# 72. EDIT THESE FIRST

- `lib/design-tokens.ts` — colors, gradients, glass values (branding)
- `lib/prompts/classify.prompt.ts` — AI classification instruction text
- `lib/prompts/rag-answer.prompt.ts` — RAG system prompt / grounding rules
- `.env.local` — Supabase + Gemini keys
- `data/seed-demo-data.ts` — demo subjects/resources for the backup demo
- `lib/feature-flags.ts` — toggle `KNOWLEDGE_GALAXY`, `RESOURCE_CONSTELLATION`, `VOICE_INPUT`
- `components/ui/KineticGrid.jsx` — `MAX_WARP`, `CELL_SIZE`, `LERP_SPEED` if perf tuning needed
- `public/branding/` — logo, favicon, college/team name

---

# 73. Antigravity Final Build Contract

### P0 Features

**F-01 — Auth & Role Assignment**
Purpose: gate access, drive UI per role · User: all · Trigger: sign-up/sign-in · Input→Process→Output: email/password → Supabase Auth → session + profile row · Frontend: Auth page, GlassInput/GlassButton · Backend: Supabase Auth (no custom route) · DB: `profiles` · API: Supabase client SDK · AI: none · Validation: email format, password length · Loading: spinner on submit · Error: inline field error · Security: Supabase-managed hashing/session · Demo value: low (setup only) · Est. time: 20 min · Fallback: none needed, foundational.

**F-02 — Resource Upload**
Purpose: get files into the system · User: student/faculty · Trigger: dropzone submit · Input→Process→Output: file + metadata → Storage write + DB insert (`status=processing`) → resource id · Frontend: `UploadDropzone` · Backend: `/api/resources/upload` · DB: `resources`, Storage bucket · API: POST · AI: none (triggers F-03 next) · Validation: MIME/size checks · Loading: upload progress bar · Error: inline, specific (size/type) · Security: authenticated only, bucket policy scoped · Demo value: high · Est. time: 25 min · Fallback: none, this is foundational P0.

**F-03 — AI Auto-Classification**
Purpose: remove manual tagging · User: system, triggered by F-02 · Trigger: resource insert · Input→Process→Output: file → Gemini multimodal classify → tags/type/summary/confidence written back · Frontend: `AIClassificationPreview` · Backend: `/api/resources/[id]/process` · DB: updates `resources` · API: internal POST · AI: `gemini-2.5-flash` · Validation: JSON-schema check, retry once · Loading: "AI is reading your file…" state · Error: falls to `needs_review` · Security: server-side key only · Demo value: very high · Est. time: 30 min · Fallback: manual tag entry always available.

**F-04 — Browse & Filter**
Purpose: primary daily-use discovery · User: student/faculty · Trigger: page load/filter change · Input→Process→Output: filter params → DB query → resource list · Frontend: `SubjectFilterRail`, `ResourceCard` grid · Backend: `/api/resources` · DB: `resources` read · API: GET · AI: none · Validation: n/a · Loading: skeleton cards · Error: retry banner · Security: RLS read policy · Demo value: medium · Est. time: 20 min · Fallback: none needed.

**F-05 — Semantic Search**
Purpose: search by meaning, not filename · User: student · Trigger: search bar submit · Input→Process→Output: query text → embed → pgvector search → ranked resources · Frontend: search bar + results · Backend: `/api/search/semantic` · DB: `resource_chunks` vector search · API: POST · AI: `gemini-embedding-001` · Validation: min query length · Loading: inline spinner · Error: falls back to keyword `ILIKE` · Security: authenticated · Demo value: high · Est. time: 25 min · Fallback: keyword search, explicit notice shown.

**F-06 — Ask Athenaeum (Grounded Chat)**
Purpose: trustworthy, cited Q&A · User: student · Trigger: message send · Input→Process→Output: question → embed → retrieve top-k → grounded generate → cited answer · Frontend: `ChatBubble`, `CitationChip` · Backend: `/api/chat` · DB: `chat_sessions`, `chat_messages` · API: POST · AI: embedding + `gemini-2.5-flash` · Validation: subject must be selected · Loading: streaming/typing indicator · Error: "AI grounding unavailable" + keyword matches · Security: authenticated, subject-scoped retrieval · Demo value: very high · Est. time: 30 min · Fallback: keyword search as above.

### P1 Features

*(v3 note: F-07–F-10 below are expanded to the full contract schema — Purpose/User/Trigger/Input→Process→Output/Frontend/Backend/DB/API/AI/Validation/Loading/Error/Security/Demo value/Est. time/Fallback — to match F-01–F-06 and comply with the operating protocol's Phase 26.5 rule that every P0 **and P1** feature gets every field. v1/v2 had shortened these; content is unchanged, only completeness is fixed.)*

**F-07 — Freshness/Duplicate Detection**
Purpose: surface stale or duplicate material instead of letting it silently accumulate · User: student (sees the badge), faculty (acts on it) · Trigger: runs immediately after F-03 classification completes, on every new resource · Input→Process→Output: new resource's embedding + metadata → cosine-similarity clustering against existing embeddings in the same subject + a recency check → `freshness_score` and optional `duplicate_of` written to `resources` · Frontend: `FreshnessBadge` on `ResourceCard`/Resource Detail · Backend: runs inside `/api/resources/[id]/process`, no separate route · DB: updates `resources.freshness_score`, `resources.duplicate_of` · API: none new, piggybacks on F-03's route · AI: reuses the embedding F-05/F-06 already need — no extra AI call · Validation: similarity threshold tunable in `lib/feature-flags.ts` · Loading: badge appears once F-03's processing completes · Error: on failure, resource still publishes normally at default `freshness_score=1.0` — never blocks publication · Security: read-only computation, no new attack surface · Demo value: high (proves cross-corpus reasoning, not just per-file) · Est. time: 20 min · Fallback: skip silently if time-constrained; resource remains fully usable without a badge.

**F-08 — Upvote/Downvote**
Purpose: lightweight trust signal from real usage · User: student/faculty · Trigger: click on a vote control · Input→Process→Output: `{vote:'up'|'down'}` → upsert into `resource_feedback` (unique per user+resource) → recomputed `upvotes`/`downvotes` on `resources` · Frontend: vote buttons on `ResourceCard`/Resource Detail · Backend: `/api/resources/[id]/vote` · DB: `resource_feedback` upsert, `resources.upvotes`/`downvotes` · API: POST · AI: none · Validation: one vote per user per resource enforced at the DB level (`unique(resource_id,user_id)`), not just client-side · Loading: optimistic UI update, reconciled on response · Error: revert optimistic update, inline toast · Security: authenticated only, RLS scoped to the caller's own vote row · Demo value: low-medium · Est. time: 15 min · Fallback: hide voting UI entirely if not finished; browsing/search/chat unaffected.

**F-09 — AI Study Aid Generation**
Purpose: turn a resource into a quick summary/quiz for revision · User: student · Trigger: "Generate quiz/summary" button on Resource Detail · Input→Process→Output: resource's stored chunks → grounded Gemini generation (same context-grounding discipline as F-06) → structured summary/quiz JSON → rendered and cached · Frontend: button + result panel on Resource Detail · Backend: `/api/resources/[id]/generate-aid` · DB: `generated_aids`, cached by `resource_id`+`aid_type` so repeat clicks don't re-call the AI · API: POST `{aid_type}` · AI: `gemini-2.5-flash`, grounded only in that resource's own chunks · Validation: `aid_type` must be `summary|quiz|flashcards` · Loading: "Generating…" state on the button · Error: AI timeout → visible retry button, never a silent failure · Security: authenticated, server-side AI key only · Demo value: medium-high (a second, distinct AI capability beyond chat) · Est. time: 20 min · Fallback: hide the button if not finished; core loop unaffected.

**F-10 — Faculty Analytics Dashboard**
Purpose: give faculty visibility into resource coverage gaps · User: faculty/admin · Trigger: navigation to Analytics page · Input→Process→Output: none from the user → aggregate DB query (counts per subject, low-coverage subjects, recent activity) → KPI cards + chart + table · Frontend: `AnalyticsKPICard`, Recharts bar/line + `CustomGlassTooltip`, `CoverageGapTable` · Backend: `/api/analytics/overview` · DB: read-only aggregate query across `resources`/`subjects` · API: GET · AI: none, pure aggregation · Validation: n/a · Loading: skeleton KPI cards · Error: retry banner · Security: faculty/admin-only route guard, enforced at both RLS and UI level · Demo value: medium-high (second persona, "real product" signal) · Est. time: 25 min · Fallback: static "coming soon" panel if not finished; students never see this page regardless.

### P1-Flex Features (v3 — formal contract entries added; previously referenced by name only)

**F-14 — Faculty Moderation & Archive**
Purpose: give the institution actual control over what counts as "published" — the "Centralized" half of the problem title · User: faculty/admin act on it; students trigger it indirectly via upload · Trigger: (a) a student upload finishing classification at `status=pending_approval`; (b) faculty/admin/uploader clicking "Archive" on a `ready` resource with no successor (v3 addition) · Input→Process→Output: (a) resource id + `{decision:'approve'|'reject'}` → status updated to `ready`/rejected, `approved_by`/`approved_at` set → resource appears/disappears from Browse; (b) resource id + `{decision:'archive'}` → status set to `archived`, the same `approved_by`/`approved_at` columns reused as archiver/archived-at → resource drops out of default retrieval · Frontend: `ModerationQueueTable` (§40) for (a); Archive button on Resource Detail for (b) · Backend: one endpoint, three decision values — `/api/resources/[id]/approve` · DB: updates `resources.status`, `approved_by`, `approved_at` · API: POST `{decision}` · AI: none, acts on F-03's already-produced output · Validation: role check server-side (faculty/admin for approve/reject; faculty/admin or the resource's own uploader for archive) · Loading: row-level spinner on decision buttons · Error: 403 surfaced inline if the role check fails · Security: RLS-enforced, not just UI-hidden — a student hitting the endpoint directly gets 403 · Demo value: medium (proves "managed," not just "crowd-sourced") · Est. time: 15 min (queue UI + wiring; endpoint logic is a small extension of one existing route) · Fallback: if not finished, faculty/admin uploads still auto-publish (P0 unaffected) and student uploads simply stay `pending_approval` a little longer — a visible queue backlog, not a broken demo; the presenter logs in as faculty so their own live-upload demo moment is unaffected either way (§51).

**F-15 — Subject/Taxonomy Creation**
Purpose: let the taxonomy grow with the institution instead of staying hardcoded seed data — the other half of "Management" · User: faculty/admin · Trigger: "Add subject" action from the subject filter rail or the Upload page's subject selector · Input→Process→Output: `{name, code, department, semester}` → insert into `subjects` → new subject immediately selectable everywhere a subject picker appears · Frontend: `SubjectCreateForm` (small modal/inline form, `GlassInput`/`GlassSelect`) · Backend: `/api/subjects` · DB: `subjects` insert, `created_by` set to the creating user · API: POST · AI: none · Validation: `code` unique per department, 409 on duplicate · Loading: inline spinner on submit · Error: inline field error, duplicate-code message · Security: faculty/admin only, 403 for students · Demo value: low (rarely shown live, but closes an obvious judge question — "how would a new subject even get added?") · Est. time: 10 min · Fallback: if not finished, the 5 seeded subjects (§46) fully cover the demo; skip entirely with zero visible impact.

**F-16 — Resource Versioning / Supersede**
Purpose: replacing outdated material is a first-class action, not just something the freshness engine passively flags · User: faculty/admin, or a student re-uploading a corrected version · Trigger: "This replaces an existing resource" picker selected during Upload (F-02) · Input→Process→Output: upload payload + `supersedes_resource_id` → on successful classification, the new resource publishes normally and the old resource's forward-link is set so Resource Detail can show "superseded by →" · Frontend: `SupersedeSelector` (searchable dropdown of existing resources in the same subject) on the Upload page · Backend: handled inside the existing `/api/resources/upload` (accepts an optional `supersedes_resource_id`) and `/api/resources/[id]/process` (sets the old resource's forward-link once the new one clears classification) · DB: `resources.supersedes_resource_id` (already declared in §33) · API: existing upload/process routes, extended payload — no new route · AI: none beyond the classification F-03 already runs · Validation: `supersedes_resource_id` must reference a resource in the same `subject_id` · Loading: shares F-02's upload loading state · Error: if the linked old resource no longer exists, the new upload still succeeds standalone — the link is best-effort, never blocking · Security: same auth as F-02 · Demo value: medium (pairs well with the freshness-flag demo moment, §47) · Est. time: 15 min · Fallback: if not finished, uploads simply don't offer the supersede picker — F-07 still flags the pair independently, so the "stale material gets caught" story survives either way.

### P2 Features (activation/kill conditions)

**F-11 3D Knowledge Galaxy** — activate only after P0+P1 verified stable · max risk: any FPS stutter on demo hardware · kill: remove immediately, static hero remains.
**F-12 Resource Constellation** — activate only if F-11 succeeded first · kill: revert to plain ranked list.
**F-13 Voice input** — activate only with time remaining after F-11/F-12 · kill: text input remains fully functional without it.

### Build Order
F-01 → F-02 → F-03 → F-04 → F-05 → F-06 → **integration checkpoint** → F-07 → F-08 → F-09 → F-10 → **integration checkpoint** → *(only if ahead of schedule, per §49's 120–150 min block)* F-14 → F-15 → F-16 → **integration checkpoint** → F-11 → F-12 → F-13 → polish.

---

# 74. Feature-to-Requirement Traceability Matrix

| Requirement (hackathon rule) | Satisfied by |
|---|---|
| Working project, not UI-only | F-01–F-10 all functional end-to-end |
| Connected database | Supabase Postgres (F-02, F-04, all data features) |
| AI & LLMs | F-03, F-05, F-06, F-09 (Gemini) |
| APIs & services | Gemini API, Supabase Storage/Auth |
| Functionality/innovation/relevance/UI-UX/DB judging | Covered across F-01–F-13 and §37–41 |
| GitHub repo | §58 Deployment Plan |
| AI Tools (criterion 4 — dev-tool usage permitted) | §66 Judge Q&A new entry *(v3)* |
| PPT Submission — Introduction, Motivation, Literature Survey table, Proposed Framework + diagrams, References, Implementation | §77 PPT Submission Blueprint *(v3)* |
| Presentation Time: 7 Minutes | §78 7-Minute Stage Presentation Script *(v3)* |

# 75. Demo-to-Feature Traceability Matrix

| Demo moment (§47) | Feature(s) shown |
|---|---|
| Hero | F-11 (or fallback) |
| Live upload | F-02, F-03 |
| Ask Athenaeum | F-05 (implicit), F-06 |
| Freshness flag | F-07 |
| Analytics gap view | F-10 |

# 76. Real-vs-Mocked-vs-Optional Functionality Map

| Feature | Status at demo time |
|---|---|
| Auth, Upload, Classification, Browse, Search, Chat (F-01–F-06) | **REAL** — live, functional, not mocked |
| Freshness/Duplicate, Voting, Study Aids, Analytics (F-07–F-10) | **REAL**, built if time allows per priority order; degrade gracefully to hidden UI if not finished, never to a fake/mocked result |
| Knowledge Galaxy, Constellation, Voice (F-11–F-13) | **OPTIONAL** — real implementations behind feature flags, fully removable |
| WhatsApp, native mobile, federation, deep plagiarism check (P3) | **FUTURE** — explicitly not built, documented as such, not claimed in the pitch |

**No functionality in this specification is faked for demo purposes.** The only intentional simplification is pre-seeded demo data (§46) standing in for months of organic institutional usage — clearly disclosed here, not hidden from judges if asked.

---

# 77. PPT Submission Blueprint *(v3 addition)*

The PS's PPT Submission Criteria names six mandatory sections. Every one of them already has its content written somewhere in this document — this section is a copy job, turning existing prose into ~13 slides at roughly 30–35 seconds each, matched to the 7-minute presentation in §78. **Do not draft new content for the deck; pull from the section references below.**

| # | Slide | Required PPT section | Pull content from | Note |
|---|---|---|---|---|
| 1 | Title | — | Project name "Athenaeum," team names, §63 one-line pitch | Keep to one sentence + names |
| 2 | Introduction | 1. Introduction | §1 Executive Summary, §2 Problem Statement, §4 Target Users | State the PS title verbatim, then the working interpretation, labeled as such |
| 3 | Motivation | 2. Motivation | §3 Problem Decomposition table, §9 Identified Gap | Use the sub-problem table rows as bullet pain-points, not the whole table |
| 4 | Literature Survey — table | 3. Literature Survey | §7.2 table, verbatim | This table is already in the exact PPT-required format (Title/Year/Feature Engineering/Models/Performance/Limitations) — reuse as-is |
| 5 | Literature Survey — takeaway | 3. Literature Survey | §7.1, §7.3 gap analysis | One line: "existing RAG-in-education systems ground answers in course material — Classroom/Moodle don't; we do" |
| 6 | Proposed Framework — architecture | 4. Proposed Framework | §28 System Architecture, §29 Mermaid diagram | Recreate as a draw.io diagram — see §79 |
| 7 | Proposed Framework — flow | 4. Proposed Framework (complete flow of work) | §42 User Flows, §43 AI/User Interaction sequence | Recreate as a draw.io diagram — see §79 |
| 8 | Core Innovation & Novelty | (supports Motivation/Framework) | §14 Core Innovation, §15 Novelty Analysis | Use the "why this is not just another resource-upload app" line from §15 |
| 9 | AI Strategy | 6. Implementation (AI depth) | §20 AI Strategy, §22 prompt strategy summary | Input→AI→Output→Value, one line each, not the full prompt text |
| 10 | Tech Stack & Database | 6. Implementation | §27 Technology Selection | One row per layer; explicitly name Supabase/pgvector/Gemini to hit judging criteria 2–3 directly |
| 11 | Implementation — screenshots | 6. Implementation | Real screenshots taken during/after the build (upload → AI preview, chat → citation, freshness flag, analytics) | Do **not** use placeholder/mock screenshots — capture from the actual running app per §76's real-vs-mocked map |
| 12 | References | 5. References | §69 Research Sources, reformatted as a numbered list (see below) | Titles + venues only, no fabricated authors/DOIs |
| 13 | Closing | — | §63 one-line pitch, GitHub repo link/QR | Last thing on screen while Q&A starts |

**References slide — ready-to-paste list** (titles and venues as verified in §69; do not add authors/DOIs not already confirmed in this document):
1. *KA-RAG: Integrating Knowledge Graphs and Agentic Retrieval-Augmented Generation for an Intelligent Educational Question-Answering Model* — MDPI *Applied Sciences*, 2025.
2. *Retrieval-Augmented Generation for Educational Application: A Systematic Survey* — ScienceDirect, 2025.
3. *Aligning LLMs for the Classroom with Knowledge-Based Retrieval: A Comparative RAG Study* — arXiv, 2025.
4. *Aligning Open Educational Resources to New Taxonomies: How AI Can Help and in Which Scenarios* — Li, Pardos & Ren, *Computers & Education*, 2024.
5. *Personalized Resource Recommendation Method of Student Online Learning Platform Based on LSTM and Collaborative Filtering* — Zhang, *Journal of Intelligent Systems*, 2024.
6. *Analysis of Personalized Learning Resource Recommendation for Universities Based on Deep Learning* — ACM ICCSMT proceedings, 2025.
7. Institutional reporting on Google Classroom and Moodle adoption/limitations (Inside Higher Ed; Moodle/Classroom comparison sources) — cited in §7.1, used to support the Motivation slide's claim about existing-platform gaps.

**What NOT to put on a slide:** the self-assigned Judge Optimization scores in §59–61. Those exist to help the *team* prioritize fixes before submission — presenting self-graded 8s and 9s to actual judges reads as presumptuous, not confident. If asked directly in Q&A, answer honestly and modestly using §66/§67 instead.

---

# 78. 7-Minute Stage Presentation Script *(v3 addition)*

This is the full presentation slot the PS's rules require — distinct from, and containing, the 60–90s live-only demo already scripted in §47. Timings are targets, not hard cuts; the live demo (3:30–5:30) is the one segment worth protecting most if running long, since it's the section judges remember.

| Time | Segment | Slide(s) | Content |
|---|---|---|---|
| 0:00–0:30 | Hook | 1 | State the one-line pitch (§63) cold, before any setup — "Athenaeum turns every scattered PDF, scan, and PPT your college has ever produced into one searchable brain that answers questions with real citations — not guesses." |
| 0:30–1:30 | Introduction & Motivation | 2–3 | Problem statement, who's affected (§4), the sub-problem table's pain points (§3) |
| 1:30–2:30 | Literature Survey | 4–5 | Don't read the table aloud — say the table is in the deck for reference, then speak the one-sentence takeaway (§15's "grounded, not guessing" framing) and how existing platforms (§7.1) fall short |
| 2:30–3:30 | Proposed Framework | 6–8 | Walk the architecture diagram top to bottom (User → Frontend → API → Supabase/Gemini), then the novelty line from §14 |
| 3:30–5:30 | Live Demo | 9 ("let's see it live") then switch to the running app | This is §47's demo script, expanded slightly to fill ~2 minutes: land on hero → live upload → AI classification preview appears → ask a pre-tested question → cited answer streams in, click the citation → show the freshness flag on the seeded pair → glance at the analytics coverage-gap view. If anything fails live, fall back per §48 without announcing panic — narrate over the backup video calmly |
| 5:30–6:30 | Implementation & Tech Depth | 10–11 | Name the stack explicitly (Supabase Postgres/pgvector, Gemini 2.5 Flash + embeddings) — this directly answers judging criteria 2 and 3 out loud, not just in the deck |
| 6:30–7:00 | Close | 12–13 | References slide flashes briefly (don't narrate it), then the closing slide: repeat the one-line pitch, GitHub QR on screen as Q&A begins |
| — | Q&A | — | 3–10 minutes per the rules; use §66's prepared answers, including the new "which AI tools did you use to build this" entry |

**Presenter note:** whoever is *not* driving the keyboard during the live demo should be the one talking through 0:00–3:30 and 5:30–7:00, so the demo driver can focus entirely on the app and recover smoothly if something needs the fallback path.

---

# 79. Diagram Recreation Guide — draw.io / Excalidraw *(v3 addition)*

The PS explicitly notes: *"Preferably Use draw.io or similar tools for creating diagrams."* This document's diagrams are written in Mermaid (renders directly in most Markdown viewers and in Antigravity's own tooling, so it stays useful for engineering purposes) — but Mermaid's default styling looks noticeably different from a hand-composed draw.io diagram on a presentation slide, so recreate the two that actually go on slides:

1. **§29 Mermaid Architecture Diagram → Slide 6.** Recreate as a simple left-to-right box diagram: Browser (Next.js Glass UI) → Vercel Route Handlers (list the 6–9 endpoints as one grouped box, not individually) → Supabase (Postgres/pgvector/Storage/Auth) and Gemini API as two boxes both feeding back into the Route Handlers box. Keep it to 4–5 boxes total — the full §29 diagram has more node-level detail than a 30-second slide needs.
2. **§42 User Flows / §43 AI Interaction Sequence → Slide 7.** Recreate as a single horizontal flow: Student types question → embed → pgvector search → Gemini generate → cited answer. This is the diagram most likely to get a follow-up question ("how do you prevent hallucination?"), so it's worth the extra polish.

Diagrams **not** worth recreating for the deck (keep as reference/backup only, don't spend build-window time on them): §21 AI Architecture (too much internal detail for a 30-second slide), §33 DB schema (a code block, not a diagram), and §73's Build Order (an internal team tool, not audience-facing).

If draw.io access is inconvenient during the event, Excalidraw (excalidraw.com, no login required) produces an equivalent hand-drawn-style diagram in the same time budget and satisfies the PS's "or similar tools" allowance.

---

# 80. Presentation Preparation — Time & Ownership *(v3 addition)*

§49's 180-minute plan is the **code** clock only; it was never meant to include PPT assembly, and didn't. Since every PPT section is a copy job from already-written spec content (§77), the actual new-content cost is low — but it still needs an explicit slot or it becomes the thing that eats into demo rehearsal at the worst possible moment.

**Recommended placement, in order of preference:**
1. **Before the 3-hour clock starts, if there's any dead time between arriving and the official start** — draft the deck skeleton (13 slides, section headers, References list from §77) using only this specification, before a single line of code exists. Nothing in §77's content requires the app to be built first except the Implementation screenshots (slide 11).
2. **In parallel with §49's 165–180 min polish block** — whichever team member isn't running the final demo rehearsal captures the 4 real screenshots (upload/AI-preview, chat/citation, freshness flag, analytics) and drops them into the already-drafted deck. This is a 5–10 minute task if the skeleton from (1) already exists.
3. **If neither (1) nor (2) was possible** — treat PPT assembly as a hard, non-negotiable addition immediately after §49's clock ends, before the presentation slot, budgeting ~20 minutes: the content in §77 is genuinely just a copy-and-format pass, not creative work, so this is a realistic estimate even under time pressure.

**What must never happen:** drafting PPT content *during* the 90–150 min core-build window in place of P0/P1 features. The deck can be assembled from this specification at any time, including after the app is finished — the app cannot.

---

*End of MASTER_BUILD_SPEC.md — ready to hand to Antigravity with the instruction: "Implement this specification."*
