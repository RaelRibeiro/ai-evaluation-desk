import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { createApp } from '../src/app.js';

test('compares identical task sets and handles models with no correct answers', async () => {
  const app = createApp();
  try {
    const a = {model:'a',task:'001',costMicros:100,correct:true};
    const b = {...a,model:'b',correct:false};
    const compare = (samples: typeof a[]) => app.inject({method:'POST',url:'/comparisons',payload:{samples}});
    const result = await compare([a,b]);
    assert.equal(result.statusCode,200);
    assert.equal(result.json()[0].accuracy,1);
    assert.equal(result.json()[1].costPerCorrectMicros,null);
    assert.equal((await compare([a,a,b])).statusCode,400);
    assert.equal((await compare([a,{...b,task:'002'}])).statusCode,400);
  } finally {
    await app.close();
  }
});

const sample = {
  artifact: 'Draft report', accuracy: 2, completeness: 4, usability: 5,
  feedback: 'Cross-check the totals against the input records.',
};

test('validates scores and rejects blank feedback', async () => {
  const app = createApp();
  try {
    for (const payload of [{ ...sample, accuracy: 0 }, { ...sample, accuracy: '2' }, { ...sample, feedback: '         ' }]) {
      assert.equal((await app.inject({ method: 'POST', url: '/reviews', payload })).statusCode, 400);
    }
  } finally {
    await app.close();
  }
});

test('persists reviews, summarizes scores and escapes Excel formulas and punctuation', async () => {
  const temp = await mkdtemp(join(tmpdir(), 'review-desk-'));
  const db = join(temp, 'test.sqlite');
  let app = createApp(db);
  try {
    assert.equal((await app.inject({
      method: 'POST', url: '/reviews',
      payload: { ...sample, artifact: '=1+1', feedback: 'Check the "total", then rerun.' },
    })).statusCode, 201);
    await app.close();
    app = createApp(db);
    assert.deepEqual((await app.inject('/summary')).json(), {
      total: 1, needs_revision: 1, avg_accuracy: 2, avg_completeness: 4, avg_usability: 5,
    });
    const report = await app.inject('/reviews.csv');
    assert.equal(report.headers['content-type'], 'text/csv; charset=utf-8');
    assert.equal(report.body.charCodeAt(0), 0xfeff);
    assert.ok(report.body.includes(`"'=1+1"`));
    assert.match(report.body, /"Check the ""total"", then rerun\.","revise"/);
  } finally {
    await app.close();
    await rm(temp, { recursive: true, force: true });
  }
});

test('stores traceable evidence and exposes it in the review and CSV', async () => {
  const app = createApp();
  try {
    const evidence = { source: 'Revenue!B2:B5', expected: '1000', observed: '600' };
    const post = await app.inject({ method: 'POST', url: '/reviews', payload: { ...sample, evidence } });
    assert.equal(post.statusCode, 201);
    assert.equal(post.headers.location, '/reviews/1');
    const saved = (await app.inject('/reviews/1')).json();
    assert.equal(saved.source, evidence.source);
    assert.equal(saved.observed, evidence.observed);
    assert.match((await app.inject('/reviews.csv')).body, /"Revenue!B2:B5","1000","600"/);
    assert.equal((await app.inject('/reviews/999')).statusCode, 404);
    assert.equal((await app.inject('/reviews/1e0')).statusCode, 400);
  } finally {
    await app.close();
  }
});
