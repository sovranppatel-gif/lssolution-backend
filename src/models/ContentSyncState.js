import mongoose from "mongoose";

const contentSyncStateSchema = new mongoose.Schema(
  {
    singletonKey: {
      type: String,
      required: true,
      unique: true,
      default: "versions",
    },
    versions: {
      homepage: { type: Number, default: 0 },
      company: { type: Number, default: 0 },
      navigation: { type: Number, default: 0 },
      team: { type: Number, default: 0 },
      services: { type: Number, default: 0 },
      clinicPackages: { type: Number, default: 0 },
      expertise: { type: Number, default: 0 },
      portfolio: { type: Number, default: 0 },
      clients: { type: Number, default: 0 },
      testimonials: { type: Number, default: 0 },
      faqs: { type: Number, default: 0 },
      blogs: { type: Number, default: 0 },
      pages: { type: Number, default: 0 },
      seo: { type: Number, default: 0 },
    },
  },
  { timestamps: true }
);

export const ContentSyncState =
  mongoose.models.ContentSyncState ||
  mongoose.model("ContentSyncState", contentSyncStateSchema);
