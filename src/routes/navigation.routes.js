import { navigationController } from "../controllers/navigation.controller.js";
import { buildCmsRouter } from "./cmsRouterFactory.js";
import { ROLE_GROUPS } from "../middleware/auth.middleware.js";
import {
  createNavigationSchema,
  updateNavigationSchema,
} from "../validators/content.validator.js";

export default buildCmsRouter({
  controller: navigationController,
  createSchema: createNavigationSchema,
  updateSchema: updateNavigationSchema,
  hasSlug: false,
  writeRoles: ROLE_GROUPS.SENIOR_ADMINS,
});
