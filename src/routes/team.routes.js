import { teamController } from "../controllers/team.controller.js";
import { buildCmsRouter } from "./cmsRouterFactory.js";
import {
  createTeamMemberSchema,
  updateTeamMemberSchema,
} from "../validators/content.validator.js";

export default buildCmsRouter({
  controller: teamController,
  createSchema: createTeamMemberSchema,
  updateSchema: updateTeamMemberSchema,
  hasSlug: true,
});
