import { AppError } from '../../errors/app-error.js';
import type { LikesRepository } from '../../repositories/likes.repository.js';
import type { PostsRepository } from '../../repositories/posts.repository.js';
import type { AuthUser } from '../../types/auth.js';

type LikePostInput = {
  user: AuthUser;
  postId: number;
};

export class LikePostUseCase {
  constructor(
    private readonly postsRepository: PostsRepository,
    private readonly likesRepository: LikesRepository,
  ) {}

  async execute({ user, postId }: LikePostInput): Promise<void> {
    const post = await this.postsRepository.findById(postId);

    if (!post) {
      throw new AppError(404, 'NOT_FOUND', 'Post not found');
    }

    await this.likesRepository.create({
      userId: user.id,
      postId,
    });
  }
}
