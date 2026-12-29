import { ActivityLog } from "../models/ActivityLog.js";

export async function recordActivity({
  actor = null,
  action,
  resourceType,
  resourceId = "",
  summary = "",
  metadata = {},
  req = null,
}) {
  try {
    await ActivityLog.create({
      actor: actor?._id || null,
      actorEmail: actor?.email || "",
      actorRole: actor?.role || "",
      action,
      resourceType,
      resourceId: resourceId ? String(resourceId) : "",
      summary,
      metadata,
      ipAddress: req?.ip || req?.socket?.remoteAddress || "",
      userAgent: String(req?.get?.("user-agent") || "").slice(0, 250),
    });
  } catch (err) {
    // Activity logging should never crash a valid request if non-critical
    if (process.env.NODE_ENV !== "test") {
      console.error("[activityLog] Failed to record activity:", err.message);
    }
  }
}
