import { AppError } from '../../errors/app-error.js';
import type { PostsRepository } from '../../repositories/posts.repository.js';
import type { RepliesRepository } from '../../repositories/replies.repository.js';

type GetPostInput = {
    postId: number;
}

export class GetPostUseCase {
    constructor(
        private readonly postsRepository: PostsRepository,
        private readonly repliesRepository: RepliesRepository,
    ) { }

    async execute({ postId }: GetPostInput) {
        const row = await this.postsRepository.findWithAuthorById(postId);

        if (!row) {
            throw new AppError(404, "NOT_FOUND", "Post not found");
        }

        return {
            ...row,
            replies: await this.repliesRepository.listByPostId(postId),
        };
    }
}
