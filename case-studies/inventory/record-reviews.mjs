import { readFile, writeFile } from 'node:fs/promises';
import { createApp } from '../../dist/src/app.js';

const [input, output] = process.argv.slice(2);
const { reviews } = JSON.parse(await readFile(input, 'utf8'));
const app = createApp();
try {
  for (const payload of reviews) {
    const response = await app.inject({ method: 'POST', url: '/reviews', payload });
    if (response.statusCode !== 201) throw new Error(response.body);
  }
  const summary = await app.inject('/summary');
  if (summary.statusCode !== 200 || summary.json().total !== reviews.length) {
    throw new Error('The review export is incomplete.');
  }
  const report = await app.inject('/reviews.csv');
  if (report.statusCode !== 200) throw new Error(report.body);
  await writeFile(output, report.body, 'utf8');
} finally {
  await app.close();
}
