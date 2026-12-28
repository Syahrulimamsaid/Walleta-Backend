import cookieParser from "cookie-parser";
import cors from "cors";
import express, { Express } from "express";
import helmet from "helmet";
import swaggerUi from "swagger-ui-express";
import { PrismaClient } from "../generated/prisma/client";
import { NotFoundException } from "./common/exceptions/app.exception";
import { sendSuccess } from "./common/helpers/response.helper";
import { errorMiddleware } from "./common/middleware/error.middleware";
import { apiRateLimiter } from "./common/middleware/rate-limit.middleware";
import { env } from "./config/env";
import { openApiSpec } from "./config/swagger";
import { AppContainer, createContainer } from "./container";
import { prismaClient } from "./database/prisma";
import { createApiV1Router } from "./routes/index";

export interface AppInstance {
  app: Express;
  container: AppContainer;
}

export function createApp(prisma: PrismaClient = prismaClient): AppInstance {
  const app = express();
  const container = createContainer(prisma);

  app.use(helmet());
  app.use(
    cors({
      origin: env.CORS_ORIGIN === "*" ? true : env.CORS_ORIGIN.split(","),
      credentials: true,
    }),
  );
  app.use(cookieParser());
  app.use(express.json({ limit: "2mb" }));
  app.use(express.urlencoded({ extended: true, limit: "2mb" }));
  app.use(apiRateLimiter);

  app.get("/health", (_req, res) => {
    sendSuccess(
      res,
      { status: "ok", timestamp: new Date().toISOString() },
      "Service is healthy",
    );
  });

  app.get("/api/docs.json", (_req, res) => {
    res.json(openApiSpec);
  });
  app.use("/api/docs", swaggerUi.serve, swaggerUi.setup(openApiSpec));

  app.use("/", createApiV1Router(container));

  app.use((req, _res, next) => {
    next(new NotFoundException(`Route ${req.method} ${req.originalUrl} not found`));
  });

  app.use(errorMiddleware);

  return { app, container };
}
