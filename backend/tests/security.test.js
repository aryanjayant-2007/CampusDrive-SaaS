import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { createMockSupabase } from './helpers/mockSupabase.js';

process.env.NODE_ENV = 'test';

const ORG_A = '11111111-1111-4111-8111-111111111111';
const ORG_B = '22222222-2222-4222-8222-222222222222';
const USER_A = 'aaaa1111-1111-4111-8111-111111111111';
const USER_A_MEMBER = 'aaaa2222-2222-4222-8222-222222222222';
const USER_B = 'bbbb1111-1111-4111-8111-111111111111';
const SUPER_ADMIN = '99999999-9999-4999-8999-999999999999';
const FILE_B = 'f0000000-0000-4000-8000-000000000002';

const buildTestApp = () => {
  const mockSupabase = createMockSupabase({
    tokens: {
      'token-a-admin': { id: USER_A, email: 'admin@orga.edu' },
      'token-a-member': { id: USER_A_MEMBER, email: 'member@orga.edu' },
      'token-b-admin': { id: USER_B, email: 'admin@orgb.edu' },
      'token-super': { id: SUPER_ADMIN, email: 'super@campusdrive.edu' },
    },
    profiles: [
      { id: USER_A, email: 'admin@orga.edu', full_name: 'Org A Admin', global_role: 'user', is_active: true },
      { id: USER_A_MEMBER, email: 'member@orga.edu', full_name: 'Org A Member', global_role: 'user', is_active: true },
      { id: USER_B, email: 'admin@orgb.edu', full_name: 'Org B Admin', global_role: 'user', is_active: true },
      { id: SUPER_ADMIN, email: 'super@campusdrive.edu', full_name: 'Platform Admin', global_role: 'super_admin', is_active: true },
    ],
    organizations: [
      { id: ORG_A, name: 'Org A', slug: 'org-a', status: 'active', plan: 'free', storage_limit_bytes: 1024, storage_used_bytes: 0, max_file_size_bytes: 512, allow_public_links: true, default_link_expiry_hours: 72 },
      { id: ORG_B, name: 'Org B', slug: 'org-b', status: 'active', plan: 'free', storage_limit_bytes: 10240, storage_used_bytes: 200, max_file_size_bytes: 5120, allow_public_links: true, default_link_expiry_hours: 72 },
    ],
    organization_members: [
      { id: '10000000-0000-4000-8000-000000000001', organization_id: ORG_A, user_id: USER_A, role: 'org_admin' },
      { id: '10000000-0000-4000-8000-000000000002', organization_id: ORG_A, user_id: USER_A_MEMBER, role: 'org_member' },
      { id: '10000000-0000-4000-8000-000000000003', organization_id: ORG_B, user_id: USER_B, role: 'org_admin' },
    ],
    files: [
      {
        id: FILE_B,
        organization_id: ORG_B,
        owner_id: USER_B,
        name: 'org-b-secret.txt',
        original_name: 'org-b-secret.txt',
        extension: 'txt',
        mime_type: 'text/plain',
        file_category: 'text',
        size_bytes: 200,
        storage_path: `${ORG_B}/${FILE_B}/org-b-secret.txt`,
        is_deleted: false,
      },
    ],
  });

  return { app: createApp({ supabaseClient: mockSupabase }), mockSupabase };
};

describe('Multi-tenant isolation & security controls', () => {
  it('rejects unauthenticated access to protected endpoints', async () => {
    const { app } = buildTestApp();
    const res = await request(app).get('/api/auth/me');
    assert.equal(res.status, 401);
  });

  it('blocks Org A user from listing Org B files via X-Organization-Id header', async () => {
    const { app } = buildTestApp();
    const res = await request(app)
      .get('/api/files')
      .set('Authorization', 'Bearer token-a-admin')
      .set('X-Organization-Id', ORG_B);

    assert.equal(res.status, 403);
    assert.equal(res.body.error.code, 'CROSS_TENANT_ACCESS_DENIED');
  });

  it('blocks Org A user from reading Org B file by ID even with valid Org A header', async () => {
    const { app } = buildTestApp();
    const res = await request(app)
      .get(`/api/files/${FILE_B}`)
      .set('Authorization', 'Bearer token-a-admin')
      .set('X-Organization-Id', ORG_A);

    assert.equal(res.status, 404);
  });

  it('rejects conflicting organization IDs in header vs query parameters', async () => {
    const { app } = buildTestApp();
    const res = await request(app)
      .get(`/api/files?organization_id=${ORG_B}`)
      .set('Authorization', 'Bearer token-a-admin')
      .set('X-Organization-Id', ORG_A);

    assert.equal(res.status, 403);
    assert.equal(res.body.error.code, 'TENANT_MISMATCH');
  });

  it('blocks org_member from inviting new members (RBAC)', async () => {
    const { app } = buildTestApp();
    const res = await request(app)
      .post('/api/members/invite')
      .set('Authorization', 'Bearer token-a-member')
      .set('X-Organization-Id', ORG_A)
      .send({ email: 'newuser@orga.edu', role: 'org_member' });

    assert.equal(res.status, 403);
    assert.equal(res.body.error.code, 'ORG_ADMIN_REQUIRED');
  });

  it('blocks non-super-admin from accessing /api/admin/overview', async () => {
    const { app } = buildTestApp();
    const res = await request(app)
      .get('/api/admin/overview')
      .set('Authorization', 'Bearer token-a-admin');

    assert.equal(res.status, 403);
    assert.equal(res.body.error.code, 'SUPER_ADMIN_REQUIRED');
  });

  it('allows super-admin to suspend Org B and subsequently blocks Org B access', async () => {
    const { app } = buildTestApp();
    const suspendRes = await request(app)
      .patch(`/api/admin/organizations/${ORG_B}`)
      .set('Authorization', 'Bearer token-super')
      .send({ status: 'suspended' });

    assert.equal(suspendRes.status, 200);
    assert.equal(suspendRes.body.data.organization.status, 'suspended');

    const blockedRes = await request(app)
      .get('/api/files')
      .set('Authorization', 'Bearer token-b-admin')
      .set('X-Organization-Id', ORG_B);

    assert.equal(blockedRes.status, 403);
    assert.equal(blockedRes.body.error.code, 'ORG_SUSPENDED');
  });

  it('blocks dangerous SVG files containing script tags', async () => {
    const { app } = buildTestApp();
    const xssSvg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>');

    const res = await request(app)
      .post('/api/files')
      .set('Authorization', 'Bearer token-a-admin')
      .set('X-Organization-Id', ORG_A)
      .attach('files', xssSvg, { filename: 'evil.svg', contentType: 'image/svg+xml' });

    assert.equal(res.status, 400);
    assert.equal(res.body.error.code, 'INVALID_FILE_TYPE');
  });

  it('blocks uploads that exceed organization storage quota', async () => {
    const { app, mockSupabase } = buildTestApp();
    // Set Org A limit tightly to 100 bytes
    mockSupabase.__tables.organizations[0].storage_limit_bytes = 100;

    const res = await request(app)
      .post('/api/files')
      .set('Authorization', 'Bearer token-a-admin')
      .set('X-Organization-Id', ORG_A)
      .attach('files', Buffer.alloc(150, 'a'), { filename: 'too-big.txt', contentType: 'text/plain' });

    assert.equal(res.status, 413);
    assert.equal(res.body.error.code, 'QUOTA_EXCEEDED');
  });

  it('prevents sharing directly with a user from another organization', async () => {
    const { app, mockSupabase } = buildTestApp();
    const fileAId = 'f0000000-0000-4000-8000-000000000001';
    mockSupabase.__tables.files.push({
      id: fileAId,
      organization_id: ORG_A,
      owner_id: USER_A,
      name: 'notes.txt',
      original_name: 'notes.txt',
      extension: 'txt',
      mime_type: 'text/plain',
      file_category: 'text',
      size_bytes: 20,
      storage_path: `${ORG_A}/${fileAId}/notes.txt`,
      is_deleted: false,
    });

    const res = await request(app)
      .post('/api/shares')
      .set('Authorization', 'Bearer token-a-admin')
      .set('X-Organization-Id', ORG_A)
      .send({ file_id: fileAId, shared_with_user_id: USER_B, permission: 'view' });

    assert.equal(res.status, 403);
    assert.equal(res.body.error.code, 'CROSS_TENANT_SHARE_DENIED');
  });
});
