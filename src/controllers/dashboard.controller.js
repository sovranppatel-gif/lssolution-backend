import { Service } from "../models/Service.js";
import { Portfolio } from "../models/Portfolio.js";
import { TeamMember } from "../models/TeamMember.js";
import { Client } from "../models/Client.js";
import { Testimonial } from "../models/Testimonial.js";
import { Blog } from "../models/Blog.js";
import { Enquiry } from "../models/Enquiry.js";
import { Page } from "../models/Page.js";
import { HomepageSection } from "../models/HomepageSection.js";
import { Expertise } from "../models/Expertise.js";
import { FAQ } from "../models/FAQ.js";
import { Media } from "../models/Media.js";
import { ActivityLog } from "../models/ActivityLog.js";
import { sendSuccess } from "../utils/ApiResponse.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { buildPaginationMeta, parsePagination } from "../utils/pagination.js";

async function collectDashboardStats() {
  const [
    totalServices,
    totalPortfolio,
    totalTeamMembers,
    totalClients,
    totalTestimonials,
    totalBlogs,
    totalEnquiries,
    newEnquiries,
    publishedPages,
    totalMedia,
    draftBreakdown,
    recentActivities,
  ] = await Promise.all([
    Service.countDocuments(),
    Portfolio.countDocuments(),
    TeamMember.countDocuments({ active: true }),
    Client.countDocuments(),
    Testimonial.countDocuments(),
    Blog.countDocuments(),
    Enquiry.countDocuments(),
    Enquiry.countDocuments({ leadStatus: "new" }),
    Page.countDocuments({ status: "published" }),
    Media.countDocuments(),
    Promise.all([
      HomepageSection.countDocuments({ status: "draft" }),
      Service.countDocuments({ status: "draft" }),
      Expertise.countDocuments({ status: "draft" }),
      Portfolio.countDocuments({ status: "draft" }),
      TeamMember.countDocuments({ status: "draft" }),
      Client.countDocuments({ status: "draft" }),
      Testimonial.countDocuments({ status: "draft" }),
      FAQ.countDocuments({ status: "draft" }),
      Blog.countDocuments({ status: "draft" }),
      Page.countDocuments({ status: "draft" }),
    ]),
    ActivityLog.find({})
      .sort({ createdAt: -1 })
      .limit(12)
      .populate("actor", "name email role")
      .lean(),
  ]);

  const draftContent = draftBreakdown.reduce((sum, count) => sum + count, 0);

  return {
    counts: {
      totalServices,
      totalPortfolioProjects: totalPortfolio,
      totalTeamMembers,
      totalClients,
      totalTestimonials,
      totalBlogPosts: totalBlogs,
      totalEnquiries,
      newEnquiries,
      publishedPages,
      totalMedia,
      draftContent,
    },
    recentActivities,
  };
}

export const getDashboardOverview = asyncHandler(async (_req, res) => {
  const overview = await collectDashboardStats();
  return sendSuccess(res, {
    message: "Dashboard overview fetched successfully",
    data: overview,
  });
});

export const getDashboardStats = asyncHandler(async (_req, res) => {
  const { counts } = await collectDashboardStats();
  return sendSuccess(res, {
    message: "Dashboard statistics fetched successfully",
    data: counts,
  });
});

export const getActivityLogs = asyncHandler(async (req, res) => {
  const query = req.validated?.query || req.query;
  const pagination = parsePagination(query, {
    defaultSortBy: "createdAt",
    defaultSortOrder: "desc",
    allowedSortFields: ["createdAt", "action", "resourceType"],
  });

  const filter = {};
  if (query.resourceType) filter.resourceType = query.resourceType;
  if (query.action) filter.action = query.action;

  const [logs, total] = await Promise.all([
    ActivityLog.find(filter)
      .sort(pagination.sort)
      .skip(pagination.skip)
      .limit(pagination.limit)
      .populate("actor", "name email role")
      .lean(),
    ActivityLog.countDocuments(filter),
  ]);

  return sendSuccess(res, {
    message: "Activity logs fetched successfully",
    data: logs,
    meta: buildPaginationMeta({
      total,
      page: pagination.page,
      limit: pagination.limit,
    }),
  });
});
