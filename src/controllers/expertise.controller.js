import { Expertise } from "../models/Expertise.js";
import { createCrudController } from "../utils/crudFactory.js";

export const expertiseController = createCrudController({
  Model: Expertise,
  entityType: "Expertise",
  cachePrefix: "expertise",
  slugSourceField: "title",
  hasSlug: true,
  searchFields: ["title", "description", "linkedServiceSlug"],
  allowedSortFields: ["displayOrder", "createdAt", "updatedAt", "title"],
  defaultSortBy: "displayOrder",
});
