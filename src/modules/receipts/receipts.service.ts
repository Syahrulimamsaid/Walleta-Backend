import fs from "node:fs/promises";
import {
  CandidateSource,
  CandidateStatus,
  TransactionType,
} from "../../../generated/prisma/enums";
import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from "../../common/exceptions/app.exception";
import { toDecimal } from "../../common/helpers/decimal.helper";
import { Prisma, PrismaClient } from "../../database/prisma";
import { CandidatesService } from "../candidates/candidates.service";
import { UploadReceiptInput } from "./receipts.interface";
import { mapReceiptToDto, ReceiptsRepository } from "./receipts.repository";

export class ReceiptsService {
  constructor(
    private readonly receiptsRepository: ReceiptsRepository,
    private readonly candidatesService: CandidatesService,
    private readonly prisma: PrismaClient,
  ) {}

  async upload(
    userId: string,
    file: Express.Multer.File | undefined,
    input: UploadReceiptInput,
  ) {
    if (!file) {
      throw new BadRequestException("Receipt image file is required");
    }

    try {
      return await this.prisma.$transaction(async (tx) => {
        const description =
          input.description ??
          (input.merchantName
            ? `Receipt from ${input.merchantName}`
            : `Receipt: ${file.originalname}`);

        const { candidate, isDuplicate } = await this.candidatesService.createCandidate(
          userId,
          {
            source: CandidateSource.RECEIPT,
            externalId: input.externalId ?? null,
            detectedType: TransactionType.EXPENSE,
            amount: input.totalAmount ?? null,
            transactionDate: input.receiptDate ?? new Date(),
            description,
            attachmentPath: file.path,
            rawData: {
              originalName: file.originalname,
              mimeType: file.mimetype,
              fileSize: file.size,
              merchantName: input.merchantName ?? null,
              totalAmount: input.totalAmount ?? null,
              receiptDate: input.receiptDate ?? null,
            },
          },
          tx,
        );

        if (isDuplicate) {
          throw new ConflictException("Receipt with this externalId already exists");
        }

        const receipt = await this.receiptsRepository.create(
          {
            userId,
            candidateId: candidate.id,
            fileName: file.filename,
            originalName: file.originalname,
            mimeType: file.mimetype,
            fileSize: file.size,
            storagePath: file.path,
            merchantName: input.merchantName ?? null,
            totalAmount:
              input.totalAmount !== undefined ? toDecimal(input.totalAmount) : null,
            receiptDate: input.receiptDate ? new Date(input.receiptDate) : null,
            metadata: {
              encoding: file.encoding,
              destination: file.destination,
            } as Prisma.InputJsonValue,
          },
          tx,
        );

        return {
          receipt: mapReceiptToDto(receipt),
          candidate,
        };
      });
    } catch (err) {
      await fs.unlink(file.path).catch(() => undefined);
      throw err;
    }
  }

  async findAll(userId: string) {
    const receipts = await this.receiptsRepository.findManyByUser(userId);
    return receipts.map((r) => ({
      ...mapReceiptToDto(r),
      candidateStatus: r.candidate?.status ?? null,
    }));
  }

  async findById(userId: string, id: string) {
    const receipt = await this.receiptsRepository.findByIdAndUser(id, userId);
    if (!receipt) {
      throw new NotFoundException("Receipt not found");
    }
    return {
      ...mapReceiptToDto(receipt),
      candidate: receipt.candidate,
    };
  }

  async remove(userId: string, id: string): Promise<void> {
    const receipt = await this.receiptsRepository.findByIdAndUser(id, userId);
    if (!receipt) {
      throw new NotFoundException("Receipt not found");
    }

    await this.prisma.$transaction(async (tx) => {
      await this.receiptsRepository.deleteById(id, tx);
      if (
        receipt.candidateId &&
        receipt.candidate &&
        receipt.candidate.status !== CandidateStatus.ALLOCATED
      ) {
        await tx.transactionCandidate.delete({ where: { id: receipt.candidateId } });
      }
    });

    await fs.unlink(receipt.storagePath).catch(() => undefined);
  }
}
