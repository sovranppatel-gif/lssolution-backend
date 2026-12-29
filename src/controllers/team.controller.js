import { TeamMember } from "../models/TeamMember.js";
import { createCrudController } from "../utils/crudFactory.js";

export const teamController = createCrudController({
  Model: TeamMember,
  entityType: "TeamMember",
  cachePrefix: "team",
  slugSourceField: "fullName",
  hasSlug: true,
  searchFields: ["fullName", "designation", "department", "roleTitle", "location"],
  allowedSortFields: ["displayOrder", "createdAt", "updatedAt", "fullName"],
  defaultSortBy: "displayOrder",
  publicFilter: { active: true },
  extraFilterFields: ["department", "teamCategory"],
});
