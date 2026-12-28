import {
  EmailProvider,
  OAuthConnectionStatus,
  TransactionType,
} from "../../../generated/prisma/enums";

export interface EmailAccountDto {
  id: string;
  userId: string;
  provider: EmailProvider;
  emailAddress: string;
  oauthStatus: OAuthConnectionStatus;
  hasAccessToken: boolean;
  hasRefreshToken: boolean;
  tokenExpiresAt: Date | null;
  lastSyncedAt: Date | null;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface ConnectEmailAccountInput {
  provider?: EmailProvider;
  emailAddress: string;
  oauthStatus?: OAuthConnectionStatus;
  accessToken?: string;
  refreshToken?: string;
  tokenExpiresAt?: Date | string;
}

export interface UpdateEmailOAuthInput {
  oauthStatus: OAuthConnectionStatus;
  accessToken?: string | null;
  refreshToken?: string | null;
  tokenExpiresAt?: Date | string | null;
}

export interface EmailMessageDetectionItem {
  externalId: string;
  sender: string;
  subject: string;
  detectedType?: TransactionType;
  amount?: number | string;
  transactionDate?: Date | string;
  description?: string;
  rawBody?: string;
  rawMetadata?: Record<string, unknown>;
}

export interface DetectEmailTransactionsInput {
  emailAccountId?: string;
  messages: EmailMessageDetectionItem[];
}
