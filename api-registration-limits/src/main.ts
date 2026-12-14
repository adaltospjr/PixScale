import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { ConfigService } from '@nestjs/config';
import { ValidationPipe } from '@nestjs/common';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  const configService = app.get(ConfigService);
  const port = configService.get<number>('API_LIMITS_PORT') || 3001;

  await app.listen(port);
  console.log(
    `[PixScale] [Limits API] Serviço de Limites rodando com sucesso na porta: ${port}`,
  );
}
bootstrap().catch((error) => {
  console.error('[PixScale] [Limits API] Falha fatal ao iniciar:', error);
  process.exitCode = 1;
});
