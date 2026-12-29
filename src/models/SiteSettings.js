import mongoose from "mongoose";

const coreValueSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    description: { type: String, default: "", trim: true },
  },
  { _id: false }
);

const socialLinkSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    key: { type: String, required: true, trim: true },
    url: { type: String, default: "", trim: true },
  },
  { _id: false }
);

const siteSettingsSchema = new mongoose.Schema(
  {
    singletonKey: {
      type: String,
      default: "default",
      unique: true,
    },
    companyName: { type: String, default: "LS Solutions", trim: true },
    positioning: { type: String, default: "", trim: true },
    primaryTagline: { type: String, default: "", trim: true },
    secondaryStatement: { type: String, default: "", trim: true },
    description: { type: String, default: "", trim: true },
    aboutContent: { type: [String], default: [] },
    vision: { type: String, default: "", trim: true },
    mission: { type: String, default: "", trim: true },
    coreValues: { type: [coreValueSchema], default: [] },
    contact: {
      phoneDisplay: { type: String, default: "", trim: true },
      phoneRaw: { type: String, default: "", trim: true },
      email: { type: String, default: "", trim: true },
      address: { type: String, default: "", trim: true },
      location: { type: String, default: "", trim: true },
      gstNumber: { type: String, default: "", trim: true },
    },
    whatsapp: {
      number: { type: String, default: "", trim: true },
      prefilledMessage: { type: String, default: "", trim: true },
    },
    branding: {
      logoUrl: { type: String, default: "/logo/ls-solutions-logo.png", trim: true },
      faviconUrl: { type: String, default: "/icon.png", trim: true },
      brandAssets: { type: [String], default: [] },
    },
    socialLinks: { type: [socialLinkSchema], default: [] },
    portfolioArchiveUrl: { type: String, default: "", trim: true },
    footerContent: {
      summary: { type: String, default: "", trim: true },
      copyrightText: {
        type: String,
        default: "© LS Solutions. All rights reserved.",
        trim: true,
      },
      registeredNotice: { type: String, default: "", trim: true },
    },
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

export const SiteSettings =
  mongoose.models.SiteSettings ||
  mongoose.model("SiteSettings", siteSettingsSchema);
