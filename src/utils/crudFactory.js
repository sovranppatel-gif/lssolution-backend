import mongoose from "mongoose";
import { ApiError } from "./ApiError.js";
import { sendSuccess } from "./ApiResponse.js";
import { asyncHandler } from "./asyncHandler.js";
import { ensureUniqueSlug, generateSlug } from "./generateSlug.js";
import { buildPaginationMeta, parsePagination } from "./pagination.js";
import { escapeRegex } from "./sanitize.js";
import { recordActivity } from "../services/activityLog.service.js";
import {
  createRevision,
  listRevisions,
  restoreRevision,
} from "../services/revision.service.js";
import {
  getCache,
  invalidateCachePrefix,
  setCache,
} from "../services/cache.service.js";
import { notifyFrontendRevalidation } from "../services/revalidate.service.js";
import { emitContentUpdate } from "../services/realtime.service.js";
import { ROLE_GROUPS } from "../middleware/auth.middleware.js";

const REALTIME_RESOURCE_BY_PREFIX = {
  faq: "faqs",
  blog: "blogs",
};

function getRealtimeResource(cachePrefix) {
  return REALTIME_RESOURCE_BY_PREFIX[cachePrefix] || cachePrefix;
}

function isPubliclyVisibleDoc(doc) {
  if (!doc || doc.status !== "published") return false;
  if (doc.active === false || doc.isVisible === false) return false;
  if (doc.approvalStatus && doc.approvalStatus !== "approved") return false;
  return true;
}

const REVALIDATE_PATHS_BY_PREFIX = {
  clinicPackages: ["/clinic-packages"],
  homepage: ["/"],
  services: ["/", "/services", "/about", "/contact"],
  expertise: ["/", "/about", "/services"],
  portfolio: ["/", "/portfolio", "/services"],
  team: ["/"],
  clients: ["/", "/clients"],
  testimonials: ["/"],
  faq: ["/services"],
  blog: ["/", "/blogs"],
  pages: ["/about", "/contact", "/clinic-packages", "/privacy-policy", "/terms-and-conditions"],
  navigation: ["/"],
  seo: ["/", "/about", "/services", "/portfolio", "/clients", "/contact", "/clinic-packages"],
};

function assertPublisherIfNeeded(req, targetStatus, roles = ROLE_GROUPS.PUBLISHERS) {
  if (
    (targetStatus === "published" || targetStatus === "archived") &&
    !roles.includes(req.admin?.role)
  ) {
    throw new ApiError(
      403,
      "Only authorized publishers (master_admin, admin, content_manager) can publish or archive content"
    );
  }
}

export function createCrudController({
  Model,
  entityType,
  cachePrefix,
  slugSourceField = "title",
  hasSlug = true,
  searchFields = ["title"],
  allowedSortFields = ["displayOrder", "createdAt", "updatedAt", "publishedAt"],
  defaultSortBy = "displayOrder",
  defaultSortOrder = "asc",
  publicFilter = {},
  extraFilterFields = [],
  publishRoles = ROLE_GROUPS.PUBLISHERS,
}) {
  const listPublic = asyncHandler(async (req, res) => {
    const query = req.validated?.query || req.query;
    const isAdminPreview = Boolean(req.admin && query.preview === "true");

    if (!req.admin && query.preview === "true") {
      throw new ApiError(401, "Authentication required to preview draft content");
    }

    const pagination = parsePagination(query, {
      allowedSortFields,
      defaultSortBy,
      defaultSortOrder,
    });

    const filter = isAdminPreview
      ? {}
      : { ...publicFilter, status: "published" };

    if (isAdminPreview && query.status) {
      filter.status = query.status;
    }

    if (query.category) {
      filter.category = query.category;
    }
    if (query.featured !== undefined) {
      filter.featured = query.featured === "true";
    }
    if (query.active !== undefined) {
      filter.active = query.active === "true";
    }
    for (const field of extraFilterFields) {
      if (query[field] !== undefined && query[field] !== "") {
        filter[field] = query[field];
      }
    }

    if (pagination.search && searchFields.length > 0) {
      const regex = new RegExp(escapeRegex(pagination.search), "i");
      filter.$or = searchFields.map((field) => ({ [field]: regex }));
    }

    const cacheKey =
      !isAdminPreview ? `${cachePrefix}:list:${JSON.stringify({ filter, pagination })}` : null;
    if (cacheKey) {
      const cached = getCache(cacheKey);
      if (cached) {
        return sendSuccess(res, cached);
      }
    }

    const [items, total] = await Promise.all([
      Model.find(filter)
        .sort(pagination.sort)
        .skip(pagination.skip)
        .limit(pagination.limit)
        .lean(),
      Model.countDocuments(filter),
    ]);

    const payload = {
      message: `${entityType} list fetched successfully`,
      data: items,
      meta: buildPaginationMeta({
        total,
        page: pagination.page,
        limit: pagination.limit,
      }),
    };

    if (cacheKey) {
      setCache(cacheKey, payload);
    }

    return sendSuccess(res, payload);
  });

  const listAdmin = asyncHandler(async (req, res) => {
    const query = req.validated?.query || req.query;
    const pagination = parsePagination(query, {
      allowedSortFields,
      defaultSortBy,
      defaultSortOrder,
    });

    const filter = {};
    if (query.status) {
      filter.status = query.status;
    }
    if (query.category) {
      filter.category = query.category;
    }
    if (query.featured !== undefined) {
      filter.featured = query.featured === "true";
    }
    if (query.active !== undefined) {
      filter.active = query.active === "true";
    }
    for (const field of extraFilterFields) {
      if (query[field] !== undefined && query[field] !== "") {
        filter[field] = query[field];
      }
    }

    if (pagination.search && searchFields.length > 0) {
      const regex = new RegExp(escapeRegex(pagination.search), "i");
      filter.$or = searchFields.map((field) => ({ [field]: regex }));
    }

    const [items, total] = await Promise.all([
      Model.find(filter)
        .sort(pagination.sort)
        .skip(pagination.skip)
        .limit(pagination.limit)
        .lean(),
      Model.countDocuments(filter),
    ]);

    return sendSuccess(res, {
      message: `${entityType} admin list fetched successfully`,
      data: items,
      meta: buildPaginationMeta({
        total,
        page: pagination.page,
        limit: pagination.limit,
      }),
    });
  });

  const getById = asyncHandler(async (req, res) => {
    const id = req.validated?.params?.id || req.params.id;
    const isAdmin = Boolean(req.admin);
    const filter = isAdmin
      ? { _id: id }
      : { _id: id, ...publicFilter, status: "published" };

    const doc = await Model.findOne(filter).lean();
    if (!doc) {
      throw new ApiError(404, `${entityType} not found`);
    }

    return sendSuccess(res, {
      message: `${entityType} fetched successfully`,
      data: doc,
    });
  });

  const getBySlug = asyncHandler(async (req, res) => {
    if (!hasSlug) {
      throw new ApiError(404, `${entityType} does not support slug lookup`);
    }
    const slug = String(req.validated?.params?.slug || req.params.slug || "")
      .trim()
      .toLowerCase();

    const isAdminPreview = Boolean(req.admin && req.query.preview === "true");
    if (!req.admin && req.query.preview === "true") {
      throw new ApiError(401, "Authentication required for draft preview");
    }

    const filter = isAdminPreview
      ? { slug }
      : { slug, ...publicFilter, status: "published" };

    const doc = await Model.findOne(filter).lean();
    if (!doc) {
      throw new ApiError(404, `${entityType} not found`);
    }

    return sendSuccess(res, {
      message: `${entityType} fetched successfully`,
      data: doc,
    });
  });

  const previewByIdOrSlug = asyncHandler(async (req, res) => {
    const key = String(req.params.idOrSlug || "").trim();
    const isObjectId = mongoose.Types.ObjectId.isValid(key);
    const filter = isObjectId
      ? { _id: key }
      : hasSlug
      ? { slug: key.toLowerCase() }
      : { _id: key };

    const doc = await Model.findOne(filter).lean();
    if (!doc) {
      throw new ApiError(404, `${entityType} preview item not found`);
    }

    return sendSuccess(res, {
      message: `${entityType} preview fetched successfully`,
      data: doc,
    });
  });

  const create = asyncHandler(async (req, res) => {
    const body = { ...(req.validated?.body || req.body) };
    const changeNote = body.changeNote || "Initial creation";
    delete body.changeNote;

    assertPublisherIfNeeded(req, body.status, publishRoles);

    if (hasSlug) {
      if (body.slug) {
        const normalizedSlug = generateSlug(body.slug);
        const exists = await Model.exists({ slug: normalizedSlug });
        if (exists) {
          throw new ApiError(409, `Duplicate slug: "${normalizedSlug}" is already in use`);
        }
        body.slug = normalizedSlug;
      } else {
        body.slug = await ensureUniqueSlug(Model, body[slugSourceField] || entityType);
      }
    }

    if (body.status === "published" && !body.publishedAt) {
      body.publishedAt = new Date();
    }

    body.createdBy = req.admin?._id || null;
    body.updatedBy = req.admin?._id || null;

    const created = await Model.create(body);

    await createRevision({
      entityType,
      document: created,
      action: body.status === "published" ? "publish" : "create",
      changeNote,
      actorId: req.admin?._id || null,
    });

    await recordActivity({
      actor: req.admin,
      action: "create",
      resourceType: entityType,
      resourceId: created._id,
      summary: `Created ${entityType}: ${created[slugSourceField] || created.question || created._id}`,
      req,
    });

    invalidateCachePrefix(cachePrefix);
    if (isPubliclyVisibleDoc(created)) {
      await emitContentUpdate({
        resource: getRealtimeResource(cachePrefix),
        action: "created",
        slug: hasSlug ? created.slug : null,
      });
    }
    await notifyFrontendRevalidation({
      tags: [cachePrefix, "cms"],
      paths: REVALIDATE_PATHS_BY_PREFIX[cachePrefix] || ["/"],
    });

    return sendSuccess(res, {
      statusCode: 201,
      message: `${entityType} created successfully`,
      data: created,
    });
  });

  const update = asyncHandler(async (req, res) => {
    const id = req.validated?.params?.id || req.params.id;
    const body = { ...(req.validated?.body || req.body) };
    const changeNote = body.changeNote || "Content update";
    delete body.changeNote;

    if (body.status) {
      assertPublisherIfNeeded(req, body.status, publishRoles);
    }

    const existing = await Model.findById(id);
    if (!existing) {
      throw new ApiError(404, `${entityType} not found`);
    }

    const wasVisible = isPubliclyVisibleDoc(existing);

    if (hasSlug && body.slug) {
      const normalizedSlug = generateSlug(body.slug);
      const duplicate = await Model.exists({
        slug: normalizedSlug,
        _id: { $ne: existing._id },
      });
      if (duplicate) {
        throw new ApiError(409, `Duplicate slug: "${normalizedSlug}" is already in use`);
      }
      body.slug = normalizedSlug;
    }

    if (body.status === "published" && !existing.publishedAt) {
      body.publishedAt = new Date();
    }

    Object.assign(existing, body, { updatedBy: req.admin?._id || null });
    await existing.save();

    await createRevision({
      entityType,
      document: existing,
      action: body.status === "published" ? "publish" : "update",
      changeNote,
      actorId: req.admin?._id || null,
    });

    await recordActivity({
      actor: req.admin,
      action: "update",
      resourceType: entityType,
      resourceId: existing._id,
      summary: `Updated ${entityType}: ${existing[slugSourceField] || existing.question || existing._id}`,
      req,
    });

    invalidateCachePrefix(cachePrefix);
    const nowVisible = isPubliclyVisibleDoc(existing);
    if (wasVisible || nowVisible) {
      await emitContentUpdate({
        resource: getRealtimeResource(cachePrefix),
        action: !wasVisible && nowVisible
          ? "published"
          : wasVisible && !nowVisible
          ? "unpublished"
          : body.displayOrder !== undefined
          ? "reordered"
          : "updated",
        slug: nowVisible && hasSlug ? existing.slug : null,
      });
    }
    await notifyFrontendRevalidation({
      tags: [cachePrefix, "cms"],
      paths: REVALIDATE_PATHS_BY_PREFIX[cachePrefix] || ["/"],
    });

    return sendSuccess(res, {
      message: `${entityType} updated successfully`,
      data: existing,
    });
  });

  const updateStatus = asyncHandler(async (req, res) => {
    const id = req.validated?.params?.id || req.params.id;
    const { status, changeNote } = req.validated?.body || req.body;

    assertPublisherIfNeeded(req, status, publishRoles);

    const doc = await Model.findById(id);
    if (!doc) {
      throw new ApiError(404, `${entityType} not found`);
    }

    const wasVisible = isPubliclyVisibleDoc(doc);

    doc.status = status;
    if (status === "published") {
      doc.publishedAt = new Date();
    }
    doc.updatedBy = req.admin?._id || null;
    await doc.save();

    await createRevision({
      entityType,
      document: doc,
      action: status === "published" ? "publish" : status === "archived" ? "archive" : "update",
      changeNote: changeNote || `Status changed to ${status}`,
      actorId: req.admin?._id || null,
    });

    await recordActivity({
      actor: req.admin,
      action: `status:${status}`,
      resourceType: entityType,
      resourceId: doc._id,
      summary: `Changed ${entityType} status to ${status}`,
      req,
    });

    invalidateCachePrefix(cachePrefix);
    const nowVisible = isPubliclyVisibleDoc(doc);
    if (wasVisible || nowVisible) {
      await emitContentUpdate({
        resource: getRealtimeResource(cachePrefix),
        action: nowVisible ? "published" : "unpublished",
        slug: nowVisible && hasSlug ? doc.slug : null,
      });
    }
    await notifyFrontendRevalidation({
      tags: [cachePrefix, "cms"],
      paths: REVALIDATE_PATHS_BY_PREFIX[cachePrefix] || ["/"],
    });

    return sendSuccess(res, {
      message: `${entityType} status updated to ${status}`,
      data: doc,
    });
  });

  const remove = asyncHandler(async (req, res) => {
    const id = req.validated?.params?.id || req.params.id;
    const deleted = await Model.findByIdAndDelete(id);
    if (!deleted) {
      throw new ApiError(404, `${entityType} not found`);
    }

    await recordActivity({
      actor: req.admin,
      action: "delete",
      resourceType: entityType,
      resourceId: deleted._id,
      summary: `Deleted ${entityType}: ${deleted[slugSourceField] || deleted.question || deleted._id}`,
      req,
    });

    invalidateCachePrefix(cachePrefix);
    if (isPubliclyVisibleDoc(deleted)) {
      await emitContentUpdate({
        resource: getRealtimeResource(cachePrefix),
        action: "deleted",
      });
    }
    await notifyFrontendRevalidation({
      tags: [cachePrefix, "cms"],
      paths: REVALIDATE_PATHS_BY_PREFIX[cachePrefix] || ["/"],
    });

    return sendSuccess(res, {
      message: `${entityType} deleted successfully`,
      data: { id: deleted._id },
    });
  });

  const getRevisions = asyncHandler(async (req, res) => {
    const id = req.validated?.params?.id || req.params.id;
    const exists = await Model.exists({ _id: id });
    if (!exists) {
      throw new ApiError(404, `${entityType} not found`);
    }

    const revisions = await listRevisions({ entityType, entityId: id });
    return sendSuccess(res, {
      message: `${entityType} revisions fetched successfully`,
      data: revisions,
    });
  });

  const restoreFromRevision = asyncHandler(async (req, res) => {
    const { id, revisionId } = req.validated?.params || req.params;
    const beforeRestore = await Model.findById(id).lean();
    const wasVisible = isPubliclyVisibleDoc(beforeRestore);

    const restored = await restoreRevision({
      Model,
      entityType,
      entityId: id,
      revisionId,
      actorId: req.admin?._id || null,
    });

    await recordActivity({
      actor: req.admin,
      action: "restore",
      resourceType: entityType,
      resourceId: restored._id,
      summary: `Restored ${entityType} revision ${revisionId}`,
      req,
    });

    invalidateCachePrefix(cachePrefix);
    const nowVisible = isPubliclyVisibleDoc(restored);
    if (wasVisible || nowVisible) {
      await emitContentUpdate({
        resource: getRealtimeResource(cachePrefix),
        action: "restored",
        slug: nowVisible && hasSlug ? restored.slug : null,
      });
    }
    await notifyFrontendRevalidation({
      tags: [cachePrefix, "cms"],
      paths: REVALIDATE_PATHS_BY_PREFIX[cachePrefix] || ["/"],
    });

    return sendSuccess(res, {
      message: `${entityType} restored from revision`,
      data: restored,
    });
  });

  return {
    listPublic,
    listAdmin,
    getById,
    getBySlug,
    previewByIdOrSlug,
    create,
    update,
    updateStatus,
    remove,
    getRevisions,
    restoreFromRevision,
  };
}
