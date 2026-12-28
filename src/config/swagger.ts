import { env } from "./env";

const errorResponses = {
  "400": {
    description: "Bad request",
    content: {
      "application/json": { schema: { $ref: "#/components/schemas/ErrorResponse" } },
    },
  },
  "401": {
    description: "Unauthorized",
    content: {
      "application/json": { schema: { $ref: "#/components/schemas/ErrorResponse" } },
    },
  },
  "404": {
    description: "Resource not found",
    content: {
      "application/json": { schema: { $ref: "#/components/schemas/ErrorResponse" } },
    },
  },
  "422": {
    description: "Validation failed",
    content: {
      "application/json": { schema: { $ref: "#/components/schemas/ErrorResponse" } },
    },
  },
};

function okResponse(description: string) {
  return {
    "200": {
      description,
      content: {
        "application/json": { schema: { $ref: "#/components/schemas/SuccessResponse" } },
      },
    },
    ...errorResponses,
  };
}

function createdResponse(description: string) {
  return {
    "201": {
      description,
      content: {
        "application/json": { schema: { $ref: "#/components/schemas/SuccessResponse" } },
      },
    },
    ...errorResponses,
  };
}

export const openApiSpec = {
  openapi: "3.0.3",
  info: {
    title: "Walleta Personal Finance Management API",
    version: "1.0.0",
    description:
      "REST API for Personal Finance Management: multi-account ledger, categories, transfers, debts/receivables, refunds, recurring rules, unified automation candidates (voice, receipt, email), dashboard, and financial reports.",
  },
  servers: [
    {
      url: `${env.APP_URL}/api/v1`,
      description: "Primary API v1 server",
    },
    {
      url: "/api/v1",
      description: "Relative API v1 path",
    },
  ],
  components: {
    securitySchemes: {
      bearerAuth: {
        type: "http",
        scheme: "bearer",
        bearerFormat: "JWT",
      },
    },
    schemas: {
      SuccessResponse: {
        type: "object",
        properties: {
          success: { type: "boolean", example: true },
          message: { type: "string", example: "Data retrieved successfully" },
          data: { nullable: true },
          meta: {
            nullable: true,
            oneOf: [{ $ref: "#/components/schemas/PaginationMeta" }, { type: "object" }],
          },
        },
      },
      PaginationMeta: {
        type: "object",
        properties: {
          page: { type: "integer", example: 1 },
          limit: { type: "integer", example: 10 },
          total: { type: "integer", example: 100 },
          totalPages: { type: "integer", example: 10 },
        },
      },
      ErrorResponse: {
        type: "object",
        properties: {
          success: { type: "boolean", example: false },
          message: { type: "string", example: "Validation failed" },
          errors: {
            type: "array",
            items: {
              type: "object",
              properties: {
                field: { type: "string" },
                message: { type: "string" },
                code: { type: "string" },
              },
            },
          },
        },
      },
    },
  },
  security: [{ bearerAuth: [] }],
  tags: [
    { name: "Auth" },
    { name: "Users" },
    { name: "Accounts" },
    { name: "Categories" },
    { name: "Transactions" },
    { name: "Transfers" },
    { name: "Debts" },
    { name: "Receivables" },
    { name: "Refunds" },
    { name: "Recurring" },
    { name: "Candidates" },
    { name: "Voice" },
    { name: "Receipts" },
    { name: "Email Integration" },
    { name: "Dashboard" },
    { name: "Reports" },
  ],
  paths: {
    "/auth/register": {
      post: {
        tags: ["Auth"],
        security: [],
        summary: "Register a new user and seed default categories",
        responses: createdResponse("User registered successfully"),
      },
    },
    "/auth/login": {
      post: {
        tags: ["Auth"],
        security: [],
        summary: "Login with email and password",
        responses: okResponse("Login successful"),
      },
    },
    "/auth/refresh": {
      post: {
        tags: ["Auth"],
        security: [],
        summary: "Rotate refresh token and obtain a new token pair",
        responses: okResponse("Token refreshed successfully"),
      },
    },
    "/auth/logout": {
      post: {
        tags: ["Auth"],
        summary: "Logout and revoke refresh tokens",
        responses: okResponse("Logged out successfully"),
      },
    },
    "/auth/me": {
      get: {
        tags: ["Auth"],
        summary: "Get current authenticated user",
        responses: okResponse("Current user retrieved successfully"),
      },
    },
    "/users/me": {
      get: {
        tags: ["Users"],
        summary: "Get user profile",
        responses: okResponse("User profile retrieved successfully"),
      },
      patch: {
        tags: ["Users"],
        summary: "Update user profile",
        responses: okResponse("User profile updated successfully"),
      },
    },
    "/users/change-password": {
      patch: {
        tags: ["Users"],
        summary: "Change password and revoke active refresh tokens",
        responses: okResponse("Password changed successfully"),
      },
    },
    "/accounts": {
      get: {
        tags: ["Accounts"],
        summary: "List accounts with optional accountType/isActive filter",
        responses: okResponse("Accounts retrieved successfully"),
      },
      post: {
        tags: ["Accounts"],
        summary: "Create a financial account (CASH, BANK, CREDIT_CARD, E_WALLET, SAVINGS, INVESTMENT, LOAN, RECEIVABLE)",
        responses: createdResponse("Account created successfully"),
      },
    },
    "/accounts/summary": {
      get: {
        tags: ["Accounts"],
        summary: "Get account summary separated by asset and credit card/loan types",
        responses: okResponse("Account summary retrieved successfully"),
      },
    },
    "/accounts/assets/total": {
      get: {
        tags: ["Accounts"],
        summary: "Get total assets across asset accounts",
        responses: okResponse("Total assets retrieved successfully"),
      },
    },
    "/accounts/liabilities/total": {
      get: {
        tags: ["Accounts"],
        summary: "Get total liabilities across credit cards and loans",
        responses: okResponse("Total liabilities retrieved successfully"),
      },
    },
    "/accounts/credit-cards/available-limit": {
      get: {
        tags: ["Accounts"],
        summary: "Get available credit limit across all credit cards",
        responses: okResponse("Available credit limit retrieved successfully"),
      },
    },
    "/accounts/{id}": {
      get: {
        tags: ["Accounts"],
        summary: "Get account detail",
        responses: okResponse("Account retrieved successfully"),
      },
      patch: {
        tags: ["Accounts"],
        summary: "Update account",
        responses: okResponse("Account updated successfully"),
      },
      delete: {
        tags: ["Accounts"],
        summary: "Delete or deactivate account",
        responses: okResponse("Account deleted or deactivated"),
      },
    },
    "/accounts/{id}/balance": {
      get: {
        tags: ["Accounts"],
        summary: "Get confirmed account balance",
        responses: okResponse("Account balance retrieved successfully"),
      },
    },
    "/accounts/{id}/transactions": {
      get: {
        tags: ["Accounts"],
        summary: "Get paginated transaction history for account",
        responses: okResponse("Account transaction history retrieved successfully"),
      },
    },
    "/accounts/{id}/available-limit": {
      get: {
        tags: ["Accounts"],
        summary: "Get available credit limit for a specific credit card",
        responses: okResponse("Available credit limit retrieved successfully"),
      },
    },
    "/categories": {
      get: {
        tags: ["Categories"],
        summary: "List categories",
        responses: okResponse("Categories retrieved successfully"),
      },
      post: {
        tags: ["Categories"],
        summary: "Create category or subcategory",
        responses: createdResponse("Category created successfully"),
      },
    },
    "/categories/tree": {
      get: {
        tags: ["Categories"],
        summary: "Get hierarchical category tree",
        responses: okResponse("Category tree retrieved successfully"),
      },
    },
    "/categories/{id}": {
      get: {
        tags: ["Categories"],
        summary: "Get category with subcategories",
        responses: okResponse("Category retrieved successfully"),
      },
      patch: {
        tags: ["Categories"],
        summary: "Update category",
        responses: okResponse("Category updated successfully"),
      },
      delete: {
        tags: ["Categories"],
        summary: "Delete or soft-delete category",
        responses: okResponse("Category deleted"),
      },
    },
    "/categories/{id}/subcategories": {
      get: {
        tags: ["Categories"],
        summary: "List subcategories of a parent category",
        responses: okResponse("Subcategories retrieved successfully"),
      },
      post: {
        tags: ["Categories"],
        summary: "Create subcategory under parent category",
        responses: createdResponse("Subcategory created successfully"),
      },
    },
    "/categories/{id}/subcategories/{subId}": {
      patch: {
        tags: ["Categories"],
        summary: "Update subcategory",
        responses: okResponse("Subcategory updated successfully"),
      },
      delete: {
        tags: ["Categories"],
        summary: "Delete or soft-delete subcategory",
        responses: okResponse("Subcategory deleted"),
      },
    },
    "/transactions": {
      get: {
        tags: ["Transactions"],
        summary: "List transactions with filtering, search, sorting, and pagination",
        responses: okResponse("Transactions retrieved successfully"),
      },
      post: {
        tags: ["Transactions"],
        summary: "Create transaction with atomic ledger entries",
        responses: createdResponse("Transaction created successfully"),
      },
    },
    "/transactions/{id}": {
      get: {
        tags: ["Transactions"],
        summary: "Get transaction by ID",
        responses: okResponse("Transaction retrieved successfully"),
      },
      patch: {
        tags: ["Transactions"],
        summary: "Update transaction and atomically re-apply ledger entries",
        responses: okResponse("Transaction updated successfully"),
      },
      delete: {
        tags: ["Transactions"],
        summary: "Delete transaction and reverse ledger balances",
        responses: okResponse("Transaction deleted successfully"),
      },
    },
    "/transactions/{id}/confirm": {
      post: {
        tags: ["Transactions"],
        summary: "Confirm a pending transaction (idempotent guard against double processing)",
        responses: okResponse("Transaction confirmed successfully"),
      },
    },
    "/transactions/{id}/cancel": {
      post: {
        tags: ["Transactions"],
        summary: "Cancel a transaction and reverse its ledger entries if confirmed",
        responses: okResponse("Transaction cancelled successfully"),
      },
    },
    "/transfers": {
      get: {
        tags: ["Transfers"],
        summary: "List inter-account transfers",
        responses: okResponse("Transfers retrieved successfully"),
      },
      post: {
        tags: ["Transfers"],
        summary: "Create inter-account transfer with optional admin fee expense",
        responses: createdResponse("Transfer completed successfully"),
      },
    },
    "/transfers/{id}": {
      get: {
        tags: ["Transfers"],
        summary: "Get transfer detail",
        responses: okResponse("Transfer retrieved successfully"),
      },
      delete: {
        tags: ["Transfers"],
        summary: "Delete transfer and reverse account balances",
        responses: okResponse("Transfer deleted successfully"),
      },
    },
    "/debts": {
      get: {
        tags: ["Debts"],
        summary: "List debts with overdue tracking",
        responses: okResponse("Debts retrieved successfully"),
      },
      post: {
        tags: ["Debts"],
        summary: "Create debt (disbursement recorded separately from income)",
        responses: createdResponse("Debt created successfully"),
      },
    },
    "/debts/summary": {
      get: {
        tags: ["Debts"],
        summary: "Get debt summary",
        responses: okResponse("Debt summary retrieved successfully"),
      },
    },
    "/debts/{id}": {
      get: {
        tags: ["Debts"],
        summary: "Get debt detail",
        responses: okResponse("Debt retrieved successfully"),
      },
      patch: {
        tags: ["Debts"],
        summary: "Update debt",
        responses: okResponse("Debt updated successfully"),
      },
      delete: {
        tags: ["Debts"],
        summary: "Delete debt",
        responses: okResponse("Debt deleted successfully"),
      },
    },
    "/debts/{id}/repayments": {
      post: {
        tags: ["Debts"],
        summary: "Record debt principal repayment and optional interest expense",
        responses: createdResponse("Debt repayment recorded successfully"),
      },
    },
    "/debts/{id}/payments": {
      get: {
        tags: ["Debts"],
        summary: "Get debt payment history",
        responses: okResponse("Debt payment history retrieved successfully"),
      },
    },
    "/receivables": {
      get: {
        tags: ["Receivables"],
        summary: "List receivables with overdue tracking",
        responses: okResponse("Receivables retrieved successfully"),
      },
      post: {
        tags: ["Receivables"],
        summary: "Create receivable (lending recorded separately from expense)",
        responses: createdResponse("Receivable created successfully"),
      },
    },
    "/receivables/summary": {
      get: {
        tags: ["Receivables"],
        summary: "Get receivable summary",
        responses: okResponse("Receivable summary retrieved successfully"),
      },
    },
    "/receivables/{id}": {
      get: {
        tags: ["Receivables"],
        summary: "Get receivable detail",
        responses: okResponse("Receivable retrieved successfully"),
      },
      patch: {
        tags: ["Receivables"],
        summary: "Update receivable",
        responses: okResponse("Receivable updated successfully"),
      },
      delete: {
        tags: ["Receivables"],
        summary: "Delete receivable",
        responses: okResponse("Receivable deleted successfully"),
      },
    },
    "/receivables/{id}/collections": {
      get: {
        tags: ["Receivables"],
        summary: "Get receivable collection history",
        responses: okResponse("Receivable collection history retrieved successfully"),
      },
      post: {
        tags: ["Receivables"],
        summary: "Record receivable principal collection and optional interest income",
        responses: createdResponse("Receivable collection recorded successfully"),
      },
    },
    "/refunds": {
      get: {
        tags: ["Refunds"],
        summary: "List refund transactions",
        responses: okResponse("Refunds retrieved successfully"),
      },
      post: {
        tags: ["Refunds"],
        summary: "Create refund linked to original transaction",
        responses: createdResponse("Refund recorded successfully"),
      },
    },
    "/refunds/{id}": {
      get: {
        tags: ["Refunds"],
        summary: "Get refund detail",
        responses: okResponse("Refund retrieved successfully"),
      },
      delete: {
        tags: ["Refunds"],
        summary: "Delete refund and reverse balance",
        responses: okResponse("Refund deleted successfully"),
      },
    },
    "/recurring": {
      get: {
        tags: ["Recurring"],
        summary: "List recurring transaction rules",
        responses: okResponse("Recurring rules retrieved successfully"),
      },
      post: {
        tags: ["Recurring"],
        summary: "Create recurring rule",
        responses: createdResponse("Recurring rule created successfully"),
      },
    },
    "/recurring/process-due": {
      post: {
        tags: ["Recurring"],
        summary: "Idempotently process all due recurring rules for user",
        responses: okResponse("Due recurring rules processed successfully"),
      },
    },
    "/recurring/{id}": {
      get: {
        tags: ["Recurring"],
        summary: "Get recurring rule detail",
        responses: okResponse("Recurring rule retrieved successfully"),
      },
      patch: {
        tags: ["Recurring"],
        summary: "Update recurring rule",
        responses: okResponse("Recurring rule updated successfully"),
      },
      delete: {
        tags: ["Recurring"],
        summary: "Delete recurring rule",
        responses: okResponse("Recurring rule deleted successfully"),
      },
    },
    "/recurring/{id}/pause": {
      post: {
        tags: ["Recurring"],
        summary: "Pause recurring rule",
        responses: okResponse("Recurring rule paused successfully"),
      },
    },
    "/recurring/{id}/resume": {
      post: {
        tags: ["Recurring"],
        summary: "Resume recurring rule",
        responses: okResponse("Recurring rule resumed successfully"),
      },
    },
    "/recurring/{id}/execute": {
      post: {
        tags: ["Recurring"],
        summary: "Execute recurring rule idempotently",
        responses: createdResponse("Recurring transaction generated successfully"),
      },
    },
    "/recurring/{id}/executions": {
      get: {
        tags: ["Recurring"],
        summary: "Get recurring rule execution history",
        responses: okResponse("Recurring execution history retrieved successfully"),
      },
    },
    "/candidates": {
      get: {
        tags: ["Candidates"],
        summary: "List unified transaction candidates (VOICE, RECEIPT, EMAIL)",
        responses: okResponse("Candidates retrieved successfully"),
      },
    },
    "/candidates/{id}": {
      get: {
        tags: ["Candidates"],
        summary: "Get candidate detail",
        responses: okResponse("Candidate retrieved successfully"),
      },
      delete: {
        tags: ["Candidates"],
        summary: "Delete candidate",
        responses: okResponse("Candidate deleted successfully"),
      },
    },
    "/candidates/{id}/allocate": {
      post: {
        tags: ["Candidates"],
        summary: "Allocate candidate into a confirmed transaction",
        responses: okResponse("Candidate allocated successfully"),
      },
    },
    "/candidates/{id}/ignore": {
      post: {
        tags: ["Candidates"],
        summary: "Ignore candidate",
        responses: okResponse("Candidate marked as ignored"),
      },
    },
    "/voice": {
      get: {
        tags: ["Voice"],
        summary: "List voice assistant inputs",
        responses: okResponse("Voice inputs retrieved successfully"),
      },
    },
    "/voice/transcript": {
      post: {
        tags: ["Voice"],
        summary: "Submit voice transcript and store as pending candidate",
        responses: createdResponse("Voice transcript stored as pending candidate"),
      },
    },
    "/voice/extract": {
      post: {
        tags: ["Voice"],
        summary: "Submit extracted voice transaction payload as pending candidate",
        responses: createdResponse("Voice extraction stored as pending candidate"),
      },
    },
    "/voice/{candidateId}/confirm": {
      post: {
        tags: ["Voice"],
        summary: "Confirm and allocate voice candidate into official transaction",
        responses: okResponse("Voice candidate confirmed"),
      },
    },
    "/receipts": {
      get: {
        tags: ["Receipts"],
        summary: "List uploaded receipts",
        responses: okResponse("Receipts retrieved successfully"),
      },
    },
    "/receipts/upload": {
      post: {
        tags: ["Receipts"],
        summary: "Upload receipt image and create pending candidate",
        responses: createdResponse("Receipt uploaded and pending candidate created"),
      },
    },
    "/receipts/{id}": {
      get: {
        tags: ["Receipts"],
        summary: "Get receipt detail",
        responses: okResponse("Receipt retrieved successfully"),
      },
      delete: {
        tags: ["Receipts"],
        summary: "Delete receipt and unallocated candidate",
        responses: okResponse("Receipt deleted successfully"),
      },
    },
    "/email-integration/accounts": {
      get: {
        tags: ["Email Integration"],
        summary: "List connected email accounts",
        responses: okResponse("Email accounts retrieved successfully"),
      },
      post: {
        tags: ["Email Integration"],
        summary: "Register email account for Gmail OAuth integration",
        responses: createdResponse("Email account registered successfully"),
      },
    },
    "/email-integration/accounts/{id}/oauth": {
      patch: {
        tags: ["Email Integration"],
        summary: "Update OAuth connection status/tokens",
        responses: okResponse("Email OAuth connection status updated"),
      },
    },
    "/email-integration/accounts/{id}": {
      delete: {
        tags: ["Email Integration"],
        summary: "Disconnect email account",
        responses: okResponse("Email account disconnected successfully"),
      },
    },
    "/email-integration/sync-history": {
      get: {
        tags: ["Email Integration"],
        summary: "Get email sync history logs",
        responses: okResponse("Email synchronization history retrieved successfully"),
      },
    },
    "/email-integration/detect": {
      post: {
        tags: ["Email Integration"],
        summary: "Detect transactions from email payloads with externalId deduplication",
        responses: createdResponse("Email detection completed"),
      },
    },
    "/dashboard": {
      get: {
        tags: ["Dashboard"],
        summary: "Get financial summary, account summary, and financial analytics",
        responses: okResponse("Dashboard data retrieved successfully"),
      },
    },
    "/reports/monthly": {
      get: {
        tags: ["Reports"],
        summary: "Get monthly financial report with daily cash flow and previous month comparison",
        responses: okResponse("Monthly report retrieved successfully"),
      },
    },
    "/reports/yearly": {
      get: {
        tags: ["Reports"],
        summary: "Get yearly financial report with monthly series and year-over-year comparison",
        responses: okResponse("Yearly report retrieved successfully"),
      },
    },
    "/reports/cash-flow": {
      get: {
        tags: ["Reports"],
        summary: "Get operating and financing cash flow report",
        responses: okResponse("Cash flow report retrieved successfully"),
      },
    },
    "/reports/accounts": {
      get: {
        tags: ["Reports"],
        summary: "Get account balance report",
        responses: okResponse("Account balance report retrieved successfully"),
      },
    },
    "/reports/debts": {
      get: {
        tags: ["Reports"],
        summary: "Get debt report",
        responses: okResponse("Debt report retrieved successfully"),
      },
    },
    "/reports/receivables": {
      get: {
        tags: ["Reports"],
        summary: "Get receivable report",
        responses: okResponse("Receivable report retrieved successfully"),
      },
    },
    "/reports/credit-cards": {
      get: {
        tags: ["Reports"],
        summary: "Get credit card utilization and spending report",
        responses: okResponse("Credit card report retrieved successfully"),
      },
    },
    "/reports/transfers": {
      get: {
        tags: ["Reports"],
        summary: "Get inter-account transfer report",
        responses: okResponse("Transfer report retrieved successfully"),
      },
    },
  },
};
