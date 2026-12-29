import mongoose from "mongoose";

export const ENQUIRY_STATUSES = [
  "new",
  "contacted",
  "in_progress",
  "converted",
  "closed",
  "spam",
];

const enquirySchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 120 },
    email: { type: String, required: true, lowercase: true, trim: true, maxlength: 180 },
    phone: { type: String, required: true, trim: true, maxlength: 30 },
    company: { type: String, default: "", trim: true, maxlength: 150 },
    serviceInterest: { type: String, default: "", trim: true, maxlength: 160 },
    message: { type: String, required: true, trim: true, maxlength: 5000 },
    preferredContact: {
      type: String,
      enum: ["phone", "whatsapp", "email", "any"],
      default: "any",
    },
    sourcePage: { type: String, default: "/contact", trim: true },
    leadStatus: {
      type: String,
      enum: ENQUIRY_STATUSES,
      default: "new",
      index: true,
    },
    adminNotes: { type: String, default: "", trim: true, maxlength: 4000 },
    followUpDate: { type: Date, default: null, index: true },
    assignedTo: {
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

enquirySchema.index({ leadStatus: 1, createdAt: -1 });
enquirySchema.index({ name: "text", email: "text", company: "text", serviceInterest: "text" });

export const Enquiry =
  mongoose.models.Enquiry || mongoose.model("Enquiry", enquirySchema);
