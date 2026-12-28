import { PrismaClient } from "../../../generated/prisma/client";
import { DbClient } from "../../database/prisma";

export class AuthRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async createRefreshToken(
    data: {
      id?: string;
      userId: string;
      tokenHash: string;
      familyId: string;
      expiresAt: Date;
      userAgent?: string;
      ipAddress?: string;
    },
    db: DbClient = this.prisma,
  ) {
    return db.refreshToken.create({
      data,
    });
  }

  async findRefreshTokenByHash(tokenHash: string, db: DbClient = this.prisma) {
    return db.refreshToken.findUnique({
      where: { tokenHash },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            role: true,
            plan: true,
            defaultCurrency: true,
            isActive: true,
            createdAt: true,
            updatedAt: true,
          },
        },
      },
    });
  }

  async revokeToken(
    id: string,
    replacedByTokenId?: string,
    db: DbClient = this.prisma,
  ): Promise<void> {
    await db.refreshToken.update({
      where: { id },
      data: {
        isRevoked: true,
        replacedByTokenId,
      },
    });
  }

  async revokeFamily(familyId: string, db: DbClient = this.prisma): Promise<void> {
    await db.refreshToken.updateMany({
      where: { familyId, isRevoked: false },
      data: { isRevoked: true },
    });
  }

  async revokeAllForUser(userId: string, db: DbClient = this.prisma): Promise<void> {
    await db.refreshToken.updateMany({
      where: { userId, isRevoked: false },
      data: { isRevoked: true },
    });
  }
}
