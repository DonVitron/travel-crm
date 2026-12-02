import { NestFactory } from '@nestjs/core';
import { AppModule, ObserveInstrument } from './app.module.js';
import { join } from 'node:path';
import { static as serveStatic } from 'express';
import { existsSync, mkdirSync } from 'node:fs';

async function bootstrap() {
  const app = await NestFactory.create(AppModule, {
    instrument: ObserveInstrument,
  });

  // Ensure uploads directory exists
  const uploadsDir = join(process.cwd(), 'public', 'uploads');
  if (!existsSync(uploadsDir)) {
    mkdirSync(uploadsDir, { recursive: true });
  }

  app.use(
    '/airlines',
    serveStatic(join(process.cwd(), 'public', 'airlines')),
  );

  app.use(
    '/uploads',
    serveStatic(join(process.cwd(), 'public', 'uploads')),
  );

  app.enableCors({
    origin: 'http://localhost:3000',
    credentials: true,
  });

  await app.listen(process.env.PORT ?? 3001);
}

await bootstrap();
