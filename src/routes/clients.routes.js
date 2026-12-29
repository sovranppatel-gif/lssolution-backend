import { clientsController } from "../controllers/clients.controller.js";
import { buildCmsRouter } from "./cmsRouterFactory.js";
import {
  createClientSchema,
  updateClientSchema,
} from "../validators/content.validator.js";

export default buildCmsRouter({
  controller: clientsController,
  createSchema: createClientSchema,
  updateSchema: updateClientSchema,
  hasSlug: true,
});
