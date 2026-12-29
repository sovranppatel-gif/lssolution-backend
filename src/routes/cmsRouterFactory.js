import { Router } from "express";
import {
  authenticate,
  authorize,
  enforcePasswordChanged,
  optionalAuthenticate,
  ROLE_GROUPS,
} from "../middleware/auth.middleware.js";
import { validateRequest } from "../middleware/validate.middleware.js";
import {
  idParamSchema,
  listQuerySchema,
  revisionParamsSchema,
  slugParamSchema,
  statusPatchSchema,
} from "../validators/common.validator.js";

export function buildCmsRouter({
  controller,
  createSchema,
  updateSchema,
  hasSlug = true,
  readRoles = ROLE_GROUPS.ALL_ADMINS,
  writeRoles = ROLE_GROUPS.ALL_ADMINS,
  deleteRoles = ROLE_GROUPS.SENIOR_ADMINS,
  extraRoutes = null,
}) {
  const router = Router();

  if (typeof extraRoutes === "function") {
    extraRoutes(router);
  }

  /* Protected admin management routes (must precede /:id) */
  router.get(
    "/admin",
    authenticate,
    enforcePasswordChanged,
    authorize(...readRoles),
    validateRequest({ query: listQuerySchema }),
    controller.listAdmin
  );

  router.get(
    "/preview/:idOrSlug",
    authenticate,
    enforcePasswordChanged,
    authorize(...readRoles),
    controller.previewByIdOrSlug
  );

  /* Public read endpoints (drafts excluded unless authenticated ?preview=true) */
  router.get(
    "/",
    optionalAuthenticate,
    validateRequest({ query: listQuerySchema }),
    controller.listPublic
  );

  if (hasSlug) {
    router.get(
      "/slug/:slug",
      optionalAuthenticate,
      validateRequest({ params: slugParamSchema }),
      controller.getBySlug
    );
  }

  router.get(
    "/:id",
    optionalAuthenticate,
    validateRequest({ params: idParamSchema }),
    controller.getById
  );

  /* Protected CMS write & publishing workflow endpoints */
  router.post(
    "/",
    authenticate,
    enforcePasswordChanged,
    authorize(...writeRoles),
    validateRequest({ body: createSchema }),
    controller.create
  );

  router.put(
    "/:id",
    authenticate,
    enforcePasswordChanged,
    authorize(...writeRoles),
    validateRequest({ params: idParamSchema, body: updateSchema }),
    controller.update
  );

  router.patch(
    "/:id",
    authenticate,
    enforcePasswordChanged,
    authorize(...writeRoles),
    validateRequest({ params: idParamSchema, body: updateSchema }),
    controller.update
  );

  router.patch(
    "/:id/status",
    authenticate,
    enforcePasswordChanged,
    authorize(...ROLE_GROUPS.PUBLISHERS),
    validateRequest({ params: idParamSchema, body: statusPatchSchema }),
    controller.updateStatus
  );

  router.get(
    "/:id/revisions",
    authenticate,
    enforcePasswordChanged,
    authorize(...readRoles),
    validateRequest({ params: idParamSchema }),
    controller.getRevisions
  );

  router.post(
    "/:id/revisions/:revisionId/restore",
    authenticate,
    enforcePasswordChanged,
    authorize(...ROLE_GROUPS.PUBLISHERS),
    validateRequest({ params: revisionParamsSchema }),
    controller.restoreFromRevision
  );

  router.delete(
    "/:id",
    authenticate,
    enforcePasswordChanged,
    authorize(...deleteRoles),
    validateRequest({ params: idParamSchema }),
    controller.remove
  );

  return router;
}
