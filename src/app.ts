import Fastify from 'fastify';
import { DatabaseSync } from 'node:sqlite';

interface Review {
  artifact: string;
  accuracy: number;
  completeness: number;
  usability: number;
  feedback: string;
  evidence?: { source: string; expected: string; observed: string };
}

const score = { type: 'integer', minimum: 1, maximum: 5 };
const evidenceText = { type: 'string', minLength: 1, maxLength: 800, pattern: '\\S' };
const reviewSchema = {
  type: 'object',
  additionalProperties: false,
  required: ['artifact', 'accuracy', 'completeness', 'usability', 'feedback'],
  properties: {
    artifact: { type: 'string', minLength: 1, maxLength: 120, pattern: '\\S' },
    accuracy: score,
    completeness: score,
    usability: score,
    feedback: { type: 'string', minLength: 8, maxLength: 1500, pattern: '\\S' },
    evidence: {
      type: 'object', additionalProperties: false, required: ['source', 'expected', 'observed'],
      properties: { source: evidenceText, expected: evidenceText, observed: evidenceText },
    },
  },
};

function csvCell(value: unknown): string {
  if (typeof value === 'number') return String(value);
  const raw = String(value ?? '');
  const safe = /^[\s]*[=+@-]|^[\t\r\n]/.test(raw) ? "'" + raw : raw;
  return '"' + safe.replaceAll('"', '""') + '"';
}

export function createApp(filename = ':memory:') {
  const app = Fastify({ ajv: { customOptions: { coerceTypes: false, removeAdditional: false } } });
  const database = new DatabaseSync(filename);
  database.exec(`
    PRAGMA foreign_keys = ON;
    CREATE TABLE IF NOT EXISTS reviews (
      id INTEGER PRIMARY KEY,
      artifact TEXT NOT NULL,
      accuracy INTEGER NOT NULL CHECK (accuracy BETWEEN 1 AND 5),
      completeness INTEGER NOT NULL CHECK (completeness BETWEEN 1 AND 5),
      usability INTEGER NOT NULL CHECK (usability BETWEEN 1 AND 5),
      feedback TEXT NOT NULL
    ) STRICT;
    CREATE TABLE IF NOT EXISTS evidence (
      review_id INTEGER PRIMARY KEY REFERENCES reviews(id) ON DELETE CASCADE,
      source TEXT NOT NULL,
      expected TEXT NOT NULL,
      observed TEXT NOT NULL
    ) STRICT;
  `);
  const insert = database.prepare(
    'INSERT INTO reviews (artifact, accuracy, completeness, usability, feedback) VALUES (?, ?, ?, ?, ?)',
  );
  const list = database.prepare(`
    SELECT id, artifact, accuracy, completeness, usability, feedback, source, expected, observed,
      CASE WHEN min(accuracy, completeness, usability) <= 2 THEN 'revise' ELSE 'reviewed' END AS decision
    FROM reviews LEFT JOIN evidence ON review_id = id ORDER BY id
  `);
  const addEvidence = database.prepare(
    'INSERT INTO evidence (review_id, source, expected, observed) VALUES (?, ?, ?, ?)',
  );
  const detail = database.prepare(`
    SELECT id, artifact, accuracy, completeness, usability, feedback, source, expected, observed
    FROM reviews LEFT JOIN evidence ON review_id = id WHERE id = ?
  `);
  const summary = database.prepare(`
    SELECT count(*) AS total,
      count(CASE WHEN min(accuracy, completeness, usability) <= 2 THEN 1 END) AS needs_revision,
      round(avg(accuracy), 2) AS avg_accuracy,
      round(avg(completeness), 2) AS avg_completeness,
      round(avg(usability), 2) AS avg_usability
    FROM reviews
  `);
  app.addHook('onClose', async () => database.close());

  app.post<{ Body: Review }>('/reviews', { schema: { body: reviewSchema } }, async (request, reply) => {
    const { artifact, accuracy, completeness, usability, feedback, evidence } = request.body;
    if (feedback.trim().length < 8) {
      return reply.code(400).send({ error: 'Provide at least eight characters of feedback.' });
    }
    database.exec('BEGIN');
    let id: number;
    try {
      const result = insert.run(artifact.trim(), accuracy, completeness, usability, feedback.trim());
      id = Number(result.lastInsertRowid);
      if (evidence) {
        addEvidence.run(id, evidence.source.trim(), evidence.expected.trim(), evidence.observed.trim());
      }
      database.exec('COMMIT');
    } catch (error) {
      database.exec('ROLLBACK');
      throw error;
    }
    return reply.code(201).header('Location', `/reviews/${id}`).send({ id });
  });

  app.get<{ Params: { id: string } }>('/reviews/:id', async (request, reply) => {
    const id = Number(request.params.id);
    if (!Number.isSafeInteger(id) || id < 1 || !/^\d+$/.test(request.params.id)) {
      return reply.code(400).send({ error: 'Use a positive integer review ID.' });
    }
    const record = detail.get(id);
    return record ?? reply.code(404).send({ error: 'Review not found.' });
  });
  app.get('/summary', async () => summary.get());
  app.get('/reviews.csv', async (_request, reply) => {
    const columns = ['id', 'artifact', 'accuracy', 'completeness', 'usability', 'feedback', 'decision', 'source', 'expected', 'observed'];
    const rows = list.all().map((row) => columns.map((key) => csvCell(row[key])).join(','));
    return reply
      .type('text/csv; charset=utf-8')
      .header('Content-Disposition', 'attachment; filename="reviews.csv"')
      .send('\ufeff' + [columns.join(','), ...rows].join('\r\n') + '\r\n');
  });

  return app;
}
