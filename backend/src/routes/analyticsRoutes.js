import { Router } from 'express';
import {
  getActivityLogs,
  getDashboardAnalytics,
  getStorageAnalytics,
} from '../controllers/analyticsController.js';
import { requireAuth } from '../middleware/auth.js';
import { requireOrgContext } from '../middleware/tenant.js';

const router = Router();

router.use(requireAuth, requireOrgContext());

router.get('/dashboard', getDashboardAnalytics);
router.get('/storage', getStorageAnalytics);
router.get('/activity', getActivityLogs);

export default router;
