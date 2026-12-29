import { ContentRevision } from "../models/ContentRevision.js";
import { ApiError } from "../utils/ApiError.js";

export async function createRevision({
  entityType,
  document,
  action = "update",
  changeNote = "",
  actorId = null,
}) {
  if (!document || !document._id) return null;

  const latest = await ContentRevision.findOne({
    entityType,
    entityId: document._id,
  })
    .sort({ version: -1 })
    .select("version")
    .lean();

  const nextVersion = (latest?.version || 0) + 1;
  const plain =
    typeof document.toObject === "function"
      ? document.toObject({ depopulate: true })
      : { ...document };

  delete plain._id;
  delete plain.__v;
  delete plain.createdAt;
  delete plain.updatedAt;

  return ContentRevision.create({
    entityType,
    entityId: document._id,
    version: nextVersion,
    action,
    changeNote,
    snapshot: plain,
    createdBy: actorId,
  });
}

export async function listRevisions({ entityType, entityId, limit = 25 }) {
  return ContentRevision.find({ entityType, entityId })
    .sort({ version: -1 })
    .limit(limit)
    .populate("createdBy", "name email role")
    .lean();
}

export async function restoreRevision({
  Model,
  entityType,
  entityId,
  revisionId,
  actorId = null,
}) {
  const revision = await ContentRevision.findOne({
    _id: revisionId,
    entityType,
    entityId,
  }).lean();

  if (!revision) {
    throw new ApiError(404, "Revision not found for this content item");
  }

  const target = await Model.findById(entityId);
  if (!target) {
    throw new ApiError(404, `${entityType} record not found`);
  }

  const snapshot = { ...revision.snapshot };
  delete snapshot._id;
  delete snapshot.createdAt;
  delete snapshot.updatedAt;

  Object.assign(target, snapshot, { updatedBy: actorId });
  await target.save();

  await createRevision({
    entityType,
    document: target,
    action: "restore",
    changeNote: `Restored from revision v${revision.version}`,
    actorId,
  });

  return target;
}
