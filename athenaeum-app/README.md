# 🏛️ ATHENAEUM
### Centralized Academic Resource Management & Institutional Intelligence System

[![Next.js](https://img.shields.io/badge/Next.js-15.0-black?style=flat&logo=next.js)](https://nextjs.org/)
[![Supabase](https://img.shields.io/badge/Supabase-pgvector_768-emerald?style=flat&logo=supabase)](https://supabase.com/)
[![Gemini](https://img.shields.io/badge/Google_Gemini-2.5_Flash-orange?style=flat&logo=google)](https://ai.google.dev/)
[![Three.js](https://img.shields.io/badge/Three.js-WebGL_3D-blue?style=flat&logo=threedotjs)](https://threejs.org/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind-CSS_v4-38bdf8?style=flat&logo=tailwindcss)](https://tailwindcss.com/)

> **Athenaeum** is an enterprise-grade academic repository and AI-grounded tutoring platform engineered for universities and colleges. It transforms fragmented, scattered study materials (notes, PYQs, syllabi, PPTs) into a structured, searchable, and verified knowledge graph backed by **768-dimensional vector cosine similarity** and **Google Gemini 2.5 Flash**.

---

## 🌟 Key Architecture & Highlights

1. **Dual-Perspective Access (F-01)**: Instant perspective switching between **Student** (upload, search, AI tutor, study aids, voting) and **Faculty / Administrator** (verification queue, moderation, syllabus tracking, institutional coverage analytics).
2. **Interactive 3D Visualizations (F-11 & F-12)**:
   - **Knowledge Galaxy**: A real-time WebGL particle nebula representing subject knowledge clusters on the hero page.
   - **Resource Constellation Graph**: A 3D force-directed interactive node graph mapping connections between subjects and verified learning resources on the Vault page.
3. **Hybrid Semantic Retrieval (F-04)**: Cosine distance search using `pgvector(768)` embeddings alongside traditional full-text metadata filtering.
4. **Grounded Cited AI Tutor (F-05)**: Multi-turn RAG chat that strictly bases responses on verified institutional notes, delivering clickable source quotes and citations.
5. **Multimodal Voice-Driven Querying (F-13)**: Hands-free voice querying integrated with the Web Speech API.
6. **Academic Freshness Decay Engine (F-07)**: Automated exponential freshness scoring with decay alerts (< 0.5 score) on legacy syllabi.
7. **Automated Study Aids Hub (F-08, F-09, F-10)**: AI-generated summaries, 5-question interactive quizzes with live scoring, and 3D flip flashcards with spaced repetition self-rating.
8. **Institutional Governance & Coverage Radar (F-14, F-15, F-16)**: Faculty moderation quarantine, curriculum gap detection, syllabus creation, and version superseding.

---

## 🧭 Feature Matrix (F-01 to F-16)

| Code | Feature Pillar | Description | Primary Route |
| :---: | :--- | :--- | :--- |
| **F-01** | **Dual-Perspective Access** | Student vs Faculty role switching via top navbar and database RLS. | All Pages |
| **F-02** | **Self-Organizing Ingestion** | Drag-and-drop studio with Gemini automated classification & tagging. | `/upload` |
| **F-03** | **Multi-Format Processing** | Parsing & chunking for PDF, DOCX, PPTX, PNG, and JPG up to 25MB. | `/upload` |
| **F-04** | **Hybrid Semantic Retrieval** | Keyword + 768-dim pgvector cosine distance search. | `/browse` |
| **F-05** | **Grounded RAG Chat with Citations** | Cited Q&A strictly grounded in uploaded notes with clickable cards. | `/chat` |
| **F-06** | **Quality-Weighted Reputation** | Upvote/downvote ratio with institutional faculty verification multiplier. | `/resources/[id]` |
| **F-07** | **Academic Freshness Decay** | Lambda decay engine flagging outdated resources (< 0.5 score). | `/browse` |
| **F-08** | **Adaptive AI Summaries** | TL;DR, key formulas, and exam tips generated on demand. | `/resources/[id]` |
| **F-09** | **Knowledge Extraction Quizzes** | 5-question MCQs with scoring and detailed explanations. | `/resources/[id]` |
| **F-10** | **Spatial 3D Flashcards** | 3D card flip with spaced repetition rating (Easy / Medium / Hard). | `/resources/[id]` |
| **F-11** | **Peer Quality Feedback Loop** | Community voting and reputation feedback loop. | `/resources/[id]` |
| **F-12** | **3D Knowledge Constellation** | Interactive 3D force-directed node graph toggle. | `/browse` |
| **F-13** | **Voice-Driven Query Interface** | Web Speech API speech-to-text input with real-time transcription. | `/chat` |
| **F-14** | **Faculty Verification Gateway** | Moderation queue for approving, rejecting, and archiving uploads. | `/moderation` |
| **F-15** | **Coverage Analytics Radar** | Institutional coverage matrix, gap radar, and subject creation. | `/analytics` |
| **F-16** | **Syllabus Version Tracking** | Superseding older editions with linked version history. | `/upload` |

---

## 🛠️ Technology Stack

- **Framework**: [Next.js 15 (App Router)](https://nextjs.org/) with React 19 and Turbopack
- **Language**: TypeScript with strict type checking (`tsc --noEmit` verified)
- **Database & Storage**: [Supabase](https://supabase.com/) PostgreSQL with `pgvector(768)` HNSW indexing and Storage Buckets
- **AI Engine**: [Google Gemini 2.5 Flash](https://ai.google.dev/) (Classification, RAG, Quizzes) + `gemini-embedding-001` (768-dim embeddings)
- **3D Graphics**: [Three.js](https://threejs.org/) and `@react-three/fiber` / `@react-three/drei`
- **Styling**: Tailwind CSS with custom **Quantum Liquid Glass Design System**
- **Motion**: [Framer Motion](https://www.framer.com/motion/)

---

## ⚡ Quick Start

### 1. Prerequisites
- Node.js v18+ or v20+
- Active Supabase Project with `vector` extension enabled
- Google Gemini API Key

### 2. Environment Configuration
Create a `.env.local` file in the root of `athenaeum-app`:

```env
NEXT_PUBLIC_SUPABASE_URL="https://your-project.supabase.co"
NEXT_PUBLIC_SUPABASE_ANON_KEY="your-anon-key"
SUPABASE_SERVICE_ROLE_KEY="your-service-role-key"
GEMINI_API_KEY="your-gemini-api-key"
```

### 3. Install Dependencies & Run Database Migration
```bash
cd athenaeum-app
npm install
```

Apply the SQL schema in `supabase/migrations/0001_init.sql` inside your Supabase SQL Editor.

### 4. Seed Academic Dummy Data
To populate 19 realistic resources across 5 subjects with live 768-dim embeddings and pre-cached study aids:

```bash
node --env-file=.env.local scripts/seed_academic_data.js
```

### 5. Launch Development Server
```bash
npm run dev
```
Open **`http://localhost:3000`** in your browser.

---

## 🎬 Live Demonstration Walkthrough

1. **Landing Hero (`/`)**:
   - Inspect the interactive **3D Knowledge Galaxy** particle nebula.
   - Use the header links to jump directly to Vault, AI Tutor, or Upload.
2. **Knowledge Vault (`/browse`)**:
   - Filter by subjects (Data Structures, DBMS, Computer Networks, Operating Systems, Machine Learning).
   - Filter by type (Notes, Question Papers, Syllabi, PPTs, Assignments).
   - Search conceptually (e.g., *"how do AVL trees rotate?"* or *"explain BCNF decomposition"*).
   - Toggle **3D Constellation View** to interact with the force-directed graph.
   - Spot the `⚠ Outdated` warning badge on the 2019 OS Syllabus demonstrating **F-07**.
3. **Resource Deep Dive (`/resources/[id]`)**:
   - Click on any resource card (e.g. *AVL Tree Guide* or *DBMS Normalization*).
   - Try the **Study Aids Hub**:
     - **AI Summary**: Review TL;DR, Key Formulas, and Exam Tips.
     - **Quiz Engine**: Answer the 5 interactive MCQs and view real-time score feedback.
     - **3D Flashcards**: Click to flip cards and rate memory retention.
   - Cast an upvote/downvote to see reputation scores update.
4. **AI Tutor (`/chat`)**:
   - Ask a question or click a starter prompt pill (*"What is deadlock in Operating Systems?"*).
   - Try the **Microphone Voice Button (F-13)** to dictate your question hands-free.
   - Observe the response: verifiable inline citations link directly to the source resource.
5. **Upload Studio (`/upload`)**:
   - Drop a PDF or document.
   - Select a subject and inspect the **F-16 Supersede / Update Older Version** dropdown.
6. **Dual-Perspective Role Switcher (`TopNavbar`)**:
   - Click the perspective dropdown in the top-right navbar to switch between **Student View** and **Faculty View**.
7. **Faculty Moderation Queue (`/moderation`)**:
   - Switch to Faculty View to see pending student uploads and review/approve them in real time.
8. **Institutional Coverage Radar (`/analytics`)**:
   - View syllabus completeness progress bars, coverage gap radar, and add new university subjects.

---

## 📄 License
MIT License. Engineered for Academic Excellence.
