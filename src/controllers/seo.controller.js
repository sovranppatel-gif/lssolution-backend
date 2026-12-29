import { SEO } from "../models/SEO.js";
import { Service } from "../models/Service.js";
import { Blog } from "../models/Blog.js";
import { Page } from "../models/Page.js";
import { createCrudController } from "../utils/crudFactory.js";
import { sendSuccess } from "../utils/ApiResponse.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { ApiError } from "../utils/ApiError.js";

const crud = createCrudController({
  Model: SEO,
  entityType: "SEO",
  cachePrefix: "seo",
  slugSourceField: "routePath",
  hasSlug: false,
  searchFields: ["routePath", "metaTitle", "metaDescription"],
  allowedSortFields: ["routePath", "createdAt", "updatedAt"],
  defaultSortBy: "routePath",
});

const getByRoutePath = asyncHandler(async (req, res) => {
  const routePath = String(req.query.path || "/").trim().toLowerCase();
  const specific = await SEO.findOne({ routePath, status: "published" }).lean();
  const fallback = await SEO.findOne({
    isDefaultGlobal: true,
    status: "published",
  }).lean();

  if (!specific && !fallback) {
    throw new ApiError(404, `No SEO configuration found for ${routePath}`);
  }

  return sendSuccess(res, {
    message: "SEO metadata fetched successfully",
    data: specific || fallback,
  });
});

const getSitemapData = asyncHandler(async (_req, res) => {
  const [seoEntries, services, blogs, pages] = await Promise.all([
    SEO.find({ status: "published", "sitemap.include": true })
      .select("routePath sitemap updatedAt")
      .lean(),
    Service.find({ status: "published" }).select("slug updatedAt").lean(),
    Blog.find({ status: "published" }).select("slug updatedAt").lean(),
    Page.find({ status: "published" }).select("slug updatedAt").lean(),
  ]);

  const urls = [
    ...seoEntries.map((s) => ({
      path: s.routePath,
      changefreq: s.sitemap?.changefreq || "monthly",
      priority: s.sitemap?.priority ?? 0.8,
      lastmod: s.updatedAt,
    })),
    ...services.map((s) => ({
      path: `/services/${s.slug}`,
      changefreq: "monthly",
      priority: 0.85,
      lastmod: s.updatedAt,
    })),
    ...blogs.map((b) => ({
      path: `/blogs/${b.slug}`,
      changefreq: "weekly",
      priority: 0.7,
      lastmod: b.updatedAt,
    })),
    ...pages.map((p) => ({
      path: p.slug === "home" ? "/" : `/${p.slug}`,
      changefreq: "monthly",
      priority: 0.8,
      lastmod: p.updatedAt,
    })),
  ];

  return sendSuccess(res, {
    message: "Sitemap entries generated successfully",
    data: urls,
  });
});

export const seoController = {
  ...crud,
  getByRoutePath,
  getSitemapData,
};
