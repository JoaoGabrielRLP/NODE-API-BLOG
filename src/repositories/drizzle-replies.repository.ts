import { and, eq } from 'drizzle-orm';
import { db } from '../db/index.js';
import { replies } from '../db/schema.js';
import type {
  CreateReplyData,
  RepliesRepository,
  ReplyRecord,
} from './replies.repository.js';

export class DrizzleRepliesRepository implements RepliesRepository {
  async create(data: CreateReplyData): Promise<ReplyRecord> {
    const [reply] = await db
      .insert(replies)
      .values({
        content: data.content,
        authorId: data.authorId,
        postId: data.postId,
      })
      .returning({
        id: replies.id,
        content: replies.content,
        createdAt: replies.createdAt,
        authorId: replies.authorId,
        postId: replies.postId,
      });

    return reply;
  }

  async findByIdAndPostId(replyId: number, postId: number): Promise<ReplyRecord | null> {
    const [reply] = await db
      .select({
        id: replies.id,
        content: replies.content,
        createdAt: replies.createdAt,
        authorId: replies.authorId,
        postId: replies.postId,
      })
      .from(replies)
      .where(and(eq(replies.id, replyId), eq(replies.postId, postId)))
      .limit(1);

    return reply ?? null;
  }

  async delete(replyId: number, postId: number): Promise<void> {
    await db
      .delete(replies)
      .where(and(eq(replies.id, replyId), eq(replies.postId, postId)));
  }
}
