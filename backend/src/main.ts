import 'dotenv/config';
import { RequestMethod } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule);
  app.setGlobalPrefix('api', {
    exclude: [{ path: 'api/auth/register', method: RequestMethod.POST }],
  });
  await app.listen(process.env.PORT ?? 3000);
}

void bootstrap();
