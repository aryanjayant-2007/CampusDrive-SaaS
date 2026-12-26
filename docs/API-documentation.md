# CampusDrive — REST API Documentation

Base URL (local): `http://localhost:5000`
Authentication: `Authorization: Bearer <supabase_access_token>`
Tenant Context (required on tenant-scoped endpoints): `X-Organization-Id: <organization_uuid>`

## Health Endpoint

### `GET /health` *(Public)*
Required project submission health check.

**Response (`200 OK`)**
```json
{
  "roll_no": "YOUR_ROLL_NUMBER",
  "problem": "CampusDrive",
  "commit": "ACTUAL_LATEST_GIT_COMMIT_HASH",
  "status": "ok",
  "timestamp": "2026-12-26T17:45:00.000Z"
}
```

## Authentication & Profile

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| `GET` | `/api/auth/me` | Bearer | Verifies JWT, auto-accepts pending email invites, returns profile & organization memberships |
| `PATCH` | `/api/auth/me` | Bearer | Updates current user's `full_name`, `job_title`, or `avatar_url` |

## Organizations

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| `GET` | `/api/organizations` | Bearer | Lists organizations caller belongs to (or all with `?all=true` for Super Admin) |
| `POST` | `/api/organizations` | Bearer | Creates a new tenant organization and assigns creator as `org_admin` |
| `GET` | `/api/organizations/:id` | Bearer | Returns org details + counts (verifies membership or Super Admin) |
| `PATCH` | `/api/organizations/:id` | Org Admin | Updates name, description, `allow_public_links`, `default_link_expiry_hours`, `max_file_size_bytes` |

## Files *(Requires `X-Organization-Id`)*

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/api/files` | Lists files with query filters: `folder_id`, `search`, `category`, `extension`, `trashed`, `recent`, `sort_by`, `sort_order`, `page`, `limit` |
| `POST` | `/api/files` | Multipart upload (`files` field, up to 10 files). Validates type, MIME, binary signature, SVG safety, size limit, and atomic quota |
| `GET` | `/api/files/:id` | Returns file metadata scoped strictly to tenant |
| `PATCH` | `/api/files/:id` | Rename (`name`), move (`folder_id`), edit `description`, or restore (`restore: true`) |
| `DELETE` | `/api/files/:id` | Soft delete to Trash. Pass `?permanent=true` to destroy object from Storage and free quota |
| `POST` | `/api/files/:id/download` | Body `{ "mode": "download" \| "preview" }`. Returns short-lived signed URL (`url`, `expiresIn`, `expiresAt`) |

## Folders *(Requires `X-Organization-Id`)*

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/api/folders` | Lists folders (`parent_id`, `all=true`, `search`) |
| `POST` | `/api/folders` | Creates a folder (`name`, `parent_id`, `color`) |
| `PATCH` | `/api/folders/:id` | Renames, recolors, or moves a folder within same tenant |
| `DELETE` | `/api/folders/:id` | Deletes folder after safely moving child files/folders up one level |

## Members & Invitations *(Requires `X-Organization-Id`)*

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| `GET` | `/api/members` | Member | Lists org members (admins also receive pending invitations) |
| `POST` | `/api/members/invite` | Org Admin | Adds existing user immediately or creates hashed 7-day invitation link |
| `PATCH` | `/api/members/:id` | Org Admin | Updates role (`org_admin` / `org_member`). Blocks demoting last admin |
| `DELETE` | `/api/members/:id` | Org Admin | Removes member. Blocks removing last admin |
| `DELETE` | `/api/members/invitations/:id` | Org Admin | Revokes pending invitation |

## Sharing

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| `GET` | `/api/shares/link/:token` | Public | Resolves hashed expiring share link and returns short-lived signed URL |
| `GET` | `/api/shares` | Member + Org | Lists shares (`scope=all\|created\|received\|links`, `file_id`, `include_revoked`) |
| `POST` | `/api/shares` | Member + Org | Shares with same-org member or generates expiring public link token (returned once) |
| `DELETE` | `/api/shares/:id` | Owner / Admin | Instantly revokes share access |

## Analytics *(Requires `X-Organization-Id`)*

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/api/analytics/dashboard` | Summary stats, recent uploads, recent activities, file distribution, 7-day upload trend |
| `GET` | `/api/analytics/storage` | Storage quota breakdown, warning level (`ok`/`warning`/`critical`/`exceeded`), largest files |
| `GET` | `/api/analytics/activity` | Paginated tenant activity audit log (`limit`) |

## Super Admin

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| `GET` | `/api/admin/overview` | Super Admin | Platform-wide org list, user count, file count, total storage, recent activity |
| `PATCH` | `/api/admin/organizations/:id` | Super Admin | Suspend/reactivate org, change plan, or adjust `storage_limit_bytes` |

## Standard Error Format

```json
{
  "success": false,
  "error": {
    "code": "CROSS_TENANT_ACCESS_DENIED",
    "message": "You do not have permission to access this organization."
  }
}
```
