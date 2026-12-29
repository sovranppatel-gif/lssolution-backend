import mongoose from "mongoose";

const expertiseSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    description: { type: String, required: true, trim: true },
    image: { type: String, default: "", trim: true },
    icon: { type: String, default: "", trim: true },
    linkedService: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Service",
      default: null,
    },
    linkedServiceSlug: { type: String, default: "", trim: true },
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

expertiseSchema.index({ status: 1, displayOrder: 1 });

export const Expertise =
  mongoose.models.Expertise || mongoose.model("Expertise", expertiseSchema);
