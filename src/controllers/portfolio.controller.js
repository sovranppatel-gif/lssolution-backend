import { Portfolio } from "../models/Portfolio.js";
import { createCrudController } from "../utils/crudFactory.js";

export const portfolioController = createCrudController({
  Model: Portfolio,
  entityType: "Portfolio",
  cachePrefix: "portfolio",
  slugSourceField: "projectName",
  hasSlug: true,
  searchFields: ["projectName", "client", "category", "description", "itemType"],
  allowedSortFields: ["displayOrder", "createdAt", "updatedAt", "publishedAt", "projectName"],
  defaultSortBy: "displayOrder",
});
