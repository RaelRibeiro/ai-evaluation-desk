import type { FastifyInstance } from 'fastify';
import { reviewCsv } from '../report/csv.js';
import { reviewSchema, type Review } from '../review/review.js';
import type { ReviewRepository } from '../review/review-repository.js';

export function registerReviewRoutes(app: FastifyInstance, reviews: ReviewRepository): void {
  app.post<{ Body: Review }>('/reviews', { schema: { body: reviewSchema } }, async (request, reply) => {
    const { feedback } = request.body;
    if (feedback.trim().length < 8) {
      return reply.code(400).send({ error: 'Provide at least eight characters of feedback.' });
    }
    const id = reviews.add(request.body);
    return reply.code(201).header('Location', `/reviews/${id}`).send({ id });
  });

  app.get<{ Params: { id: string } }>('/reviews/:id', async (request, reply) => {
    const id = Number(request.params.id);
    if (!Number.isSafeInteger(id) || id < 1 || !/^\d+$/.test(request.params.id)) {
      return reply.code(400).send({ error: 'Use a positive integer review ID.' });
    }
    const record = reviews.find(id);
    return record ?? reply.code(404).send({ error: 'Review not found.' });
  });
  app.get('/summary', async () => reviews.summarize());
  app.get('/reviews.csv', async (_request, reply) => {
    return reply
      .type('text/csv; charset=utf-8')
      .header('Content-Disposition', 'attachment; filename="reviews.csv"')
      .send(reviewCsv(reviews.list()));
  });
}
