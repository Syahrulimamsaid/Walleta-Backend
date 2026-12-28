import { CandidateSource, TransactionType } from "../../../generated/prisma/enums";
import { ConflictException } from "../../common/exceptions/app.exception";
import { Prisma, PrismaClient } from "../../database/prisma";
import { AllocateCandidateInput } from "../candidates/candidates.interface";
import { CandidatesService } from "../candidates/candidates.service";
import { VoiceExtractionInput, VoiceTranscriptInput } from "./voice.interface";
import { VoiceRepository } from "./voice.repository";

/**
 * Lightweight deterministic parser for Indonesian/English voice transcripts
 * when extracted fields are not explicitly provided yet.
 */
function parseTranscriptHeuristic(transcript: string): {
  amount: string | null;
  detectedType: TransactionType | null;
} {
  const lower = transcript.toLowerCase();
  let detectedType: TransactionType | null = null;
  if (/(terima|gaji|dapat|income|bonus|masuk)/.test(lower)) {
    detectedType = TransactionType.INCOME;
  } else if (/(beli|bayar|makan|belanja|ongkos|spend|paid|expense)/.test(lower)) {
    detectedType = TransactionType.EXPENSE;
  }

  const jutaMatch = /(\d+(?:[.,]\d+)?)\s*(?:juta|jt)\b/i.exec(lower);
  const ribuMatch = /(\d+(?:[.,]\d+)?)\s*(?:ribu|rb|k)\b/i.exec(lower);
  const plainMatch = /\b(\d{3,}(?:[.,]\d{1,2})?)\b/.exec(lower.replace(/[.,](?=\d{3}\b)/g, ""));

  let amount: string | null = null;
  if (jutaMatch) {
    amount = String(Math.round(Number(jutaMatch[1].replace(",", ".")) * 1_000_000));
  } else if (ribuMatch) {
    amount = String(Math.round(Number(ribuMatch[1].replace(",", ".")) * 1_000));
  } else if (plainMatch) {
    amount = plainMatch[1].replace(",", ".");
  }

  return { amount, detectedType };
}

export class VoiceService {
  constructor(
    private readonly voiceRepository: VoiceRepository,
    private readonly candidatesService: CandidatesService,
    private readonly prisma: PrismaClient,
  ) {}

  async submitTranscript(userId: string, input: VoiceTranscriptInput) {
    const heuristic = parseTranscriptHeuristic(input.transcript);
    const detectedType = input.detectedType ?? heuristic.detectedType;
    const amount = input.amount ?? heuristic.amount;
    const description = input.description ?? input.transcript.slice(0, 255);

    return this.prisma.$transaction(async (tx) => {
      const { candidate, isDuplicate } = await this.candidatesService.createCandidate(
        userId,
        {
          source: CandidateSource.VOICE,
          externalId: input.externalId ?? null,
          detectedType,
          amount,
          transactionDate: input.transactionDate ?? new Date(),
          description,
          rawData: {
            transcript: input.transcript,
            language: input.language ?? "id-ID",
            heuristic,
          },
        },
        tx,
      );

      if (isDuplicate) {
        throw new ConflictException("Voice input with this externalId already exists");
      }

      const voiceInput = await this.voiceRepository.create(
        {
          userId,
          candidateId: candidate.id,
          transcript: input.transcript,
          language: input.language ?? "id-ID",
          extractedData: {
            detectedType,
            amount,
            description,
          } as Prisma.InputJsonValue,
        },
        tx,
      );

      return { voiceInput, candidate };
    });
  }

  async submitExtraction(userId: string, input: VoiceExtractionInput) {
    return this.prisma.$transaction(async (tx) => {
      const { candidate, isDuplicate } = await this.candidatesService.createCandidate(
        userId,
        {
          source: CandidateSource.VOICE,
          externalId: input.externalId ?? null,
          detectedType: input.detectedType,
          amount: input.amount,
          transactionDate: input.transactionDate ?? new Date(),
          description: input.description,
          rawData: {
            transcript: input.transcript ?? input.description,
            language: input.language ?? "id-ID",
            extracted: input.rawExtraction ?? {
              detectedType: input.detectedType,
              amount: input.amount,
              description: input.description,
            },
          },
        },
        tx,
      );

      if (isDuplicate) {
        throw new ConflictException("Voice extraction with this externalId already exists");
      }

      const voiceInput = await this.voiceRepository.create(
        {
          userId,
          candidateId: candidate.id,
          transcript: input.transcript ?? input.description,
          language: input.language ?? "id-ID",
          extractedData: (input.rawExtraction ?? {
            detectedType: input.detectedType,
            amount: input.amount,
            description: input.description,
          }) as Prisma.InputJsonValue,
        },
        tx,
      );

      return { voiceInput, candidate };
    });
  }

  async confirmCandidate(
    userId: string,
    candidateId: string,
    input: AllocateCandidateInput,
  ) {
    return this.candidatesService.allocate(userId, candidateId, input);
  }

  async findAll(userId: string) {
    return this.voiceRepository.findManyByUser(userId);
  }
}
