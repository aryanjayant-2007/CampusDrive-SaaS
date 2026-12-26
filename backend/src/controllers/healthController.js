import { env } from '../config/env.js';
import { getGitCommitHash } from '../utils/gitCommit.js';

/**
 * Required submission health endpoint.
 * Returns JSON containing:
 *   - roll_no (from STUDENT_ROLL_NO env var)
 *   - problem ("CampusDrive")
 *   - commit  (actual latest Git commit hash or verified CI/deployment env var)
 */
export const getHealth = (_req, res) => {
  const commit = getGitCommitHash();
  const rollNo = env.studentRollNo || 'UNSET_STUDENT_ROLL_NO';

  res.status(200).json({
    roll_no: rollNo,
    problem: 'CampusDrive',
    commit: commit || 'COMMIT_METADATA_UNAVAILABLE',
    status: 'ok',
    timestamp: new Date().toISOString(),
  });
};
