import { DatabaseSync } from 'node:sqlite';
import type { Review } from './review.js';
import type { ReviewRepository } from './review-repository.js';

export function openReviews(filename: string): ReviewRepository & { close(): void } {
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

  return {
    add({ artifact, accuracy, completeness, usability, feedback, evidence }: Review): number {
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
      return id;
    },
    find(id: number) { return detail.get(id); },
    list() { return list.all(); },
    summarize() { return summary.get(); },
    close() { database.close(); },
  };
}
