import { seoController } from "../controllers/seo.controller.js";
import { buildCmsRouter } from "./cmsRouterFactory.js";
import { ROLE_GROUPS } from "../middleware/auth.middleware.js";
import { createSeoSchema, updateSeoSchema } from "../validators/content.validator.js";

export default buildCmsRouter({
  controller: seoController,
  createSchema: createSeoSchema,
  updateSchema: updateSeoSchema,
  hasSlug: false,
  writeRoles: ROLE_GROUPS.SENIOR_ADMINS,
  extraRoutes: (r) => {
    r.get("/route", seoController.getByRoutePath);
    r.get("/sitemap", seoController.getSitemapData);
  },
});
