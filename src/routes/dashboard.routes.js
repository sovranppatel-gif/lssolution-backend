import { Router } from "express";
import {
  getActivityLogs,
  getDashboardOverview,
  getDashboardStats,
} from "../controllers/dashboard.controller.js";
import {
  authenticate,
  authorize,
  enforcePasswordChanged,
  ROLE_GROUPS,
} from "../middleware/auth.middleware.js";
import { validateRequest } from "../middleware/validate.middleware.js";
import { listQuerySchema } from "../validators/common.validator.js";

const router = Router();

router.use(authenticate, enforcePasswordChanged, authorize(...ROLE_GROUPS.ALL_ADMINS));

router.get("/dashboard", getDashboardOverview);
router.get("/dashboard/stats", getDashboardStats);
router.get("/activity-logs", validateRequest({ query: listQuerySchema }), getActivityLogs);

export default router;
