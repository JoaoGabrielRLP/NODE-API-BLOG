import request from 'supertest';
import { eq } from 'drizzle-orm';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { db } from '../../src/db/index.js';
import { replies } from '../../src/db/schema.js';
import { cleanDatabase, closeDatabase } from '../helpers/database.js';

describe('POST /api/posts/:id/replies', () => {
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

    return response.body as { token: string; user: { id: number; name: string } };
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

  it('creates a reply and returns it with the authenticated author', async () => {
    const alice = await registerUser('Alice', 'alice@example.com');
    const post = await createPost(alice.token);

    const response = await request(app)
      .post(`/api/posts/${post.id}/replies`)
      .set('Authorization', `Bearer ${alice.token}`)
      .send({ content: '  Reply text  ' });

    expect(response.status).toBe(201);
    expect(response.body).toEqual({
      id: expect.any(Number),
      content: 'Reply text',
      createdAt: expect.any(String),
      author: {
        id: alice.user.id,
        name: alice.user.name,
      },
    });
    expect(Number.isNaN(Date.parse(response.body.createdAt))).toBe(false);

    const [stored] = await db.select().from(replies).where(eq(replies.postId, post.id));
    expect(stored.content).toBe('Reply text');
    expect(stored.authorId).toBe(alice.user.id);
  });

  it('returns validation, auth and post-not-found errors', async () => {
    const alice = await registerUser('Alice', 'alice@example.com');
    const post = await createPost(alice.token);

    const invalid = await request(app)
      .post(`/api/posts/${post.id}/replies`)
      .set('Authorization', `Bearer ${alice.token}`)
      .send({ content: '   ' });
    const invalidId = await request(app)
      .post('/api/posts/0/replies')
      .set('Authorization', `Bearer ${alice.token}`)
      .send({ content: 'Reply' });
    const unauthorized = await request(app)
      .post(`/api/posts/${post.id}/replies`)
      .send({ content: 'Reply' });
    const notFound = await request(app)
      .post('/api/posts/99999/replies')
      .set('Authorization', `Bearer ${alice.token}`)
      .send({ content: 'Reply' });

    expect(invalid.status).toBe(400);
    expect(invalid.body.error.code).toBe('VALIDATION_ERROR');
    expect(invalidId.status).toBe(400);
    expect(invalidId.body.error.code).toBe('VALIDATION_ERROR');
    expect(unauthorized.status).toBe(401);
    expect(unauthorized.body.error.code).toBe('UNAUTHORIZED');
    expect(notFound.status).toBe(404);
    expect(notFound.body.error).toEqual({
      code: 'NOT_FOUND',
      message: 'Post not found',
    });
  });
});
