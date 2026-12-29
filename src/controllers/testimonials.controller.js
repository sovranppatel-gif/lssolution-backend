import { Testimonial } from "../models/Testimonial.js";
import { createCrudController } from "../utils/crudFactory.js";

export const testimonialsController = createCrudController({
  Model: Testimonial,
  entityType: "Testimonial",
  cachePrefix: "testimonials",
  slugSourceField: "clientName",
  hasSlug: false,
  searchFields: ["clientName", "company", "designation", "review"],
  allowedSortFields: ["displayOrder", "createdAt", "updatedAt", "rating"],
  defaultSortBy: "displayOrder",
  publicFilter: { approvalStatus: "approved" },
  extraFilterFields: ["approvalStatus"],
});
