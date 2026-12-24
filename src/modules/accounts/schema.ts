import { z } from "zod";
import { objectIdSchema } from "@/lib/object-id";

export const MIN_PASSWORD = 10;
export const MAX_PASSWORD = 128;

export const nameSchema = z.string().trim().min(1, "Enter your name").max(80, "Use 80 characters or fewer");
export const emailSchema = z.string().trim().toLowerCase().max(254).pipe(z.email("Enter a valid email address"));
const newPassword = z
  .string()
  .min(MIN_PASSWORD, `Use at least ${MIN_PASSWORD} characters`)
  .max(MAX_PASSWORD, `Use ${MAX_PASSWORD} characters or fewer`);
const currentPassword = z.string().min(1, "Enter your password").max(MAX_PASSWORD);

export const loginSchema = z.object({ email: emailSchema, password: currentPassword });
export const registerSchema = z.object({ name: nameSchema, email: emailSchema, password: newPassword });
export const forgotPasswordSchema = z.object({ email: emailSchema });
export const profileSchema = z.object({ name: nameSchema });

export const changePasswordSchema = z
  .object({ currentPassword, newPassword, confirmPassword: z.string() })
  .refine((v) => v.newPassword === v.confirmPassword, {
    path: ["confirmPassword"],
    error: "The passwords don't match",
  })
  .refine((v) => v.newPassword !== v.currentPassword, {
    path: ["newPassword"],
    error: "Choose a password you aren't already using",
  });

export const requestIdSchema = z.object({ requestId: objectIdSchema });
