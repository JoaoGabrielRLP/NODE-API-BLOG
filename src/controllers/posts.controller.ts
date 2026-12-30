import type { Request, Response } from 'express';
import {
  toListPostsResponseDto,
  toPostResponseDto,
  toPostWithLikesResponseDto,
} from '../dtos/posts/post-response.dto.js';
import { DrizzlePostsRepository } from '../repositories/drizzle-posts.repository.js';
import { DrizzleLikesRepository } from '../repositories/drizzle-likes.repository.js';
import {
  createPostBodySchema,
  listPostsQuerySchema,
  postIdParamsSchema,
  updatePostBodySchema,
} from '../schemas/posts.schemas.js';
import { likeParamsSchema } from '../schemas/likes.schemas.js';
import { validate } from '../utils/validate.js';
import { CreatePostUseCase } from '../use-cases/posts/create-post.js';
import { DeletePostUseCase } from '../use-cases/posts/delete-post.js';
import { GetPostUseCase } from '../use-cases/posts/get-post.js';
import { ListPostsUseCase } from '../use-cases/posts/list-posts.js';
import { UpdatePostUseCase } from '../use-cases/posts/update-post.js';
import { LikePostUseCase } from '../use-cases/posts/like-post.js';
import { UnlikePostUseCase } from '../use-cases/posts/unlike-post.js';
import { DrizzleRepliesRepository } from '../repositories/drizzle-replies.repository.js';
import {
  createReplyBodySchema,
  createReplyParamsSchema,
  deleteReplyParamsSchema,
} from '../schemas/replies.schemas.js';
import { CreateReplyUseCase } from '../use-cases/posts/create-reply.js';
import { DeleteReplyUseCase } from '../use-cases/posts/delete-reply.js';
import { toReplyResponseDto } from '../dtos/posts/reply-response.dto.js';

const postsRepository = new DrizzlePostsRepository();
const likesRepository = new DrizzleLikesRepository();
const repliesRepository = new DrizzleRepliesRepository();

const listPosts = new ListPostsUseCase(postsRepository, repliesRepository);
const getPost = new GetPostUseCase(postsRepository, repliesRepository);
const createPost = new CreatePostUseCase(postsRepository);
const updatePost = new UpdatePostUseCase(postsRepository);
const deletePost = new DeletePostUseCase(postsRepository);
const likePost = new LikePostUseCase(postsRepository, likesRepository);
const unlikePost = new UnlikePostUseCase(postsRepository, likesRepository);
const createReply = new CreateReplyUseCase(postsRepository, repliesRepository);
const deleteReply = new DeleteReplyUseCase(repliesRepository);

export async function listPostsController(req: Request, res: Response): Promise<void> {
  const query = validate(listPostsQuerySchema, req.query);
  const { rows, total, page, limit } = await listPosts.execute({ page: query.page });

  res.status(200).json(toListPostsResponseDto(rows, { page, limit, total }));
}

export async function getPostController(req: Request, res: Response): Promise<void> {
  const params = validate(postIdParamsSchema, req.params);
  const post = await getPost.execute({ postId: params.id });

  res.status(200).json(toPostWithLikesResponseDto(post, { id: post.authorId, name: post.authorName }));
}

export async function createPostController(req: Request, res: Response): Promise<void> {
  const body = validate(createPostBodySchema, req.body);
  const post = await createPost.execute({ author: req.user!, data: body });

  res.status(201).json(toPostResponseDto(post, req.user!));
}

export async function updatePostController(req: Request, res: Response): Promise<void> {
  const params = validate(postIdParamsSchema, req.params);
  const body = validate(updatePostBodySchema, req.body);
  const post = await updatePost.execute({ author: req.user!, postId: params.id, data: body });

  res.status(200).json(toPostResponseDto(post, req.user!));
}

export async function deletePostController(req: Request, res: Response): Promise<void> {
  const params = validate(postIdParamsSchema, req.params);
  await deletePost.execute({ author: req.user!, postId: params.id });

  res.status(204).send();
}

export async function likePostController(req: Request, res: Response): Promise<void> {
  const params = validate(likeParamsSchema, req.params);
  await likePost.execute({ user: req.user!, postId: params.id });

  res.status(201).send();
}

export async function unlikePostController(req: Request, res: Response): Promise<void> {
  const params = validate(likeParamsSchema, req.params);
  await unlikePost.execute({ user: req.user!, postId: params.id });

  res.status(204).send();
}

export async function createReplyController(req: Request, res: Response): Promise<void> {
  const params = validate(createReplyParamsSchema, req.params);
  const body = validate(createReplyBodySchema, req.body);
  const reply = await createReply.execute({
    user: req.user!,
    postId: params.id,
    content: body.content,
  });

  res.status(201).json(toReplyResponseDto(reply, req.user!));
}

export async function deleteReplyController(req: Request, res: Response): Promise<void> {
  const params = validate(deleteReplyParamsSchema, req.params);
  await deleteReply.execute({
    user: req.user!,
    postId: params.postId,
    replyId: params.replyId,
  });

  res.status(204).send();
}
