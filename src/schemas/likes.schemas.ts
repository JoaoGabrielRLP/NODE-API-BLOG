import { z } from 'zod';

export const likeParamsSchema = z.object({
  id: z.coerce.number().int().positive(),
});

export type LikeParams = z.infer<typeof likeParamsSchema>;
