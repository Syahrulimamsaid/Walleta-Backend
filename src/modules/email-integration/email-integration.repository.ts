import { EmailAccount, PrismaClient } from "../../../generated/prisma/client";
import { EmailProvider } from "../../../generated/prisma/enums";
import { DbClient, Prisma } from "../../database/prisma";
import { EmailAccountDto } from "./email-integration.interface";

export function mapEmailAccountToDto(acc: EmailAccount): EmailAccountDto {
  return {
    id: acc.id,
    userId: acc.userId,
    provider: acc.provider,
    emailAddress: acc.emailAddress,
    oauthStatus: acc.oauthStatus,
    hasAccessToken: Boolean(acc.accessTokenEncrypted),
    hasRefreshToken: Boolean(acc.refreshTokenEncrypted),
    tokenExpiresAt: acc.tokenExpiresAt,
    lastSyncedAt: acc.lastSyncedAt,
    isActive: acc.isActive,
    createdAt: acc.createdAt,
    updatedAt: acc.updatedAt,
  };
}

export class EmailIntegrationRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async createAccount(
    data: Prisma.EmailAccountUncheckedCreateInput,
    db: DbClient = this.prisma,
  ): Promise<EmailAccount> {
    return db.emailAccount.create({ data });
  }

  async findAccountsByUser(
    userId: string,
    db: DbClient = this.prisma,
  ): Promise<EmailAccount[]> {
    return db.emailAccount.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
    });
  }

  async findAccountByIdAndUser(
    id: string,
    userId: string,
    db: DbClient = this.prisma,
  ): Promise<EmailAccount | null> {
    return db.emailAccount.findFirst({
      where: { id, userId },
    });
  }

  async findAccountByEmail(
    userId: string,
    provider: EmailProvider,
    emailAddress: string,
    db: DbClient = this.prisma,
  ): Promise<EmailAccount | null> {
    return db.emailAccount.findUnique({
      where: {
        userId_provider_emailAddress: {
          userId,
          provider,
          emailAddress: emailAddress.toLowerCase(),
        },
      },
    });
  }

  async updateAccount(
    id: string,
    data: Prisma.EmailAccountUncheckedUpdateInput,
    db: DbClient = this.prisma,
  ): Promise<EmailAccount> {
    return db.emailAccount.update({ where: { id }, data });
  }

  async deleteAccount(id: string, db: DbClient = this.prisma): Promise<void> {
    await db.emailAccount.delete({ where: { id } });
  }

  async createSyncLog(
    data: Prisma.EmailSyncLogUncheckedCreateInput,
    db: DbClient = this.prisma,
  ) {
    return db.emailSyncLog.create({ data });
  }

  async findSyncLogsByUser(userId: string, db: DbClient = this.prisma) {
    return db.emailSyncLog.findMany({
      where: { userId },
      include: {
        emailAccount: {
          select: { id: true, emailAddress: true, provider: true, oauthStatus: true },
        },
      },
      orderBy: { startedAt: "desc" },
      take: 50,
    });
  }
}
