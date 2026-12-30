import { Router } from "express";
import { authenticate, authorize, enforcePasswordChanged } from "../middleware/auth.middleware.js";
import { validateRequest } from "../middleware/validate.middleware.js";
import { idParamSchema, listQuerySchema, slugParamSchema, statusPatchSchema } from "../validators/common.validator.js";
import {
  clinicPackageCrudController,
  getAdminClinicPackagePageSettings,
  getPublishedClinicPackageBySlug,
  getPublicClinicPackagePageSettings,
  listPublishedClinicPackages,
  reorderClinicPackages,
  updateClinicPackagePageSettings,
} from "../controllers/clinicPackages.controller.js";
import {
  clinicPackagePageSettingsSchema,
  createClinicPackageSchema,
  reorderClinicPackagesSchema,
  updateClinicPackageSchema,
} from "../validators/clinicPackage.validator.js";
import { buildCmsRouter } from "./cmsRouterFactory.js";

const router = Router();
const masterAdmin = [authenticate, enforcePasswordChanged, authorize("master_admin")];

router.get("/page-settings", getPublicClinicPackagePageSettings);
router.get("/slug/:slug", validateRequest({ params: slugParamSchema }), getPublishedClinicPackageBySlug);
router.get("/", listPublishedClinicPackages);

const cmsRouter = buildCmsRouter({
  controller: clinicPackageCrudController,
  createSchema: createClinicPackageSchema,
  updateSchema: updateClinicPackageSchema,
  entityType: "Clinic Package",
  readRoles: ["master_admin"],
  writeRoles: ["master_admin"],
  deleteRoles: ["master_admin"],
  publishRoles: ["master_admin"],
  publicFilter: { isActive: true },
  extraRoutes(adminRouter) {
    adminRouter.get("/admin/page-settings", ...masterAdmin, getAdminClinicPackagePageSettings);
    adminRouter.patch(
      "/admin/page-settings",
      ...masterAdmin,
      validateRequest({ body: clinicPackagePageSettingsSchema }),
      updateClinicPackagePageSettings
    );
    adminRouter.patch(
      "/admin/reorder",
      ...masterAdmin,
      validateRequest({ body: reorderClinicPackagesSchema }),
      reorderClinicPackages
    );
    adminRouter.get("/admin", ...masterAdmin, validateRequest({ query: listQuerySchema }), clinicPackageCrudController.listAdmin);
    adminRouter.get("/preview/:idOrSlug", ...masterAdmin, clinicPackageCrudController.previewByIdOrSlug);
    adminRouter.post("/", ...masterAdmin, validateRequest({ body: createClinicPackageSchema }), clinicPackageCrudController.create);
    adminRouter.get("/:id", ...masterAdmin, validateRequest({ params: idParamSchema }), clinicPackageCrudController.getById);
    adminRouter.patch("/:id/status", ...masterAdmin, validateRequest({ params: idParamSchema, body: statusPatchSchema }), clinicPackageCrudController.updateStatus);
    adminRouter.patch("/:id", ...masterAdmin, validateRequest({ params: idParamSchema, body: updateClinicPackageSchema }), clinicPackageCrudController.update);
    adminRouter.put("/:id", ...masterAdmin, validateRequest({ params: idParamSchema, body: updateClinicPackageSchema }), clinicPackageCrudController.update);
    adminRouter.delete("/:id", ...masterAdmin, validateRequest({ params: idParamSchema }), clinicPackageCrudController.remove);
  },
});

router.use(cmsRouter);

export default router;
