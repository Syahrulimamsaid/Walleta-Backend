import { createApp } from "./app";
import { env } from "./config/env";
import { logger } from "./config/logger";
import { prismaClient } from "./database/prisma";

export function startServer() {
  const { app, container } = createApp(prismaClient);

  const server = app.listen(env.PORT, () => {
    logger.info(`Walleta API server running on port ${env.PORT} (${env.NODE_ENV})`);
    logger.info(`Swagger docs available at ${env.APP_URL}/api/docs`);
  });

  if (env.RECURRING_SCHEDULER_ENABLED && env.NODE_ENV !== "test") {
    container.recurringScheduler.start();
  }

  const shutdown = async (signal: string) => {
    logger.info(`Received ${signal}, shutting down gracefully...`);
    container.recurringScheduler.stop();
    server.close(async () => {
      await prismaClient.$disconnect();
      logger.info("Server and database connections closed.");
      process.exit(0);
    });
  };

  process.on("SIGINT", () => void shutdown("SIGINT"));
  process.on("SIGTERM", () => void shutdown("SIGTERM"));

  return server;
}
