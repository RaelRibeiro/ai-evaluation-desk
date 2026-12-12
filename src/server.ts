import { createApp } from './app.js';

const app = createApp(process.env.REVIEW_DB ?? 'reviews.sqlite');
const stop = async () => {
  await app.close();
};
process.once('SIGINT', stop);
process.once('SIGTERM', stop);

try {
  const address = await app.listen({ host: '127.0.0.1', port: Number(process.env.PORT ?? 3100) });
  console.log(`Review Desk listening on ${address}`);
} catch (error) {
  console.error(error);
  await app.close();
  process.exitCode = 1;
}
