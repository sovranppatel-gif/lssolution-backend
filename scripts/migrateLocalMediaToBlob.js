import fs from "fs/promises";
import path from "path";
import { put } from "@vercel/blob";
import { connectDB, disconnectDB } from "../src/config/db.js";
import { getEnv, validateEnv } from "../src/config/env.js";
import { Media } from "../src/models/Media.js";
import { HomepageSection } from "../src/models/HomepageSection.js";
import { Service } from "../src/models/Service.js";
import { Expertise } from "../src/models/Expertise.js";
import { Portfolio } from "../src/models/Portfolio.js";
import { TeamMember } from "../src/models/TeamMember.js";
import { Client } from "../src/models/Client.js";
import { Testimonial } from "../src/models/Testimonial.js";
import { Blog } from "../src/models/Blog.js";
import { Page } from "../src/models/Page.js";
import { SiteSettings } from "../src/models/SiteSettings.js";
import { SEO } from "../src/models/SEO.js";

/**
 * Non-destructive migration utility:
 * Uploads local src/uploads/* files referenced by Media records to Vercel Blob
 * and safely rewrites matching /uploads/<filename> URLs in MongoDB Atlas.
 *
 * Requires: MONGODB_URI and BLOB_READ_WRITE_TOKEN.
 */
async function migrateLocalMediaToBlob() {
  const env = validateEnv({ requireDatabase: true, requireSecrets: false });
  if (!env.BLOB_READ_WRITE_TOKEN) {
    throw new Error("BLOB_READ_WRITE_TOKEN is required to migrate media to Vercel Blob.");
  }

  await connectDB();

  const localMedia = await Media.find({
    storageProvider: { $ne: "vercel_blob" },
    url: { $regex: "^/uploads/" },
  });

  let migrated = 0;
  let skippedMissing = 0;

  for (const media of localMedia) {
    const filePath = media.storagePath
      ? path.resolve(media.storagePath)
      : path.join(env.UPLOAD_DIR, media.filename);

    let buffer;
    try {
      buffer = await fs.readFile(filePath);
    } catch (err) {
      if (err.code === "ENOENT") {
        console.warn(`[migrate-media] Local file not found on disk, skipping: ${filePath}`);
        skippedMissing += 1;
        continue;
      }
      throw err;
    }

    const oldUrl = media.url;
    const safeFolder = String(media.folder || "general")
      .toLowerCase()
      .replace(/[^a-z0-9/_-]+/g, "-") || "general";
    const blobKey = `ls-solutions/${safeFolder}/${media.filename}`;

    const blob = await put(blobKey, buffer, {
      access: "public",
      contentType: media.mimeType,
      token: env.BLOB_READ_WRITE_TOKEN,
      addRandomSuffix: false,
    });

    media.url = blob.url;
    media.storagePath = blob.pathname || blobKey;
    media.storageProvider = "vercel_blob";
    media.blobPathname = blob.pathname || blobKey;
    await media.save();

    // Safely update exact matching /uploads/<filename> references across CMS collections
    await Promise.all([
      Service.updateMany({ featuredImage: oldUrl }, { $set: { featuredImage: blob.url } }),
      Expertise.updateMany({ image: oldUrl }, { $set: { image: blob.url } }),
      Portfolio.updateMany({ thumbnail: oldUrl }, { $set: { thumbnail: blob.url } }),
      Portfolio.updateMany(
        { gallery: oldUrl },
        { $set: { "gallery.$[elem]": blob.url } },
        { arrayFilters: [{ elem: oldUrl }] }
      ),
      TeamMember.updateMany({ profileImage: oldUrl }, { $set: { profileImage: blob.url } }),
      Client.updateMany({ logo: oldUrl }, { $set: { logo: blob.url } }),
      Testimonial.updateMany({ profileImage: oldUrl }, { $set: { profileImage: blob.url } }),
      Blog.updateMany({ featuredImage: oldUrl }, { $set: { featuredImage: blob.url } }),
      Blog.updateMany({ "seo.ogImage": oldUrl }, { $set: { "seo.ogImage": blob.url } }),
      Page.updateMany({ heroImage: oldUrl }, { $set: { heroImage: blob.url } }),
      Page.updateMany({ "seo.ogImage": oldUrl }, { $set: { "seo.ogImage": blob.url } }),
      SiteSettings.updateMany({ "branding.logoUrl": oldUrl }, { $set: { "branding.logoUrl": blob.url } }),
      SiteSettings.updateMany({ "branding.faviconUrl": oldUrl }, { $set: { "branding.faviconUrl": blob.url } }),
      SEO.updateMany({ ogImage: oldUrl }, { $set: { ogImage: blob.url } }),
      HomepageSection.updateMany(
        { "images.url": oldUrl },
        { $set: { "images.$[elem].url": blob.url } },
        { arrayFilters: [{ "elem.url": oldUrl }] }
      ),
    ]);

    migrated += 1;
    console.log(`[migrate-media] Migrated ${oldUrl} -> ${blob.url}`);
  }

  console.log(
    `[migrate-media] Completed. Migrated: ${migrated}, Skipped missing files: ${skippedMissing}`
  );
  await disconnectDB();
}

migrateLocalMediaToBlob().catch(async (err) => {
  console.error("[migrate-media] Failed:", err.message);
  await disconnectDB();
  process.exit(1);
});
