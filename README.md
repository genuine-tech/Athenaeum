# 🏛️ ATHENAEUM
### Centralized Academic Resource Management & Institutional Intelligence Platform

[Open Athenaeum](https://athenaeum-genuine-tech.vercel.app) · [Deployment guide and demo walkthrough](athenaeum-app/docs/production.md) · [Release checks](https://github.com/genuine-tech/Athenaeum/actions/workflows/verify-production.yml)

[![Next.js](https://img.shields.io/badge/Next.js-16.3_App_Router-black?style=for-the-badge&logo=next.js)](https://nextjs.org/)
[![React](https://img.shields.io/badge/React-19.0-61DAFB?style=for-the-badge&logo=react)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.0-3178C6?style=for-the-badge&logo=typescript)](https://www.typescriptlang.org/)
[![Supabase](https://img.shields.io/badge/Supabase-Postgres_%2B_pgvector-3ECF8E?style=for-the-badge&logo=supabase)](https://supabase.com/)
[![Google Gemini](https://img.shields.io/badge/Google_Gemini-2.5_Flash_%2B_Embeddings-4285F4?style=for-the-badge&logo=google)](https://ai.google.dev/)
[![Three.js](https://img.shields.io/badge/Three.js-WebGL_3D_Physics-black?style=for-the-badge&logo=threedotjs)](https://threejs.org/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-v4_Liquid_Glass-38BDF8?style=for-the-badge&logo=tailwindcss)](https://tailwindcss.com/)
[![License](https://img.shields.io/badge/License-MIT-purple?style=for-the-badge)](LICENSE)

---

> **Athenaeum** is an enterprise-grade academic knowledge operating system engineered for higher education institutions. It unifies decentralized lecture notes, past-year exam papers (PYQs), lab manuals, and syllabi into an authoritative, self-organizing knowledge graph. Powered by **768-dimensional pgvector cosine retrieval**, **Google Gemini 2.5 Flash**, and an **Algorithmic Freshness Decay Engine**, Athenaeum delivers strictly grounded AI tutoring with verifiable inline source citations, real-time institutional coverage analytics for faculty, and an immersive **Quantum Liquid Glass** 3D WebGL interface.

---

## 📑 Table of Contents

- [1. Executive Summary](#1-executive-summary)
- [2. The Problem: The Fragmented Reality of Higher Education](#2-the-problem-the-fragmented-reality-of-higher-education)
- [3. The Solution: The Athenaeum Ecosystem](#3-the-solution-the-athenaeum-ecosystem)
- [4. Complete Feature Directory (F-01 to F-16 + ERP Suite)](#4-complete-feature-directory-f-01-to-f-16--erp-suite)
- [5. System Architecture & Technical Flow Diagrams](#5-system-architecture--technical-flow-diagrams)
  - [5.1 High-Level Tiered System Architecture](#51-high-level-tiered-system-architecture)
  - [5.2 Self-Organizing Document Ingestion Pipeline](#52-self-organizing-document-ingestion-pipeline)
  - [5.3 Semantic Cosine Retrieval & Grounded RAG Tutoring Flow](#53-semantic-cosine-retrieval--grounded-rag-tutoring-flow)
  - [5.4 Faculty Moderation & Institutional Governance Pipeline](#54-faculty-moderation--institutional-governance-pipeline)
- [6. User Roles & Dual-Perspective Architecture](#6-user-roles--dual-perspective-architecture)
- [7. Technical Stack & Engineering Specifications](#7-technical-stack--engineering-specifications)
- [8. Database Schema & Vector Data Model](#8-database-schema--vector-data-model)
- [9. Quick Start & Local Deployment Guide](#9-quick-start--local-deployment-guide)
- [10. Step-by-Step Live Demonstration Roadmap](#10-step-by-step-live-demonstration-roadmap)
- [11. Competitive Matrix: Why Athenaeum Wins](#11-competitive-matrix-why-athenaeum-wins)
- [12. Security, RLS & Institutional Governance](#12-security-rls--institutional-governance)
- [13. Project File Structure](#13-project-file-structure)
- [14. License & Credits](#14-license--credits)

---

## 1. Executive Summary

In contemporary universities and engineering colleges, academic materials exist in a state of chaotic entropy. Hundreds of gigabytes of vital coursework, professor slides, student notes, and previous year exam papers remain trapped across ephemeral WhatsApp groups, unindexed Google Drive links, and personal messaging threads.

**Athenaeum** resolves this crisis by providing:
1. **Curriculum-Grounded AI Tutoring**: AI answers generated using Google Gemini 2.5 Flash strictly verified against college-specific lecture materials, with clickable source citations.
2. **Autonomous Semantic Vector Ingestion**: Raw files (PDF, DOCX, PPTX, Images) are auto-classified, tagged, chunked, and embedded into **768-dimensional vector space** using `gemini-embedding-001` and PostgreSQL `pgvector`.
3. **Academic Freshness Guard**: An algorithmic exponential time-decay engine ($\lambda$-decay) that automatically down-ranks outdated files and flags deprecated course curricula with visual alert badges.
4. **Campus roles** give students access to learning tools and staff access to review queues and subject management.
5. **Integrated Campus Operations (ERP)**: Smart attendance tracking, placement & recruitment pipeline management, timetable slots, student grades, and real-time urgent college circulars.

---

## 2. The Problem: The Fragmented Reality of Higher Education

Traditional university academic resource sharing fails across five systemic failure vectors:

```
┌────────────────────────────────────────────────────────────────────────────────────────┐
│                        THE FIVE CRISES OF CAMPUS ACADEMIC RESOURCES                    │
├────────────────────┬────────────────────┬────────────────────┬─────────────────────────┤
│ 1. CHAOTIC         │ 2. FILE-BLIND      │ 3. HALLUCINATORY   │ 4. OBSOLETE             │
│    FRAGMENTATION   │    SEARCH          │    GENERIC AIs     │    CURRICULUM DRIFT     │
├────────────────────┼────────────────────┼────────────────────┼─────────────────────────┤
│ Notes and past     │ Traditional drives │ Students prompt    │ Syllabi change yearly,  │
│ year questions are │ rely on filename   │ public LLMs that   │ yet students study      │
│ scattered over     │ Ctrl+F matching.   │ hallucinate facts  │ 5-year-old exams and    │
│ WhatsApp links,    │ Cannot search      │ and fail to match  │ obsolete coursework,    │
│ Telegram groups &  │ inside handwritten │ the university's   │ resulting in exam       │
│ expired Drives.    │ or scanned slides. │ specific syllabus. │ failure and confusion.  │
├────────────────────┴────────────────────┴────────────────────┴─────────────────────────┤
│ 5. ZERO INSTITUTIONAL AUDITABILITY & CURRICULUM COVERAGE DEFICIT                       │
│ Academic deans and HODs possess zero visibility into which subjects suffer from        │
│ dangerous learning material deficits, and faculty have no moderation audit gate.       │
└────────────────────────────────────────────────────────────────────────────────────────┘
```

### Detailed Pain Point Analysis

| Vector | Current Workaround | Failure Mode | Institutional Impact |
| :--- | :--- | :--- | :--- |
| **Storage** | Ephemeral WhatsApp groups & Discord channels | Links expire; files get buried under chat volume; zero indexing. | Total loss of institutional knowledge each semester. |
| **Search** | Manual folder hierarchies & filename matching | Inability to search deep conceptual queries (e.g. "AVL tree double rotation condition"). | Students spend 60% of study time hunting for files rather than studying. |
| **AI Tutoring** | ChatGPT / generic public LLMs | Provides generic answers unaligned with university exam rubrics or professor notes. | Students produce non-compliant exam answers and fail grading criteria. |
| **Curriculum Drift** | Trusting senior students' legacy repositories | Deprecated curricula and superseded editions circulate unchecked. | Students study outdated question formats and deprecated syllabi. |
| **Governance** | Unmonitored Google Drives | No verification gate, zero moderation, zero analytics on syllabus coverage. | Deans and professors have no insight into subject completeness. |

---

## 3. The Solution: The Athenaeum Ecosystem

Athenaeum transforms decentralized file dumping into an **institutional knowledge brain**. It introduces an end-to-end pipeline that ingests documents, extracts academic meaning, indexes semantic vectors, grounds generative AI, and exposes faculty governance:

```mermaid
graph LR
    subgraph INGESTION["1. Intelligent Ingestion"]
        RAW["Raw PDFs / DOCX / PPTX"] --> AI_TAG["Gemini 2.5 Flash Auto-Classifier"]
        AI_TAG --> VEC["768-Dim pgvector Embeddings"]
    end

    subgraph VAULT["2. Knowledge Vault & Governance"]
        VEC --> PG[("Postgres Vector Vault")]
        PG --> DECAY["Freshness Decay Engine\n(λ-Decay Function)"]
        PG --> MOD["Faculty Moderation Queue\n(Quarantine / Approval)"]
    end

    subgraph INTERACTION["3. Intelligent Consumption"]
        PG --> RAG["Grounded Cited RAG AI Tutor\n(Inline PDF Quotes)"]
        PG --> AIDS["Study Aids Hub\n(Quizzes, Summaries, 3D Cards)"]
        PG --> GRAPH["3D Knowledge Constellation\n(WebGL Force Graph)"]
    end

    style INGESTION fill:#0b192e,stroke:#3b82f6,stroke-width:2px,color:#fff
    style VAULT fill:#0b192e,stroke:#10b981,stroke-width:2px,color:#fff
    style INTERACTION fill:#0b192e,stroke:#8b5cf6,stroke-width:2px,color:#fff
```

### Core Value Pillars

1. **Strictly Grounded RAG with Clickable Citations**: Multi-turn AI tutor answers user prompts strictly using retrieved chunks from verified institutional uploads. Every fact includes an interactive citation card linking to the exact source document.
2. **Autonomous Document Understanding**: Gemini 2.5 Flash inspects uploaded documents at write-time, automatically extracting subject mapping, academic year, semester, document type, and thematic tags without manual form-filling.
3. **Algorithmic Freshness Decay ($\lambda$-Decay)**: Incorporates time-decay mathematics ($S(t) = S_0 \cdot e^{-\lambda t}$) that continuously de-weights legacy notes and displays visual `⚠ Outdated` badges on syllabi older than 3 years.
4. **Interactive 3D WebGL Learning**: Immersive Three.js particle galaxies on the landing page and interactive force-directed 3D constellation graphs representing subject-resource interconnections.
5. **Faculty access** is assigned by campus administrators. Students can browse, upload, and study without review privileges.

---

## 4. Complete Feature Directory (F-01 to F-16 + ERP Suite)

Athenaeum implements 16 core platform specifications alongside a full campus operations ERP suite:

| Feature Code | Module Name | Description & Architectural Highlights | Primary Interface |
| :---: | :--- | :--- | :--- |
| **F-01** | **Campus access** | Supabase Auth and row policies enforce student, faculty and administrator permissions. | Navigation and API |
| **F-02** | **Self-Organizing Ingestion** | Drag-and-drop upload studio where Gemini 2.5 Flash analyzes files, extracts metadata, predicts subjects, and generates topic tags. | `/upload` |
| **F-03** | **Multi-Format Processing** | Native processing and sanity validation for PDF, DOCX, PPTX, PNG, and JPG up to 4 MiB on Vercel or 25 MiB self-hosted with client-side and server-side verification. | `/upload` |
| **F-04** | **Hybrid Semantic Retrieval** | Combines full-text keyword indexing with **768-dimensional pgvector cosine distance** (`match_resource_chunks`), enabling concept-level search. | `/browse` |
| **F-05** | **Grounded Cited RAG Tutoring** | Multi-turn conversational AI tutor that synthesizes responses strictly from retrieved lecture chunks, accompanied by clickable source citation cards. | `/chat` |
| **F-06** | **Quality-Weighted Reputation** | Dynamic scoring combining net community votes with a **faculty verification multiplier** to rank top academic resources. | `/resources/[id]` |
| **F-07** | **Academic Freshness Decay** | Mathematical exponential decay engine flagging resources older than 3 years or superseded editions with a `⚠ Outdated` warning badge. | `/browse` |
| **F-08** | **Adaptive AI Summaries** | On-demand structured breakdown for every resource delivering: **TL;DR Overview**, **Key Mathematical Formulas/Theorems**, and **High-Yield Exam Tips**. | `/resources/[id]` |
| **F-09** | **Knowledge Extraction Quizzes** | Automated generation of 5-question multiple-choice quizzes with live option selection, real-time score feedback, and explanatory rationales. | `/resources/[id]` |
| **F-10** | **Spatial 3D Flashcards** | Interactive 3D flip cards with CSS perspective transforms, tracking retention mastery via spaced repetition self-rating (**Easy**, **Medium**, **Hard**). | `/resources/[id]` |
| **F-11** | **Peer Quality Feedback Loop** | Real-time community upvote/downvote system preventing duplicate votes and recalculating net utility scores instantly. | `/resources/[id]` |
| **F-12** | **3D Knowledge Constellation** | Real-time WebGL force-directed graph built with **Three.js / React Three Fiber**, mapping relational clusters between university subjects and peer notes. | `/browse` |
| **F-13** | **Voice-Driven Query Interface** | Hands-free audio querying integrated via the browser's native **Web Speech API**, streaming transcripts directly into the AI tutor prompt. | `/chat` |
| **F-14** | **Faculty Moderation Gateway** | Administrative queue where professors review student uploads, inspect AI confidence scores, and execute **Approve** or **Reject** actions. | `/moderation` |
| **F-15** | **Coverage Analytics Radar** | Executive dashboard displaying curriculum completeness percentages, coverage gaps, resource distribution charts, and subject creation modals. | `/analytics` |
| **F-16** | **Syllabus Version Tracking** | Version control system allowing uploaders to mark newly submitted resources as **superseding an older edition**, automatically decaying predecessor scores. | `/upload` |

### Integrated Campus Operations & ERP Suite

| ERP Module | Technical Capability | Route |
| :--- | :--- | :--- |
| **Smart Attendance System** | Lecture slot-based attendance marking by faculty (`present`, `absent`, `late`, `excused`) with real-time student percentage analytics. | `/attendance` |
| **Placement & Career Drives** | Comprehensive placement portal tracking campus recruitment drives, eligibility criteria (CGPA, branches), CTC packages, and student application pipelines. | `/placement` |
| **Interactive Timetable** | Departmental slot schedule mapping subjects, timings, lecture halls, and designated professors across semesters. | `/erp` |
| **Course results** | Published marks, grades and credits by semester. The GPA planner uses guest examples only. | `/erp` |
| **Institutional Notices** | College-wide urgent circular broadcasting categorized by exams, placements, events, and academic notices. | `/erp` |
| **[Digital library](athenaeum-app/docs/digital-library.md)** | Search course textbooks, read online, reserve physical copies and renew loans. Staff can issue and return copies. | `/erp#library` |

Signed-in campus views use Supabase records. Guests can explore sample data. The [private document service](athenaeum-app/docs/campus-documents.md) delivers imported exam tickets and fee statements through Campus Hub. A statement is a snapshot. Live payments and automatic university synchronization remain unconnected. Library circulation requires registered physical inventory. Applications are campus records pending review. There is no external recruiter submission or automatic grade eligibility decision.

Faculty rosters match a subject’s department and semester to the student profile. This assumes a shared cohort. It does not establish official enrollment. Late marks count as attended and excused sessions are excluded. Roll calls use the Asia/Kolkata calendar and reject repeat submissions for a saved slot.

---

## 5. System Architecture & Technical Flow Diagrams

### 5.1 High-Level Tiered System Architecture

```mermaid
flowchart TB
    subgraph CLIENT["Client Tier (Next.js 16 + React 19)"]
        UI["Quantum Liquid Glass UI\nTailwind CSS v4 + Framer Motion"]
        THREE["3D WebGL Engines\nThree.js Galaxy & Constellation Graph"]
        VOICE["Web Speech API\nReal-Time Speech-to-Text"]
        NAV["TopNavbar & NavigationDock\nF-01 Account navigation"]
    end

    subgraph API["Serverless API Tier (Next.js App Router)"]
        AUTH_SYNC["/api/auth/sync-profile\nProfile Provisioning & RLS Sync"]
        INGEST["/api/resources/upload\nMulti-Format Sanitization (4 MiB hosted, 25 MiB self-hosted)"]
        PROC["/api/resources/[id]/process\nAsync AI Pipeline Orchestrator"]
        SEARCH["/api/search/semantic\nCosine Vector Retrieval"]
        CHAT["/api/chat\nMulti-Turn Grounded RAG"]
        MOD["/api/resources/[id]/approve\nFaculty decisions and archiving"]
        AIDS["/api/resources/[id]/generate-aid\nSummary, Quiz & 3D Flashcards"]
        ERP["/api/erp & /api/attendance\nPlacement & Attendance Services"]
    end

    subgraph AI_TIER["AI & Intelligence Tier (Google Gemini)"]
        GEMINI_FLASH["Gemini 2.5 Flash\nDocument Tagging, RAG Answer & Quiz Gen"]
        GEMINI_EMBED["gemini-embedding-001\n768-Dimensional Vector Embeddings"]
        PROMPTS["Structured System Prompts\nStrict Academic Grounding & JSON Schemas"]
    end

    subgraph DB["Persistence & Vector Tier (Supabase)"]
        POSTGRES[("PostgreSQL Database\nRow-Level Security Enabled")]
        PGVECTOR[("pgvector(768) HNSW Index\nCosine Distance Match")]
        STORAGE[("Supabase Storage\nPublic 'resources' File Bucket")]
    end

    UI --> INGEST & SEARCH & CHAT & MOD & AIDS & ERP
    THREE -.-> UI
    VOICE -.-> CHAT

    INGEST --> STORAGE
    INGEST --> PROC
    PROC --> GEMINI_FLASH & GEMINI_EMBED
    PROC --> PGVECTOR

    SEARCH --> GEMINI_EMBED
    SEARCH --> PGVECTOR

    CHAT --> GEMINI_EMBED
    CHAT --> PGVECTOR
    CHAT --> GEMINI_FLASH

    AIDS --> GEMINI_FLASH
    POSTGRES --- PGVECTOR
```

---

### 5.2 Self-Organizing Document Ingestion Pipeline

When a student or professor uploads a document, Athenaeum executes an autonomous sanitization, AI classification, text chunking, and vector embedding sequence:

```mermaid
sequenceDiagram
    autonumber
    actor User as Student / Faculty
    participant UI as Upload Studio (/upload)
    participant Storage as Supabase Storage
    participant API as Process API (/api/resources/[id]/process)
    participant Gemini as Google Gemini 2.5 Flash
    participant Embed as gemini-embedding-001
    participant DB as Postgres + pgvector

    User->>UI: Drops file (PDF/DOCX/PPTX, within the host limit)
    UI->>Storage: Uploads raw file to 'resources' bucket
    Storage-->>UI: Returns storage path & public URL
    UI->>DB: Inserts resource record (status: 'processing')
    UI->>API: Triggers async processing pipeline
    
    API->>Storage: Streams raw file content
    API->>Gemini: Sends document text for semantic inspection
    Note over Gemini: Auto-classifies subject, tags,<br/>academic year & estimates validity
    Gemini-->>API: Returns structured metadata JSON
    
    API->>API: Chunks text into 1,000-character segments (200-char overlap)
    API->>Embed: Batches chunks to generate 768-dim vectors
    Embed-->>API: Returns vector embeddings
    
    API->>DB: Bulk inserts into `resource_chunks` with pgvector
    API->>DB: Updates resource metadata & status:
    alt Academic content with confidence at least 0.6
        API->>DB: Set status = 'ready' (Auto-Published)
    else Low confidence or non-academic content
        API->>DB: Set status = 'needs_review' (Routes to Moderation Queue)
    end
    API-->>UI: Ingestion completed successfully
```

---

### 5.3 Semantic Cosine Retrieval & Grounded RAG Tutoring Flow

Athenaeum strictly eliminates hallucination by enforcing a retrieval-before-generation invariant:

```mermaid
sequenceDiagram
    autonumber
    actor Student as Student
    participant Voice as Web Speech API (Mic)
    participant ChatUI as AI Tutor Interface (/chat)
    participant ChatAPI as Chat API (/api/chat)
    participant Embed as gemini-embedding-001
    participant VectorDB as Supabase pgvector(768)
    participant Gemini as Google Gemini 2.5 Flash

    Student->>Voice: Speaks prompt hands-free (or types text)
    Voice-->>ChatUI: Streams real-time speech transcript
    ChatUI->>ChatAPI: Submits query + subject filter + chat history
    
    ChatAPI->>Embed: Embeds user query into 768-dim vector
    Embed-->>ChatAPI: Returns query vector [v1, v2, ..., v768]
    
    ChatAPI->>VectorDB: Calls `match_resource_chunks(query_embedding, threshold, count)`
    Note over VectorDB: Executes Cosine Similarity Search<br/>1 - (chunk_embedding <=> query_embedding)
    VectorDB-->>ChatAPI: Returns top 5 relevant document chunks + citations
    
    ChatAPI->>Gemini: Prompts Gemini with Grounded System Instruction + Retrieved Chunks
    Note over Gemini: Synthesizes answer STRICTLY using<br/>provided chunks with inline citations
    Gemini-->>ChatAPI: Streams generated answer with citation IDs
    ChatAPI-->>ChatUI: Renders response + Clickable Citation Badges
    Student->>ChatUI: Clicks Citation Badge -> Jumps directly to verified lecture slide
```

---

### 5.4 Faculty Moderation & Institutional Governance Pipeline

To safeguard institutional credibility, peer uploads undergo a verification loop:

```mermaid
flowchart TD
    SUBMISSION["Student submits Study Material / Notes"] --> INGEST["Automated AI Classification & Vectorization"]
    INGEST -->|Needs review| STATUS_PENDING["Awaiting faculty review"]
    INGEST -->|Confident academic classification| APPROVED
    
    STATUS_PENDING --> QUEUE["Faculty Moderation Dashboard (/moderation)"]
    QUEUE --> REVIEW{"Professor Reviews Resource\n(AI Confidence, Tags, Content)"}
    
    REVIEW -->|"Approve"| APPROVED["Status: 'ready'\nPublished to Public Knowledge Vault"]
    APPROVED --> COVERAGE["Visible in Vault and analytics"]
    
    REVIEW -->|"Reject"| REJECTED["Status flagged"]
    REJECTED --> HIDDEN["Excluded from public results"]

    style SUBMISSION fill:#1e293b,stroke:#64748b,color:#fff
    style QUEUE fill:#0f172a,stroke:#3b82f6,color:#fff
    style APPROVED fill:#064e3b,stroke:#10b981,color:#fff
    style REJECTED fill:#7f1d1d,stroke:#ef4444,color:#fff
```

---

## 6. User Roles & Dual-Perspective Architecture

Apply `0005_faculty_access.sql` after the core schema and grants. New accounts start as students. An administrator can set `app_metadata.campus_role` to `faculty` or `admin` through the Supabase Admin API. Remove the field to restore student access. Sign in again to refresh the displayed controls. User-editable metadata cannot grant access.

```
┌──────────────────────────────────────────┬──────────────────────────────────────────┐
│           STUDENT PERSPECTIVE            │       FACULTY / ADMIN PERSPECTIVE        │
├──────────────────────────────────────────┼──────────────────────────────────────────┤
│ • Upload lecture notes, PYQs, and labs   │ • Complete dual-access to student tools  │
│ • Semantic concept search in Vault       │ • Review pending uploads in Moderation   │
│ • Ask Athenaeum (Cited RAG Q&A)          │ • Review, reject, or archive resources   │
│ • Voice-driven audio questioning (Mic)   │ • Inspect AI classification confidence   │
│ • Generate summaries, quizzes, cards     │ • Audit Institutional Coverage Radar     │
│ • Community upvoting / downvoting        │ • Identify and resolve syllabus gaps     │
│ • Explore 3D Knowledge Constellation     │ • Create new accredited subjects         │
│ • Track attendance, grades & placements  │ • Record attendance by course and slot   │
└──────────────────────────────────────────┴──────────────────────────────────────────┘
```

> Use separate browser profiles to demonstrate the student and faculty journeys. The faculty account can open Moderation from the navigation menu.

---

## 7. Technical Stack & Engineering Specifications

| Layer | Technology | Architectural Rationale |
| :--- | :--- | :--- |
| **Web Framework** | **Next.js 16 (App Router)** | Serverless Route Handlers, React Server Components (RSC), Turbopack compilation. |
| **Frontend Library** | **React 19** | Modern state management, concurrent rendering, dynamic transitions. |
| **Language** | **TypeScript 5 (Strict)** | End-to-end type safety across database schemas, API payloads, and UI props (`tsc --noEmit` clean). |
| **Styling & Theme** | **Tailwind CSS v4** | Bespoke **Quantum Liquid Glass Design System**, dynamic backdrop filters, kinetic mesh physics. |
| **3D WebGL Graphics** | **Three.js + React Three Fiber** | Interactive 3D particle galaxy and force-directed WebGL knowledge graph. |
| **Animation Engine** | **Framer Motion** | Micro-interactions, spring animations, and smooth perspective flips. |
| **Database & Auth** | **Supabase (PostgreSQL 15)** | Scalable relational storage, built-in Auth, Row-Level Security, and Storage Buckets. |
| **Vector Engine** | **pgvector (HNSW Indexing)** | High-dimensional vector space supporting 768-dim cosine distance similarity queries. |
| **LLM Inference** | **Google Gemini 2.5 Flash** | Sub-second generative inference, document comprehension, quiz and summary generation. |
| **Vector Embeddings** | **gemini-embedding-001** | High-fidelity 768-dimensional semantic embeddings for academic literature. |
| **Voice Querying** | **Web Speech API** | Client-side native real-time voice-to-text transcription without external audio latency. |

---

## 8. Database Schema & Vector Data Model

Athenaeum runs on a relational PostgreSQL database with `pgvector` enabled:

```
┌──────────────────┐       1:N       ┌──────────────────┐       1:N       ┌──────────────────┐
│     subjects     ├────────────────►│    resources     ├────────────────►│ resource_chunks  │
│──────────────────│                 │──────────────────│                 │──────────────────│
│ id (UUID, PK)    │                 │ id (UUID, PK)    │                 │ id (UUID, PK)    │
│ name (TEXT)      │                 │ subject_id (FK)  │                 │ resource_id (FK) │
│ code (TEXT)      │                 │ title (TEXT)     │                 │ content (TEXT)   │
│ department (TEXT)│                 │ file_url (TEXT)  │                 │ chunk_index (INT)│
│ semester (INT)   │                 │ status (TEXT)    │                 │ embedding        │
│ target_resources │                 │ freshness_score  │                 │   vector(768)    │
└──────────────────┘                 │ is_superseded    │                 └──────────────────┘
                                     │ uploader_id (FK) │
                                     └────────┬─────────┘
                                              │ 1:N
                                              ▼
                                     ┌──────────────────┐
                                     │    study_aids    │
                                     │──────────────────│
                                     │ id (UUID, PK)    │
                                     │ resource_id (FK) │
                                     │ aid_type (TEXT)  │
                                     │ payload (JSONB)  │
                                     └──────────────────┘
```

### Vector Similarity Function (`pgvector`)

```sql
create or replace function match_resource_chunks(
  query_embedding vector(768),
  match_threshold float,
  match_count int,
  filter_subject_id uuid default null
)
returns table (
  id uuid,
  resource_id uuid,
  content text,
  similarity float
)
language sql stable
as $$
  select
    rc.id,
    rc.resource_id,
    rc.content,
    1 - (rc.embedding <=> query_embedding) as similarity
  from resource_chunks rc
  join resources r on r.id = rc.resource_id
  where (filter_subject_id is null or r.subject_id = filter_subject_id)
    and r.status = 'ready'
    and 1 - (rc.embedding <=> query_embedding) > match_threshold
  order by rc.embedding <=> query_embedding
  limit match_count;
$$;
```

---

## 9. Quick Start & Local Deployment Guide

For a production candidate, follow the [release testing guide](athenaeum-app/docs/release-testing.md). It covers a clean install, browser and API checks, recovery testing and optional live Gemini verification.

### Prerequisites
- **Node.js**: 22.x installed
- **Supabase Account**: A PostgreSQL instance with the `vector` extension activated
- **Google Gemini API Key**: Acquired via [Google AI Studio](https://ai.google.dev/)

### 1. Clone the Repository
```bash
git clone https://github.com/genuine-tech/Athenaeum.git
cd Athenaeum/athenaeum-app
```

### 2. Configure Environment Variables
Create a `.env.local` file inside `athenaeum-app/`:

```env
# Supabase Configuration
NEXT_PUBLIC_SUPABASE_URL="https://your-project.supabase.co"
NEXT_PUBLIC_SUPABASE_ANON_KEY="your-supabase-anon-key"
SUPABASE_SERVICE_ROLE_KEY="your-supabase-service-role-key"

# Google Gemini Intelligence Engine
GEMINI_API_KEY="AIzaSyYourGeminiApiKey"
```

Create the key in [Google AI Studio](https://aistudio.google.com/app/apikey) and replace `GEMINI_API_KEY` in the ignored `athenaeum-app/.env.local`. Keep the key server-side and restart the app after changing it. Run `npm run check:gemini` from `athenaeum-app` to check access to the upload classification and embedding models without printing the key.

#### Account setup and recovery

The app sends signup confirmations to `/profile` and password resets to `/auth/reset` on the origin used to start the request. Include both URLs for each approved origin in Supabase Auth redirect settings. For the local production checks these are `http://127.0.0.1:3002/profile` and `http://127.0.0.1:3002/auth/reset`. Verify the actual hosted origin and inbox delivery before release.

Start from **Forgot password?** on the sign-in page. Open the latest email link in the same browser profile on the same device. A new tab works. The recovery session stays in memory, so a refresh during password entry requires a new link. Public signup creates a student. Campus roles come from administrator-managed account metadata.

To test the account screens without sending mail, run the app on port 3002, install Python Playwright and Chromium, then run these checks from `athenaeum-app`. Set `APP_URL` to change the local origin. The scripts use simulated Supabase responses.

```bash
python -B scripts/verify_recovery.py
python -B scripts/verify_accounts.py
```

### 3. Install Dependencies
```bash
npm install
```

### 4. Execute Database Migrations
Run the SQL migration scripts located in `supabase/migrations/` inside your Supabase SQL Editor:
1. `supabase/migrations/0001_init.sql` (Core schemas, pgvector extension, RLS, functions)
2. `supabase/migrations/0002_erp_features.sql` (Attendance, Placements, Timetable, Grades, Notices)
3. `supabase/migrations/0003_data_api_grants.sql` (Explicit Data API permissions for server and browser queries)
4. `supabase/migrations/0004_vault_semantic_search.sql` (Filtered vector ranking for the Vault)
5. `supabase/migrations/0005_faculty_access.sql` (Administrator-assigned roles and student signup defaults)
6. `supabase/migrations/0006_library_circulation.sql` (Library circulation)
7. `supabase/migrations/0007_library_inventory.sql` (Library inventory)
8. `supabase/migrations/0008_vault_publication.sql` (Atomic upload and approval indexing)
9. `supabase/migrations/0009_academic_records.sql` (Staff edits, revision checks and timetable conflicts)
10. `supabase/migrations/0010_placement_receipts.sql` (Placement application receipts and safe retries)

Apply 0010 before deploying the placement API. A student can review a drive before applying. If submission times out, check **My applications** first. Retrying the same drive returns the saved application without resetting its status. The receipt identifies a campus application. Eligibility review and external recruiter submissions remain separate.

#### Student services verification

Run these checks from `athenaeum-app` with a production build listening at `http://127.0.0.1:3002`.

- `python -B scripts/verify_services.py` uses simulated browser responses for application review, receipt persistence and PDF downloads. It requires the Chromium setup above.
- `node --env-file=.env.local scripts/verify-student-services.mjs --live` writes to the configured Supabase project. Use an authorized test project matching the running server. Install Python ReportLab and complete the [private document setup](athenaeum-app/docs/campus-documents.md) first. The check creates two confirmed temporary accounts, uploads two marked PDFs, tests expiry and access, and tries a nonexistent drive. Confirm the cleanup count at exit. An interrupted process can leave temporary records behind.

Apply 0009 before opening the faculty register. Faculty and administrators can manage results, weekly classes and campus notices in the corresponding campus sections. In **Attendance → Faculty roll call**, use **Correct attendance** to change an existing mark by course and date. Use the original roll call form for new classes.

The current access model gives staff campus-wide editing rights. Course rosters use the department and semester in the student profile. They are not an official enrollment feed. Results accept internal marks out of 30 and end-term marks out of 70. Grades are entered by staff. Notices are visible to signed-in campus accounts. Class times cannot overlap for the same cohort, instructor name or room. Edits through the register check the revision that was opened. Direct SQL edits bypass these checks.

Run `npm test` for database and validation checks. Run `python -B scripts/verify_records.py` with the local production app and the browser setup above to exercise the student and faculty screens with simulated data.

Apply migration 0008 before deploying the upload and moderation routes. It installs a service-only publication function. Existing ready resources are unchanged. To check the migration sequence locally, run `npm test` from `athenaeum-app`.

The upload receipt confirms storage. Search visibility starts when classification and all embeddings are saved together. A failed processing job goes to manual review. Approving a queued file runs classification and indexing again, which uses Gemini quota. If approval returns 503, refresh the queue and check storage access and Gemini availability before retrying. A 409 means the review state changed. Avoid setting `status` to `ready` by hand, as that bypasses indexing.

A similarity above 0.90 on the first passage marks a possible duplicate. The earlier edition explicitly selected for a revision is excluded from duplicate matching. Both editions remain searchable until archived.

### 5. Optional Academic Demo Data

The migrations create five subjects. To add six labeled PDF resources per subject, run the commands below from `athenaeum-app`. Check that `.env.local` targets your intended demo project. The importer needs `NEXT_PUBLIC_SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`. Publishing new embeddings also requires `GEMINI_API_KEY`. Keep both secret keys on the server.

```bash
python -m pip install reportlab==5.1.2
npm run demo:academic
npm run demo:academic -- --apply
npm run demo:academic -- --verify
```

The first npm command previews changes. Only `--apply` publishes files and records. It can incur Gemini usage. Stable IDs allow interrupted imports to resume. Investigate conflicts before retrying, as manual changes to demo records may prevent verification.

After starting the app, run `node scripts/demo/verify-vault.mjs http://localhost:3000` against the demo project. This checks the public catalogue, Analytics counts and three semantic searches. It expects the demo lessons to rank first, so additional uploads can change the results. See the [release checklist](PROJECT_STATUS.md) for verification scope.

### 6. Launch the Local Development Server
```bash
npm run dev
```
Open [http://localhost:3000](http://localhost:3000) in your browser.

---

## 10. Step-by-Step Live Demonstration Roadmap

Follow this 5-minute presentation script when demonstrating Athenaeum to evaluators or stakeholders:

```
┌────────────────────────────────────────────────────────────────────────────────────────┐
│                        ATHENAEUM 5-MINUTE LIVE EVALUATION ROADMAP                      │
├───────┬──────────────────────┬─────────────────────────┬───────────────────────────────┤
│ STEP  │ ROUTE                │ HIGHLIGHT FEATURE       │ KEY TALKING POINT             │
├───────┼──────────────────────┼─────────────────────────┼───────────────────────────────┤
│ 1     │ `/`                  │ 3D Knowledge Galaxy     │ Real-time WebGL particle      │
│       │ (Landing)            │ Quantum Liquid Glass    │ nebula visualizing subjects.  │
├───────┼──────────────────────┼─────────────────────────┼───────────────────────────────┤
│ 2     │ `/browse`            │ 3D Constellation Graph  │ Concept search & 768-dim      │
│       │ (Knowledge Vault)    │ Freshness Decay Warning │ vector similarity. Spot the   │
│       │                      │                         │ ⚠ Outdated badge on 2019 OS.  │
├───────┼──────────────────────┼─────────────────────────┼───────────────────────────────┤
│ 3     │ `/chat`              │ Grounded Cited RAG      │ Multi-turn AI Q&A with        │
│       │ (AI Tutor)           │ Web Speech Voice Query  │ clickable inline citations.   │
├───────┼──────────────────────┼─────────────────────────┼───────────────────────────────┤
│ 4     │ `/resources/[id]`    │ Study Aids Hub          │ AI TL;DR, 5-question MCQ      │
│       │ (Resource Details)   │ Quizzes & 3D Cards      │ quiz with score, 3D flip card.│
├───────┼──────────────────────┼─────────────────────────┼───────────────────────────────┤
│ 5     │ `/moderation` &      │ Dual-Perspective Switch │ 1-Click Faculty Mode: approve │
│       │ `/analytics`         │ Coverage Radar & ERP    │ uploads, audit curriculum     │
│       │                      │                         │ completeness & track drives.  │
└───────┴──────────────────────┴─────────────────────────┴───────────────────────────────┘
```

---

## 11. Competitive Matrix: Why Athenaeum Wins

| Evaluation Metric | Generic AI (ChatGPT / Claude) | Cloud Drives (Google Drive / Dropbox) | Traditional LMS (Canvas / Blackboard) | 🏛️ ATHENAEUM |
| :--- | :---: | :---: | :---: | :---: |
| **College Syllabus Grounding** | ❌ Generic internet training | ❌ No AI synthesis layer | ❌ Static file upload | ✅ **Strictly grounded in college lecture slides** |
| **Source Citations** | ⚠️ Often hallucinated | ❌ None | ❌ None | ✅ **Clickable in-line cards to exact slides** |
| **Deep Semantic Search** | ❌ File-blind | ❌ Filename search only | ❌ Inflexible keyword search | ✅ **768-dim pgvector cosine distance** |
| **Curriculum Freshness Guard** | ❌ Stale knowledge cutoff | ❌ Files stored indefinitely | ❌ Manual course archiving | ✅ **Automated decay engine (< 0.5 alert badge)** |
| **Automated Study Aids** | ⚠️ Generic flashcards | ❌ None | ❌ None | ✅ **Auto TL;DR, 5-question MCQs & 3D Flip Cards** |
| **Spatial 3D Visualizations** | ❌ None | ❌ None | ❌ None | ✅ **WebGL 3D Galaxy & Force Graph** |
| **Voice-Driven Querying** | ⚠️ Requires dedicated app | ❌ None | ❌ None | ✅ **Native browser Web Speech streaming** |
| **Faculty Curriculum Radar** | ❌ None | ❌ None | ⚠️ Basic gradebook only | ✅ **Real-time gap detection & subject completeness** |
| **Integrated ERP Operations** | ❌ None | ❌ None | ⚠️ Clunky & fragmented | ✅ **Integrated attendance, placements & timetable** |

---

## 12. Security, RLS & Institutional Governance

Athenaeum adheres to enterprise institutional governance standards:
- **Supabase Row-Level Security (RLS)**: Enforces strict data access rules at the PostgreSQL layer. Students can view approved resources; faculty can inspect quarantined submissions.
- **Review queue** covers low-confidence or non-academic classifications, processing errors and pending submissions. Only staff can approve or reject them.
- **Input Validation & Sanitization**: Comprehensive client and server-side validation rejecting files over the deployment limit or unauthorized MIME types.
- **Quality-Weighted Reputation**: Sybil-resistant voting mechanisms prevent double-voting and weight faculty endorsements with a 1.5x score multiplier.

---

## 13. Project File Structure

```
Athenaeum/
├── GLASS_DESIGN_SYSTEM.md         # Comprehensive styling specifications
├── JUDGES_PRESENTATION_DOSSIER.md # Live hackathon demo script & pitch guide
├── MASTER_BUILD_SPEC (1).md       # Architectural blueprints & feature contracts
├── README.md                      # Project master documentation (You are here)
└── athenaeum-app/                 # Next.js 16 Full-Stack Web Application
    ├── app/
    │   ├── (app)/                 # Authenticated application shell
    │   │   ├── analytics/         # F-15 Institutional Coverage Radar
    │   │   ├── attendance/        # Smart student attendance tracking
    │   │   ├── browse/            # F-04 Knowledge Vault & F-12 3D Constellation
    │   │   ├── chat/              # F-05 Grounded RAG Tutor & F-13 Voice Interface
    │   │   ├── erp/               # Timetables, grades, and campus notices
    │   │   ├── moderation/        # F-14 Faculty Moderation Quarantine Queue
    │   │   ├── placement/         # Recruitment drives & application pipeline
    │   │   ├── profile/           # User profile & academic preferences
    │   │   ├── resources/[id]/    # F-08/09/10 Study Aids Hub & F-06 Voting
    │   │   └── upload/            # F-02 Ingestion Studio & F-16 Version Superseding
    │   ├── (public)/              # Public landing page & 3D Galaxy
    │   ├── api/                   # Serverless API routes
    │   │   ├── analytics/         # Coverage metrics & gap detection
    │   │   ├── attendance/        # Attendance slot marking
    │   │   ├── auth/              # Signed-in profile name updates
    │   │   ├── chat/              # Gemini RAG answer synthesis
    │   │   ├── erp/               # Timetables, drives, grades endpoints
    │   │   ├── placement/         # Job applications & drive management
    │   │   ├── resources/         # Upload, async processing, approvals
    │   │   ├── search/            # 768-dim vector cosine similarity search
    │   │   └── subjects/          # Subject CRUD & syllabus management
    │   ├── globals.css            # Quantum Liquid Glassmorphism design tokens
    │   └── layout.tsx             # Root layout & font configurations
    ├── components/                # Reusable UI component library
    │   ├── 3d/                    # Three.js Galaxy & WebGL Constellation Graph
    │   ├── chat/                  # RAG chat interface & voice input buttons
    │   ├── erp/                   # Attendance, placement & timetable components
    │   ├── moderation/            # Faculty review queues & approval cards
    │   ├── resources/             # Resource cards, search bars, study aids
    │   └── ui/                    # Glassmorphic buttons, modals, dropdowns
    ├── lib/                       # Utilities, Supabase SSR client, Gemini SDK
    ├── public/                    # Static assets, icons, and logos
    ├── scripts/                   # Database seeding scripts (`seed_academic_data.js`)
    ├── supabase/                  # Database migration schemas (`0001_init.sql`, etc.)
    ├── package.json               # Dependencies & build scripts
    └── tsconfig.json              # Strict TypeScript compiler options
```

---

## 14. License & Credits

- **License**: Released under the [MIT License](LICENSE).
- **Engineering Team**: Built for the **AETHRA VERSE Hackathon** by Team Athenaeum.
- **Mission**: *Transforming college academic clutter into an authoritative, self-organizing, question-answering institutional intelligence operating system.*

---

<div align="center">
  <sub>🏛️ Engineered with precision for the future of higher education.</sub>
</div>
