import type { ReplyResponseDto } from './reply-response.dto.js';

type PostLike = {
  id: number;
  title: string;
  content: string;
  createdAt: Date;
};

type AuthorLike = {
  id: number;
  name: string;
};

type PostWithAuthorLike = PostLike & {
  authorId: number;
  authorName: string;
  likesCount: number;
  replies: Array<{
    id: number;
    content: string;
    createdAt: Date;
    authorId: number;
    authorName: string;
  }>;
};

export type PostResponseDto = {
  id: number;
  title: string;
  content: string;
  createdAt: string;
  author: {
    id: number;
    name: string;
  };
};

export type PostWithLikesResponseDto = PostResponseDto & {
  likesCount: number;
  replies: ReplyResponseDto[];
};

export type ListPostsResponseDto = {
  data: PostWithLikesResponseDto[];
  meta: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
};

export function toPostResponseDto(post: PostLike, author: AuthorLike): PostResponseDto {
  return {
    id: post.id,
    title: post.title,
    content: post.content,
    createdAt: post.createdAt.toISOString(),
    author: { id: author.id, name: author.name },
  };
}

export function toPostWithLikesResponseDto(
  post: PostLike & {
    likesCount: number;
    replies?: Array<{
      id: number;
      content: string;
      createdAt: Date;
      authorId: number;
      authorName: string;
    }>;
  },
  author: AuthorLike,
): PostWithLikesResponseDto {
  return {
    ...toPostResponseDto(post, author),
    likesCount: post.likesCount,
    replies: (post.replies ?? []).map((reply) => ({
      id: reply.id,
      content: reply.content,
      createdAt: reply.createdAt.toISOString(),
      author: { id: reply.authorId, name: reply.authorName },
    })),
  };
}

export function toListPostsResponseDto(
  rows: PostWithAuthorLike[],
  meta: { page: number; limit: number; total: number },
): ListPostsResponseDto {
  return {
    data: rows.map((row) =>
      toPostWithLikesResponseDto(row, { id: row.authorId, name: row.authorName }),
    ),
    meta: {
      page: meta.page,
      limit: meta.limit,
      total: meta.total,
      totalPages: Math.ceil(meta.total / meta.limit),
    },
  };
}
