import mongoose from "mongoose";

const portfolioSchema = new mongoose.Schema(
  {
    projectName: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    client: { type: String, default: "", trim: true },
    category: { type: String, required: true, trim: true, index: true },
    secondaryCategories: { type: [String], default: [] },
    itemType: { type: String, default: "Capability Showcase", trim: true },
    description: { type: String, required: true, trim: true },
    thumbnail: { type: String, default: "", trim: true },
    gallery: { type: [String], default: [] },
    projectUrl: { type: String, default: "", trim: true },
    technologies: { type: [String], default: [] },
    scope: { type: [String], default: [] },
    outcomes: { type: [String], default: [] },
    profileContext: { type: String, default: "", trim: true },
    yearLabel: { type: String, default: "", trim: true },
    featured: { type: Boolean, default: false, index: true },
    displayOrder: { type: Number, default: 0, index: true },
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

portfolioSchema.index({ status: 1, featured: -1, displayOrder: 1 });
portfolioSchema.index({ projectName: "text", client: "text", description: "text", category: "text" });

export const Portfolio =
  mongoose.models.Portfolio || mongoose.model("Portfolio", portfolioSchema);
