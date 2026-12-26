# CampusDrive — Deployment Guide (Free-Tier Stack)

Deploy CampusDrive completely on free-tier infrastructure using **Supabase**, **Render**, and **Vercel**.

---

## Step 1: Set Up Supabase (Auth + PostgreSQL + Private Storage)

1. Create a free project at [supabase.com](https://supabase.com).
2. Open **SQL Editor** and run these files from `supabase/migrations/` in exact order:
   - `001_initial_schema.sql`
   - `002_rls_policies.sql`
   - `003_storage_and_functions.sql`
   - `004_quota_and_triggers.sql`
3. *(Optional)* Run `supabase/seed.sql` to create two sample organizations and starter folders.
4. Verify **Storage → Buckets** shows `campusdrive-vault` marked **Private**.
5. Collect your keys from **Project Settings → API**:
   - `SUPABASE_URL`
   - `SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY` *(backend only — never expose in frontend)*

---

## Step 2: Upload Project to GitHub

```bash
cd campusdrive
git init
git add .
git commit -m "Initial commit: CampusDrive multi-tenant SaaS file vault"
git branch -M main
git remote add origin https://github.com/<your-username>/CampusDrive.git
git push -u origin main
```

> Verify `.env` and `node_modules` are NOT tracked (protected by `.gitignore`).

---

## Step 3: Deploy Backend API to Render (Free Tier)

1. Sign in at [render.com](https://render.com) → **New → Web Service** (or **Blueprint** using `backend/render.yaml`).
2. Connect your GitHub repository.
3. Configure:
   - **Root Directory**: `backend`
   - **Runtime**: `Node`
   - **Build Command**: `npm install`
   - **Start Command**: `npm start`
   - **Health Check Path**: `/health`
   - **Plan**: `Free`
4. Add Environment Variables:
   - `NODE_ENV` = `production`
   - `PORT` = `10000`
   - `STUDENT_ROLL_NO` = `<YOUR_ACTUAL_UNIVERSITY_ROLL_NUMBER>`
   - `CORS_ORIGIN` = `https://<your-vercel-domain>.vercel.app` *(update after Step 4)*
   - `FRONTEND_URL` = `https://<your-vercel-domain>.vercel.app`
   - `SUPABASE_URL` = `<your-supabase-url>`
   - `SUPABASE_ANON_KEY` = `<your-supabase-anon-key>`
   - `SUPABASE_SERVICE_ROLE_KEY` = `<your-supabase-service-role-key>`
   - `SUPABASE_STORAGE_BUCKET` = `campusdrive-vault`
   - `SIGNED_URL_EXPIRY_SECONDS` = `120`
   - `MAX_FILE_SIZE_MB` = `25`
   - `MAX_FILES_PER_UPLOAD` = `10`
5. Deploy and verify the required health endpoint:
   ```
   GET https://<your-render-service>.onrender.com/health
   ```
   Render automatically supplies `RENDER_GIT_COMMIT` so `/health` returns the real deployed Git commit hash.

---

## Step 4: Deploy Frontend to Vercel (Free Tier)

1. Sign in at [vercel.com](https://vercel.com) → **Add New → Project**.
2. Import the same GitHub repository.
3. Configure:
   - **Root Directory**: `frontend`
   - **Framework Preset**: `Vite`
   - **Build Command**: `npm run build`
   - **Output Directory**: `dist`
4. Add Environment Variables (public keys only!):
   - `VITE_API_URL` = `https://<your-render-service>.onrender.com/api`
   - `VITE_SUPABASE_URL` = `<your-supabase-url>`
   - `VITE_SUPABASE_ANON_KEY` = `<your-supabase-anon-key>`
   - `VITE_APP_NAME` = `CampusDrive`
5. Deploy. Copy your live Vercel URL (`https://...vercel.app`).

---

## Step 5: Finalize Redirect URLs & CORS

1. In **Render → Environment**: set `CORS_ORIGIN` and `FRONTEND_URL` to your exact Vercel URL (no trailing slash) and redeploy.
2. In **Supabase → Authentication → URL Configuration**:
   - **Site URL**: `https://<your-vercel-domain>.vercel.app`
   - **Redirect URLs**:
     - `https://<your-vercel-domain>.vercel.app/reset-password`
     - `https://<your-vercel-domain>.vercel.app/dashboard`
     - `http://localhost:5173/reset-password`
     - `http://localhost:5173/dashboard`

---

## Step 6: Create an Evaluator Demo Account

Do NOT commit or hardcode real passwords. Create a dedicated evaluator account:

1. Open **Supabase → Authentication → Users → Add user**.
2. Email: `<DEMO_EMAIL_PLACEHOLDER>` (e.g., `evaluator-demo@example.com`).
3. Password: `<STRONG_DEMO_PASSWORD_SET_PRIVATELY>`.
4. Copy the user UUID and run the membership insert from `supabase/seed.sql` to link the account to **Apex Institute of Technology** as `org_admin`.
5. Share those demo credentials privately inside your submission portal (never inside public GitHub).
