import mongoose from "mongoose";

const navigationSchema = new mongoose.Schema(
  {
    label: { type: String, required: true, trim: true },
    url: { type: String, required: true, trim: true },
    location: {
      type: String,
      enum: ["header", "footer_quick", "footer_legal"],
      default: "header",
      index: true,
    },
    parentMenu: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Navigation",
      default: null,
    },
    displayOrder: { type: Number, default: 0, index: true },
    isVisible: { type: Boolean, default: true, index: true },
    isExternal: { type: Boolean, default: false },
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

navigationSchema.index({ location: 1, status: 1, isVisible: 1, displayOrder: 1 });

export const Navigation =
  mongoose.models.Navigation || mongoose.model("Navigation", navigationSchema);
