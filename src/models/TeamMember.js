import mongoose from "mongoose";

const teamMemberSchema = new mongoose.Schema(
  {
    fullName: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    designation: { type: String, required: true, trim: true },
    department: { type: String, required: true, trim: true, index: true },
    teamCategory: {
      type: String,
      enum: ["leadership", "co_founder", "management", "core_team"],
      default: "core_team",
      index: true,
    },
    roleTitle: { type: String, default: "", trim: true },
    location: { type: String, default: "", trim: true },
    profileImage: { type: String, default: "", trim: true },
    biography: { type: String, default: "", trim: true },
    bioDetails: { type: [String], default: [] },
    leadershipIntro: { type: String, default: "", trim: true },
    linkedIn: { type: String, default: "", trim: true },
    socialLinks: {
      twitter: { type: String, default: "", trim: true },
      instagram: { type: String, default: "", trim: true },
      website: { type: String, default: "", trim: true },
    },
    featured: { type: Boolean, default: false, index: true },
    displayOrder: { type: Number, default: 0, index: true },
    active: { type: Boolean, default: true, index: true },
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

teamMemberSchema.index({ status: 1, active: 1, displayOrder: 1 });

export const TeamMember =
  mongoose.models.TeamMember || mongoose.model("TeamMember", teamMemberSchema);
