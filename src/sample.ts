import { writeFile } from 'node:fs/promises';
import { createApp } from './app.js';

const fixtures = [
  {
    artifact: 'Synthetic spreadsheet summary',
    accuracy: 2, completeness: 4, usability: 4,
    feedback: 'Recalculate the totals using every row and show the source range.',
    evidence: {
      source: 'Synthetic worksheet Revenue!B2:B5',
      expected: '100 + 200 + 300 + 400 = 1000',
      observed: 'The draft reported 600 and omitted row 5.',
    },
  },
  {
    artifact: 'Synthetic documents comparison',
    accuracy: 5, completeness: 4, usability: 5,
    feedback: 'The comparison is traceable. Add a short section for missing assumptions.',
  },
];
const app = createApp();
try {
  for (const payload of fixtures) {
    const response = await app.inject({ method: 'POST', url: '/reviews', payload });
    if (response.statusCode !== 201) throw new Error(response.body);
  }
  const summary = await app.inject('/summary');
  const report = await app.inject('/reviews.csv');
  await writeFile('review-sample.csv', report.body, 'utf8');
  console.log(summary.body);
  console.log('Sample written to review-sample.csv');
} finally {
  await app.close();
}
