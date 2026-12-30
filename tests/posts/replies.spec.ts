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

  it('includes replies on public post list and detail responses in oldest-first order', async () => {
    const alice = await registerUser('Alice', 'alice@example.com');
    const bob = await registerUser('Bob', 'bob@example.com');
    const post = await createPost(alice.token);

    await request(app)
      .post(`/api/posts/${post.id}/replies`)
      .set('Authorization', `Bearer ${alice.token}`)
      .send({ content: 'First reply' });
    await request(app)
      .post(`/api/posts/${post.id}/replies`)
      .set('Authorization', `Bearer ${bob.token}`)
      .send({ content: 'Second reply' });

    const listResponse = await request(app).get('/api/posts');
    const detailResponse = await request(app).get(`/api/posts/${post.id}`);

    expect(listResponse.status).toBe(200);
    expect(detailResponse.status).toBe(200);

    for (const responseBody of [listResponse.body.data[0], detailResponse.body]) {
      expect(responseBody.replies).toEqual([
        {
          id: expect.any(Number),
          content: 'First reply',
          createdAt: expect.any(String),
          author: { id: alice.user.id, name: 'Alice' },
        },
        {
          id: expect.any(Number),
          content: 'Second reply',
          createdAt: expect.any(String),
          author: { id: bob.user.id, name: 'Bob' },
        },
      ]);
    }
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

describe('DELETE /api/posts/:postId/replies/:replyId', () => {
  const app = createApp();

  beforeEach(async () => {
    await cleanDatabase();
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
      .send({ title: 'Post', content: 'Content' });

    return response.body as { id: number };
  }

  async function createReply(postId: number, token: string) {
    const response = await request(app)
      .post(`/api/posts/${postId}/replies`)
      .set('Authorization', `Bearer ${token}`)
      .send({ content: 'Reply text' });

    return response.body as { id: number };
  }

  it("deletes the authenticated user's own reply", async () => {
    const alice = await registerUser('Alice', 'alice@example.com');
    const post = await createPost(alice.token);
    const reply = await createReply(post.id, alice.token);

    const response = await request(app)
      .delete(`/api/posts/${post.id}/replies/${reply.id}`)
      .set('Authorization', `Bearer ${alice.token}`);

    expect(response.status).toBe(204);
    expect(response.text).toBe('');
    expect(await db.select().from(replies).where(eq(replies.id, reply.id))).toHaveLength(0);
  });

  it("rejects deleting another user's reply and leaves it intact", async () => {
    const alice = await registerUser('Alice', 'alice@example.com');
    const bob = await registerUser('Bob', 'bob@example.com');
    const post = await createPost(alice.token);
    const reply = await createReply(post.id, alice.token);

    const response = await request(app)
      .delete(`/api/posts/${post.id}/replies/${reply.id}`)
      .set('Authorization', `Bearer ${bob.token}`);

    expect(response.status).toBe(403);
    expect(response.body.error).toEqual({
      code: 'FORBIDDEN',
      message: 'You can only delete your own replies',
    });
    expect(await db.select().from(replies).where(eq(replies.id, reply.id))).toHaveLength(1);
  });

  it('returns validation, authentication and not-found errors', async () => {
    const alice = await registerUser('Alice', 'alice@example.com');
    const post = await createPost(alice.token);
    const reply = await createReply(post.id, alice.token);

    const invalid = await request(app)
      .delete(`/api/posts/${post.id}/replies/0`)
      .set('Authorization', `Bearer ${alice.token}`);
    const unauthorized = await request(app).delete(
      `/api/posts/${post.id}/replies/${reply.id}`,
    );
    const missingReply = await request(app)
      .delete(`/api/posts/${post.id}/replies/99999`)
      .set('Authorization', `Bearer ${alice.token}`);
    const replyOnDifferentPost = await request(app)
      .delete(`/api/posts/99999/replies/${reply.id}`)
      .set('Authorization', `Bearer ${alice.token}`);

    expect(invalid.status).toBe(400);
    expect(invalid.body.error.code).toBe('VALIDATION_ERROR');
    expect(unauthorized.status).toBe(401);
    expect(unauthorized.body.error.code).toBe('UNAUTHORIZED');
    expect(missingReply.status).toBe(404);
    expect(missingReply.body.error).toEqual({
      code: 'NOT_FOUND',
      message: 'Reply not found',
    });
    expect(replyOnDifferentPost.status).toBe(404);
    expect(replyOnDifferentPost.body.error.code).toBe('NOT_FOUND');
    expect(await db.select().from(replies).where(eq(replies.id, reply.id))).toHaveLength(1);
  });
});

afterAll(async () => {
  await closeDatabase();
});
