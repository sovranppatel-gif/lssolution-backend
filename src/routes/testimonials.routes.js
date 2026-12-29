import { testimonialsController } from "../controllers/testimonials.controller.js";
import { buildCmsRouter } from "./cmsRouterFactory.js";
import {
  createTestimonialSchema,
  updateTestimonialSchema,
} from "../validators/content.validator.js";

export default buildCmsRouter({
  controller: testimonialsController,
  createSchema: createTestimonialSchema,
  updateSchema: updateTestimonialSchema,
  hasSlug: false,
});
