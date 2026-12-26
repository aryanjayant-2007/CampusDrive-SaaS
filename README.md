# CampusDrive — Multi-Tenant SaaS File Vault

CampusDrive is a full-stack, multi-tenant SaaS file management platform designed for colleges, academic departments, student clubs, and collaborative teams. Each organization operates inside a strictly isolated cloud vault with role-based access control, PostgreSQL Row Level Security (RLS), private object storage, short-lived signed URLs, and atomic storage quota enforcement.

---

## Problem Statement

Organizations, colleges, and teams frequently scatter critical digital assets across personal drives and unsecured chat links. They need a centralized platform where **multiple independent organizations** can store, organize, share, and govern files without any possibility of cross-tenant data leakage.

---

## Key Features

- **Strict Multi-Tenancy**: Every organization has its own UUID, workspace switcher, members, folders, files, quotas, and audit logs. Users in Organization A can **never** access Organization B's data.
- **Real Supabase Authentication**: Registration, login, logout, password reset, persistent sessions, protected routes, and profile management.
- **Role-Based Access Control (RBAC)**:
  - `Super Admin` — Platform-wide governance, org suspension, global storage metrics.
  - `Org Admin` — Invite/remove members, assign roles, configure storage & sharing policies, review audit logs.
  - `Org Member` — Upload, organize, preview, download, and share organization files.
- **Complete File Management**: Drag-and-drop & multi-file upload, preview (images, PDF, video), download, rename, move, folder hierarchies, search, sort, category filter, file details (including SHA-256 checksum), Trash with restore & permanent delete.
- **Supported Formats**: `PDF, DOC, DOCX, XLS, XLSX, PPT, PPTX, JPG, JPEG, PNG, SVG, MP4, TXT, ZIP`.
- **Secure Sharing**: Share internally with same-org members or generate hashed expiring links (`view` / `download`), track view counts, and revoke access instantly.
- **Live Analytics Dashboard**: Real database-backed totals, quota progress bar with warnings, 7-day upload volume chart, file category distribution chart, recent uploads, and activity feed.
- **Atomic Quota Protection**: Row-locked PostgreSQL RPC (`SELECT ... FOR UPDATE`) prevents concurrent uploads from bypassing storage limits.
- **Modern SaaS UI**: Responsive layouts, light & dark themes, custom SVG logo, inspired by Linear, Google Drive, and Vercel.

---

## Technology Stack

| Layer | Technologies |
|-------|-------------|
| **Frontend** | React 18, Vite 5, Tailwind CSS 3.4, React Router 6, Lucide React, Recharts, Axios |
| **Backend** | Node.js (ESM), Express 4, Zod validation, Multer, Helmet, CORS, Rate Limiting |
| **Auth / DB / Storage** | Supabase Auth, Supabase PostgreSQL (RLS + RPCs), Private Supabase Storage (`campusdrive-vault`) |
| **Testing** | Node.js built-in test runner (`node:test`) + Supertest |
| **Deployment (Free Tier)** | Vercel (Frontend), Render (Backend), Supabase (Auth, DB, Storage) |

---

## Architecture

![CampusDrive Architecture](./docs/architecture.png)

See [docs/architecture.md](./docs/architecture.md) for the editable Mermaid diagram and full multi-tenant request lifecycle.

---

## Folder Structure

```text
campusdrive/
├── frontend/                  # React + Vite + Tailwind SaaS web app
│   ├── public/                # favicon.svg, logo.svg
│   ├── src/
│   │   ├── components/        # common, dashboard, files, layout, members, ui
│   │   ├── context/           # AuthContext, ThemeContext, ToastContext
│   │   ├── hooks/             # useAuth, useTheme, useToast, useDebounce
│   │   ├── pages/             # 16 pages including Landing, Dashboard, FileManager, Admin, SuperAdmin
│   │   ├── routes/            # AppRoutes, ProtectedRoute, RoleRoute
│   │   ├── services/          # axios client, supabaseClient, REST API services
│   │   └── utils/             # constants, formatters, roleHelpers, validators
│   ├── .env.example
│   ├── package.json
│   ├── vercel.json
│   └── vite.config.js
├── backend/                   # Node.js + Express REST API server
│   ├── src/
│   │   ├── config/            # env, supabase client
│   │   ├── controllers/       # auth, org, file, folder, member, share, analytics, admin, health
│   │   ├── middleware/        # auth, tenant, upload, validate, rateLimiter, errorHandler
│   │   ├── routes/            # Express route modules
│   │   ├── services/          # storageService, tenantService, activityService
│   │   ├── utils/             # ApiError, asyncHandler, fileTypes, gitCommit, sanitize
│   │   ├── validators/        # Zod request schemas
│   │   ├── app.js
│   │   └── server.js
│   ├── tests/                 # health, security/tenant-isolation, and API lifecycle tests
│   ├── .env.example
│   ├── package.json
│   └── render.yaml
├── supabase/
│   ├── migrations/            # 001 schema, 002 RLS, 003 storage, 004 quota RPCs & triggers
│   ├── seed.sql               # Safe sample orgs & folders (zero hardcoded passwords)
│   └── README.md
├── docs/                      # architecture.png/.md, database-schema, API, security, deployment
├── screenshots/
├── .gitignore
├── LICENSE
└── README.md
```

---

## Local Development Setup

### Prerequisites
- Node.js `>= 18.18.0` and npm
- A free [Supabase](https://supabase.com) project
- Git (optional, enables dynamic commit hash on `/health`)

### 1. Database & Storage Setup
Follow [supabase/README.md](./supabase/README.md) to run migrations `001` through `004` in your Supabase SQL Editor and confirm `campusdrive-vault` is **Private**.

### 2. Backend Setup
```bash
cd backend
cp .env.example .env
# Fill in SUPABASE_URL, SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY, STUDENT_ROLL_NO
npm install
npm run dev
```
Backend runs at `http://localhost:5000` (health check at `http://localhost:5000/health`).

### 3. Frontend Setup
```bash
cd frontend
cp .env.example .env
# Fill in VITE_API_URL=http://localhost:5000/api, VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY
npm install
npm run dev
```
Frontend runs at `http://localhost:5173`.

### 4. Production Build & Tests
```bash
# Run automated backend API & cross-tenant isolation tests
cd backend && npm test

# Build frontend for production
cd frontend && npm run build
```

---

## Required Health Endpoint

```http
GET /health
```
```json
{
  "roll_no": "<value from STUDENT_ROLL_NO env var>",
  "problem": "CampusDrive",
  "commit": "<actual git HEAD SHA or RENDER_GIT_COMMIT / GIT_COMMIT>",
  "status": "ok",
  "timestamp": "2026-12-26T17:45:00.000Z"
}
```
Never fabricates a roll number or commit hash.

---

## Evaluator Demo Account Setup

No insecure default passwords are stored in this repository. To provision a safe evaluator account:
1. Create a user in **Supabase → Authentication → Users** using your chosen demo email placeholder (`<DEMO_EMAIL>`) and strong password (`<DEMO_PASSWORD>`).
2. Organization: **Apex Institute of Technology** (`11111111-1111-4111-8111-111111111111`) — Role: `org_admin`.
3. Run the commented `INSERT INTO public.organization_members` snippet at the bottom of `supabase/seed.sql`.

---

## Security Highlights

Full details in [docs/security.md](./docs/security.md).
- JWT verification on every protected route via Supabase Auth.
- Cross-tenant parameter mismatch detection + membership enforcement + PostgreSQL RLS.
- Private storage bucket with short-lived signed URLs (120s default).
- Binary signature sniffing + SVG active-script sanitization.
- SHA-256 hashed share tokens and invitation tokens.
- `SUPABASE_SERVICE_ROLE_KEY` restricted strictly to backend environment.

---

## Documentation Index

- [Architecture Diagram & Flow](docs/architecture.md)
- [Database Schema](docs/database-schema.md)
- [REST API Documentation](docs/API-documentation.md)
- [Security Controls](docs/security.md)
- [Deployment Guide (Vercel + Render + Supabase)](docs/deployment-guide.md)

---

## Known Limitations

- Invite emails generate a secure copyable invitation URL rather than dispatching via a paid SMTP provider (keeps the project 100% free-tier compatible).
- Inline preview supports images (`jpg`, `jpeg`, `png`), `pdf`, and `mp4`; Office/ZIP/TXT/SVG files use secure download links (SVG intentionally forces download to prevent stored XSS).
- Render free-tier web services sleep after inactivity and may take ~30–50 seconds for the first cold request.
