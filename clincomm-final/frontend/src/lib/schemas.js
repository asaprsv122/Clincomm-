// ─────────────────────────────────────────────────────────────
// Frontend response schemas
// ─────────────────────────────────────────────────────────────
// Zod schemas for payloads the UI relies on to make authorization /
// identity decisions. A malformed response here could otherwise render
// unvalidated strings or pick the wrong app shell for the wrong role.
//
// Usage:
//   const me = await api.get('/api/auth/me', { schema: UserSchema });
// The api client parses the response with .parse() and throws on mismatch.
// ─────────────────────────────────────────────────────────────

import { z } from 'zod';

export const RoleSchema = z.enum(['STUDENT', 'EDUCATOR', 'ADMIN']);

export const UserSchema = z.object({
  id: z.string(),
  email: z.string(),
  displayName: z.string(),
  phoneNumber: z.string().nullish(),
  role: RoleSchema,
  studentNumber: z.string().nullish(),
  institution: z.object({
    id: z.string(),
    name: z.string(),
    shortCode: z.string(),
    department: z.string().nullish(),
  }).nullish(),
  institutionId: z.string().optional(),
}).passthrough();

export const LoginResponseSchema = z.object({
  accessToken: z.string().min(1),
  user: UserSchema,
}).passthrough();

export const RefreshResponseSchema = z.object({
  accessToken: z.string().min(1),
}).passthrough();
