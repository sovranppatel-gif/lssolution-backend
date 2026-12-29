import mongoose from "mongoose";

const mediaReferenceSchema = new mongoose.Schema(
  {
    entityType: { type: String, required: true, trim: true },
    entityId: { type: mongoose.Schema.Types.ObjectId, required: true },
    field: { type: String, default: "", trim: true },
  },
  { _id: false }
);

const mediaSchema = new mongoose.Schema(
  {
    filename: { type: String, required: true, trim: true },
    originalName: { type: String, required: true, trim: true },
    mediaType: {
      type: String,
      enum: ["image", "video", "document"],
      required: true,
      index: true,
    },
    mimeType: { type: String, required: true, trim: true },
    size: { type: Number, required: true, min: 0 },
    storagePath: { type: String, required: true, trim: true },
    url: { type: String, required: true, trim: true },
    storageProvider: {
      type: String,
      enum: ["local", "vercel_blob"],
      default: "local",
    },
    blobPathname: { type: String, default: "", trim: true },
    altText: { type: String, default: "", trim: true },
    caption: { type: String, default: "", trim: true },
    folder: { type: String, default: "general", trim: true, index: true },
    references: { type: [mediaReferenceSchema], default: [] },
    uploadedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "AdminUser",
      default: null,
    },
  },
  { timestamps: true }
);

mediaSchema.index({ createdAt: -1 });
mediaSchema.index({ mediaType: 1, folder: 1 });

export const Media = mongoose.models.Media || mongoose.model("Media", mediaSchema);
