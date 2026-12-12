import { z } from "zod";

export const healthDto = z.object({
  status: z.literal("ok"),
  time: z.string(),
});
export type HealthDto = z.infer<typeof healthDto>;

export const targetErpDto = z.enum(["business_central"]);
export const projectStatusDto = z.enum(["draft", "active", "archived"]);

export const projectDto = z.object({
  id: z.string().uuid(),
  name: z.string(),
  client: z.string(),
  targetErp: targetErpDto,
  status: projectStatusDto,
  deadline: z.string().nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type ProjectDto = z.infer<typeof projectDto>;

export const PROJECT_TEXT_MAX = 200;
const text = z.string().trim().min(1, "Required").max(PROJECT_TEXT_MAX, `At most ${PROJECT_TEXT_MAX} characters`);
// shortcut: the API accepts past dates (only the picker blocks them), tighten if deadlines must be future
const isoDay = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Use a valid date")
  // round-trip rejects 2026-02-31, which Postgres would refuse
  .refine((value) => !Number.isNaN(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value, "Use a valid date");

export const createProjectDto = z.object({
  name: text,
  client: text,
  targetErp: targetErpDto.default("business_central"),
  deadline: isoDay.nullable().optional(),
});
export type CreateProjectDto = z.infer<typeof createProjectDto>;

export const updateProjectDto = z
  .object({ status: projectStatusDto, name: text, client: text })
  .partial()
  .refine((value) => Object.keys(value).length > 0, "Nothing to update");
export type UpdateProjectDto = z.infer<typeof updateProjectDto>;

/** 4xx body: a message, plus a message per field for validation errors. */
export type ProblemDto = { message: string; errors?: Record<string, string> };
