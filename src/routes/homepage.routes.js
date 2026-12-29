import { homepageController } from "../controllers/homepage.controller.js";
import { buildCmsRouter } from "./cmsRouterFactory.js";
import {
  authenticate,
  authorize,
  enforcePasswordChanged,
  ROLE_GROUPS,
} from "../middleware/auth.middleware.js";
import { validateRequest } from "../middleware/validate.middleware.js";
import {
  createHomepageSectionSchema,
  updateHomepageSectionSchema,
} from "../validators/content.validator.js";

const router = buildCmsRouter({
  controller: homepageController,
  createSchema: createHomepageSectionSchema,
  updateSchema: updateHomepageSectionSchema,
  hasSlug: false,
  extraRoutes: (r) => {
    r.put(
      "/section/:sectionKey",
      authenticate,
      enforcePasswordChanged,
      authorize(...ROLE_GROUPS.ALL_ADMINS),
      validateRequest({ body: updateHomepageSectionSchema }),
      homepageController.upsertBySectionKey
    );
  },
});

export default router;
