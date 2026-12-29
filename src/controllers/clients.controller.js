import { Client } from "../models/Client.js";
import { createCrudController } from "../utils/crudFactory.js";

export const clientsController = createCrudController({
  Model: Client,
  entityType: "Client",
  cachePrefix: "clients",
  slugSourceField: "name",
  hasSlug: true,
  searchFields: ["name", "sector", "location", "description"],
  allowedSortFields: ["displayOrder", "createdAt", "updatedAt", "name"],
  defaultSortBy: "displayOrder",
});
