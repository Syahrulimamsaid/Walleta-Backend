import { PrismaClient, TransactionCandidate } from "../../../generated/prisma/client";
import { CandidateSource, CandidateStatus } from "../../../generated/prisma/enums";
import { formatMoney } from "../../common/helpers/decimal.helper";
import { DbClient, Prisma } from "../../database/prisma";
import { CandidateDto } from "./candidates.interface";

export function mapCandidateToDto(c: TransactionCandidate): CandidateDto {
  return {
    id: c.id,
    userId: c.userId,
    source: c.source,
    externalId: c.externalId,
    detectedType: c.detectedType,
    amount: c.amount !== null ? formatMoney(c.amount) : null,
    transactionDate: c.transactionDate,
    description: c.description,
    sender: c.sender,
    subject: c.subject,
    attachmentPath: c.attachmentPath,
    rawData: c.rawData,
    status: c.status,
    allocatedTransactionId: c.allocatedTransactionId,
    createdAt: c.createdAt,
    updatedAt: c.updatedAt,
  };
}

export class CandidatesRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async create(
    data: Prisma.TransactionCandidateUncheckedCreateInput,
    db: DbClient = this.prisma,
  ): Promise<TransactionCandidate> {
    return db.transactionCandidate.create({ data });
  }

  async findByExternalId(
    userId: string,
    source: CandidateSource,
    externalId: string,
    db: DbClient = this.prisma,
  ): Promise<TransactionCandidate | null> {
    return db.transactionCandidate.findUnique({
      where: {
        userId_source_externalId: {
          userId,
          source,
          externalId,
        },
      },
    });
  }

  async findByIdAndUser(
    id: string,
    userId: string,
    db: DbClient = this.prisma,
  ): Promise<TransactionCandidate | null> {
    return db.transactionCandidate.findFirst({
      where: { id, userId },
    });
  }

  async findMany(
    userId: string,
    filter: { source?: CandidateSource; status?: CandidateStatus },
    pagination: { skip: number; limit: number },
    db: DbClient = this.prisma,
  ) {
    const where: Prisma.TransactionCandidateWhereInput = {
      userId,
      ...(filter.source ? { source: filter.source } : {}),
      ...(filter.status ? { status: filter.status } : {}),
    };

    const [items, total] = await Promise.all([
      db.transactionCandidate.findMany({
        where,
        orderBy: [{ createdAt: "desc" }],
        skip: pagination.skip,
        take: pagination.limit,
      }),
      db.transactionCandidate.count({ where }),
    ]);

    return { items, total };
  }

  async updateById(
    id: string,
    data: Prisma.TransactionCandidateUncheckedUpdateInput,
    db: DbClient = this.prisma,
  ): Promise<TransactionCandidate> {
    return db.transactionCandidate.update({
      where: { id },
      data,
    });
  }

  async deleteById(id: string, db: DbClient = this.prisma): Promise<void> {
    await db.transactionCandidate.delete({ where: { id } });
  }
}
