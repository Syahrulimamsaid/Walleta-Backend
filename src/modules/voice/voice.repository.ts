import { PrismaClient } from "../../../generated/prisma/client";
import { DbClient, Prisma } from "../../database/prisma";

export class VoiceRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async create(
    data: Prisma.VoiceInputUncheckedCreateInput,
    db: DbClient = this.prisma,
  ) {
    return db.voiceInput.create({
      data,
      include: { candidate: true },
    });
  }

  async findManyByUser(userId: string, db: DbClient = this.prisma) {
    return db.voiceInput.findMany({
      where: { userId },
      include: { candidate: true },
      orderBy: { createdAt: "desc" },
    });
  }
}
