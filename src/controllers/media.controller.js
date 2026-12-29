import { Media } from "../models/Media.js";
import { ApiError } from "../utils/ApiError.js";
import { sendSuccess } from "../utils/ApiResponse.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { buildPaginationMeta, parsePagination } from "../utils/pagination.js";
import { escapeRegex } from "../utils/sanitize.js";
import {
  buildGeneratedFilename,
  resolveMediaType,
} from "../middleware/upload.middleware.js";
import {
  deleteMediaSafely,
  findActiveMediaReferences,
  persistUploadedMediaFile,
} from "../services/media.service.js";
import { recordActivity } from "../services/activityLog.service.js";

export const listMedia = asyncHandler(async (req, res) => {
  const query = req.validated?.query || req.query;
  const pagination = parsePagination(query, {
    defaultSortBy: "createdAt",
    defaultSortOrder: "desc",
    allowedSortFields: ["createdAt", "size", "originalName", "mediaType"],
  });

  const filter = {};
  if (query.mediaType) filter.mediaType = query.mediaType;
  if (query.folder) filter.folder = query.folder;
  if (pagination.search) {
    const regex = new RegExp(escapeRegex(pagination.search), "i");
    filter.$or = [{ originalName: regex }, { altText: regex }, { caption: regex }];
  }

  const [items, total] = await Promise.all([
    Media.find(filter)
      .sort(pagination.sort)
      .skip(pagination.skip)
      .limit(pagination.limit)
      .lean(),
    Media.countDocuments(filter),
  ]);

  return sendSuccess(res, {
    message: "Media library fetched successfully",
    data: items,
    meta: buildPaginationMeta({
      total,
      page: pagination.page,
      limit: pagination.limit,
    }),
  });
});

export const getMediaById = asyncHandler(async (req, res) => {
  const id = req.validated?.params?.id || req.params.id;
  const doc = await Media.findById(id).lean();
  if (!doc) {
    throw new ApiError(404, "Media asset not found");
  }

  const activeReferences = await findActiveMediaReferences(doc);

  return sendSuccess(res, {
    message: "Media asset fetched successfully",
    data: { ...doc, activeReferences },
  });
});

export const uploadMedia = asyncHandler(async (req, res) => {
  if (!req.file) {
    throw new ApiError(400, "No media file uploaded");
  }

  const mediaType = resolveMediaType(req.file.mimetype);
  if (!mediaType) {
    throw new ApiError(422, "Unsupported uploaded media type");
  }

  const altText = typeof req.body?.altText === "string" ? req.body.altText.trim() : "";
  const caption = typeof req.body?.caption === "string" ? req.body.caption.trim() : "";
  const folder = typeof req.body?.folder === "string" && req.body.folder.trim()
    ? req.body.folder.trim()
    : "general";

  const generatedName = req.file.filename || buildGeneratedFilename(req.file.originalname);
  const stored = await persistUploadedMediaFile({
    file: req.file,
    filename: generatedName,
    folder,
  });

  const created = await Media.create({
    filename: stored.filename,
    originalName: req.file.originalname,
    mediaType,
    mimeType: req.file.mimetype,
    size: req.file.size,
    storagePath: stored.storagePath,
    url: stored.url,
    storageProvider: stored.storageProvider,
    blobPathname: stored.blobPathname,
    altText,
    caption,
    folder,
    uploadedBy: req.admin?._id || null,
  });

  await recordActivity({
    actor: req.admin,
    action: "media:upload",
    resourceType: "Media",
    resourceId: created._id,
    summary: `Uploaded media "${created.originalName}" (${created.mediaType})`,
    req,
  });

  return sendSuccess(res, {
    statusCode: 201,
    message: "Media uploaded successfully",
    data: created,
  });
});

export const updateMediaMetadata = asyncHandler(async (req, res) => {
  const id = req.validated?.params?.id || req.params.id;
  const updates = req.validated?.body || req.body;

  const updated = await Media.findByIdAndUpdate(
    id,
    { $set: updates },
    { new: true, runValidators: true }
  );

  if (!updated) {
    throw new ApiError(404, "Media asset not found");
  }

  await recordActivity({
    actor: req.admin,
    action: "media:update",
    resourceType: "Media",
    resourceId: updated._id,
    summary: `Updated media metadata for ${updated.originalName}`,
    req,
  });

  return sendSuccess(res, {
    message: "Media metadata updated successfully",
    data: updated,
  });
});

export const deleteMedia = asyncHandler(async (req, res) => {
  const id = req.validated?.params?.id || req.params.id;
  const deleted = await deleteMediaSafely(id);

  await recordActivity({
    actor: req.admin,
    action: "media:delete",
    resourceType: "Media",
    resourceId: deleted._id,
    summary: `Deleted media asset "${deleted.originalName}"`,
    req,
  });

  return sendSuccess(res, {
    message: "Media asset deleted successfully",
    data: { id: deleted._id },
  });
});
