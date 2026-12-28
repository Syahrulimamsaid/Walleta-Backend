import {
  CandidateSource,
  CandidateStatus,
  TransactionSource,
  TransactionStatus,
} from "../../../generated/prisma/enums";
import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from "../../common/exceptions/app.exception";
import { toDecimal } from "../../common/helpers/decimal.helper";
import { parsePagination } from "../../common/helpers/pagination.helper";
import { DbClient, Prisma, PrismaClient } from "../../database/prisma";
import { TransactionsService } from "../transactions/transactions.service";
import {
  AllocateCandidateInput,
  CandidateDto,
  CandidateFilterQuery,
  CreateCandidateInput,
} from "./candidates.interface";
import { CandidatesRepository, mapCandidateToDto } from "./candidates.repository";

function mapCandidateSourceToTxSource(source: CandidateSource): TransactionSource {
  switch (source) {
    case CandidateSource.VOICE:
      return TransactionSource.VOICE;
    case CandidateSource.RECEIPT:
      return TransactionSource.RECEIPT;
    case CandidateSource.EMAIL:
      return TransactionSource.EMAIL;
  }
}

export class CandidatesService {
  constructor(
    private readonly candidatesRepository: CandidatesRepository,
    private readonly transactionsService: TransactionsService,
    private readonly prisma: PrismaClient,
  ) {}

  async createCandidate(
    userId: string,
    input: CreateCandidateInput,
    db: DbClient = this.prisma,
  ): Promise<{ candidate: CandidateDto; isDuplicate: boolean }> {
    if (input.externalId) {
      const existing = await this.candidatesRepository.findByExternalId(
        userId,
        input.source,
        input.externalId,
        db,
      );
      if (existing) {
        return { candidate: mapCandidateToDto(existing), isDuplicate: true };
      }
    }

    const created = await this.candidatesRepository.create(
      {
        userId,
        source: input.source,
        externalId: input.externalId ?? null,
        detectedType: input.detectedType ?? null,
        amount:
          input.amount !== undefined && input.amount !== null
            ? toDecimal(input.amount)
            : null,
        transactionDate: input.transactionDate ? new Date(input.transactionDate) : null,
        description: input.description ?? null,
        sender: input.sender ?? null,
        subject: input.subject ?? null,
        attachmentPath: input.attachmentPath ?? null,
        rawData: input.rawData as Prisma.InputJsonValue,
        status: CandidateStatus.PENDING,
      },
      db,
    );

    return { candidate: mapCandidateToDto(created), isDuplicate: false };
  }

  async findAll(userId: string, query: CandidateFilterQuery) {
    const { page, limit, skip } = parsePagination(query.page, query.limit);
    const { items, total } = await this.candidatesRepository.findMany(
      userId,
      { source: query.source, status: query.status },
      { skip, limit },
    );

    return {
      items: items.map(mapCandidateToDto),
      total,
      page,
      limit,
    };
  }

  async findById(userId: string, id: string): Promise<CandidateDto> {
    const candidate = await this.candidatesRepository.findByIdAndUser(id, userId);
    if (!candidate) {
      throw new NotFoundException("Transaction candidate not found");
    }
    return mapCandidateToDto(candidate);
  }

  async allocate(
    userId: string,
    candidateId: string,
    input: AllocateCandidateInput,
  ) {
    return this.prisma.$transaction(async (tx) => {
      const candidate = await this.candidatesRepository.findByIdAndUser(
        candidateId,
        userId,
        tx,
      );
      if (!candidate) {
        throw new NotFoundException("Transaction candidate not found");
      }

      if (candidate.status === CandidateStatus.ALLOCATED) {
        throw new ConflictException("Candidate has already been allocated");
      }

      if (candidate.status === CandidateStatus.IGNORED) {
        throw new BadRequestException("Ignored candidate cannot be allocated");
      }

      const resolvedAmount =
        input.amount !== undefined
          ? toDecimal(input.amount)
          : candidate.amount !== null
            ? toDecimal(candidate.amount)
            : null;

      if (!resolvedAmount || !resolvedAmount.gt(0)) {
        throw new BadRequestException(
          "A positive amount must be provided to allocate this candidate",
        );
      }

      const resolvedDate = input.transactionDate
        ? new Date(input.transactionDate)
        : candidate.transactionDate ?? new Date();

      const resolvedDescription =
        input.description !== undefined
          ? input.description
          : candidate.description ?? candidate.subject ?? "Allocated transaction";

      const transaction = await this.transactionsService.createInTransaction(tx, userId, {
        accountId: input.accountId,
        transactionType: input.transactionType,
        categoryId: input.categoryId,
        subcategoryId: input.subcategoryId ?? null,
        amount: resolvedAmount,
        transactionDate: resolvedDate,
        description: resolvedDescription,
        notes: input.notes ?? null,
        source: mapCandidateSourceToTxSource(candidate.source),
        status: TransactionStatus.CONFIRMED,
        referenceId: candidate.id,
      });

      const updatedCandidate = await this.candidatesRepository.updateById(
        candidate.id,
        {
          status: CandidateStatus.ALLOCATED,
          allocatedTransactionId: transaction.id,
          detectedType: input.transactionType,
          amount: resolvedAmount,
          transactionDate: resolvedDate,
          description: resolvedDescription,
        },
        tx,
      );

      return {
        candidate: mapCandidateToDto(updatedCandidate),
        transaction,
      };
    });
  }

  async ignore(userId: string, candidateId: string): Promise<CandidateDto> {
    const candidate = await this.candidatesRepository.findByIdAndUser(candidateId, userId);
    if (!candidate) {
      throw new NotFoundException("Transaction candidate not found");
    }

    if (candidate.status === CandidateStatus.ALLOCATED) {
      throw new ConflictException("Allocated candidate cannot be ignored");
    }

    if (candidate.status === CandidateStatus.IGNORED) {
      return mapCandidateToDto(candidate);
    }

    const updated = await this.candidatesRepository.updateById(candidate.id, {
      status: CandidateStatus.IGNORED,
    });

    return mapCandidateToDto(updated);
  }

  async remove(userId: string, candidateId: string): Promise<void> {
    const candidate = await this.candidatesRepository.findByIdAndUser(candidateId, userId);
    if (!candidate) {
      throw new NotFoundException("Transaction candidate not found");
    }
    await this.candidatesRepository.deleteById(candidate.id);
  }
}
