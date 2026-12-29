import { z } from "zod";
import { ADMIN_ROLES, ADMIN_STATUSES } from "../models/AdminUser.js";

const strongPasswordSchema = z
  .string()
  .min(8, "Password must be at least 8 characters long")
  .max(128, "Password must not exceed 128 characters")
  .regex(/[A-Za-z]/, "Password must contain at least one letter")
  .regex(/[0-9]/, "Password must contain at least one number");

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email("Valid email address is required"),
  password: z.string().min(1, "Password is required").max(128),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, "Current password is required").max(128),
  newPassword: strongPasswordSchema,
});

export const forgotPasswordSchema = z.object({
  email: z.string().trim().toLowerCase().email("Valid email address is required"),
});

export const resetPasswordSchema = z.object({
  token: z.string().trim().min(16, "Valid reset token is required").max(256),
  newPassword: strongPasswordSchema,
});

export const createAdminSchema = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().toLowerCase().email(),
  password: strongPasswordSchema,
  role: z.enum(ADMIN_ROLES).default("editor"),
  status: z.enum(ADMIN_STATUSES).default("active"),
  mustChangePassword: z.boolean().optional().default(true),
});

export const updateAdminSchema = z
  .object({
    name: z.string().trim().min(2).max(120).optional(),
    role: z.enum(ADMIN_ROLES).optional(),
    status: z.enum(ADMIN_STATUSES).optional(),
    mustChangePassword: z.boolean().optional(),
  })
  .refine((val) => Object.keys(val).length > 0, {
    message: "At least one field must be provided for update",
  });
