import { servicesController } from "../controllers/services.controller.js";
import { buildCmsRouter } from "./cmsRouterFactory.js";
import {
  createServiceSchema,
  updateServiceSchema,
} from "../validators/service.validator.js";

export default buildCmsRouter({
  controller: servicesController,
  createSchema: createServiceSchema,
  updateSchema: updateServiceSchema,
  hasSlug: true,
});
