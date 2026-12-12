export interface Review {
  artifact: string;
  accuracy: number;
  completeness: number;
  usability: number;
  feedback: string;
  evidence?: { source: string; expected: string; observed: string };
}

const score = { type: 'integer', minimum: 1, maximum: 5 };
const evidenceText = { type: 'string', minLength: 1, maxLength: 800, pattern: '\\S' };
export const reviewSchema = {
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
