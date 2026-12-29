import { SiteSettings } from "../models/SiteSettings.js";
import { ApiError } from "../utils/ApiError.js";
import { sendSuccess } from "../utils/ApiResponse.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { recordActivity } from "../services/activityLog.service.js";
import { createRevision, listRevisions } from "../services/revision.service.js";
import { getCache, invalidateCachePrefix, setCache } from "../services/cache.service.js";
import { notifyFrontendRevalidation } from "../services/revalidate.service.js";
import { emitContentUpdate } from "../services/realtime.service.js";
import { ROLE_GROUPS } from "../middleware/auth.middleware.js";

const CACHE_KEY = "settings:public";

async function getOrInitSettings() {
  let doc = await SiteSettings.findOne({ singletonKey: "default" });
  if (!doc) {
    doc = await SiteSettings.create({ singletonKey: "default" });
  }
  return doc;
}

export const getPublicSettings = asyncHandler(async (req, res) => {
  const isAdminPreview = Boolean(req.admin && req.query.preview === "true");
  if (!req.admin && req.query.preview === "true") {
    throw new ApiError(401, "Authentication required for draft preview");
  }

  if (!isAdminPreview) {
    const cached = getCache(CACHE_KEY);
    if (cached) {
      return sendSuccess(res, cached);
    }
  }

  const filter = isAdminPreview
    ? { singletonKey: "default" }
    : { singletonKey: "default", status: "published" };

  const settings = await SiteSettings.findOne(filter).lean();
  if (!settings) {
    throw new ApiError(404, "Published site settings not found");
  }

  const payload = {
    message: "Site settings fetched successfully",
    data: settings,
  };

  if (!isAdminPreview) {
    setCache(CACHE_KEY, payload);
  }

  return sendSuccess(res, payload);
});

export const getPublicCompanyProfile = asyncHandler(async (_req, res) => {
  const cacheKey = "settings:company";
  const cached = getCache(cacheKey);
  if (cached) {
    return sendSuccess(res, cached);
  }

  const settings = await SiteSettings.findOne({
    singletonKey: "default",
    status: "published",
  }).lean();

  if (!settings) {
    throw new ApiError(404, "Company profile not found");
  }

  const companyData = {
    companyName: settings.companyName,
    positioning: settings.positioning,
    primaryTagline: settings.primaryTagline,
    secondaryStatement: settings.secondaryStatement,
    description: settings.description,
    aboutContent: settings.aboutContent,
    vision: settings.vision,
    mission: settings.mission,
    coreValues: settings.coreValues,
    contact: settings.contact,
    whatsapp: settings.whatsapp,
    branding: settings.branding,
    socialLinks: settings.socialLinks,
    portfolioArchiveUrl: settings.portfolioArchiveUrl,
    footerContent: settings.footerContent,
  };

  const payload = {
    message: "Company profile fetched successfully",
    data: companyData,
  };

  setCache(cacheKey, payload);
  return sendSuccess(res, payload);
});

export const updateSiteSettings = asyncHandler(async (req, res) => {
  const body = { ...(req.validated?.body || req.body) };
  const changeNote = body.changeNote || "Updated site settings";
  delete body.changeNote;

  if (
    (body.status === "published" || body.status === "archived") &&
    !ROLE_GROUPS.PUBLISHERS.includes(req.admin?.role)
  ) {
    throw new ApiError(403, "Only publishers may publish or archive site settings");
  }

  const doc = await getOrInitSettings();
  const wasPublished = doc.status === "published";

  if (body.contact) {
    doc.contact = { ...(doc.contact?.toObject?.() || doc.contact), ...body.contact };
    delete body.contact;
  }
  if (body.whatsapp) {
    doc.whatsapp = { ...(doc.whatsapp?.toObject?.() || doc.whatsapp), ...body.whatsapp };
    delete body.whatsapp;
  }
  if (body.branding) {
    doc.branding = { ...(doc.branding?.toObject?.() || doc.branding), ...body.branding };
    delete body.branding;
  }
  if (body.footerContent) {
    doc.footerContent = {
      ...(doc.footerContent?.toObject?.() || doc.footerContent),
      ...body.footerContent,
    };
    delete body.footerContent;
  }

  if (body.status === "published") {
    doc.publishedAt = new Date();
  }

  Object.assign(doc, body, { updatedBy: req.admin._id });
  await doc.save();

  await createRevision({
    entityType: "SiteSettings",
    document: doc,
    action: "update",
    changeNote,
    actorId: req.admin._id,
  });

  await recordActivity({
    actor: req.admin,
    action: "update",
    resourceType: "SiteSettings",
    resourceId: doc._id,
    summary: "Updated site settings / company profile",
    req,
  });

  invalidateCachePrefix("settings:");
  if (wasPublished || doc.status === "published") {
    await emitContentUpdate({
      resource: "company",
      action: doc.status === "published" ? "updated" : "unpublished",
    });
  }
  await notifyFrontendRevalidation({
    tags: ["settings", "company", "cms"],
    paths: ["/", "/about", "/contact", "/clinic-packages", "/services", "/portfolio", "/clients"],
  });

  return sendSuccess(res, {
    message: "Site settings updated successfully",
    data: doc,
  });
});

export const getSettingsRevisions = asyncHandler(async (_req, res) => {
  const doc = await getOrInitSettings();
  const revisions = await listRevisions({
    entityType: "SiteSettings",
    entityId: doc._id,
  });
  return sendSuccess(res, {
    message: "Settings revisions fetched successfully",
    data: revisions,
  });
});
