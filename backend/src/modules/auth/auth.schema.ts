import { z } from 'zod';

const RoleSchema = z.enum(['builder', 'client']);

export const RegisterSchema = z.object({
  name: z.string().trim().min(2, 'Enter your name (at least 2 characters).').max(120),
  email: z.string().trim().email('Enter a valid email.').transform((e) => e.toLowerCase()),
  password: z.string().min(8, 'Password must be at least 8 characters.').max(128),
  role: RoleSchema.optional().default('builder'),
  roles: z.array(RoleSchema).min(1).max(2).optional(),
  keepLoggedIn: z.boolean().optional().default(true),
});

export const LoginSchema = z.object({
  email: z.string().trim().email('Enter a valid email.').transform((e) => e.toLowerCase()),
  password: z.string().min(8, 'Password must be at least 8 characters.').max(128),
  role: RoleSchema.optional().default('builder'),
  keepLoggedIn: z.boolean().optional().default(false),
});

export const SwitchRoleSchema = z.object({
  role: RoleSchema,
});

export const DemoLoginSchema = z.object({
  role: RoleSchema.default('builder'),
  projectId: z.string().uuid().optional(),
});

export const RefreshSchema = z.object({
  refreshToken: z.string().min(10).optional(),
});
