import { Blog } from "../models/Blog.js";
import { createCrudController } from "../utils/crudFactory.js";

export const blogController = createCrudController({
  Model: Blog,
  entityType: "Blog",
  cachePrefix: "blog",
  slugSourceField: "title",
  hasSlug: true,
  searchFields: ["title", "excerpt", "content", "author", "category", "tags"],
  allowedSortFields: ["publishedAt", "createdAt", "updatedAt", "title"],
  defaultSortBy: "publishedAt",
  defaultSortOrder: "desc",
});
