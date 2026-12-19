import type { FastifyInstance } from 'fastify';
import { reviewCsv } from '../report/csv.js';
import { reviewSchema, type Review } from '../review/review.js';
import type { ReviewRepository } from '../review/review-repository.js';

export function registerReviewRoutes(app: FastifyInstance, reviews: ReviewRepository): void {
  app.post<{ Body: { samples: { model: string; task: string; correct: boolean; costMicros: number }[] } }>(
    '/comparisons',
    { schema: { body: {
      type: 'object', required: ['samples'], additionalProperties: false,
      properties: { samples: { type: 'array', minItems: 2, maxItems: 5000, items: {
        type: 'object', additionalProperties: false, required: ['model','task','correct','costMicros'],
        properties: {
          model: {type:'string', minLength:1, maxLength:100, pattern:'\\S'},
          task: {type:'string', minLength:1, maxLength:120, pattern:'\\S'},
          correct: {type:'boolean'}, costMicros: {type:'integer', minimum:0, maximum:1000000000},
        },
      } } },
    } } },
    async ({body}, reply) => {
      const models = new Map<string, Map<string, typeof body.samples[number]>>();
      const tasks = new Set<string>();
      for (const sample of body.samples) {
        const key = sample.model.trim();
        const task = sample.task.trim();
        const rows = models.get(key) ?? new Map<string, typeof sample>();
        if (rows.has(task)) return reply.code(400).send({error:'Duplicate model/task pair'});
        rows.set(task,sample);
        models.set(key,rows);
        tasks.add(task);
      }
      if (models.size < 2 || [...models.values()].some(rows => rows.size !== tasks.size)) {
        return reply.code(400).send({error:'Compare models on identical task sets'});
      }
      return [...models].map(([model,rows]) => {
        const samples = [...rows.values()];
        const correct = samples.filter(s => s.correct).length;
        const costMicros = samples.reduce((total,s) => total+s.costMicros,0);
        return {model, tasks:rows.size, accuracy:correct/rows.size, costMicros,
          costPerCorrectMicros:correct ? costMicros/correct : null};
      });
    },
  );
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
