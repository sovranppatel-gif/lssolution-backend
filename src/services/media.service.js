import fs from "fs/promises";
import path from "path";
import { del, put } from "@vercel/blob";
import { getEnv } from "../config/env.js";
import { Media } from "../models/Media.js";
import { HomepageSection } from "../models/HomepageSection.js";
import { Service } from "../models/Service.js";
import { Expertise } from "../models/Expertise.js";
import { Portfolio } from "../models/Portfolio.js";
import { TeamMember } from "../models/TeamMember.js";
import { Client } from "../models/Client.js";
import { Testimonial } from "../models/Testimonial.js";
import { Blog } from "../models/Blog.js";
import { Page } from "../models/Page.js";
import { SiteSettings } from "../models/SiteSettings.js";
import { SEO } from "../models/SEO.js";
import { ApiError } from "../utils/ApiError.js";

/**
 * Checks whether a media URL is actively referenced in published CMS content.
 */
export async function findActiveMediaReferences(mediaDoc) {
  const candidates = [mediaDoc.url, mediaDoc.filename].filter(Boolean);
  if (!candidates.length) return [];

  const refs = [];
  if (Array.isArray(mediaDoc.references) && mediaDoc.references.length > 0) {
    refs.push(...mediaDoc.references);
  }

  const urlRegex = new RegExp(
    candidates.map((c) => c.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")
  );

  const checks = [
    ["HomepageSection", HomepageSection, { status: "published", $or: [{ "images.url": urlRegex }] }],
    ["Service", Service, { status: "published", featuredImage: urlRegex }],
    ["Expertise", Expertise, { status: "published", image: urlRegex }],
    ["Portfolio", Portfolio, { status: "published", $or: [{ thumbnail: urlRegex }, { gallery: urlRegex }] }],
    ["TeamMember", TeamMember, { status: "published", profileImage: urlRegex }],
    ["Client", Client, { status: "published", logo: urlRegex }],
    ["Testimonial", Testimonial, { status: "published", profileImage: urlRegex }],
    ["Blog", Blog, { status: "published", $or: [{ featuredImage: urlRegex }, { "seo.ogImage": urlRegex }] }],
    ["Page", Page, { status: "published", $or: [{ heroImage: urlRegex }, { "seo.ogImage": urlRegex }] }],
    ["SiteSettings", SiteSettings, { status: "published", $or: [{ "branding.logoUrl": urlRegex }, { "branding.faviconUrl": urlRegex }, { "branding.brandAssets": urlRegex }] }],
    ["SEO", SEO, { status: "published", ogImage: urlRegex }],
  ];

  await Promise.all(
    checks.map(async ([entityType, Model, query]) => {
      const hit = await Model.findOne(query).select("_id").lean();
      if (hit) {
        refs.push({ entityType, entityId: hit._id, field: "url" });
      }
    })
  );

  return refs;
}

/**
 * Persists uploaded buffer to Vercel Blob in cloud/serverless mode,
 * or accepts multer diskStorage file details locally.
 */
export async function persistUploadedMediaFile({
  file,
  filename,
  folder = "general",
}) {
  const { BLOB_READ_WRITE_TOKEN, IS_VERCEL } = getEnv();

  if (file.buffer) {
    if (!BLOB_READ_WRITE_TOKEN) {
      throw new ApiError(
        503,
        IS_VERCEL
          ? "Persistent cloud media storage is not configured. Set BLOB_READ_WRITE_TOKEN in Vercel Project Environment Variables."
          : "Memory upload requires BLOB_READ_WRITE_TOKEN to store media in cloud storage."
      );
    }

    const safeFolder = String(folder || "general")
      .toLowerCase()
      .replace(/[^a-z0-9/_-]+/g, "-")
      .replace(/^\/+|\/+$/g, "") || "general";
    const blobKey = `ls-solutions/${safeFolder}/${filename}`;

    const blob = await put(blobKey, file.buffer, {
      access: "public",
      contentType: file.mimetype,
      token: BLOB_READ_WRITE_TOKEN,
      addRandomSuffix: false,
    });

    return {
      filename,
      storagePath: blob.pathname || blobKey,
      url: blob.url,
      storageProvider: "vercel_blob",
      blobPathname: blob.pathname || blobKey,
    };
  }

  return {
    filename: file.filename,
    storagePath: file.path,
    url: `/uploads/${file.filename}`,
    storageProvider: "local",
    blobPathname: "",
  };
}

export async function deleteMediaSafely(mediaId) {
  const media = await Media.findById(mediaId);
  if (!media) {
    throw new ApiError(404, "Media asset not found");
  }

  const activeRefs = await findActiveMediaReferences(media);
  if (activeRefs.length > 0) {
    throw new ApiError(
      409,
      "Cannot delete media currently referenced by published content",
      activeRefs
    );
  }

  const { BLOB_READ_WRITE_TOKEN } = getEnv();
  const isBlob =
    media.storageProvider === "vercel_blob" ||
    /^https:\/\/[^/]*blob\.vercel-storage\.com\//i.test(media.url || "");

  if (isBlob) {
    if (!BLOB_READ_WRITE_TOKEN) {
      throw new ApiError(
        503,
        "Cannot delete cloud-stored media because BLOB_READ_WRITE_TOKEN is not configured."
      );
    }
    try {
      await del(media.url, { token: BLOB_READ_WRITE_TOKEN });
    } catch (err) {
      const msg = String(err?.message || "");
      if (!/not found|404/i.test(msg)) {
        throw err;
      }
    }
  } else if (media.storagePath && !media.storagePath.startsWith("http")) {
    try {
      await fs.unlink(path.resolve(media.storagePath));
    } catch (err) {
      if (err.code !== "ENOENT") {
        throw err;
      }
    }
  }

  await media.deleteOne();
  return media;
}
