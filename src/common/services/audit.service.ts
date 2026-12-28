import { DbClient, Prisma } from "../../database/prisma";

export interface AuditLogInput {
  userId: string;
  entityType: string;
  entityId: string;
  action: string;
  beforeData?: unknown;
  afterData?: unknown;
  metadata?: unknown;
}

export class AuditService {
  async record(db: DbClient, input: AuditLogInput): Promise<void> {
    await db.auditLog.create({
      data: {
        userId: input.userId,
        entityType: input.entityType,
        entityId: input.entityId,
        action: input.action,
        beforeData:
          input.beforeData !== undefined
            ? (JSON.parse(JSON.stringify(input.beforeData)) as Prisma.InputJsonValue)
            : undefined,
        afterData:
          input.afterData !== undefined
            ? (JSON.parse(JSON.stringify(input.afterData)) as Prisma.InputJsonValue)
            : undefined,
        metadata:
          input.metadata !== undefined
            ? (JSON.parse(JSON.stringify(input.metadata)) as Prisma.InputJsonValue)
            : undefined,
      },
    });
  }
}
