import { blogController } from "../controllers/blog.controller.js";
import { buildCmsRouter } from "./cmsRouterFactory.js";
import {
  createBlogSchema,
  updateBlogSchema,
} from "../validators/content.validator.js";

export default buildCmsRouter({
  controller: blogController,
  createSchema: createBlogSchema,
  updateSchema: updateBlogSchema,
  hasSlug: true,
});
