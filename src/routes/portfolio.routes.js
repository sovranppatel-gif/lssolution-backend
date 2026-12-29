import { portfolioController } from "../controllers/portfolio.controller.js";
import { buildCmsRouter } from "./cmsRouterFactory.js";
import {
  createPortfolioSchema,
  updatePortfolioSchema,
} from "../validators/content.validator.js";

export default buildCmsRouter({
  controller: portfolioController,
  createSchema: createPortfolioSchema,
  updateSchema: updatePortfolioSchema,
  hasSlug: true,
});
