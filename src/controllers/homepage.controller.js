import { HomepageSection } from "../models/HomepageSection.js";
import { createCrudController } from "../utils/crudFactory.js";
import { ApiError } from "../utils/ApiError.js";
import { sendSuccess } from "../utils/ApiResponse.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { createRevision } from "../services/revision.service.js";
import { recordActivity } from "../services/activityLog.service.js";
import { invalidateCachePrefix } from "../services/cache.service.js";
import { notifyFrontendRevalidation } from "../services/revalidate.service.js";
import { emitContentUpdate } from "../services/realtime.service.js";
import { ROLE_GROUPS } from "../middleware/auth.middleware.js";

const crud = createCrudController({
  Model: HomepageSection,
  entityType: "HomepageSection",
  cachePrefix: "homepage",
  slugSourceField: "sectionKey",
  hasSlug: false,
  searchFields: ["sectionKey", "eyebrow", "title", "subtitle", "description"],
  allowedSortFields: ["displayOrder", "createdAt", "updatedAt", "sectionKey"],
  defaultSortBy: "displayOrder",
  publicFilter: { isVisible: true },
});

const upsertBySectionKey = asyncHandler(async (req, res) => {
  const sectionKey = String(req.params.sectionKey || "").trim();
  const body = { ...(req.validated?.body || req.body), sectionKey };
  const changeNote = body.changeNote || `Updated homepage section ${sectionKey}`;
  delete body.changeNote;

  if (
    (body.status === "published" || body.status === "archived") &&
    !ROLE_GROUPS.PUBLISHERS.includes(req.admin?.role)
  ) {
    throw new ApiError(403, "Only authorized publishers can publish or archive sections");
  }

  let doc = await HomepageSection.findOne({ sectionKey });
  const isNew = !doc;
  const wasVisible = Boolean(!isNew && doc.status === "published" && doc.isVisible !== false);
  if (!doc) {
    doc = new HomepageSection({
      ...body,
      sectionKey,
      createdBy: req.admin._id,
      updatedBy: req.admin._id,
    });
  } else {
    Object.assign(doc, body, { updatedBy: req.admin._id });
  }

  if (doc.status === "published" && !doc.publishedAt) {
    doc.publishedAt = new Date();
  }

  await doc.save();

  await createRevision({
    entityType: "HomepageSection",
    document: doc,
    action: isNew ? "create" : "update",
    changeNote,
    actorId: req.admin._id,
  });

  await recordActivity({
    actor: req.admin,
    action: isNew ? "create" : "update",
    resourceType: "HomepageSection",
    resourceId: doc._id,
    summary: `Saved homepage section "${sectionKey}"`,
    req,
  });

  invalidateCachePrefix("homepage");
  const nowVisible = doc.status === "published" && doc.isVisible !== false;
  if (wasVisible || nowVisible) {
    await emitContentUpdate({
      resource: "homepage",
      action: isNew ? "created" : nowVisible ? "updated" : "unpublished",
      slug: sectionKey,
    });
  }
  await notifyFrontendRevalidation({
    tags: ["homepage", "cms"],
    paths: ["/"],
  });

  return sendSuccess(res, {
    statusCode: isNew ? 201 : 200,
    message: `Homepage section "${sectionKey}" saved successfully`,
    data: doc,
  });
});

export const homepageController = {
  ...crud,
  upsertBySectionKey,
};
