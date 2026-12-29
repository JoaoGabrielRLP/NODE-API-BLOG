import { describe, expect, it } from 'vitest';
import { likeParamsSchema } from '../../src/schemas/likes.schemas.js';
import {
  createReplyBodySchema,
  createReplyParamsSchema,
  deleteReplyParamsSchema,
} from '../../src/schemas/replies.schemas.js';

describe('like schemas', () => {
  it('coerces a positive integer post id', () => {
    expect(likeParamsSchema.parse({ id: '12' })).toEqual({ id: 12 });
  });

  it('rejects invalid post ids', () => {
    expect(likeParamsSchema.safeParse({ id: '0' }).success).toBe(false);
    expect(likeParamsSchema.safeParse({ id: '1.5' }).success).toBe(false);
  });
});

describe('reply schemas', () => {
  it('coerces the post id and trims reply content', () => {
    expect(createReplyParamsSchema.parse({ id: '8' })).toEqual({ id: 8 });
    expect(createReplyBodySchema.parse({ content: '  Reply text  ' })).toEqual({
      content: 'Reply text',
    });
  });

  it('rejects blank content and invalid reply deletion ids', () => {
    expect(createReplyBodySchema.safeParse({ content: '   ' }).success).toBe(false);
    expect(
      deleteReplyParamsSchema.safeParse({ postId: '4', replyId: '0' }).success,
    ).toBe(false);
  });

  it('coerces both ids for reply deletion', () => {
    expect(deleteReplyParamsSchema.parse({ postId: '4', replyId: '9' })).toEqual({
      postId: 4,
      replyId: 9,
    });
  });
});
