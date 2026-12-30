import { Router } from 'express';
import {
  createPostController,
  deletePostController,
  getPostController,
  likePostController,
  listPostsController,
  updatePostController,
  unlikePostController,
  createReplyController,
  deleteReplyController,
} from '../controllers/posts.controller.js';
import { requireAuth } from '../middlewares/auth.js';

export const postsRouter = Router();

postsRouter.get('/api/posts', listPostsController);
postsRouter.get('/api/posts/:id', getPostController);
postsRouter.post('/api/posts', requireAuth, createPostController);
postsRouter.put('/api/posts/:id', requireAuth, updatePostController);
postsRouter.delete('/api/posts/:id', requireAuth, deletePostController);
postsRouter.post('/api/posts/:id/likes', requireAuth, likePostController);
postsRouter.delete('/api/posts/:id/likes', requireAuth, unlikePostController);
postsRouter.post('/api/posts/:id/replies', requireAuth, createReplyController);
postsRouter.delete(
  '/api/posts/:postId/replies/:replyId',
  requireAuth,
  deleteReplyController,
);
