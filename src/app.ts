import Fastify from 'fastify';
import { registerReviewRoutes } from './http/review-routes.js';
import { openReviews } from './review/sqlite-review-repository.js';

export function createApp(filename = ':memory:') {
  const app = Fastify({ ajv: { customOptions: { coerceTypes: false, removeAdditional: false } } });
  const reviews = openReviews(filename);
  app.addHook('onClose', async () => reviews.close());
  registerReviewRoutes(app, reviews);
  return app;
}
