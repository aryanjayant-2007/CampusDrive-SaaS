import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { createMockSupabase } from './helpers/mockSupabase.js';

process.env.NODE_ENV = 'test';

const ORG_A = '11111111-1111-4111-8111-111111111111';
const USER_A = 'aaaa1111-1111-4111-8111-111111111111';

const buildFixture = () => {
  const mockSupabase = createMockSupabase({
    tokens: {
      'token-user-a': { id: USER_A, email: 'alex@apex.edu' },
    },
    profiles: [
      { id: USER_A, email: 'alex@apex.edu', full_name: 'Alex Rivera', global_role: 'user', is_active: true },
    ],
    organizations: [
      {
        id: ORG_A,
        name: 'Apex Institute',
        slug: 'apex-institute',
        status: 'active',
        plan: 'free',
        storage_limit_bytes: 1024 * 1024,
        storage_used_bytes: 0,
        max_file_size_bytes: 512 * 1024,
        allow_public_links: true,
        default_link_expiry_hours: 72,
      },
    ],
    organization_members: [
      { id: '10000000-0000-4000-8000-000000000001', organization_id: ORG_A, user_id: USER_A, role: 'org_admin' },
    ],
  });

  return { app: createApp({ supabaseClient: mockSupabase }), mockSupabase };
};

describe('Core CampusDrive API lifecycle', () => {
  it('returns authenticated user profile and organizations via /api/auth/me', async () => {
    const { app } = buildFixture();
    const res = await request(app)
      .get('/api/auth/me')
      .set('Authorization', 'Bearer token-user-a');

    assert.equal(res.status, 200);
    assert.equal(res.body.data.user.email, 'alex@apex.edu');
    assert.equal(res.body.data.organizations.length, 1);
    assert.equal(res.body.data.organizations[0].organization.name, 'Apex Institute');
  });

  it('creates folder, uploads file, downloads signed URL, shares link, revokes, trashes, restores & permanently deletes', async () => {
    const { app } = buildFixture();

    // 1. Create folder
    const folderRes = await request(app)
      .post('/api/folders')
      .set('Authorization', 'Bearer token-user-a')
      .set('X-Organization-Id', ORG_A)
      .send({ name: 'Lecture Notes', color: '#4F46E5' });
    assert.equal(folderRes.status, 201);
    const folderId = folderRes.body.data.folder.id;

    // 2. Upload valid TXT file
    const uploadRes = await request(app)
      .post('/api/files')
      .set('Authorization', 'Bearer token-user-a')
      .set('X-Organization-Id', ORG_A)
      .field('folder_id', folderId)
      .attach('files', Buffer.from('Hello CampusDrive!'), {
        filename: 'week1.txt',
        contentType: 'text/plain',
      });
    assert.equal(uploadRes.status, 201);
    const fileId = uploadRes.body.data.files[0].id;
    assert.equal(uploadRes.body.data.files[0].folder_id, folderId);

    // 3. Request signed download URL
    const dlRes = await request(app)
      .post(`/api/files/${fileId}/download`)
      .set('Authorization', 'Bearer token-user-a')
      .set('X-Organization-Id', ORG_A)
      .send({ mode: 'download' });
    assert.equal(dlRes.status, 200);
    assert.match(dlRes.body.data.url, /^https:\/\/mock-storage\.local\//);

    // 4. Create expiring share link
    const shareRes = await request(app)
      .post('/api/shares')
      .set('Authorization', 'Bearer token-user-a')
      .set('X-Organization-Id', ORG_A)
      .send({ file_id: fileId, is_public_link: true, permission: 'view', expires_in_hours: 24 });
    assert.equal(shareRes.status, 201);
    const { share, shareToken } = shareRes.body.data;
    assert.ok(shareToken);

    // 5. Resolve share link publicly
    const resolveRes = await request(app).get(`/api/shares/link/${shareToken}`);
    assert.equal(resolveRes.status, 200);
    assert.equal(resolveRes.body.data.file.name, 'week1.txt');

    // 6. Revoke share link and verify subsequent resolution fails
    const revokeRes = await request(app)
      .delete(`/api/shares/${share.id}`)
      .set('Authorization', 'Bearer token-user-a')
      .set('X-Organization-Id', ORG_A);
    assert.equal(revokeRes.status, 200);

    const resolveAfterRevoke = await request(app).get(`/api/shares/link/${shareToken}`);
    assert.equal(resolveAfterRevoke.status, 404);

    // 7. Soft delete (trash) then restore
    const trashRes = await request(app)
      .delete(`/api/files/${fileId}`)
      .set('Authorization', 'Bearer token-user-a')
      .set('X-Organization-Id', ORG_A);
    assert.equal(trashRes.status, 200);
    assert.equal(trashRes.body.data.file.is_deleted, true);

    const restoreRes = await request(app)
      .patch(`/api/files/${fileId}`)
      .set('Authorization', 'Bearer token-user-a')
      .set('X-Organization-Id', ORG_A)
      .send({ restore: true });
    assert.equal(restoreRes.status, 200);
    assert.equal(restoreRes.body.data.file.is_deleted, false);

    // 8. Check live analytics reflect uploaded file
    const dashRes = await request(app)
      .get('/api/analytics/dashboard')
      .set('Authorization', 'Bearer token-user-a')
      .set('X-Organization-Id', ORG_A);
    assert.equal(dashRes.status, 200);
    assert.equal(dashRes.body.data.summary.totalFiles, 1);
    assert.equal(dashRes.body.data.summary.totalFolders, 1);

    // 9. Permanent delete releases quota
    const permRes = await request(app)
      .delete(`/api/files/${fileId}?permanent=true`)
      .set('Authorization', 'Bearer token-user-a')
      .set('X-Organization-Id', ORG_A);
    assert.equal(permRes.status, 200);
    assert.equal(permRes.body.data.permanent, true);
  });

  it('creates a new organization and makes creator org_admin', async () => {
    const { app } = buildFixture();
    const res = await request(app)
      .post('/api/organizations')
      .set('Authorization', 'Bearer token-user-a')
      .send({ name: 'CyberSec Lab', description: 'Security club vault' });

    assert.equal(res.status, 201);
    assert.equal(res.body.data.membership.role, 'org_admin');
    assert.equal(res.body.data.organization.slug, 'cybersec-lab');
  });
});
