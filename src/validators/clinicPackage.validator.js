import { z } from "zod";
import { objectIdSchema, slugSchema } from "./common.validator.js";

const safeUrl = z.string().trim().max(500).refine(
  (value) => value === "" || value.startsWith("/") || /^(https?:|mailto:|tel:)/i.test(value),
  "Use a root-relative URL or http(s), mailto, or tel URL"
);

const featureSchema = z.object({
  text: z.string().trim().min(1).max(240),
  highlighted: z.boolean().optional().default(false),
});

const clinicPackageFieldsSchema = z.object({
  name: z.string().trim().min(2).max(160),
  slug: slugSchema.optional(),
  shortDescription: z.string().trim().max(500).optional().default(""),
  detailedDescription: z.string().trim().max(10000).optional().default(""),
  category: z.string().trim().max(120).optional().default(""),
  price: z.coerce.number().min(0).max(1000000000).optional().default(0),
  currency: z.string().trim().toUpperCase().length(3).optional().default("INR"),
  pricePrefix: z.string().trim().max(60).optional().default(""),
  priceSuffix: z.string().trim().max(100).optional().default(""),
  pricingType: z.enum(["fixed", "starting", "price_on_request", "free", "negotiable"]).default("fixed"),
  billingCycle: z.enum(["one_time", "monthly", "quarterly", "half_yearly", "yearly", "custom", "contact"]).default("one_time"),
  customDurationValue: z.coerce.number().int().min(1).max(10000).nullable().optional().default(null),
  customDurationUnit: z.enum(["days", "weeks", "months", "years", ""]).optional().default(""),
  billingLabel: z.string().trim().max(100).optional().default(""),
  setupFee: z.coerce.number().min(0).max(1000000000).optional().default(0),
  additionalCharges: z.array(z.string().trim().min(1).max(200)).max(30).optional().default([]),
  additionalNote: z.string().trim().max(500).optional().default(""),
  features: z.array(featureSchema).max(100).optional().default([]),
  ctaLabel: z.string().trim().max(100).optional().default(""),
  ctaUrl: safeUrl.optional().default(""),
  featured: z.boolean().optional().default(false),
  featuredBadge: z.string().trim().max(80).optional().default(""),
  displayOrder: z.coerce.number().int().min(0).max(100000).optional().default(0),
  isActive: z.boolean().optional().default(true),
  status: z.enum(["draft", "published", "archived"]).optional().default("draft"),
  changeNote: z.string().trim().max(240).optional(),
});

export const createClinicPackageSchema = clinicPackageFieldsSchema.superRefine((value, ctx) => {
  if (value.billingCycle === "custom") {
    if (!value.customDurationValue || !value.customDurationUnit) {
      ctx.addIssue({ code: "custom", message: "Custom billing requires a duration value and unit", path: ["customDurationValue"] });
    }
    if (!value.billingLabel) {
      ctx.addIssue({ code: "custom", message: "Custom billing requires a billing label", path: ["billingLabel"] });
    }
  }
  if (value.pricingType === "free" && value.price !== 0) {
    ctx.addIssue({ code: "custom", message: "Free packages must have a zero price", path: ["price"] });
  }
});

export const updateClinicPackageSchema = clinicPackageFieldsSchema.partial().refine(
  (value) => Object.keys(value).length > 0,
  { message: "Update payload cannot be empty" }
);

export const reorderClinicPackagesSchema = z.object({
  items: z.array(z.object({ id: objectIdSchema, displayOrder: z.coerce.number().int().min(0).max(100000) })).min(1).max(200),
});

export const clinicPackagePageSettingsSchema = z.object({
  pageTitle: z.string().trim().max(160).optional(),
  subtitle: z.string().trim().max(220).optional(),
  description: z.string().trim().max(1000).optional(),
  heroHeading: z.string().trim().max(220).optional(),
  heroDescription: z.string().trim().max(1000).optional(),
  heroBadge: z.string().trim().max(120).optional(),
  ctaHeading: z.string().trim().max(220).optional(),
  ctaDescription: z.string().trim().max(1000).optional(),
  ctaButtonText: z.string().trim().max(100).optional(),
  ctaButtonUrl: safeUrl.optional(),
  seoTitle: z.string().trim().max(160).optional(),
  seoDescription: z.string().trim().max(400).optional(),
  seoKeywords: z.array(z.string().trim().min(1).max(80)).max(30).optional(),
  ogImage: safeUrl.optional(),
  status: z.enum(["draft", "published"]).optional(),
}).refine((value) => Object.keys(value).length > 0, { message: "Update payload cannot be empty" });
