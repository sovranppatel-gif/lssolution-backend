import { Router } from "express";
import {
  deleteEnquiry,
  getEnquiryById,
  listEnquiries,
  submitEnquiry,
  updateEnquiry,
} from "../controllers/enquiry.controller.js";
import {
  authenticate,
  authorize,
  enforcePasswordChanged,
  ROLE_GROUPS,
} from "../middleware/auth.middleware.js";
import { publicEnquiryLimiter } from "../middleware/rateLimit.middleware.js";
import { validateRequest } from "../middleware/validate.middleware.js";
import { idParamSchema, listQuerySchema } from "../validators/common.validator.js";
import {
  createEnquirySchema,
  updateEnquirySchema,
} from "../validators/content.validator.js";

const router = Router();

/* Public contact enquiry submission */
router.post(
  "/",
  publicEnquiryLimiter,
  validateRequest({ body: createEnquirySchema }),
  submitEnquiry
);

/* Protected admin lead management */
router.get(
  "/",
  authenticate,
  enforcePasswordChanged,
  authorize(...ROLE_GROUPS.ALL_ADMINS),
  validateRequest({ query: listQuerySchema }),
  listEnquiries
);

router.get(
  "/:id",
  authenticate,
  enforcePasswordChanged,
  authorize(...ROLE_GROUPS.ALL_ADMINS),
  validateRequest({ params: idParamSchema }),
  getEnquiryById
);

router.patch(
  "/:id",
  authenticate,
  enforcePasswordChanged,
  authorize(...ROLE_GROUPS.PUBLISHERS),
  validateRequest({ params: idParamSchema, body: updateEnquirySchema }),
  updateEnquiry
);

router.put(
  "/:id",
  authenticate,
  enforcePasswordChanged,
  authorize(...ROLE_GROUPS.PUBLISHERS),
  validateRequest({ params: idParamSchema, body: updateEnquirySchema }),
  updateEnquiry
);

router.delete(
  "/:id",
  authenticate,
  enforcePasswordChanged,
  authorize(...ROLE_GROUPS.SENIOR_ADMINS),
  validateRequest({ params: idParamSchema }),
  deleteEnquiry
);

export default router;
