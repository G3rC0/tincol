import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { AppModule } from './app.module';
import { configurarSwagger } from './config/swagger.config';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { isIP } from 'node:net';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);

  app.set('x-powered-by', false);

  const proxyIp = process.env.TRUSTED_PROXY_IP;

  if (proxyIp && !isIP(proxyIp)) {
    throw new Error('TRUSTED_PROXY_IP invalida');
  }

  app.set(
    'trust proxy',
    proxyIp ? (ip: string) => ip.replace(/^::ffff:/i, '') === proxyIp : false,
  );

  app.enableShutdownHooks();

  app.enableCors({
    origin: process.env.FRONTEND_URL || 'http://localhost:5173',
  });

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  configurarSwagger(app);

  await app.listen(
    Number(process.env.PORT ?? 3000),
    process.env.HOST ?? '127.0.0.1',
  );
}

void bootstrap();
