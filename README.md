# CloudWise — Service-Model & Cost Advisor

## 1. Project Overview

- **Project name:** CloudWise
- **Student name:** `YOUR_FULL_NAME` *(replace before submitting)*
- **University roll number:** `YOUR_ROLL_NO` *(replace before submitting)*
- **Section:** `YOUR_SECTION` *(CSE 1 / CSE 2 / CSE 3 / CSE AIML / CSE DS)*
- **Problem chosen:** Problem 2 — CloudWise (A service-model and cost advisor)
- **Summary (≤ 15 words):** Recommends cloud models, compares ABES Cloud costs, and simulates 24-hour elastic scaling with PDF reports.

---

## 2. System Parameters

All system parameters and ABES Cloud rate card values live in one single config file:
**[`src/config/cloudwise.config.ts`](src/config/cloudwise.config.ts)**

### Simulation Parameters (Page 1 values)

| Parameter | Value |
|---|---|
| Target utilisation | `70%` per instance (`0.7`) |
| Minimum instances | `1`, at every hour |
| Scale-up delay | `1 hour` (new instance serves traffic only from the next hour) |
| Billing month | `30 days` (`720 hours`) |

**Scaling formula:**
`instances needed in an hour = ceiling(requests per second ÷ (instance capacity × 0.70))`, never below `1`.

### ABES Cloud Rate Card (Fictional)

| Option | Price | Capacity |
|---|---|---|
| IaaS VM Small (2 vCPU, 4 GB) | ₹4 / hour | 100 req/s |
| IaaS VM Medium (4 vCPU, 8 GB) | ₹8 / hour | 200 req/s |
| IaaS VM Large (8 vCPU, 16 GB) | ₹16 / hour | 400 req/s |
| Reserved IaaS (any size) | 40% off, charged for all 720 hrs/month | Same as on-demand |
| PaaS app instance | ₹6 / hour, scales 1 instance at a time | 150 req/s |
| SaaS subscription | ₹150 / user / month | Unlimited |
| On-premise server (= VM Large) | ₹2,40,000 over 36 mo + ₹3,000/mo upkeep | 400 req/s |
| Storage | ₹2 / GB-month | – |
| Data transfer out | ₹5 / GB | – |

---

## 3. Technical Architecture

![CloudWise Architecture Diagram](docs/architecture.svg)

*(An exportable PNG copy is also included in `docs/` if present for upload to the submission form.)*

| Layer | Platform | Service Model | Why Chosen |
|---|---|---|---|
| **Frontend (UI)** | **Vercel Hobby** (Next.js App Router + Tailwind + Recharts + jsPDF) | **PaaS** | Zero-config Git deployments, global CDN edge delivery, no servers or OS to patch, scale-to-zero billing protection. |
| **Backend (API)** | **Vercel Serverless Functions** (Next.js Route Handlers, Node.js) | **PaaS (FaaS/Serverless)** | Stateless request handling with no local disk dependence; automatically scales up on bursts and down to zero when idle (no 15-minute Render sleep delay). |
| **Database** | **Neon Free** (or **Supabase Postgres Free**) | **PaaS (DBaaS)** | Managed PostgreSQL with TLS, JSONB support for saving full workloads/estimates persistently across redeploys and restarts. |
| **Object Storage** | Not required | – | All PDFs are generated client-side with `jsPDF` on demand; no persistent binary file storage is needed. |
| **Source Code & CI/CD** | **GitHub** (public repository) | **SaaS** | Version control, commit history tracking, and automated webhook deploys to Vercel. |
| **Optional AI Parser** | **Hugging Face Inference API** (with local deterministic NLP fallback) | **SaaS** | Free, card-free API for turning plain-English workload descriptions into structured JSON inputs. |

**Stateless guarantee:** Nothing important lives in server memory or local disk. All saved scenarios and their shareable `/scenario/[id]` URLs live exclusively in PostgreSQL.

---

## 4. Proof of Zero Cost

Free-tier services used (all within hard free limits):

- **GitHub Free** — Public repository hosting and version history.
- **Vercel Hobby (Free)** — Personal/non-commercial hosting (~100 GB bandwidth, 100 GB-hrs functions, 100,000 invocations/month; pauses rather than bills).
- **Neon Free** (or **Supabase Free**) — Managed PostgreSQL (Neon: 1 GB storage, 100 compute-hours, no expiry; Supabase: 500 MB Postgres, 2 free projects).
- **Hugging Face Free Inference API** *(optional)* — Only used if `HF_API_TOKEN` is set; otherwise local rule-based parsing runs with zero external API calls.

> **Confirmation:** No credit or debit card was entered on any platform, and no paid or pay-as-you-go plan or trial was started.

---

## 5. Scaling to 800 Users

If all **800 students** open and use CloudWise simultaneously during evaluation:

1. **What stays healthy first:** Static UI assets (HTML, JS, CSS, charts) and client-side live recalculations/PDF exports are served from Vercel's global CDN edge and run in each student's browser — zero backend load.
2. **What fails first:**
   - **PostgreSQL connection pool / serverless cold starts:** If all 800 users click *Save* or open `/compare` at the exact same second, hundreds of concurrent Vercel function instances each open a `pg.Pool` connection. Neon Free / Supabase Free have strict concurrent-connection limits (typically ~60–100 direct connections), causing connection exhaustion or query queuing first.
   - **Second bottleneck:** Neon's idle compute wake-up (~1–2s cold start) or free-tier function concurrency bursts.
3. **How elasticity handles it:**
   - **Serverless compute:** Vercel automatically spins up parallel Node.js function instances to serve stateless `POST /api/estimate` requests concurrently without manual VM sizing.
   - **Connection pooling (PgBouncer):** Using Neon's pooled `-pooler` connection string (or Supabase Transaction Pooler) multiplexes thousands of short-lived serverless connections safely onto a small set of backend Postgres connections.
   - **Caching & pagination:** `/compare` limits queries to the latest 50 scenarios and `/scenario/[id]` can be cached at the CDN edge (`s-maxage`) since saved scenarios are immutable.
   - **Decoupled AI calls:** `POST /api/ai-parse` uses an 8-second timeout and automatically falls back to local deterministic parsing if the external LLM API is rate-limited.

---

## 6. Setup and API

### Run Locally

```bash
# 1. Install dependencies
npm install

# 2. Configure environment variables (copy template and fill in values)
cp .env.example .env.local

# 3. Run unit tests (verifies formulas, SLA breaches, mixed plan, break-even, rules)
npm test

# 4. Start development server
npm run dev
```

Open `http://localhost:3000`.

### Environment Variable Names (from `.env.example`)

- `DATABASE_URL` — PostgreSQL connection string (Neon Free or Supabase Postgres Free)
- `ROLL_NO` — Student university roll number returned by `GET /health`
- `STUDENT_NAME` — Student full name
- `STUDENT_SECTION` — Student section
- `HF_API_TOKEN` — *(Optional)* Free Hugging Face API token for plain-English AI workload parsing

*(No secrets are committed to this repository.)*

### API Endpoints

| Method | Path | Description |
|---|---|---|
| `GET` | `/health` | Mandatory health check returning `{ "roll_no": "...", "problem": 2, "commit": "..." }` |
| `GET` | `/api/health` | Alias of `/health` |
| `POST` | `/api/estimate` | Accepts a workload JSON body and returns full recommendation, cost breakdown (compute/storage/transfer), elasticity simulations (IaaS & PaaS), mixed plan sweep, and 60-month break-even analysis |
| `GET` | `/api/scenarios` | Lists saved scenarios from PostgreSQL (ordered newest first) |
| `POST` | `/api/scenarios` | Validates workload, computes full estimate, persists in PostgreSQL, returns `{ id, shareUrl, scenario }` (`201`) |
| `GET` | `/api/scenarios/{id}` | Retrieves a single saved scenario by ID (`404` if missing) |
| `DELETE` | `/api/scenarios/{id}` | Deletes a saved scenario by ID |
| `POST` | `/api/ai-parse` | *(Bonus)* Converts plain-English workload text into a valid `WorkloadInput` JSON object |

#### Sample `POST /api/estimate` Request

```bash
curl -X POST http://localhost:3000/api/estimate \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Campus Food Delivery",
    "users": 400,
    "trafficCurve": [25,18,12,10,12,20,35,55,85,110,160,320,460,410,210,120,145,240,390,520,480,310,165,65],
    "storageGb": 180,
    "dataOutGb": 620,
    "osControlNeeded": false,
    "dataMustStayOnCampus": false,
    "sharedConsortium": false,
    "preferredIaasSize": "auto"
  }'
```

### Features Implemented

**Must-Have:**
1. Workload form (users, 24-hour traffic curve + 6 preset templates, storage GB, data-out GB, OS control, campus residency, consortium toggle)
2. Transparent recommendation engine (IaaS / PaaS / SaaS + Public / Private / Hybrid / Community) with every rule listed on `/how-we-decide`
3. Monthly cost comparison (On-Demand IaaS, Reserved IaaS, PaaS, SaaS, On-Premise) with compute, storage, and transfer separated
4. 24-hour elasticity simulator (needed vs active after 1h delay vs fixed peak, over-provisioning waste %, monthly savings, every SLA breach hour flagged)
5. Saved scenarios persisted in cloud PostgreSQL with shareable `/scenario/{id}` URLs
6. Side-by-side comparison of any two saved scenarios (`/compare`)
7. Documented REST API (`POST /api/estimate` + CRUD endpoints)

**Bonus Features (all 4 built):**
1. **Break-even chart:** 60-month cumulative cost comparison showing exact crossover month where on-premise beats each cloud option
2. **Mixed plan optimizer:** Automatic sweep (`0..peak`) finding the cheapest Reserved base + On-Demand burst mix
3. **Export PDF report:** Client-side formatted A4 PDF download via `jsPDF` + `jspdf-autotable`
4. **AI plain-English workload parser:** Hugging Face Inference API integration (`HF_API_TOKEN`) with reliable local NLP fallback

---

## 7. Important Links

- **Live Demo (Frontend):** `https://<your-vercel-app>.vercel.app` *(update after deploying)*
- **Health Endpoint:** `https://<your-vercel-app>.vercel.app/health` *(update after deploying)*
- **GitHub Repository:** `https://github.com/<your-username>/cloudwise` *(update after pushing)*
- **Demo Video (2–3 min):** `<unlisted YouTube or Google Drive link>` *(update after recording)*

---

## 8. Declaration

I declare that this project is my own individual submission built for Cloud Hackathon 2026 (Problem 2: CloudWise, Fundamental Cloud Computing 25VA302). I understand and can explain every file, formula, rule, and deployment component in this repository.

- **AI tools used and what for:** Built with assistance from Antigravity (Google DeepMind) for scaffolding the Next.js codebase, TypeScript pricing/simulation modules, UI components, unit tests, SVG architecture diagram, and documentation.
