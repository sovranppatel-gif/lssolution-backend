import { Page } from "../models/Page.js";
import { createCrudController } from "../utils/crudFactory.js";

export const pagesController = createCrudController({
  Model: Page,
  entityType: "Page",
  cachePrefix: "pages",
  slugSourceField: "title",
  hasSlug: true,
  searchFields: ["title", "slug", "heroTitle", "content"],
  allowedSortFields: ["createdAt", "updatedAt", "publishedAt", "title"],
  defaultSortBy: "createdAt",
  defaultSortOrder: "asc",
  extraFilterFields: ["pageType"],
});
