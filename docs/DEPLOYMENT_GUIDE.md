# CloudWise — Zero-Cost Deployment & Submission Guide (Before 10:00 AM IST)

Follow these steps in order. **Never enter a credit or debit card on any platform.**

## Step 1: Update your personal details
Edit `.env.local` (for local testing) and set the same values later in Vercel Environment Variables:
- `ROLL_NO` → your real ABES university roll number (returned by `GET /health`)
- `STUDENT_NAME` → your full name
- `STUDENT_SECTION` → `CSE 1`, `CSE 2`, `CSE 3`, `CSE AIML`, or `CSE DS`

Also update the placeholders in `README.md` (Section 1 & Section 7).

## Step 2: Create a free PostgreSQL database (Neon Free — no card)
1. Go to https://neon.tech and sign up using your college email / GitHub (**no card required**).
2. Create a project named `cloudwise` (region close to India, e.g., Singapore).
3. Copy the **pooled** connection string (`postgres://...neon.tech/neondb?sslmode=require`).
4. Paste it as `DATABASE_URL` in `.env.local` and later in Vercel.
   *(Tables are created automatically on the first request — no manual migration needed!)*

*(Alternative: Supabase Free Postgres works identically — copy its Transaction Pooler URI.)*

## Step 3: Push to a public GitHub repository
```bash
git remote add origin https://github.com/<your-username>/cloudwise.git
git branch -M main
git push -u origin main
```
Ensure the repository is **Public**.

## Step 4: Deploy on Vercel Hobby (Free — no card)
1. Go to https://vercel.com and sign in with GitHub (**Hobby / Personal Free plan**).
2. Click **Add New → Project** and import your `cloudwise` repo.
3. Under **Environment Variables**, add:
   - `DATABASE_URL` = your Neon/Supabase connection string
   - `ROLL_NO` = your roll number
   - `STUDENT_NAME` = your full name
   - `STUDENT_SECTION` = your section
   - *(Optional)* `HF_API_TOKEN` = free Hugging Face read token (for LLM-backed plain-English parsing)
4. Click **Deploy**.
5. Vercel auto-detects Next.js, builds both UI pages and serverless API routes, and injects `VERCEL_GIT_COMMIT_SHA` so `GET /health` returns your exact deployed commit!

## Step 5: Verify live deployment
- Open `https://<your-app>.vercel.app` — test templates, cost chart, elasticity SLA breach alert, mixed plan, break-even chart, and **Export PDF**.
- Click **Save & Share URL** — refresh `/scenario/{id}` and verify persistence in Postgres.
- Open `/compare` — verify side-by-side comparison works.
- Open `https://<your-app>.vercel.app/health` — verify JSON matches:
  ```json
  { "roll_no": "YOUR_ROLL_NO", "problem": 2, "commit": "a1b2c3d" }
  ```
- Confirm `commit` matches the latest commit SHA on GitHub (and **do not push or redeploy after 10:00 AM**!).

## Step 6: Record a 2–3 minute demo video
Quick script (~2.5 min):
1. `0:00–0:20` — Name, roll number, Problem 2 (CloudWise), show live URL + `/health` JSON matching GitHub commit.
2. `0:20–0:55` — Show AI plain-English input + switch between *College ERP* (Private/Hybrid + IaaS) and *Food Delivery* (Public + PaaS).
3. `0:55–1:30` — Show **Monthly Costs** (compute/storage/transfer separated) and **Elasticity Simulator** (1h delay SLA breaches + waste %).
4. `1:30–2:00` — Show bonus tabs (**Mixed Plan Optimizer**, **Break-Even Chart**) and download the **PDF report**.
5. `2:00–2:30` — Click **Save & Share URL**, open `/scenario/{id}`, compare two scenarios on `/compare`, and briefly show `/how-we-decide`.

## Step 7: Submit the form before 10:00 AM
Upload:
- Deployed frontend URL
- Backend `/health` URL (`https://<your-app>.vercel.app/health`)
- Public GitHub repo URL
- Demo video link (unlisted YouTube or Drive with view access)
- Architecture diagram (`docs/architecture.png` or `docs/architecture.svg` exported to PNG/PDF)
- Cloud services used: `Frontend & Serverless API: Vercel Hobby (PaaS); Database: Neon/Supabase Postgres Free (PaaS DBaaS); Source & CI/CD: GitHub Free (SaaS); Optional AI: Hugging Face Inference API (SaaS)`
- Test login: `No login required — public advisor and scenario comparison.`
- AI tools used: copy from README Section 8.
