import mongoose from "mongoose";

const contentRevisionSchema = new mongoose.Schema(
  {
    entityType: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },
    entityId: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
      index: true,
    },
    version: {
      type: Number,
      required: true,
      min: 1,
    },
    action: {
      type: String,
      enum: ["create", "update", "publish", "archive", "restore"],
      default: "update",
    },
    changeNote: {
      type: String,
      default: "",
      trim: true,
    },
    snapshot: {
      type: mongoose.Schema.Types.Mixed,
      required: true,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "AdminUser",
      default: null,
    },
  },
  { timestamps: true }
);

contentRevisionSchema.index(
  { entityType: 1, entityId: 1, version: -1 },
  { unique: true }
);

export const ContentRevision =
  mongoose.models.ContentRevision ||
  mongoose.model("ContentRevision", contentRevisionSchema);
