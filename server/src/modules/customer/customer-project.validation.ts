import { z } from "zod";

export const customerProjectSchema = z.object({
  name: z.string().trim().min(2).max(120),
  spaceType: z.enum(["living-room", "bedroom", "kitchen", "bathroom", "balcony", "facade", "other"]),
  coverage: z.enum(["floor", "walls", "ceiling"]),
  lengthM: z.number().min(0.1).max(100),
  widthM: z.number().min(0.1).max(100),
  heightM: z.number().min(0.1).max(20),
  wastagePercent: z.number().min(0).max(30).default(10),
  productId: z.string().regex(/^[a-f\d]{24}$/i).optional().nullable(),
});
