import { Router } from "express";
import {
  getPublicCompanyProfile,
  getPublicSettings,
  getSettingsRevisions,
  updateSiteSettings,
} from "../controllers/settings.controller.js";
import {
  authenticate,
  authorize,
  enforcePasswordChanged,
  optionalAuthenticate,
  ROLE_GROUPS,
} from "../middleware/auth.middleware.js";
import { validateRequest } from "../middleware/validate.middleware.js";
import { updateSiteSettingsSchema } from "../validators/content.validator.js";

export function createCompanyRouter() {
  const router = Router();
  router.get("/", getPublicCompanyProfile);
  router.put(
    "/",
    authenticate,
    enforcePasswordChanged,
    authorize(...ROLE_GROUPS.SENIOR_ADMINS),
    validateRequest({ body: updateSiteSettingsSchema }),
    updateSiteSettings
  );
  router.patch(
    "/",
    authenticate,
    enforcePasswordChanged,
    authorize(...ROLE_GROUPS.SENIOR_ADMINS),
    validateRequest({ body: updateSiteSettingsSchema }),
    updateSiteSettings
  );
  return router;
}

const settingsRouter = Router();
settingsRouter.get("/", optionalAuthenticate, getPublicSettings);
settingsRouter.put(
  "/",
  authenticate,
  enforcePasswordChanged,
  authorize(...ROLE_GROUPS.MASTER_ONLY),
  validateRequest({ body: updateSiteSettingsSchema }),
  updateSiteSettings
);
settingsRouter.patch(
  "/",
  authenticate,
  enforcePasswordChanged,
  authorize(...ROLE_GROUPS.MASTER_ONLY),
  validateRequest({ body: updateSiteSettingsSchema }),
  updateSiteSettings
);
settingsRouter.get(
  "/revisions",
  authenticate,
  enforcePasswordChanged,
  authorize(...ROLE_GROUPS.MASTER_ONLY),
  getSettingsRevisions
);

export default settingsRouter;
