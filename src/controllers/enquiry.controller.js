import { Enquiry } from "../models/Enquiry.js";
import { ApiError } from "../utils/ApiError.js";
import { sendSuccess } from "../utils/ApiResponse.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { buildPaginationMeta, parsePagination } from "../utils/pagination.js";
import { escapeRegex } from "../utils/sanitize.js";
import { recordActivity } from "../services/activityLog.service.js";

export const submitEnquiry = asyncHandler(async (req, res) => {
  const data = req.validated.body;
  const created = await Enquiry.create({
    ...data,
    leadStatus: "new",
  });

  return sendSuccess(res, {
    statusCode: 201,
    message: "Thank you for contacting LS Solutions. Our team will reach out shortly.",
    data: {
      id: created._id,
      name: created.name,
      serviceInterest: created.serviceInterest,
      createdAt: created.createdAt,
    },
  });
});

export const listEnquiries = asyncHandler(async (req, res) => {
  const query = req.validated?.query || req.query;
  const pagination = parsePagination(query, {
    defaultSortBy: "createdAt",
    defaultSortOrder: "desc",
    allowedSortFields: ["createdAt", "updatedAt", "leadStatus", "followUpDate", "name"],
  });

  const filter = {};
  if (req.query.leadStatus) {
    filter.leadStatus = String(req.query.leadStatus).trim();
  }
  if (pagination.search) {
    const regex = new RegExp(escapeRegex(pagination.search), "i");
    filter.$or = [
      { name: regex },
      { email: regex },
      { company: regex },
      { phone: regex },
      { serviceInterest: regex },
    ];
  }

  const [items, total] = await Promise.all([
    Enquiry.find(filter)
      .sort(pagination.sort)
      .skip(pagination.skip)
      .limit(pagination.limit)
      .populate("assignedTo", "name email role")
      .lean(),
    Enquiry.countDocuments(filter),
  ]);

  return sendSuccess(res, {
    message: "Enquiries fetched successfully",
    data: items,
    meta: buildPaginationMeta({
      total,
      page: pagination.page,
      limit: pagination.limit,
    }),
  });
});

export const getEnquiryById = asyncHandler(async (req, res) => {
  const id = req.validated?.params?.id || req.params.id;
  const doc = await Enquiry.findById(id)
    .populate("assignedTo", "name email role")
    .lean();
  if (!doc) {
    throw new ApiError(404, "Enquiry not found");
  }
  return sendSuccess(res, {
    message: "Enquiry fetched successfully",
    data: doc,
  });
});

export const updateEnquiry = asyncHandler(async (req, res) => {
  const id = req.validated?.params?.id || req.params.id;
  const updates = req.validated.body;

  const updated = await Enquiry.findByIdAndUpdate(
    id,
    { $set: { ...updates, updatedBy: req.admin._id } },
    { new: true, runValidators: true }
  );

  if (!updated) {
    throw new ApiError(404, "Enquiry not found");
  }

  await recordActivity({
    actor: req.admin,
    action: "enquiry:update",
    resourceType: "Enquiry",
    resourceId: updated._id,
    summary: `Updated enquiry (${updated.name}) status to ${updated.leadStatus}`,
    req,
  });

  return sendSuccess(res, {
    message: "Enquiry updated successfully",
    data: updated,
  });
});

export const deleteEnquiry = asyncHandler(async (req, res) => {
  const id = req.validated?.params?.id || req.params.id;
  const deleted = await Enquiry.findByIdAndDelete(id);
  if (!deleted) {
    throw new ApiError(404, "Enquiry not found");
  }

  await recordActivity({
    actor: req.admin,
    action: "enquiry:delete",
    resourceType: "Enquiry",
    resourceId: deleted._id,
    summary: `Deleted enquiry from ${deleted.name}`,
    req,
  });

  return sendSuccess(res, {
    message: "Enquiry deleted successfully",
    data: { id: deleted._id },
  });
});
