import { and, eq } from 'drizzle-orm';
import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { db } from '../../src/db/index.js';
import { likes } from '../../src/db/schema.js';
import { cleanDatabase, closeDatabase } from '../helpers/database.js';

describe('POST and DELETE /api/posts/:id/likes', () => {
  const app = createApp();

  beforeEach(async () => {
    await cleanDatabase();
  });

  afterAll(async () => {
    await closeDatabase();
  });

  async function registerUser(name: string, email: string) {
    const response = await request(app).post('/api/auth/register').send({
      name,
      email,
      password: 'secret1',
    });

    return response.body as { token: string; user: { id: number } };
  }

  async function createPost(token: string) {
    const response = await request(app)
      .post('/api/posts')
      .set('Authorization', `Bearer ${token}`)
      .send({
        title: 'Post',
        content: 'Content',
      });

    return response.body as { id: number };
  }

  it('creates an idempotent like and returns 201', async () => {
    const alice = await registerUser('Alice', 'alice@example.com');
    const post = await createPost(alice.token);

    const first = await request(app)
      .post(`/api/posts/${post.id}/likes`)
      .set('Authorization', `Bearer ${alice.token}`);
    const second = await request(app)
      .post(`/api/posts/${post.id}/likes`)
      .set('Authorization', `Bearer ${alice.token}`);

    expect(first.status).toBe(201);
    expect(first.body).toEqual({});
    expect(second.status).toBe(201);

    const stored = await db
      .select()
      .from(likes)
      .where(and(eq(likes.userId, alice.user.id), eq(likes.postId, post.id)));

    expect(stored).toHaveLength(1);
  });

  it('removes the like and returns 204 even when already absent', async () => {
    const alice = await registerUser('Alice', 'alice@example.com');
    const post = await createPost(alice.token);

    await request(app)
      .post(`/api/posts/${post.id}/likes`)
      .set('Authorization', `Bearer ${alice.token}`);

    const removed = await request(app)
      .delete(`/api/posts/${post.id}/likes`)
      .set('Authorization', `Bearer ${alice.token}`);
    const repeated = await request(app)
      .delete(`/api/posts/${post.id}/likes`)
      .set('Authorization', `Bearer ${alice.token}`);

    expect(removed.status).toBe(204);
    expect(removed.body).toEqual({});
    expect(repeated.status).toBe(204);

    const stored = await db
      .select()
      .from(likes)
      .where(and(eq(likes.userId, alice.user.id), eq(likes.postId, post.id)));

    expect(stored).toHaveLength(0);
  });

  it('exposes the current like count on public post responses', async () => {
    const alice = await registerUser('Alice', 'alice@example.com');
    const bob = await registerUser('Bob', 'bob@example.com');
    const post = await createPost(alice.token);

    const beforeLikeList = await request(app).get('/api/posts');
    const beforeLikeGet = await request(app).get(`/api/posts/${post.id}`);

    expect(beforeLikeList.body.data[0].likesCount).toBe(0);
    expect(beforeLikeGet.body.likesCount).toBe(0);

    await request(app)
      .post(`/api/posts/${post.id}/likes`)
      .set('Authorization', `Bearer ${alice.token}`);
    await request(app)
      .post(`/api/posts/${post.id}/likes`)
      .set('Authorization', `Bearer ${bob.token}`);

    const afterLikesList = await request(app).get('/api/posts');
    const afterLikesGet = await request(app).get(`/api/posts/${post.id}`);

    expect(afterLikesList.body.data[0].likesCount).toBe(2);
    expect(afterLikesGet.body.likesCount).toBe(2);

    await request(app)
      .delete(`/api/posts/${post.id}/likes`)
      .set('Authorization', `Bearer ${alice.token}`);

    const afterUnlikeList = await request(app).get('/api/posts');
    const afterUnlikeGet = await request(app).get(`/api/posts/${post.id}`);

    expect(afterUnlikeList.body.data[0].likesCount).toBe(1);
    expect(afterUnlikeGet.body.likesCount).toBe(1);
  });

  it('returns validation, auth and not found errors', async () => {
    const alice = await registerUser('Alice', 'alice@example.com');

    const invalid = await request(app)
      .post('/api/posts/0/likes')
      .set('Authorization', `Bearer ${alice.token}`);
    const invalidUnlike = await request(app)
      .delete('/api/posts/0/likes')
      .set('Authorization', `Bearer ${alice.token}`);
    const unauthorized = await request(app).post('/api/posts/1/likes');
    const unauthorizedUnlike = await request(app).delete('/api/posts/1/likes');
    const notFound = await request(app)
      .post('/api/posts/99999/likes')
      .set('Authorization', `Bearer ${alice.token}`);
    const notFoundUnlike = await request(app)
      .delete('/api/posts/99999/likes')
      .set('Authorization', `Bearer ${alice.token}`);

    expect(invalid.status).toBe(400);
    expect(invalid.body.error.code).toBe('VALIDATION_ERROR');
    expect(invalidUnlike.status).toBe(400);
    expect(invalidUnlike.body.error.code).toBe('VALIDATION_ERROR');
    expect(unauthorized.status).toBe(401);
    expect(unauthorized.body.error.code).toBe('UNAUTHORIZED');
    expect(unauthorizedUnlike.status).toBe(401);
    expect(unauthorizedUnlike.body.error.code).toBe('UNAUTHORIZED');
    expect(notFound.status).toBe(404);
    expect(notFound.body.error).toEqual({
      code: 'NOT_FOUND',
      message: 'Post not found',
    });
    expect(notFoundUnlike.status).toBe(404);
    expect(notFoundUnlike.body.error).toEqual({
      code: 'NOT_FOUND',
      message: 'Post not found',
    });
  });
});
