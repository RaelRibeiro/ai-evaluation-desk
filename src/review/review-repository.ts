import type { Review } from './review.js';

type ReviewRow = Record<string, unknown>;

export interface ReviewRepository {
  add(review: Review): number;
  find(id: number): ReviewRow | undefined;
  list(): ReviewRow[];
  summarize(): ReviewRow | undefined;
}
