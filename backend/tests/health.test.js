import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { resetGitCommitCache } from '../src/utils/gitCommit.js';

describe('GET /health submission contract', () => {
  beforeEach(() => {
    resetGitCommitCache();
  });

  it('returns required JSON keys: roll_no, problem, commit', async () => {
    process.env.NODE_ENV = 'test';
    const app = createApp();
    const res = await request(app).get('/health');

    assert.equal(res.status, 200);
    assert.equal(res.body.problem, 'CampusDrive');
    assert.equal(typeof res.body.roll_no, 'string');
    assert.equal(typeof res.body.commit, 'string');
    assert.equal(res.body.status, 'ok');
  });

  it('uses verified commit environment variable when git metadata is unavailable', async () => {
    const original = process.env.GIT_COMMIT;
    process.env.GIT_COMMIT = 'abcdef1234567890abcdef1234567890abcdef12';
    resetGitCommitCache();

    const app = createApp();
    const res = await request(app).get('/health');

    assert.equal(res.status, 200);
    assert.match(res.body.commit, /^[0-9a-f]{7,40}$/i);

    if (original === undefined) delete process.env.GIT_COMMIT;
    else process.env.GIT_COMMIT = original;
  });
});
