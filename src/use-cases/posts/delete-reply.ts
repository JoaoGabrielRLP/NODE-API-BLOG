import { AppError } from '../../errors/app-error.js';
import type { RepliesRepository } from '../../repositories/replies.repository.js';
import type { AuthUser } from '../../types/auth.js';

type DeleteReplyInput = {
  user: AuthUser;
  postId: number;
  replyId: number;
};

export class DeleteReplyUseCase {
  constructor(private readonly repliesRepository: RepliesRepository) {}

  async execute({ user, postId, replyId }: DeleteReplyInput): Promise<void> {
    const reply = await this.repliesRepository.findByIdAndPostId(replyId, postId);

    if (!reply) {
      throw new AppError(404, 'NOT_FOUND', 'Reply not found');
    }

    if (reply.authorId !== user.id) {
      throw new AppError(403, 'FORBIDDEN', 'You can only delete your own replies');
    }

    await this.repliesRepository.delete(replyId, postId);
  }
}
