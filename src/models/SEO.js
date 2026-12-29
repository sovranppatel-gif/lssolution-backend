import mongoose from "mongoose";

const seoSchema = new mongoose.Schema(
  {
    routePath: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      lowercase: true,
    },
    isDefaultGlobal: { type: Boolean, default: false, index: true },
    metaTitle: { type: String, required: true, trim: true },
    metaDescription: { type: String, required: true, trim: true },
    keywords: { type: [String], default: [] },
    ogImage: { type: String, default: "", trim: true },
    canonicalUrl: { type: String, default: "", trim: true },
    robots: {
      index: { type: Boolean, default: true },
      follow: { type: Boolean, default: true },
      rawDirective: { type: String, default: "index, follow", trim: true },
    },
    sitemap: {
      include: { type: Boolean, default: true },
      changefreq: {
        type: String,
        enum: ["always", "hourly", "daily", "weekly", "monthly", "yearly", "never"],
        default: "monthly",
      },
      priority: { type: Number, min: 0, max: 1, default: 0.8 },
    },
    structuredData: { type: mongoose.Schema.Types.Mixed, default: null },
    status: {
      type: String,
      enum: ["draft", "published", "archived"],
      default: "published",
      index: true,
    },
    publishedAt: { type: Date, default: Date.now },
    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "AdminUser",
      default: null,
    },
  },
  { timestamps: true }
);

seoSchema.index({ status: 1, isDefaultGlobal: 1 });

export const SEO = mongoose.models.SEO || mongoose.model("SEO", seoSchema);
