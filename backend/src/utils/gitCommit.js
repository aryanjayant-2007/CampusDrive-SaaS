import { execFileSync } from 'node:child_process';

const COMMIT_ENV_KEYS = [
  'RENDER_GIT_COMMIT',
  'GIT_COMMIT',
  'BUILD_COMMIT_SHA',
  'VERCEL_GIT_COMMIT_SHA',
  'SOURCE_VERSION',
];

const isValidCommitHash = (val) => typeof val === 'string' && /^[0-9a-f]{7,40}$/i.test(val.trim());

let cachedCommit = undefined;

/**
 * Resolves the real latest Git commit hash dynamically via `git rev-parse HEAD`,
 * falling back strictly to verified CI/deployment commit environment variables.
 * Never returns a fabricated commit hash.
 */
export const getGitCommitHash = () => {
  if (cachedCommit !== undefined) return cachedCommit;

  try {
    const sha = execFileSync('git', ['rev-parse', 'HEAD'], {
      stdio: ['ignore', 'pipe', 'ignore'],
      timeout: 3000,
    })
      .toString('utf8')
      .trim();

    if (isValidCommitHash(sha)) {
      cachedCommit = sha;
      return cachedCommit;
    }
  } catch {
    // Git CLI or .git directory unavailable in deployment container — inspect env vars next.
  }

  for (const key of COMMIT_ENV_KEYS) {
    const candidate = process.env[key];
    if (isValidCommitHash(candidate)) {
      cachedCommit = candidate.trim();
      return cachedCommit;
    }
  }

  cachedCommit = null;
  return null;
};

export const resetGitCommitCache = () => {
  cachedCommit = undefined;
};
