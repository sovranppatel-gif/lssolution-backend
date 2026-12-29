import { faqController } from "../controllers/faq.controller.js";
import { buildCmsRouter } from "./cmsRouterFactory.js";
import {
  createFaqSchema,
  updateFaqSchema,
} from "../validators/content.validator.js";

export default buildCmsRouter({
  controller: faqController,
  createSchema: createFaqSchema,
  updateSchema: updateFaqSchema,
  hasSlug: false,
});
