import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.enableCors({
    origin: process.env.CORS_ORIGIN ? process.env.CORS_ORIGIN.split(',') : true,
    credentials: true,
  });
  app.useGlobalPipes(new ValidationPipe({ transform: true, whitelist: false }));

  const config = new DocumentBuilder()
    .setTitle("Dr. Venky's Pet Store — Retail ERP, POS & E-Commerce API")
    .setDescription('Unified retail backend for Storefront PWA, Retail POS, FEFO Inventory, Procurement, CRM, CMS & AI Assistant')
    .setVersion('1.0.0')
    .addBearerAuth()
    .build();
  const doc = SwaggerModule.createDocument(app, config);
  SwaggerModule.setup('api/docs', app, doc);

  const port = Number(process.env.PORT || 4000);
  await app.listen(port);
  console.log(`Dr. Venky's Retail API listening on http://localhost:${port} (Swagger: /api/docs)`);
}
bootstrap();
