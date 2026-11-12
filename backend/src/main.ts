import { NestFactory } from '@nestjs/core';
import { AppModule, ObserveInstrument } from './app.module.js';
import { join } from 'node:path';
import { static as serveStatic } from 'express';

async function bootstrap() {
  const app = await NestFactory.create(AppModule, {
    instrument: ObserveInstrument,
  });

app.use(
  '/airlines',
  serveStatic(join(process.cwd(), 'public', 'airlines')),
);

  app.enableCors({
    origin: 'http://localhost:3000',
    credentials: true, // <-- ADD THIS LINE
  });

  await app.listen(process.env.PORT ?? 3001);
}

await bootstrap();
