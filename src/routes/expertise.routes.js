import { expertiseController } from "../controllers/expertise.controller.js";
import { buildCmsRouter } from "./cmsRouterFactory.js";
import {
  createExpertiseSchema,
  updateExpertiseSchema,
} from "../validators/content.validator.js";

export default buildCmsRouter({
  controller: expertiseController,
  createSchema: createExpertiseSchema,
  updateSchema: updateExpertiseSchema,
  hasSlug: true,
});
