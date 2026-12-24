import { ConfigService } from "@nestjs/config";
import { NestFactory } from "@nestjs/core";
import type { NestExpressApplication } from "@nestjs/platform-express";
import { AppModule } from "./app.module";
import { configureApp } from "./app.setup";

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);

  configureApp(app);
  app.enableShutdownHooks();

  const config = app.get(ConfigService);
  const port = Number(config.get<string>("API_PORT") ?? 3001);
  await app.listen(port, "0.0.0.0");
}
void bootstrap();
