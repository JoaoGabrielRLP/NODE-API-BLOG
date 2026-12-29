import { and, eq } from 'drizzle-orm';
import { db } from '../db/index.js';
import { likes } from '../db/schema.js';
import type { CreateLikeData, LikesRepository } from './likes.repository.js';

export class DrizzleLikesRepository implements LikesRepository {
  async create(data: CreateLikeData): Promise<void> {
    await db
      .insert(likes)
      .values({
        userId: data.userId,
        postId: data.postId,
      })
      .onConflictDoNothing({
        target: [likes.userId, likes.postId],
      });
  }

  async delete(data: CreateLikeData): Promise<void> {
    await db
      .delete(likes)
      .where(and(eq(likes.userId, data.userId), eq(likes.postId, data.postId)));
  }
}
