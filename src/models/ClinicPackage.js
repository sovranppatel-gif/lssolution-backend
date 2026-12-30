import mongoose from "mongoose";

const packageFeatureSchema = new mongoose.Schema(
  {
    text: { type: String, required: true, trim: true, maxlength: 240 },
    highlighted: { type: Boolean, default: false },
  },
  { _id: false }
);

const clinicPackageSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 160 },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true, maxlength: 140 },
    shortDescription: { type: String, default: "", trim: true, maxlength: 500 },
    detailedDescription: { type: String, default: "", trim: true, maxlength: 10000 },
    category: { type: String, default: "", trim: true, maxlength: 120, index: true },
    price: { type: Number, default: 0, min: 0 },
    currency: { type: String, default: "INR", trim: true, uppercase: true, maxlength: 3 },
    pricePrefix: { type: String, default: "", trim: true, maxlength: 60 },
    priceSuffix: { type: String, default: "", trim: true, maxlength: 100 },
    pricingType: {
      type: String,
      enum: ["fixed", "starting", "price_on_request", "free", "negotiable"],
      default: "fixed",
      index: true,
    },
    billingCycle: {
      type: String,
      enum: ["one_time", "monthly", "quarterly", "half_yearly", "yearly", "custom", "contact"],
      default: "one_time",
      index: true,
    },
    customDurationValue: { type: Number, min: 1, default: null },
    customDurationUnit: { type: String, enum: ["days", "weeks", "months", "years", ""], default: "" },
    billingLabel: { type: String, default: "", trim: true, maxlength: 100 },
    setupFee: { type: Number, min: 0, default: 0 },
    additionalCharges: { type: [String], default: [] },
    additionalNote: { type: String, default: "", trim: true, maxlength: 500 },
    features: { type: [packageFeatureSchema], default: [] },
    ctaLabel: { type: String, default: "", trim: true, maxlength: 100 },
    ctaUrl: { type: String, default: "", trim: true, maxlength: 500 },
    featured: { type: Boolean, default: false, index: true },
    featuredBadge: { type: String, default: "", trim: true, maxlength: 80 },
    displayOrder: { type: Number, default: 0, min: 0, index: true },
    isActive: { type: Boolean, default: true, index: true },
    status: { type: String, enum: ["draft", "published", "archived"], default: "draft", index: true },
    publishedAt: { type: Date, default: null },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "AdminUser", default: null, select: false },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: "AdminUser", default: null, select: false },
  },
  {
    timestamps: true,
    toJSON: {
      transform: (_doc, ret) => {
        delete ret.createdBy;
        delete ret.updatedBy;
        return ret;
      },
    },
  }
);

clinicPackageSchema.index({ status: 1, isActive: 1, displayOrder: 1 });

export const ClinicPackage =
  mongoose.models.ClinicPackage || mongoose.model("ClinicPackage", clinicPackageSchema);
