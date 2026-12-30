import { ClinicPackage } from "../models/ClinicPackage.js";
import { ClinicPackagePageSettings } from "../models/ClinicPackagePageSettings.js";
import { createCrudController } from "../utils/crudFactory.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { sendSuccess } from "../utils/ApiResponse.js";
import { notifyFrontendRevalidation } from "../services/revalidate.service.js";
import { emitContentUpdate } from "../services/realtime.service.js";
import { invalidateCachePrefix } from "../services/cache.service.js";

export const clinicPackageCrudController = createCrudController({
  Model: ClinicPackage,
  entityType: "Clinic Package",
  cachePrefix: "clinicPackages",
  slugSourceField: "name",
  searchFields: ["name", "category", "shortDescription"],
  allowedSortFields: ["displayOrder", "createdAt", "updatedAt", "publishedAt", "name", "price"],
  defaultSortBy: "displayOrder",
  defaultSortOrder: "asc",
  publicFilter: { isActive: true },
  publishRoles: ["master_admin"],
});

export const listPublishedClinicPackages = asyncHandler(async (_req, res) => {
  const items = await ClinicPackage.find({ isActive: true, status: "published" })
    .sort({ displayOrder: 1, createdAt: 1 })
    .lean();
  return sendSuccess(res, { message: "Published clinic packages fetched successfully", data: items });
});

export const getPublishedClinicPackageBySlug = asyncHandler(async (req, res) => {
  const item = await ClinicPackage.findOne({
    slug: String(req.params.slug || "").trim().toLowerCase(),
    isActive: true,
    status: "published",
  }).lean();
  if (!item) return res.status(404).json({ success: false, message: "Clinic package not found", errors: [] });
  return sendSuccess(res, { message: "Clinic package fetched successfully", data: item });
});

export const getPublicClinicPackagePageSettings = asyncHandler(async (_req, res) => {
  const settings = await ClinicPackagePageSettings.findOne({ singletonKey: "clinic-packages", status: "published" }).lean();
  return sendSuccess(res, { message: "Clinic package page settings fetched successfully", data: settings });
});

export const getAdminClinicPackagePageSettings = asyncHandler(async (_req, res) => {
  const settings = await ClinicPackagePageSettings.findOneAndUpdate(
    { singletonKey: "clinic-packages" },
    { $setOnInsert: { singletonKey: "clinic-packages" } },
    { new: true, upsert: true, setDefaultsOnInsert: true }
  );
  return sendSuccess(res, { message: "Clinic package page settings fetched successfully", data: settings });
});

export const updateClinicPackagePageSettings = asyncHandler(async (req, res) => {
  const updates = { ...req.validated.body, updatedBy: req.admin._id };
  const settings = await ClinicPackagePageSettings.findOneAndUpdate(
    { singletonKey: "clinic-packages" },
    { $set: updates, $setOnInsert: { singletonKey: "clinic-packages" } },
    { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true }
  );
  await emitContentUpdate({ resource: "clinicPackages", action: "settings-updated" });
  await notifyFrontendRevalidation({ tags: ["clinicPackages"], paths: ["/clinic-packages"] });
  return sendSuccess(res, { message: "Clinic package page settings updated successfully", data: settings });
});

export const reorderClinicPackages = asyncHandler(async (req, res) => {
  const updates = req.validated.body.items;
  const operations = updates.map(({ id, displayOrder }) => ({
    updateOne: { filter: { _id: id }, update: { $set: { displayOrder, updatedBy: req.admin._id, updatedAt: new Date() } } },
  }));
  const result = await ClinicPackage.bulkWrite(operations, { ordered: true });
  invalidateCachePrefix("clinicPackages");
  await emitContentUpdate({ resource: "clinicPackages", action: "reordered" });
  await notifyFrontendRevalidation({ tags: ["clinicPackages"], paths: ["/clinic-packages"] });
  return sendSuccess(res, { message: "Clinic packages reordered successfully", data: { updated: result.modifiedCount } });
});
