import { Navigation } from "../models/Navigation.js";
import { createCrudController } from "../utils/crudFactory.js";

export const navigationController = createCrudController({
  Model: Navigation,
  entityType: "Navigation",
  cachePrefix: "navigation",
  slugSourceField: "label",
  hasSlug: false,
  searchFields: ["label", "url", "location"],
  allowedSortFields: ["displayOrder", "createdAt", "updatedAt", "label"],
  defaultSortBy: "displayOrder",
  publicFilter: { isVisible: true },
  extraFilterFields: ["location"],
});
