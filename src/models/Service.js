import mongoose from "mongoose";

const capabilitySchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    description: { type: String, default: "", trim: true },
  },
  { _id: false }
);

const serviceSchema = new mongoose.Schema(
  {
    number: { type: String, default: "", trim: true },
    title: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    category: { type: String, default: "", trim: true, index: true },
    shortDescription: { type: String, required: true, trim: true },
    fullDescription: { type: String, default: "", trim: true },
    heroSubtitle: { type: String, default: "", trim: true },
    featuredImage: { type: String, default: "", trim: true },
    icon: { type: String, default: "", trim: true },
    features: { type: [String], default: [] },
    benefits: { type: [capabilitySchema], default: [] },
    approach: { type: [String], default: [] },
    categories: { type: [String], default: [] },
    relatedSlugs: { type: [String], default: [] },
    seoTitle: { type: String, default: "", trim: true },
    seoDescription: { type: String, default: "", trim: true },
    status: {
      type: String,
      enum: ["draft", "published", "archived"],
      default: "published",
      index: true,
    },
    publishedAt: { type: Date, default: Date.now },
    displayOrder: { type: Number, default: 0, index: true },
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

serviceSchema.index({ status: 1, displayOrder: 1 });
serviceSchema.index({ title: "text", shortDescription: "text", fullDescription: "text" });

export const Service =
  mongoose.models.Service || mongoose.model("Service", serviceSchema);
