import { z } from "zod";

export const OBJECT_ID_REGEX = /^[a-fA-F0-9]{24}$/;
export const SLUG_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export const objectIdSchema = z
  .string()
  .regex(OBJECT_ID_REGEX, "Invalid MongoDB ObjectId format");

export const slugSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(1, "Slug is required")
  .max(140)
  .regex(SLUG_REGEX, "Slug must contain lowercase letters, numbers, and hyphens only");

export const idParamSchema = z.object({
  id: objectIdSchema,
});

export const revisionParamsSchema = z.object({
  id: objectIdSchema,
  revisionId: objectIdSchema,
});

export const slugParamSchema = z.object({
  slug: z.string().trim().min(1).max(160),
});

export const publishStatusSchema = z.enum(["draft", "published", "archived"]);

export const statusPatchSchema = z.object({
  status: publishStatusSchema,
  changeNote: z.string().trim().max(240).optional(),
});

export const listQuerySchema = z.object({
  page: z.coerce.number().int().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
  search: z.string().trim().max(150).optional(),
  status: publishStatusSchema.optional(),
  category: z.string().trim().max(100).optional(),
  featured: z.enum(["true", "false"]).optional(),
  active: z.enum(["true", "false"]).optional(),
  sortBy: z.string().trim().max(50).optional(),
  sortOrder: z.enum(["asc", "desc"]).optional(),
  preview: z.enum(["true", "false"]).optional(),
});

export const assetUrlOrPathSchema = z
  .string()
  .trim()
  .max(500)
  .refine(
    (val) =>
      val === "" ||
      val.startsWith("/") ||
      /^https?:\/\/.+/i.test(val),
    "Must be an absolute http(s) URL or root-relative asset path"
  );
