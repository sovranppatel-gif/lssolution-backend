import { z } from "zod";
import {
  assetUrlOrPathSchema,
  publishStatusSchema,
  slugSchema,
} from "./common.validator.js";

const benefitItemSchema = z.object({
  title: z.string().trim().min(1).max(180),
  description: z.string().trim().max(1000).optional().default(""),
});

export const createServiceSchema = z.object({
  number: z.string().trim().max(10).optional().default(""),
  title: z.string().trim().min(2, "Service title is required").max(160),
  slug: slugSchema.optional(),
  category: z.string().trim().max(120).optional().default(""),
  shortDescription: z
    .string()
    .trim()
    .min(10, "Short description must be at least 10 characters")
    .max(500),
  fullDescription: z.string().trim().max(10000).optional().default(""),
  heroSubtitle: z.string().trim().max(400).optional().default(""),
  featuredImage: assetUrlOrPathSchema.optional().default(""),
  icon: z.string().trim().max(80).optional().default(""),
  features: z.array(z.string().trim().min(1).max(200)).optional().default([]),
  benefits: z.array(benefitItemSchema).optional().default([]),
  approach: z.array(z.string().trim().min(1).max(500)).optional().default([]),
  categories: z.array(z.string().trim().min(1).max(120)).optional().default([]),
  relatedSlugs: z.array(z.string().trim().min(1).max(140)).optional().default([]),
  seoTitle: z.string().trim().max(160).optional().default(""),
  seoDescription: z.string().trim().max(400).optional().default(""),
  status: publishStatusSchema.optional().default("draft"),
  displayOrder: z.coerce.number().int().min(0).optional().default(0),
  changeNote: z.string().trim().max(240).optional(),
});

export const updateServiceSchema = createServiceSchema.partial().refine(
  (val) => Object.keys(val).length > 0,
  { message: "Update payload cannot be empty" }
);
