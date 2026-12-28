import {
  CandidateSource,
  EmailProvider,
  EmailSyncStatus,
  OAuthConnectionStatus,
  TransactionType,
} from "../../../generated/prisma/enums";
import {
  ConflictException,
  NotFoundException,
} from "../../common/exceptions/app.exception";
import { encryptSensitive } from "../../common/utils/crypto.util";
import { PrismaClient } from "../../database/prisma";
import { CandidateDto } from "../candidates/candidates.interface";
import { CandidatesService } from "../candidates/candidates.service";
import {
  ConnectEmailAccountInput,
  DetectEmailTransactionsInput,
  EmailAccountDto,
  UpdateEmailOAuthInput,
} from "./email-integration.interface";
import {
  EmailIntegrationRepository,
  mapEmailAccountToDto,
} from "./email-integration.repository";

function detectFromEmailText(subject: string, body?: string): {
  detectedType: TransactionType | null;
  amount: string | null;
} {
  const combined = `${subject} ${body ?? ""}`.toLowerCase();
  let detectedType: TransactionType | null = null;

  if (/(credit|incoming|transfer masuk|credited|salary|payout|refund)/.test(combined)) {
    detectedType = TransactionType.INCOME;
  } else if (/(debit|payment|purchase|pembayaran|transaksi|charged|spent|bill)/.test(combined)) {
    detectedType = TransactionType.EXPENSE;
  }

  const rpMatch = /(?:rp\.?|idr)\s*([\d.,]+)/i.exec(combined);
  let amount: string | null = null;
  if (rpMatch) {
    const normalized = rpMatch[1].replace(/\./g, "").replace(",", ".");
    if (!Number.isNaN(Number(normalized)) && Number(normalized) > 0) {
      amount = normalized;
    }
  }

  return { detectedType, amount };
}

export class EmailIntegrationService {
  constructor(
    private readonly emailRepository: EmailIntegrationRepository,
    private readonly candidatesService: CandidatesService,
    private readonly prisma: PrismaClient,
  ) {}

  async connectAccount(
    userId: string,
    input: ConnectEmailAccountInput,
  ): Promise<EmailAccountDto> {
    const provider = input.provider ?? EmailProvider.GMAIL;
    const existing = await this.emailRepository.findAccountByEmail(
      userId,
      provider,
      input.emailAddress,
    );
    if (existing) {
      throw new ConflictException("Email account is already registered");
    }

    const oauthStatus =
      input.oauthStatus ??
      (input.accessToken ? OAuthConnectionStatus.CONNECTED : OAuthConnectionStatus.DISCONNECTED);

    const created = await this.emailRepository.createAccount({
      userId,
      provider,
      emailAddress: input.emailAddress.toLowerCase(),
      oauthStatus,
      accessTokenEncrypted: input.accessToken
        ? encryptSensitive(input.accessToken)
        : null,
      refreshTokenEncrypted: input.refreshToken
        ? encryptSensitive(input.refreshToken)
        : null,
      tokenExpiresAt: input.tokenExpiresAt ? new Date(input.tokenExpiresAt) : null,
      isActive: true,
    });

    return mapEmailAccountToDto(created);
  }

  async listAccounts(userId: string): Promise<EmailAccountDto[]> {
    const accounts = await this.emailRepository.findAccountsByUser(userId);
    return accounts.map(mapEmailAccountToDto);
  }

  async updateOAuthStatus(
    userId: string,
    accountId: string,
    input: UpdateEmailOAuthInput,
  ): Promise<EmailAccountDto> {
    const existing = await this.emailRepository.findAccountByIdAndUser(accountId, userId);
    if (!existing) {
      throw new NotFoundException("Email account not found");
    }

    const updated = await this.emailRepository.updateAccount(accountId, {
      oauthStatus: input.oauthStatus,
      ...(input.accessToken !== undefined
        ? {
            accessTokenEncrypted: input.accessToken
              ? encryptSensitive(input.accessToken)
              : null,
          }
        : {}),
      ...(input.refreshToken !== undefined
        ? {
            refreshTokenEncrypted: input.refreshToken
              ? encryptSensitive(input.refreshToken)
              : null,
          }
        : {}),
      ...(input.tokenExpiresAt !== undefined
        ? {
            tokenExpiresAt: input.tokenExpiresAt
              ? new Date(input.tokenExpiresAt)
              : null,
          }
        : {}),
    });

    return mapEmailAccountToDto(updated);
  }

  async removeAccount(userId: string, accountId: string): Promise<void> {
    const existing = await this.emailRepository.findAccountByIdAndUser(accountId, userId);
    if (!existing) {
      throw new NotFoundException("Email account not found");
    }
    await this.emailRepository.deleteAccount(accountId);
  }

  async getSyncHistory(userId: string) {
    return this.emailRepository.findSyncLogsByUser(userId);
  }

  async detectAndQueueCandidates(
    userId: string,
    input: DetectEmailTransactionsInput,
  ) {
    let emailAccountId = input.emailAccountId ?? null;

    if (emailAccountId) {
      const acc = await this.emailRepository.findAccountByIdAndUser(
        emailAccountId,
        userId,
      );
      if (!acc) {
        throw new NotFoundException("Email account not found");
      }
    } else {
      const accounts = await this.emailRepository.findAccountsByUser(userId);
      emailAccountId = accounts[0]?.id ?? null;
    }

    const startedAt = new Date();
    let candidatesCreated = 0;
    let duplicatesSkipped = 0;
    const createdCandidates: CandidateDto[] = [];

    for (const msg of input.messages) {
      const heuristic = detectFromEmailText(msg.subject, msg.rawBody);
      const result = await this.candidatesService.createCandidate(userId, {
        source: CandidateSource.EMAIL,
        externalId: msg.externalId,
        detectedType: msg.detectedType ?? heuristic.detectedType,
        amount: msg.amount ?? heuristic.amount,
        transactionDate: msg.transactionDate ?? new Date(),
        description: msg.description ?? msg.subject,
        sender: msg.sender,
        subject: msg.subject,
        rawData: {
          sender: msg.sender,
          subject: msg.subject,
          rawBody: msg.rawBody ?? null,
          rawMetadata: msg.rawMetadata ?? null,
          heuristic,
        },
      });

      if (result.isDuplicate) {
        duplicatesSkipped += 1;
      } else {
        candidatesCreated += 1;
        createdCandidates.push(result.candidate);
      }
    }

    let syncLog = null;
    if (emailAccountId) {
      syncLog = await this.prisma.$transaction(async (tx) => {
        await this.emailRepository.updateAccount(
          emailAccountId,
          { lastSyncedAt: new Date() },
          tx,
        );
        return this.emailRepository.createSyncLog(
          {
            emailAccountId,
            userId,
            status: EmailSyncStatus.SUCCESS,
            messagesScanned: input.messages.length,
            candidatesCreated,
            duplicatesSkipped,
            startedAt,
            finishedAt: new Date(),
          },
          tx,
        );
      });
    }

    return {
      messagesScanned: input.messages.length,
      candidatesCreated,
      duplicatesSkipped,
      candidates: createdCandidates,
      syncLog,
    };
  }
}
