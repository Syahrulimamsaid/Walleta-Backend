import { PrismaClient, ReceiptUpload } from "../../../generated/prisma/client";
import { formatMoney } from "../../common/helpers/decimal.helper";
import { DbClient, Prisma } from "../../database/prisma";
import { ReceiptDto } from "./receipts.interface";

export function mapReceiptToDto(r: ReceiptUpload): ReceiptDto {
  return {
    id: r.id,
    userId: r.userId,
    candidateId: r.candidateId,
    fileName: r.fileName,
    originalName: r.originalName,
    mimeType: r.mimeType,
    fileSize: r.fileSize,
    storagePath: r.storagePath,
    merchantName: r.merchantName,
    totalAmount: r.totalAmount !== null ? formatMoney(r.totalAmount) : null,
    receiptDate: r.receiptDate,
    metadata: r.metadata,
    createdAt: r.createdAt,
  };
}

export class ReceiptsRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async create(
    data: Prisma.ReceiptUploadUncheckedCreateInput,
    db: DbClient = this.prisma,
  ): Promise<ReceiptUpload> {
    return db.receiptUpload.create({ data });
  }

  async findManyByUser(userId: string, db: DbClient = this.prisma) {
    return db.receiptUpload.findMany({
      where: { userId },
      include: { candidate: true },
      orderBy: { createdAt: "desc" },
    });
  }

  async findByIdAndUser(
    id: string,
    userId: string,
    db: DbClient = this.prisma,
  ) {
    return db.receiptUpload.findFirst({
      where: { id, userId },
      include: { candidate: true },
    });
  }

  async deleteById(id: string, db: DbClient = this.prisma): Promise<void> {
    await db.receiptUpload.delete({ where: { id } });
  }
}
