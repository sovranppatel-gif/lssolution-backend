import mongoose from "mongoose";

const clientSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    shortCode: { type: String, default: "", trim: true },
    sector: { type: String, default: "", trim: true },
    location: { type: String, default: "", trim: true },
    logo: { type: String, default: "", trim: true },
    websiteUrl: { type: String, default: "", trim: true },
    description: { type: String, default: "", trim: true },
    displayOrder: { type: Number, default: 0, index: true },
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

clientSchema.index({ status: 1, displayOrder: 1 });

export const Client =
  mongoose.models.Client || mongoose.model("Client", clientSchema);
