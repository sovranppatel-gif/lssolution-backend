import mongoose from "mongoose";

const pageSectionSchema = new mongoose.Schema(
  {
    key: { type: String, required: true, trim: true },
    heading: { type: String, default: "", trim: true },
    body: { type: String, default: "", trim: true },
    items: { type: [mongoose.Schema.Types.Mixed], default: [] },
  },
  { _id: false }
);

const pageSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    pageType: {
      type: String,
      enum: ["about", "contact", "privacy_policy", "terms_and_conditions", "clinic_packages", "custom"],
      default: "custom",
      index: true,
    },
    heroEyebrow: { type: String, default: "", trim: true },
    heroTitle: { type: String, default: "", trim: true },
    heroDescription: { type: String, default: "", trim: true },
    heroImage: { type: String, default: "", trim: true },
    content: { type: String, default: "", trim: true },
    sections: { type: [pageSectionSchema], default: [] },
    seo: {
      metaTitle: { type: String, default: "", trim: true },
      metaDescription: { type: String, default: "", trim: true },
      ogImage: { type: String, default: "", trim: true },
    },
    status: {
      type: String,
      enum: ["draft", "published", "archived"],
      default: "published",
      index: true,
    },
    publishedAt: { type: Date, default: Date.now },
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

pageSchema.index({ status: 1, pageType: 1 });

export const Page = mongoose.models.Page || mongoose.model("Page", pageSchema);
