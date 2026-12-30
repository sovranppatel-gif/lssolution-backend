import mongoose from "mongoose";

const clinicPackagePageSettingsSchema = new mongoose.Schema(
  {
    singletonKey: { type: String, default: "clinic-packages", unique: true, immutable: true },
    pageTitle: { type: String, default: "Clinic Growth Packages", trim: true, maxlength: 160 },
    subtitle: { type: String, default: "Choose the Right Growth Plan for Your Practice", trim: true, maxlength: 220 },
    description: { type: String, default: "", trim: true, maxlength: 1000 },
    heroHeading: { type: String, default: "Growth Packages Built for Doctors & Clinics.", trim: true, maxlength: 220 },
    heroDescription: { type: String, default: "", trim: true, maxlength: 1000 },
    heroBadge: { type: String, default: "Healthcare & Clinic Solutions", trim: true, maxlength: 120 },
    ctaHeading: { type: String, default: "Ready to Grow Patient Trust & Clinic Enquiries?", trim: true, maxlength: 220 },
    ctaDescription: { type: String, default: "", trim: true, maxlength: 1000 },
    ctaButtonText: { type: String, default: "Book a Consultation", trim: true, maxlength: 100 },
    ctaButtonUrl: { type: String, default: "/contact", trim: true, maxlength: 500 },
    seoTitle: { type: String, default: "Doctors & Clinic Growth Packages", trim: true, maxlength: 160 },
    seoDescription: { type: String, default: "", trim: true, maxlength: 400 },
    seoKeywords: { type: [String], default: [] },
    ogImage: { type: String, default: "/images/service-digital.jpg", trim: true, maxlength: 500 },
    status: { type: String, enum: ["draft", "published"], default: "published", index: true },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: "AdminUser", default: null, select: false },
  },
  { timestamps: true }
);

export const ClinicPackagePageSettings =
  mongoose.models.ClinicPackagePageSettings ||
  mongoose.model("ClinicPackagePageSettings", clinicPackagePageSettingsSchema);
