# CampusDrive — System Architecture

CampusDrive follows a layered, defense-in-depth multi-tenant architecture that isolates every organization's files, folders, users, invitations, and audit logs.

![CampusDrive Architecture](./architecture.png)

## Editable Mermaid Diagram

```mermaid
flowchart TB
    subgraph Client["Client Layer (Vercel)"]
        React["React 18 + Vite Frontend\n(Tailwind CSS, Recharts, Axios)"]
    end

    subgraph AuthEdge["Identity Provider"]
        SupaAuth["Supabase Auth\n(JWT Issuance, Session & Password Reset)"]
    end

    subgraph Server["API Layer (Render - Node.js / Express)"]
        Express["Express REST API\n(CORS, Helmet, Rate Limit, Multer, Zod)"]
        AuthMW["Authentication Middleware\n(Verify Supabase Bearer JWT)"]
        TenantMW["Multi-Tenant Authorization\n(X-Organization-Id, Membership, RBAC)"]
        Services["Domain Services\n(File Validation, Quota Lock, Signed URLs, Audit)"]
    end

    subgraph Data["Supabase Data & Storage Layer"]
        PG[("Supabase PostgreSQL\n8 Tables + Row Level Security (RLS)\n+ Atomic Quota RPCs")]
        Bucket[("Supabase Storage\nPrivate Bucket: campusdrive-vault\n{org_id}/{file_id}/{filename}")]
    end

    React -->|"1. Sign In / Reset Password"| SupaAuth
    SupaAuth -->|"2. Access Token (JWT)"| React
    React -->|"3. REST API + Bearer JWT\n+ X-Organization-Id"| Express
    Express --> AuthMW
    AuthMW -->|"Verify token"| SupaAuth
    AuthMW --> TenantMW
    TenantMW --> Services
    Services -->|"Tenant-scoped SQL & RLS"| PG
    Services -->|"Upload / Remove / Create Signed URL"| Bucket
    PG -->|"Metadata, Users, Shares, Logs"| DataOut1["User & File Metadata"]
    Bucket -->|"Short-lived Signed URL (120s)"| DataOut2["Actual File Objects"]
```

## Multi-Tenant Request Lifecycle

1. **Client Authentication**: Users authenticate with Supabase Auth using only the public anon key.
2. **Scoped API Call**: Every request includes `Authorization: Bearer <jwt>` and `X-Organization-Id: <active-org-uuid>`.
3. **JWT Verification**: Backend validates the JWT directly via `supabase.auth.getUser(token)`.
4. **Tamper-Proof Tenant Context**: `requireOrgContext` checks that header, query, and body organization IDs do not conflict, confirms active membership in `organization_members`, and blocks suspended organizations.
5. **Atomic Quota Reservation**: Uploads lock the tenant's row in `organizations` via `reserve_organization_storage()` (`SELECT ... FOR UPDATE`) before writing to Storage, rolling back cleanly on failure.
6. **Private Object Delivery**: `campusdrive-vault` is strictly private (`public = false`). Downloads and previews return short-lived signed URLs (120s default).
7. **Database Safety Net**: PostgreSQL RLS policies enforce `is_org_member()`, `is_org_admin()`, and `is_super_admin()` on all 8 tables, plus cross-tenant triggers on `files` and `file_shares`.
