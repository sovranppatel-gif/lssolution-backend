import { pagesController } from "../controllers/pages.controller.js";
import { buildCmsRouter } from "./cmsRouterFactory.js";
import {
  createPageSchema,
  updatePageSchema,
} from "../validators/content.validator.js";

export default buildCmsRouter({
  controller: pagesController,
  createSchema: createPageSchema,
  updateSchema: updatePageSchema,
  hasSlug: true,
});
