import { Router } from "express";
import {
  changePassword,
  createAdminUser,
  forgotPassword,
  listAdminUsers,
  login,
  logout,
  me,
  refreshSession,
  resetPassword,
  updateAdminUser,
} from "../controllers/auth.controller.js";
import {
  authenticate,
  authorize,
  enforcePasswordChanged,
  optionalAuthenticate,
  ROLE_GROUPS,
} from "../middleware/auth.middleware.js";
import { loginRateLimiter } from "../middleware/rateLimit.middleware.js";
import { validateRequest } from "../middleware/validate.middleware.js";
import {
  changePasswordSchema,
  createAdminSchema,
  forgotPasswordSchema,
  loginSchema,
  resetPasswordSchema,
  updateAdminSchema,
} from "../validators/auth.validator.js";
import { idParamSchema } from "../validators/common.validator.js";

const router = Router();

router.post("/login", loginRateLimiter, validateRequest({ body: loginSchema }), login);
router.post("/refresh", refreshSession);
router.post("/logout", optionalAuthenticate, logout);
router.get("/me", authenticate, me);
router.post(
  "/change-password",
  authenticate,
  validateRequest({ body: changePasswordSchema }),
  changePassword
);
router.post(
  "/forgot-password",
  loginRateLimiter,
  validateRequest({ body: forgotPasswordSchema }),
  forgotPassword
);
router.post(
  "/reset-password",
  loginRateLimiter,
  validateRequest({ body: resetPasswordSchema }),
  resetPassword
);

/* Master Admin exclusive user management */
router.get(
  "/admins",
  authenticate,
  enforcePasswordChanged,
  authorize(...ROLE_GROUPS.MASTER_ONLY),
  listAdminUsers
);
router.post(
  "/admins",
  authenticate,
  enforcePasswordChanged,
  authorize(...ROLE_GROUPS.MASTER_ONLY),
  validateRequest({ body: createAdminSchema }),
  createAdminUser
);
router.patch(
  "/admins/:id",
  authenticate,
  enforcePasswordChanged,
  authorize(...ROLE_GROUPS.MASTER_ONLY),
  validateRequest({ params: idParamSchema, body: updateAdminSchema }),
  updateAdminUser
);

export default router;
