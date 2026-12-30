export type ReplyRecord = {
  id: number;
  content: string;
  createdAt: Date;
  authorId: number;
  postId: number;
};

export type CreateReplyData = {
  content: string;
  authorId: number;
  postId: number;
};

export type ReplyWithAuthorRow = ReplyRecord & {
  authorName: string;
};

export interface RepliesRepository {
  create(data: CreateReplyData): Promise<ReplyRecord>;
  listByPostId(postId: number): Promise<ReplyWithAuthorRow[]>;
  findByIdAndPostId(replyId: number, postId: number): Promise<ReplyRecord | null>;
  delete(replyId: number, postId: number): Promise<void>;
}
