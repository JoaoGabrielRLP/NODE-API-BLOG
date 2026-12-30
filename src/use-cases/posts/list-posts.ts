import type { PostsRepository } from '../../repositories/posts.repository.js';
import type { RepliesRepository } from '../../repositories/replies.repository.js';

const PAGE_LIMIT = 10;

type ListPostsInput = {
    page: number;
}

export class ListPostsUseCase {
    constructor(
        private readonly postsRepository: PostsRepository,
        private readonly repliesRepository: RepliesRepository,
    ) { }

    async execute({ page }: ListPostsInput) {
        const { rows, total } = await this.postsRepository.listWithAuthor(page, PAGE_LIMIT);
        const rowsWithReplies = await Promise.all(
            rows.map(async (row) => ({
                ...row,
                replies: await this.repliesRepository.listByPostId(row.id),
            })),
        );

        return {
            rows: rowsWithReplies,
            total,
            page,
            limit: PAGE_LIMIT,
        };
    }
}
