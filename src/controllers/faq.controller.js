import { FAQ } from "../models/FAQ.js";
import { createCrudController } from "../utils/crudFactory.js";

export const faqController = createCrudController({
  Model: FAQ,
  entityType: "FAQ",
  cachePrefix: "faq",
  slugSourceField: "question",
  hasSlug: false,
  searchFields: ["question", "answer", "category", "serviceSlug"],
  allowedSortFields: ["displayOrder", "createdAt", "updatedAt", "category"],
  defaultSortBy: "displayOrder",
  publicFilter: { active: true },
  extraFilterFields: ["serviceSlug"],
});
