import winston from "winston";
import { env } from "./env";

const isProd = env.NODE_ENV === "production";
const isTest = env.NODE_ENV === "test";

export const logger = winston.createLogger({
  level: isTest ? "error" : isProd ? "info" : "debug",
  silent: isTest && process.env.LOG_IN_TEST !== "true",
  format: winston.format.combine(
    winston.format.timestamp(),
    winston.format.errors({ stack: true }),
    isProd
      ? winston.format.json()
      : winston.format.combine(
          winston.format.colorize(),
          winston.format.printf(({ timestamp, level, message, ...meta }) => {
            const metaStr = Object.keys(meta).length ? ` ${JSON.stringify(meta)}` : "";
            return `${timestamp} [${level}]: ${message}${metaStr}`;
          }),
        ),
  ),
  transports: [new winston.transports.Console()],
});
