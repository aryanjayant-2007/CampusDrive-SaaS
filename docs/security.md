# CampusDrive — Security Architecture & Controls

CampusDrive enforces **defense-in-depth** across authentication, multi-tenancy, file uploads, sharing, storage, and HTTP hardening.

## 1. Multi-Tenant Isolation (4 Layers)

1. **Middleware Verification**: `requireAuth` validates every JWT via `supabase.auth.getUser(token)`. `requireOrgContext` confirms active membership in `organization_members` and rejects conflicting organization IDs between headers, query strings, and request bodies (`TENANT_MISMATCH`).
2. **Explicit Controller Scoping**: Every database query filters by `.eq('organization_id', req.organizationId)` — client-supplied filters are never trusted alone.
3. **PostgreSQL Row Level Security (RLS)**: Enabled on all 8 tables (`profiles`, `organizations`, `organization_members`, `folders`, `files`, `file_shares`, `invitations`, `activity_logs`) with `SECURITY DEFINER` helper functions pinned to `search_path = public`.
4. **Database Trigger Guards**: Triggers `trg_files_tenant_folder` and `trg_shares_tenant_file` reject cross-tenant foreign-key references even if a buggy query bypasses application checks.

## 2. Authentication & Secrets Hygiene

- Password hashing, session management, and reset flows are delegated entirely to **Supabase Auth** — zero plaintext passwords exist in CampusDrive tables.
- Frontend uses strictly `VITE_SUPABASE_ANON_KEY`. The `SUPABASE_SERVICE_ROLE_KEY` lives exclusively on the Node.js backend environment.
- No secrets, API keys, or `.env` files are committed to Git or included in the deliverable ZIP.

## 3. File Upload Security

- Strict extension allowlist (`pdf, doc, docx, xls, xlsx, ppt, pptx, jpg, jpeg, png, svg, mp4, txt, zip`).
- MIME type cross-validation against extension.
- Binary magic-byte signature verification for PDF, Office OLE/OOXML, JPG, PNG, MP4 (`ftyp`), and ZIP.
- SVG active-script sanitization rejecting `<script>`, inline `on*=` handlers, `javascript:` URIs, `<foreignObject>`, and embedded frames; SVG previews force download disposition to prevent stored XSS.
- Filename sanitization stripping path traversal sequences (`../`, `\`, null bytes).
- Per-organization max file size limits + Multer memory limits + rate limiting.

## 4. Storage Security & Signed URLs

- Storage bucket `campusdrive-vault` is strictly **private** (`public = false`).
- Storage path convention: `{organization_id}/{file_id}/{safe_filename}`.
- `storage.objects` RLS policies verify org membership from the first path segment.
- Files are delivered solely through short-lived signed URLs (default **120 seconds**, max 600s).

## 5. Atomic Quota Enforcement

- Concurrent upload races are prevented via PostgreSQL row-level locking (`SELECT ... FOR UPDATE`) inside `reserve_organization_storage()`.
- If any file in a batch fails validation, upload, or metadata insertion, both uploaded Storage objects and reserved quota are rolled back atomically.

## 6. Secure Sharing

- Expiring share links use 32-byte cryptographically random tokens (`base64url`).
- Only the **SHA-256 hash** (`token_hash`) is stored in PostgreSQL; the plaintext token is returned exactly once on creation.
- Internal shares verify the recipient belongs to the same organization (`CROSS_TENANT_SHARE_DENIED`).
- Revoked links, expired links, deleted files, and suspended organizations are immediately denied.

## 7. HTTP & API Hardening

- `helmet` security headers (`X-Content-Type-Options`, `X-Frame-Options`, HSTS in production).
- Strict CORS origin allowlist (`CORS_ORIGIN`).
- Rate limiting on global API, authentication, uploads, and public share link endpoints.
- Zod schema validation on route params, query strings, and request bodies.
- Safe error handler hiding stack traces in production.
