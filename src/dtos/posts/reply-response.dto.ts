import type { ReplyRecord } from '../../repositories/replies.repository.js';

type ReplyAuthor = {
  id: number;
  name: string;
};

export type ReplyResponseDto = {
  id: number;
  content: string;
  createdAt: string;
  author: ReplyAuthor;
};

export function toReplyResponseDto(
  reply: ReplyRecord,
  author: ReplyAuthor,
): ReplyResponseDto {
  return {
    id: reply.id,
    content: reply.content,
    createdAt: reply.createdAt.toISOString(),
    author: {
      id: author.id,
      name: author.name,
    },
  };
}
