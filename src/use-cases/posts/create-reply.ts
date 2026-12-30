import { AppError } from '../../errors/app-error.js';
import type { PostsRepository } from '../../repositories/posts.repository.js';
import type {
  RepliesRepository,
  ReplyRecord,
} from '../../repositories/replies.repository.js';
import type { AuthUser } from '../../types/auth.js';

type CreateReplyInput = {
  user: AuthUser;
  postId: number;
  content: string;
};

export class CreateReplyUseCase {
  constructor(
    private readonly postsRepository: PostsRepository,
    private readonly repliesRepository: RepliesRepository,
  ) {}

  async execute({ user, postId, content }: CreateReplyInput): Promise<ReplyRecord> {
    const post = await this.postsRepository.findById(postId);

    if (!post) {
      throw new AppError(404, 'NOT_FOUND', 'Post not found');
    }

    return this.repliesRepository.create({
      content,
      authorId: user.id,
      postId,
    });
  }
}
