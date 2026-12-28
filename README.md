# Walleta Backend — Personal Finance Management System

Modular REST API backend for Personal Finance Management built with **Node.js / TypeScript**, **Express.js 5**, **PostgreSQL + Prisma 7**, **Zod**, **JWT (Access + Refresh Token Rotation)**, **Winston**, and **Swagger / OpenAPI 3.0**.

---

## Tech Stack

- **Runtime / Tooling**: Node.js / TypeScript (`tsx` / `bun`)
- **Framework**: Express.js (`^5.2.1`)
- **Database & ORM**: PostgreSQL with Prisma ORM (`@prisma/client`, `@prisma/adapter-pg`) using Repository Pattern
- **Validation**: Zod (`^4.6.7`)
- **Authentication**: JWT Access Tokens + Refresh Token Rotation with reuse detection & `bcrypt` password hashing
- **Logging**: Winston (`^3.19.0`)
- **API Documentation**: Swagger UI (`/api/docs`) & OpenAPI JSON (`/api/docs.json`)
- **Security**: Helmet, CORS, Express Rate Limit, AES-256-GCM encryption for sensitive account numbers and OAuth tokens, Multer file upload validation, per-user data isolation, audit trail (`audit_logs`)

---

## Project Architecture

```text
src/
├── config/
│   ├── env.ts
│   ├── logger.ts
│   └── swagger.ts
├── common/
│   ├── constants/
│   ├── exceptions/
│   ├── helpers/
│   ├── interfaces/
│   ├── middleware/
│   ├── services/
│   └── utils/
├── database/
│   ├── prisma.ts
│   └── seeds/
│       ├── default-categories.seed.ts
│       └── seed.ts
├── modules/
│   ├── auth/
│   ├── users/
│   ├── accounts/
│   ├── categories/
│   ├── transactions/
│   ├── transfers/
│   ├── refunds/
│   ├── debts/
│   ├── recurring/
│   ├── candidates/
│   ├── voice/
│   ├── receipts/
│   ├── email-integration/
│   ├── dashboard/
│   └── reports/
├── routes/
│   └── index.ts
├── container.ts
├── app.ts
├── server.ts
└── index.ts
```

---

## Core Accounting & Financial Integrity Rules

1. **Decimal Precision**: All monetary columns use PostgreSQL `DECIMAL(18, 2)` and arithmetic uses `Prisma.Decimal` (`Decimal.js`)—never floating-point math.
2. **Account vs Category Separation**:
   - **Accounts** represent money containers (`CASH`, `BANK`, `CREDIT_CARD`, `E_WALLET`, `SAVINGS`, `INVESTMENT`, `LOAN`, `RECEIVABLE`).
   - **Categories** represent `INCOME` or `EXPENSE` classification with 2-level parent-child hierarchy. Reserved payment names (`CASH`, `DEBIT`, `CREDIT`, `DEBT`, `TRANSFER`, `RECEIVABLE`) are rejected as category names.
   - Credit card `outstandingBalance` and `creditLimit` / `availableCreditLimit` are strictly isolated from cash and bank asset balances.
3. **Atomic Ledger (`transactions` + `transaction_entries`)**:
   - Confirmed transactions atomically write `DEBIT`/`CREDIT` entries with `balanceBefore`, `balanceAfter`, and `balanceDelta` inside database transactions, plus `audit_logs` records.
   - `PENDING` and `CANCELLED` transactions are excluded from account balances and reports.
   - Updating, cancelling, or deleting a confirmed transaction reverses its exact prior ledger deltas atomically.
4. **Non-Income / Non-Expense Movements**:
   - `TRANSFER`: moves funds between accounts; transfer fee is recorded as a separate `EXPENSE` under `Administration Fee`.
   - `DEBT_DISBURSEMENT` & `DEBT_REPAYMENT`: loan principal inflow/repayment is never counted as income/expense; loan interest is recorded as `EXPENSE`.
   - `RECEIVABLE_DISBURSEMENT` & `RECEIVABLE_COLLECTION`: lent principal outflow/collection is never counted as expense/income; collected interest is recorded as `INCOME`.
   - `REFUND`: linked to `parentTransactionId`, offsets original expense/income without being misclassified as ordinary income.
5. **Idempotency**:
   - **Recurring Rules**: enforced at database level via `@@unique([recurringRuleId, executionDate])`.
   - **Unified Candidates**: `VOICE`, `RECEIPT`, and `EMAIL` inputs enter `transaction_candidates` as `PENDING` with `@@unique([userId, source, externalId])` duplicate detection before user allocation.

---

## Getting Started

### 1. Environment Configuration

Copy `.env.example` to `.env` and configure your PostgreSQL connection and secrets:

```bash
cp .env.example .env
```

### 2. Database Setup & Seeding

```bash
# Generate Prisma Client
bun run db:generate

# Run PostgreSQL migrations
bun run db:migrate

# Seed demo user and default categories/subcategories
bun run db:seed
```

### 3. Run the Server

```bash
# Development (watch mode via src/index.ts)
bun run dev

# Production / standard start
bun run start
```

- Health check: `GET http://localhost:3333/health`
- Swagger UI: `http://localhost:3333/api/docs`
- OpenAPI JSON: `http://localhost:3333/api/docs.json`

---

## API Endpoints (`/api/v1`)

| Module | Base Path | Key Endpoints |
| :--- | :--- | :--- |
| **Auth** | `/api/v1/auth` | `POST /register`, `POST /login`, `POST /refresh`, `POST /logout`, `GET /me`, `PATCH /profile`, `PATCH /change-password` |
| **Users** | `/api/v1/users` | `GET /me`, `PATCH /me`, `PATCH /change-password` |
| **Accounts** | `/api/v1/accounts` | CRUD, `GET /summary`, `GET /assets/total`, `GET /liabilities/total`, `GET /credit-cards/available-limit`, `GET /:id/balance`, `GET /:id/transactions`, `GET /:id/available-limit` |
| **Categories** | `/api/v1/categories` | CRUD, `GET /tree`, nested `/:id/subcategories` CRUD (with soft-delete when in use) |
| **Transactions** | `/api/v1/transactions` | CRUD, filtering, search, pagination, sorting, `POST /:id/confirm`, `POST /:id/cancel` |
| **Transfers** | `/api/v1/transfers` | `GET /`, `POST /`, `GET /:id`, `DELETE /:id` |
| **Debts** | `/api/v1/debts` | CRUD, `GET /summary`, `POST /:id/repayments`, `GET /:id/payments` |
| **Receivables** | `/api/v1/receivables` | CRUD, `GET /summary`, `POST /:id/collections`, `GET /:id/collections` |
| **Refunds** | `/api/v1/refunds` | `GET /`, `POST /`, `GET /:id`, `DELETE /:id` |
| **Recurring** | `/api/v1/recurring` | CRUD, `POST /:id/pause`, `POST /:id/resume`, `POST /:id/execute`, `POST /process-due`, `GET /:id/executions` |
| **Candidates** | `/api/v1/candidates` | `GET /`, `GET /:id`, `POST /:id/allocate`, `POST /:id/ignore`, `DELETE /:id` |
| **Voice** | `/api/v1/voice` | `GET /`, `POST /transcript`, `POST /extract`, `POST /:candidateId/confirm` |
| **Receipts** | `/api/v1/receipts` | `GET /`, `POST /upload`, `GET /:id`, `DELETE /:id` |
| **Email Integration** | `/api/v1/email-integration` | `GET /accounts`, `POST /accounts`, `PATCH /accounts/:id/oauth`, `DELETE /accounts/:id`, `GET /sync-history`, `POST /detect` |
| **Dashboard** | `/api/v1/dashboard` | `GET /` (Financial Summary, Account Summary, Financial Analytics) |
| **Reports** | `/api/v1/reports` | `GET /monthly`, `GET /yearly`, `GET /cash-flow`, `GET /accounts`, `GET /debts`, `GET /receivables`, `GET /credit-cards`, `GET /transfers` |

---

## Testing & Verification

```bash
# TypeScript type-check
bun run typecheck

# Run unit & integration tests
bun test
```
