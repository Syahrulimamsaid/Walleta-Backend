import { z } from "zod";
import {
  EmailProvider,
  OAuthConnectionStatus,
  TransactionType,
} from "../../../generated/prisma/enums";

const positiveDecimal = z
  .union([z.number(), z.string().trim().min(1)])
  .refine((v) => !Number.isNaN(Number(v)) && Number(v) > 0, {
    message: "Amount must be greater than zero",
  });

export const emailAccountIdParamSchema = z.object({
  id: z.string().uuid("Invalid email account ID"),
});

export const connectEmailAccountSchema = z.object({
  provider: z.nativeEnum(EmailProvider).optional(),
  emailAddress: z.string().trim().toLowerCase().email("Invalid email address"),
  oauthStatus: z.nativeEnum(OAuthConnectionStatus).optional(),
  accessToken: z.string().min(1).optional(),
  refreshToken: z.string().min(1).optional(),
  tokenExpiresAt: z.coerce.date().optional(),
});

export const updateEmailOAuthSchema = z.object({
  oauthStatus: z.nativeEnum(OAuthConnectionStatus),
  accessToken: z.string().min(1).nullable().optional(),
  refreshToken: z.string().min(1).nullable().optional(),
  tokenExpiresAt: z.coerce.date().nullable().optional(),
});

export const detectEmailTransactionsSchema = z.object({
  emailAccountId: z.string().uuid("Invalid email account ID").optional(),
  messages: z
    .array(
      z.object({
        externalId: z.string().trim().min(1, "externalId is required").max(180),
        sender: z.string().trim().min(1).max(180),
        subject: z.string().trim().min(1).max(255),
        detectedType: z.nativeEnum(TransactionType).optional(),
        amount: positiveDecimal.optional(),
        transactionDate: z.coerce.date().optional(),
        description: z.string().trim().max(255).optional(),
        rawBody: z.string().max(10000).optional(),
        rawMetadata: z.record(z.string(), z.unknown()).optional(),
      }),
    )
    .min(1, "At least one email message is required")
    .max(100),
});
