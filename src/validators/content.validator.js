import { z } from "zod";
import { HOMEPAGE_SECTION_KEYS } from "../models/HomepageSection.js";
import { ENQUIRY_STATUSES } from "../models/Enquiry.js";
import {
  assetUrlOrPathSchema,
  objectIdSchema,
  publishStatusSchema,
  slugSchema,
} from "./common.validator.js";

const seoMetaBlock = z
  .object({
    metaTitle: z.string().trim().max(180).optional().default(""),
    metaDescription: z.string().trim().max(500).optional().default(""),
    ogImage: assetUrlOrPathSchema.optional().default(""),
  })
  .optional();

/* A. Homepage Sections */
export const createHomepageSectionSchema = z.object({
  sectionKey: z.enum(HOMEPAGE_SECTION_KEYS),
  eyebrow: z.string().trim().max(160).optional().default(""),
  title: z.string().trim().min(1, "Section title is required").max(260),
  subtitle: z.string().trim().max(500).optional().default(""),
  description: z.string().trim().max(3000).optional().default(""),
  images: z
    .array(
      z.object({
        url: assetUrlOrPathSchema,
        alt: z.string().trim().max(240).optional().default(""),
        caption: z.string().trim().max(240).optional().default(""),
      })
    )
    .optional()
    .default([]),
  ctaButtons: z
    .array(
      z.object({
        label: z.string().trim().min(1).max(80),
        href: z.string().trim().min(1).max(240),
        variant: z.string().trim().max(40).optional().default("primary"),
        isExternal: z.boolean().optional().default(false),
      })
    )
    .optional()
    .default([]),
  items: z.array(z.any()).optional().default([]),
  isVisible: z.boolean().optional().default(true),
  displayOrder: z.coerce.number().int().min(1).optional().default(1),
  status: publishStatusSchema.optional().default("draft"),
  seo: seoMetaBlock,
  changeNote: z.string().trim().max(240).optional(),
});

export const updateHomepageSectionSchema = createHomepageSectionSchema.partial();

/* B & P. Company & Site Settings */
export const updateSiteSettingsSchema = z
  .object({
    companyName: z.string().trim().min(1).max(160).optional(),
    positioning: z.string().trim().max(300).optional(),
    primaryTagline: z.string().trim().max(200).optional(),
    secondaryStatement: z.string().trim().max(200).optional(),
    description: z.string().trim().max(4000).optional(),
    aboutContent: z.array(z.string().trim().max(2000)).optional(),
    vision: z.string().trim().max(1000).optional(),
    mission: z.string().trim().max(1000).optional(),
    coreValues: z
      .array(
        z.object({
          title: z.string().trim().min(1).max(120),
          description: z.string().trim().max(600).optional().default(""),
        })
      )
      .optional(),
    contact: z
      .object({
        phoneDisplay: z.string().trim().max(40).optional(),
        phoneRaw: z.string().trim().max(40).optional(),
        email: z.string().trim().email().or(z.literal("")).optional(),
        address: z.string().trim().max(400).optional(),
        location: z.string().trim().max(200).optional(),
        gstNumber: z.string().trim().max(30).optional(),
      })
      .optional(),
    whatsapp: z
      .object({
        number: z.string().trim().max(30).optional(),
        prefilledMessage: z.string().trim().max(400).optional(),
      })
      .optional(),
    branding: z
      .object({
        logoUrl: assetUrlOrPathSchema.optional(),
        faviconUrl: assetUrlOrPathSchema.optional(),
        brandAssets: z.array(assetUrlOrPathSchema).optional(),
      })
      .optional(),
    socialLinks: z
      .array(
        z.object({
          name: z.string().trim().min(1).max(60),
          key: z.string().trim().min(1).max(60),
          url: assetUrlOrPathSchema.optional().default(""),
        })
      )
      .optional(),
    portfolioArchiveUrl: assetUrlOrPathSchema.optional(),
    footerContent: z
      .object({
        summary: z.string().trim().max(1000).optional(),
        copyrightText: z.string().trim().max(240).optional(),
        registeredNotice: z.string().trim().max(240).optional(),
      })
      .optional(),
    status: publishStatusSchema.optional(),
    changeNote: z.string().trim().max(240).optional(),
  })
  .refine((val) => Object.keys(val).length > 0, {
    message: "Settings update payload cannot be empty",
  });

/* D. Expertise */
export const createExpertiseSchema = z.object({
  title: z.string().trim().min(2).max(160),
  slug: slugSchema.optional(),
  description: z.string().trim().min(10).max(1000),
  image: assetUrlOrPathSchema.optional().default(""),
  icon: z.string().trim().max(80).optional().default(""),
  linkedService: objectIdSchema.nullable().optional().default(null),
  linkedServiceSlug: z.string().trim().max(140).optional().default(""),
  status: publishStatusSchema.optional().default("draft"),
  displayOrder: z.coerce.number().int().min(0).optional().default(0),
  changeNote: z.string().trim().max(240).optional(),
});

export const updateExpertiseSchema = createExpertiseSchema.partial();

/* E. Portfolio */
export const createPortfolioSchema = z.object({
  projectName: z.string().trim().min(2).max(200),
  slug: slugSchema.optional(),
  client: z.string().trim().max(180).optional().default(""),
  category: z.string().trim().min(2).max(100),
  secondaryCategories: z.array(z.string().trim().max(100)).optional().default([]),
  itemType: z.string().trim().max(100).optional().default("Capability Showcase"),
  description: z.string().trim().min(10).max(5000),
  thumbnail: assetUrlOrPathSchema.optional().default(""),
  gallery: z.array(assetUrlOrPathSchema).optional().default([]),
  projectUrl: assetUrlOrPathSchema.optional().default(""),
  technologies: z.array(z.string().trim().max(80)).optional().default([]),
  scope: z.array(z.string().trim().max(200)).optional().default([]),
  outcomes: z.array(z.string().trim().max(250)).optional().default([]),
  profileContext: z.string().trim().max(1000).optional().default(""),
  yearLabel: z.string().trim().max(80).optional().default(""),
  featured: z.boolean().optional().default(false),
  displayOrder: z.coerce.number().int().min(0).optional().default(0),
  status: publishStatusSchema.optional().default("draft"),
  seo: seoMetaBlock,
  changeNote: z.string().trim().max(240).optional(),
});

export const updatePortfolioSchema = createPortfolioSchema.partial();

/* F. Team Members */
export const createTeamMemberSchema = z.object({
  fullName: z.string().trim().min(2).max(140),
  slug: slugSchema.optional(),
  designation: z.string().trim().min(2).max(140),
  department: z.string().trim().min(2).max(100),
  teamCategory: z
    .enum(["leadership", "co_founder", "management", "core_team"])
    .optional()
    .default("core_team"),
  roleTitle: z.string().trim().max(220).optional().default(""),
  location: z.string().trim().max(140).optional().default(""),
  profileImage: assetUrlOrPathSchema.optional().default(""),
  biography: z.string().trim().max(4000).optional().default(""),
  bioDetails: z.array(z.string().trim().max(2000)).optional().default([]),
  leadershipIntro: z.string().trim().max(1000).optional().default(""),
  linkedIn: assetUrlOrPathSchema.optional().default(""),
  socialLinks: z
    .object({
      twitter: assetUrlOrPathSchema.optional().default(""),
      instagram: assetUrlOrPathSchema.optional().default(""),
      website: assetUrlOrPathSchema.optional().default(""),
    })
    .optional(),
  featured: z.boolean().optional().default(false),
  displayOrder: z.coerce.number().int().min(0).optional().default(0),
  active: z.boolean().optional().default(true),
  status: publishStatusSchema.optional().default("draft"),
  changeNote: z.string().trim().max(240).optional(),
});

export const updateTeamMemberSchema = createTeamMemberSchema.partial();

/* G. Clients */
export const createClientSchema = z.object({
  name: z.string().trim().min(2).max(200),
  slug: slugSchema.optional(),
  shortCode: z.string().trim().max(12).optional().default(""),
  sector: z.string().trim().max(160).optional().default(""),
  location: z.string().trim().max(140).optional().default(""),
  logo: assetUrlOrPathSchema.optional().default(""),
  websiteUrl: assetUrlOrPathSchema.optional().default(""),
  description: z.string().trim().max(1500).optional().default(""),
  displayOrder: z.coerce.number().int().min(0).optional().default(0),
  status: publishStatusSchema.optional().default("draft"),
  changeNote: z.string().trim().max(240).optional(),
});

export const updateClientSchema = createClientSchema.partial();

/* H. Testimonials */
export const createTestimonialSchema = z.object({
  clientName: z.string().trim().min(2).max(140),
  designation: z.string().trim().max(140).optional().default(""),
  company: z.string().trim().max(180).optional().default(""),
  profileImage: assetUrlOrPathSchema.optional().default(""),
  review: z.string().trim().min(10).max(3000),
  rating: z.coerce.number().int().min(1).max(5).optional().default(5),
  approvalStatus: z.enum(["pending", "approved", "rejected"]).optional().default("pending"),
  status: publishStatusSchema.optional().default("draft"),
  displayOrder: z.coerce.number().int().min(0).optional().default(0),
  changeNote: z.string().trim().max(240).optional(),
});

export const updateTestimonialSchema = createTestimonialSchema.partial();

/* I. FAQs */
export const createFaqSchema = z.object({
  question: z.string().trim().min(5).max(500),
  answer: z.string().trim().min(5).max(4000),
  category: z.string().trim().max(120).optional().default("General"),
  serviceSlug: z.string().trim().max(140).optional().default(""),
  displayOrder: z.coerce.number().int().min(0).optional().default(0),
  active: z.boolean().optional().default(true),
  status: publishStatusSchema.optional().default("draft"),
  changeNote: z.string().trim().max(240).optional(),
});

export const updateFaqSchema = createFaqSchema.partial();

/* J. Blogs */
export const createBlogSchema = z.object({
  title: z.string().trim().min(3).max(220),
  slug: slugSchema.optional(),
  excerpt: z.string().trim().max(600).optional().default(""),
  content: z.string().trim().min(20).max(50000),
  featuredImage: assetUrlOrPathSchema.optional().default(""),
  author: z.string().trim().max(120).optional().default("LS Solutions Editorial"),
  category: z.string().trim().max(100).optional().default("Insights"),
  tags: z.array(z.string().trim().max(60)).optional().default([]),
  seo: seoMetaBlock,
  status: publishStatusSchema.optional().default("draft"),
  publishedAt: z.coerce.date().nullable().optional(),
  changeNote: z.string().trim().max(240).optional(),
});

export const updateBlogSchema = createBlogSchema.partial();

/* K. Pages */
export const createPageSchema = z.object({
  title: z.string().trim().min(2).max(200),
  slug: slugSchema.optional(),
  pageType: z
    .enum(["about", "contact", "privacy_policy", "terms_and_conditions", "clinic_packages", "custom"])
    .optional()
    .default("custom"),
  heroEyebrow: z.string().trim().max(140).optional().default(""),
  heroTitle: z.string().trim().max(260).optional().default(""),
  heroDescription: z.string().trim().max(1000).optional().default(""),
  heroImage: assetUrlOrPathSchema.optional().default(""),
  content: z.string().trim().max(50000).optional().default(""),
  sections: z
    .array(
      z.object({
        key: z.string().trim().min(1).max(100),
        heading: z.string().trim().max(260).optional().default(""),
        body: z.string().trim().max(15000).optional().default(""),
        items: z.array(z.any()).optional().default([]),
      })
    )
    .optional()
    .default([]),
  seo: seoMetaBlock,
  status: publishStatusSchema.optional().default("draft"),
  changeNote: z.string().trim().max(240).optional(),
});

export const updatePageSchema = createPageSchema.partial();

/* L. Media metadata update */
export const updateMediaSchema = z.object({
  altText: z.string().trim().max(300).optional(),
  caption: z.string().trim().max(500).optional(),
  folder: z.string().trim().max(80).optional(),
});

/* M. Enquiries (Public submit + Admin management) */
export const createEnquirySchema = z.object({
  name: z.string().trim().min(2, "Full name is required").max(120),
  email: z.string().trim().toLowerCase().email("Valid email address is required").max(180),
  phone: z
    .string()
    .trim()
    .min(7, "Valid phone number is required")
    .max(30),
  company: z.string().trim().max(150).optional().default(""),
  serviceInterest: z.string().trim().max(160).optional().default(""),
  message: z.string().trim().min(10, "Please share brief details (min 10 characters)").max(5000),
  preferredContact: z.enum(["phone", "whatsapp", "email", "any"]).optional().default("any"),
  sourcePage: z.string().trim().max(200).optional().default("/contact"),
});

export const updateEnquirySchema = z
  .object({
    leadStatus: z.enum(ENQUIRY_STATUSES).optional(),
    adminNotes: z.string().trim().max(4000).optional(),
    followUpDate: z.coerce.date().nullable().optional(),
    assignedTo: objectIdSchema.nullable().optional(),
  })
  .refine((val) => Object.keys(val).length > 0, {
    message: "At least one enquiry field must be updated",
  });

/* N. Navigation */
export const createNavigationSchema = z.object({
  label: z.string().trim().min(1).max(80),
  url: z.string().trim().min(1).max(300),
  location: z.enum(["header", "footer_quick", "footer_legal"]).optional().default("header"),
  parentMenu: objectIdSchema.nullable().optional().default(null),
  displayOrder: z.coerce.number().int().min(0).optional().default(0),
  isVisible: z.boolean().optional().default(true),
  isExternal: z.boolean().optional().default(false),
  status: publishStatusSchema.optional().default("draft"),
});

export const updateNavigationSchema = createNavigationSchema.partial();

/* O. SEO */
export const createSeoSchema = z.object({
  routePath: z
    .string()
    .trim()
    .toLowerCase()
    .min(1)
    .max(240)
    .refine((val) => val.startsWith("/"), "routePath must start with /"),
  isDefaultGlobal: z.boolean().optional().default(false),
  metaTitle: z.string().trim().min(2).max(180),
  metaDescription: z.string().trim().min(10).max(500),
  keywords: z.array(z.string().trim().max(80)).optional().default([]),
  ogImage: assetUrlOrPathSchema.optional().default(""),
  canonicalUrl: assetUrlOrPathSchema.optional().default(""),
  robots: z
    .object({
      index: z.boolean().optional().default(true),
      follow: z.boolean().optional().default(true),
      rawDirective: z.string().trim().max(120).optional().default("index, follow"),
    })
    .optional(),
  sitemap: z
    .object({
      include: z.boolean().optional().default(true),
      changefreq: z
        .enum(["always", "hourly", "daily", "weekly", "monthly", "yearly", "never"])
        .optional()
        .default("monthly"),
      priority: z.coerce.number().min(0).max(1).optional().default(0.8),
    })
    .optional(),
  structuredData: z.any().optional().default(null),
  status: publishStatusSchema.optional().default("published"),
});

export const updateSeoSchema = createSeoSchema.partial();
