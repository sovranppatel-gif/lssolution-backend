import { Service } from "../models/Service.js";
import { createCrudController } from "../utils/crudFactory.js";

export const servicesController = createCrudController({
  Model: Service,
  entityType: "Service",
  cachePrefix: "services",
  slugSourceField: "title",
  hasSlug: true,
  searchFields: ["title", "category", "shortDescription", "fullDescription"],
  allowedSortFields: ["displayOrder", "createdAt", "updatedAt", "publishedAt", "title"],
  defaultSortBy: "displayOrder",
});
