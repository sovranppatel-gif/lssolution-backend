import mongoose from "mongoose";

export const HOMEPAGE_SECTION_KEYS = [
  "hero",
  "company_intro",
  "expertise",
  "services",
  "why_choose_us",
  "portfolio",
  "clients",
  "methodology",
  "team",
  "impact_metrics",
  "brand_promise",
  "final_cta",
];

const ctaButtonSchema = new mongoose.Schema(
  {
    label: { type: String, required: true, trim: true },
    href: { type: String, required: true, trim: true },
    variant: { type: String, default: "primary", trim: true },
    isExternal: { type: Boolean, default: false },
  },
  { _id: false }
);

const imageItemSchema = new mongoose.Schema(
  {
    url: { type: String, required: true, trim: true },
    alt: { type: String, default: "", trim: true },
    caption: { type: String, default: "", trim: true },
  },
  { _id: false }
);

const homepageSectionSchema = new mongoose.Schema(
  {
    sectionKey: {
      type: String,
      required: true,
      unique: true,
      enum: HOMEPAGE_SECTION_KEYS,
    },
    eyebrow: { type: String, default: "", trim: true },
    title: { type: String, required: true, trim: true },
    subtitle: { type: String, default: "", trim: true },
    description: { type: String, default: "", trim: true },
    images: { type: [imageItemSchema], default: [] },
    ctaButtons: { type: [ctaButtonSchema], default: [] },
    items: { type: [mongoose.Schema.Types.Mixed], default: [] },
    isVisible: { type: Boolean, default: true, index: true },
    displayOrder: { type: Number, required: true, default: 1, index: true },
    status: {
      type: String,
      enum: ["draft", "published", "archived"],
      default: "published",
      index: true,
    },
    publishedAt: { type: Date, default: Date.now },
    seo: {
      metaTitle: { type: String, default: "", trim: true },
      metaDescription: { type: String, default: "", trim: true },
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "AdminUser",
      default: null,
    },
    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "AdminUser",
      default: null,
    },
  },
  { timestamps: true }
);

homepageSectionSchema.index({ status: 1, isVisible: 1, displayOrder: 1 });

export const HomepageSection =
  mongoose.models.HomepageSection ||
  mongoose.model("HomepageSection", homepageSectionSchema);
