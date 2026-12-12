import { z } from "zod";

export const healthDto = z.object({
  status: z.literal("ok"),
  time: z.string(),
});
export type HealthDto = z.infer<typeof healthDto>;
