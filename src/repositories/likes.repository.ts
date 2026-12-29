export type CreateLikeData = {
  userId: number;
  postId: number;
};

export interface LikesRepository {
  create(data: CreateLikeData): Promise<void>;
  delete(data: CreateLikeData): Promise<void>;
}
