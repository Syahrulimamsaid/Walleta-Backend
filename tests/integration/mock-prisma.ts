import crypto from "node:crypto";
import { Prisma } from "../../generated/prisma/client";

function matchWhere(row: Record<string, any>, where?: Record<string, any>): boolean {
  if (!where) return true;
  for (const [key, cond] of Object.entries(where)) {
    if (cond === undefined) continue;
    if (key === "OR" && Array.isArray(cond)) {
      if (!cond.some((c) => matchWhere(row, c))) return false;
      continue;
    }
    if (key === "AND" && Array.isArray(cond)) {
      if (!cond.every((c) => matchWhere(row, c))) return false;
      continue;
    }
    if (key === "recurringRuleId_executionDate" && typeof cond === "object") {
      if (
        row.recurringRuleId !== cond.recurringRuleId ||
        new Date(row.executionDate).getTime() !== new Date(cond.executionDate).getTime()
      ) {
        return false;
      }
      continue;
    }
    if (key === "userId_source_externalId" && typeof cond === "object") {
      if (
        row.userId !== cond.userId ||
        row.source !== cond.source ||
        row.externalId !== cond.externalId
      ) {
        return false;
      }
      continue;
    }
    if (key === "userId_provider_emailAddress" && typeof cond === "object") {
      if (
        row.userId !== cond.userId ||
        row.provider !== cond.provider ||
        row.emailAddress !== cond.emailAddress
      ) {
        return false;
      }
      continue;
    }

    const val = row[key];
    if (cond === null) {
      if (val !== null && val !== undefined) return false;
      continue;
    }
    if (typeof cond === "object" && !(cond instanceof Date) && !(cond instanceof Prisma.Decimal)) {
      if ("equals" in cond) {
        if (cond.mode === "insensitive" && typeof val === "string" && typeof cond.equals === "string") {
          if (val.toLowerCase() !== cond.equals.toLowerCase()) return false;
        } else if (val !== cond.equals) {
          return false;
        }
      }
      if ("not" in cond) {
        if (cond.not === null ? val === null : val === cond.not) return false;
      }
      if ("contains" in cond) {
        if (typeof val !== "string" || !val.toLowerCase().includes(String(cond.contains).toLowerCase())) {
          return false;
        }
      }
      if ("gte" in cond) {
        if (val instanceof Date && new Date(val) < new Date(cond.gte)) return false;
        if (!(val instanceof Date) && Number(val) < Number(cond.gte)) return false;
      }
      if ("lte" in cond) {
        if (val instanceof Date && new Date(val) > new Date(cond.lte)) return false;
        if (!(val instanceof Date) && Number(val) > Number(cond.lte)) return false;
      }
      if ("gt" in cond) {
        if (Number(val) <= Number(cond.gt)) return false;
      }
      if ("lt" in cond) {
        if (val instanceof Date && new Date(val) >= new Date(cond.lt)) return false;
        if (!(val instanceof Date) && Number(val) >= Number(cond.lt)) return false;
      }
      continue;
    }
    if (val instanceof Date && cond instanceof Date) {
      if (val.getTime() !== cond.getTime()) return false;
      continue;
    }
    if (val !== cond) return false;
  }
  return true;
}

function applySelect(row: Record<string, any>, select?: Record<string, any>) {
  if (!select) return { ...row };
  const out: Record<string, any> = {};
  for (const [k, v] of Object.entries(select)) {
    if (v) out[k] = row[k];
  }
  return out;
}

export function createInMemoryPrisma() {
  const tables: Record<string, Array<Record<string, any>>> = {
    user: [],
    refreshToken: [],
    account: [],
    category: [],
    transaction: [],
    transactionEntry: [],
    transfer: [],
    debt: [],
    debtPayment: [],
    receivable: [],
    receivableCollection: [],
    recurringRule: [],
    recurringExecution: [],
    transactionCandidate: [],
    voiceInput: [],
    receiptUpload: [],
    emailAccount: [],
    emailSyncLog: [],
    auditLog: [],
    masterCategory: [],
  };

  function hydrateIncludes(table: string, row: Record<string, any>, include?: Record<string, any>) {
    const out = { ...row };
    if (!include) return out;

    if (table === "refreshToken" && include.user) {
      const user = tables.user.find((u) => u.id === row.userId) ?? null;
      out.user = user ? applySelect(user, include.user.select) : null;
    }

    if (table === "transaction") {
      if (include.account) {
        const acc = tables.account.find((a) => a.id === row.accountId) ?? null;
        out.account = acc ? applySelect(acc, include.account.select) : null;
      }
      if (include.destinationAccount) {
        const acc = row.destinationAccountId
          ? tables.account.find((a) => a.id === row.destinationAccountId) ?? null
          : null;
        out.destinationAccount = acc ? applySelect(acc, include.destinationAccount.select) : null;
      }
      if (include.category) {
        const cat = row.categoryId
          ? tables.category.find((c) => c.id === row.categoryId) ?? null
          : null;
        out.category = cat ? applySelect(cat, include.category.select) : null;
      }
      if (include.subcategory) {
        const sub = row.subcategoryId
          ? tables.category.find((c) => c.id === row.subcategoryId) ?? null
          : null;
        out.subcategory = sub ? applySelect(sub, include.subcategory.select) : null;
      }
      if (include.entries) {
        out.entries = tables.transactionEntry.filter((e) => e.transactionId === row.id);
      }
      if (include.parentTransaction) {
        const parent = row.parentTransactionId
          ? tables.transaction.find((t) => t.id === row.parentTransactionId) ?? null
          : null;
        out.parentTransaction = parent
          ? applySelect(parent, include.parentTransaction.select)
          : null;
      }
    }

    if (table === "transfer") {
      if (include.sourceAccount) {
        const acc = tables.account.find((a) => a.id === row.sourceAccountId) ?? null;
        out.sourceAccount = acc ? applySelect(acc, include.sourceAccount.select) : null;
      }
      if (include.destinationAccount) {
        const acc = tables.account.find((a) => a.id === row.destinationAccountId) ?? null;
        out.destinationAccount = acc ? applySelect(acc, include.destinationAccount.select) : null;
      }
    }

    if (table === "debt") {
      if (include.account) {
        const acc = tables.account.find((a) => a.id === row.accountId) ?? null;
        out.account = acc ? applySelect(acc, include.account.select) : null;
      }
      if (include.payments) {
        out.payments = tables.debtPayment.filter((p) => p.debtId === row.id);
      }
    }

    if (table === "receivable") {
      if (include.account) {
        const acc = tables.account.find((a) => a.id === row.accountId) ?? null;
        out.account = acc ? applySelect(acc, include.account.select) : null;
      }
      if (include.collections) {
        out.collections = tables.receivableCollection.filter((c) => c.receivableId === row.id);
      }
    }

    if (table === "recurringRule") {
      if (include.account) {
        const acc = tables.account.find((a) => a.id === row.accountId) ?? null;
        out.account = acc ? applySelect(acc, include.account.select) : null;
      }
      if (include.category) {
        const cat = row.categoryId ? tables.category.find((c) => c.id === row.categoryId) ?? null : null;
        out.category = cat ? applySelect(cat, include.category.select) : null;
      }
      if (include.subcategory) {
        const sub = row.subcategoryId ? tables.category.find((c) => c.id === row.subcategoryId) ?? null : null;
        out.subcategory = sub ? applySelect(sub, include.subcategory.select) : null;
      }
    }

    if (table === "voiceInput" && include.candidate) {
      out.candidate = tables.transactionCandidate.find((c) => c.id === row.candidateId) ?? null;
    }

    if (table === "emailSyncLog" && include.emailAccount) {
      const acc = tables.emailAccount.find((e) => e.id === row.emailAccountId) ?? null;
      out.emailAccount = acc ? applySelect(acc, include.emailAccount.select) : null;
    }

    return out;
  }

  function makeModel(table: string) {
    const rows = tables[table];
    return {
      create: async ({ data, select, include }: any) => {
        const now = new Date();
        const row: Record<string, any> = {
          id: data.id ?? crypto.randomUUID(),
          createdAt: data.createdAt ?? now,
          updatedAt: now,
          isActive: data.isActive ?? true,
          deletedAt: data.deletedAt ?? null,
          ...data,
        };
        if (table === "user") {
          row.role = data.role ?? "USER";
          row.plan = data.plan ?? "FREE";
        }
        if (table === "category") {
          row.parentId = data.parentId ?? null;
        }
        if (table === "account") {
          row.initialBalance = new Prisma.Decimal(data.initialBalance ?? 0);
          row.currentBalance = new Prisma.Decimal(data.currentBalance ?? 0);
          row.creditLimit =
            data.creditLimit !== undefined && data.creditLimit !== null
              ? new Prisma.Decimal(data.creditLimit)
              : null;
          row.outstandingBalance =
            data.outstandingBalance !== undefined && data.outstandingBalance !== null
              ? new Prisma.Decimal(data.outstandingBalance)
              : null;
        }
        if (table === "transaction") {
          row.amount = new Prisma.Decimal(data.amount);
        }
        if (table === "transactionCandidate" && data.amount !== undefined && data.amount !== null) {
          row.amount = new Prisma.Decimal(data.amount);
        }
        rows.push(row);
        const hydrated = hydrateIncludes(table, row, include);
        return select ? applySelect(hydrated, select) : hydrated;
      },
      findUnique: async ({ where, select, include }: any) => {
        const found = rows.find((r) => matchWhere(r, where));
        if (!found) return null;
        const hydrated = hydrateIncludes(table, found, include);
        return select ? applySelect(hydrated, select) : hydrated;
      },
      findFirst: async ({ where, select, include }: any) => {
        const found = rows.find((r) => matchWhere(r, where));
        if (!found) return null;
        const hydrated = hydrateIncludes(table, found, include);
        return select ? applySelect(hydrated, select) : hydrated;
      },
      findMany: async ({ where, select, include, skip = 0, take }: any = {}) => {
        let filtered = rows.filter((r) => matchWhere(r, where));
        if (skip) filtered = filtered.slice(skip);
        if (take !== undefined) filtered = filtered.slice(0, take);
        return filtered.map((r) => {
          const hydrated = hydrateIncludes(table, r, include);
          return select ? applySelect(hydrated, select) : hydrated;
        });
      },
      count: async ({ where }: any = {}) => {
        return rows.filter((r) => matchWhere(r, where)).length;
      },
      update: async ({ where, data, select, include }: any) => {
        const idx = rows.findIndex((r) => matchWhere(r, where));
        if (idx === -1) throw new Error(`Record not found in ${table}`);
        rows[idx] = { ...rows[idx], ...data, updatedAt: new Date() };
        const hydrated = hydrateIncludes(table, rows[idx], include);
        return select ? applySelect(hydrated, select) : hydrated;
      },
      updateMany: async ({ where, data }: any) => {
        let count = 0;
        for (let i = 0; i < rows.length; i += 1) {
          if (matchWhere(rows[i], where)) {
            rows[i] = { ...rows[i], ...data, updatedAt: new Date() };
            count += 1;
          }
        }
        return { count };
      },
      delete: async ({ where }: any) => {
        const idx = rows.findIndex((r) => matchWhere(r, where));
        if (idx === -1) throw new Error(`Record not found in ${table}`);
        const [deleted] = rows.splice(idx, 1);
        return deleted;
      },
      deleteMany: async ({ where }: any) => {
        let count = 0;
        for (let i = rows.length - 1; i >= 0; i -= 1) {
          if (matchWhere(rows[i], where)) {
            rows.splice(i, 1);
            count += 1;
          }
        }
        return { count };
      },
      aggregate: async ({ where, _sum }: any) => {
        const filtered = rows.filter((r) => matchWhere(r, where));
        const sumOut: Record<string, Prisma.Decimal | null> = {};
        if (_sum) {
          for (const field of Object.keys(_sum)) {
            if (filtered.length === 0) {
              sumOut[field] = null;
            } else {
              sumOut[field] = filtered.reduce<Prisma.Decimal>(
                (acc, r) => acc.plus(new Prisma.Decimal(r[field] ?? 0)),
                new Prisma.Decimal(0),
              );
            }
          }
        }
        return { _sum: sumOut };
      },
    };
  }

  const client: Record<string, any> = {};
  for (const key of Object.keys(tables)) {
    client[key] = makeModel(key);
  }
  client.$transaction = async (cb: (tx: any) => Promise<any>) => cb(client);
  client.$disconnect = async () => undefined;

  return client as any;
}
