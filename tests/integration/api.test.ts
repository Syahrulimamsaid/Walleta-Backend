import { describe, expect, it } from "bun:test";
import request from "supertest";
import { createApp } from "../../src/app";
import { createInMemoryPrisma } from "./mock-prisma";

describe("Walleta PFM API Integration Flow", () => {
  const prisma = createInMemoryPrisma();
  const { app } = createApp(prisma);

  let accessToken = "";
  let refreshToken = "";
  let bankAccountId = "";
  let walletAccountId = "";
  let creditCardId = "";
  let salaryCategoryId = "";
  let foodCategoryId = "";
  let expenseTxId = "";
  let debtId = "";
  let receivableId = "";
  let voiceCandidateId = "";

  it("GET /health returns 200 standard envelope", async () => {
    const res = await request(app).get("/health");
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.status).toBe("ok");
  });

  it("GET /api/docs.json serves OpenAPI 3 specification", async () => {
    const res = await request(app).get("/api/docs.json");
    expect(res.status).toBe(200);
    expect(res.body.openapi).toBe("3.0.3");
    expect(res.body.paths["/transactions"]).toBeDefined();
  });

  it("POST /api/v1/auth/register creates user, seeds default categories, and issues tokens", async () => {
    const res = await request(app).post("/api/v1/auth/register").send({
      name: "Budi Santoso",
      email: "budi@example.com",
      password: "Password123!",
      defaultCurrency: "IDR",
    });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.user.email).toBe("budi@example.com");
    expect(res.body.data.user.role).toBe("USER");
    expect(res.body.data.user.plan).toBe("FREE");
    expect(res.body.data.tokens.accessToken).toBeTruthy();
    expect(res.body.data.tokens.refreshToken).toBeTruthy();
    const cookies = res.headers["set-cookie"] as unknown as string[];
    expect(Array.isArray(cookies)).toBe(true);
    expect(cookies.some((c) => c.startsWith("accessToken="))).toBe(true);
    expect(cookies.some((c) => c.startsWith("refreshToken="))).toBe(true);

    accessToken = res.body.data.tokens.accessToken;
    refreshToken = res.body.data.tokens.refreshToken;
  });

  it("authenticates via httpOnly cookie without Authorization header", async () => {
    const meRes = await request(app)
      .get("/api/v1/auth/me")
      .set("Cookie", [`accessToken=${accessToken}`]);
    expect(meRes.status).toBe(200);
    expect(meRes.body.data.email).toBe("budi@example.com");
    expect(meRes.body.data.role).toBe("USER");
  });

  it("enforces ADMIN role on /api/v1/admin/* and allows ADMIN to manage SaaS & master categories", async () => {
    // USER role should be forbidden
    const forbiddenRes = await request(app)
      .get("/api/v1/admin/overview")
      .set("Cookie", [`accessToken=${accessToken}`]);
    expect(forbiddenRes.status).toBe(403);

    // Promote a second user to ADMIN in mock DB and login
    const adminReg = await request(app).post("/api/v1/auth/register").send({
      name: "Owner Admin",
      email: "owner@walleta.app",
      password: "AdminPassword123!",
    });
    expect(adminReg.status).toBe(201);
    await prisma.user.update({
      where: { email: "owner@walleta.app" },
      data: { role: "ADMIN", plan: "ENTERPRISE" },
    });

    const adminLogin = await request(app).post("/api/v1/auth/login").send({
      email: "owner@walleta.app",
      password: "AdminPassword123!",
    });
    expect(adminLogin.status).toBe(200);
    const adminCookies = adminLogin.headers["set-cookie"] as unknown as string[];
    const adminAccessCookie = adminCookies.find((c) => c.startsWith("accessToken="))!;

    const overviewRes = await request(app)
      .get("/api/v1/admin/overview")
      .set("Cookie", [adminAccessCookie]);
    expect(overviewRes.status).toBe(200);
    expect(overviewRes.body.data.totalUsers).toBeGreaterThanOrEqual(2);

    const masterCatRes = await request(app)
      .post("/api/v1/admin/master-categories")
      .set("Cookie", [adminAccessCookie])
      .send({ name: "SaaS Subscriptions", type: "EXPENSE" });
    expect(masterCatRes.status).toBe(201);
    expect(masterCatRes.body.data.name).toBe("SaaS Subscriptions");
  });

  it("POST /api/v1/auth/refresh rotates refresh token and detects reuse", async () => {
    const oldRefresh = refreshToken;
    const res = await request(app)
      .post("/api/v1/auth/refresh")
      .send({ refreshToken: oldRefresh });

    expect(res.status).toBe(200);
    expect(res.body.data.tokens.refreshToken).not.toBe(oldRefresh);
    accessToken = res.body.data.tokens.accessToken;
    refreshToken = res.body.data.tokens.refreshToken;

    // Reusing old token triggers family revocation
    const reuseRes = await request(app)
      .post("/api/v1/auth/refresh")
      .send({ refreshToken: oldRefresh });
    expect(reuseRes.status).toBe(401);

    // Re-login to get fresh active session
    const loginRes = await request(app).post("/api/v1/auth/login").send({
      email: "budi@example.com",
      password: "Password123!",
    });
    expect(loginRes.status).toBe(200);
    accessToken = loginRes.body.data.tokens.accessToken;
    refreshToken = loginRes.body.data.tokens.refreshToken;
  });

  it("creates BANK, E_WALLET, and CREDIT_CARD accounts with masked numbers", async () => {
    const bca = await request(app)
      .post("/api/v1/accounts")
      .set("Authorization", `Bearer ${accessToken}`)
      .send({
        name: "BCA Main",
        accountType: "BANK",
        institutionName: "BCA",
        accountNumber: "1234567890",
        initialBalance: 10000000,
      });
    expect(bca.status).toBe(201);
    expect(bca.body.data.accountNumberMasked).toBe("******7890");
    bankAccountId = bca.body.data.id;

    const gopay = await request(app)
      .post("/api/v1/accounts")
      .set("Authorization", `Bearer ${accessToken}`)
      .send({
        name: "GoPay",
        accountType: "E_WALLET",
        initialBalance: 500000,
      });
    expect(gopay.status).toBe(201);
    walletAccountId = gopay.body.data.id;

    const cc = await request(app)
      .post("/api/v1/accounts")
      .set("Authorization", `Bearer ${accessToken}`)
      .send({
        name: "Mandiri Visa",
        accountType: "CREDIT_CARD",
        creditLimit: 15000000,
        outstandingBalance: 0,
        billingDay: 15,
        dueDay: 28,
      });
    expect(cc.status).toBe(201);
    expect(cc.body.data.availableCreditLimit).toBe("15000000.00");
    creditCardId = cc.body.data.id;
  });

  it("retrieves seeded category tree and enforces reserved name rejection", async () => {
    const treeRes = await request(app)
      .get("/api/v1/categories/tree")
      .set("Authorization", `Bearer ${accessToken}`);
    expect(treeRes.status).toBe(200);
    expect(treeRes.body.data.length).toBeGreaterThan(5);

    const salary = treeRes.body.data.find((c: any) => c.name === "Salary");
    const food = treeRes.body.data.find((c: any) => c.name === "Food");
    expect(salary).toBeDefined();
    expect(food).toBeDefined();
    expect(food.subcategories.length).toBeGreaterThanOrEqual(4);
    salaryCategoryId = salary.id;
    foodCategoryId = food.id;

    const badCat = await request(app)
      .post("/api/v1/categories")
      .set("Authorization", `Bearer ${accessToken}`)
      .send({ name: "CASH", type: "EXPENSE" });
    expect(badCat.status).toBe(422);
  });

  it("creates INCOME, EXPENSE (on Credit Card), REFUND, and TRANSFER accurately", async () => {
    const inc = await request(app)
      .post("/api/v1/transactions")
      .set("Authorization", `Bearer ${accessToken}`)
      .send({
        accountId: bankAccountId,
        transactionType: "INCOME",
        categoryId: salaryCategoryId,
        amount: 5000000,
        description: "Monthly Salary",
      });
    expect(inc.status).toBe(201);

    const exp = await request(app)
      .post("/api/v1/transactions")
      .set("Authorization", `Bearer ${accessToken}`)
      .send({
        accountId: creditCardId,
        transactionType: "EXPENSE",
        categoryId: foodCategoryId,
        amount: 600000,
        description: "Dinner",
      });
    expect(exp.status).toBe(201);
    expenseTxId = exp.body.data.id;

    // Credit card outstanding is now 600,000; available is 14,400,000
    const ccBal = await request(app)
      .get(`/api/v1/accounts/${creditCardId}/balance`)
      .set("Authorization", `Bearer ${accessToken}`);
    expect(ccBal.body.data.outstandingBalance).toBe("600000.00");
    expect(ccBal.body.data.availableCreditLimit).toBe("14400000.00");

    // Partial refund 200,000 on Credit Card expense
    const refund = await request(app)
      .post("/api/v1/refunds")
      .set("Authorization", `Bearer ${accessToken}`)
      .send({
        originalTransactionId: expenseTxId,
        amount: 200000,
        description: "Partial order refund",
      });
    expect(refund.status).toBe(201);

    const ccBalAfterRefund = await request(app)
      .get(`/api/v1/accounts/${creditCardId}/balance`)
      .set("Authorization", `Bearer ${accessToken}`);
    expect(ccBalAfterRefund.body.data.outstandingBalance).toBe("400000.00");

    // Transfer 1,000,000 from BCA to GoPay with 2,500 fee
    const trf = await request(app)
      .post("/api/v1/transfers")
      .set("Authorization", `Bearer ${accessToken}`)
      .send({
        sourceAccountId: bankAccountId,
        destinationAccountId: walletAccountId,
        amount: 1000000,
        fee: 2500,
        description: "Top up GoPay",
      });
    expect(trf.status).toBe(201);

    // BCA: 10,000,000 + 5,000,000 - 1,000,000 - 2,500 = 13,997,500.00
    const bankBal = await request(app)
      .get(`/api/v1/accounts/${bankAccountId}/balance`)
      .set("Authorization", `Bearer ${accessToken}`);
    expect(bankBal.body.data.currentBalance).toBe("13997500.00");

    // GoPay: 500,000 + 1,000,000 = 1,500,000.00
    const walletBal = await request(app)
      .get(`/api/v1/accounts/${walletAccountId}/balance`)
      .set("Authorization", `Bearer ${accessToken}`);
    expect(walletBal.body.data.currentBalance).toBe("1500000.00");
  });

  it("handles Debts & Receivables accounting without polluting Income/Expense", async () => {
    // Borrow 2,000,000 into BCA
    const createDebt = await request(app)
      .post("/api/v1/debts")
      .set("Authorization", `Bearer ${accessToken}`)
      .send({
        creditorName: "Andi",
        principalAmount: 2000000,
        interestRate: 5,
        accountId: bankAccountId,
        description: "Personal loan",
      });
    expect(createDebt.status).toBe(201);
    debtId = createDebt.body.data.id;

    // Repay 500,000 principal + 50,000 interest
    const repay = await request(app)
      .post(`/api/v1/debts/${debtId}/repayments`)
      .set("Authorization", `Bearer ${accessToken}`)
      .send({
        accountId: bankAccountId,
        principalPaid: 500000,
        interestPaid: 50000,
      });
    expect(repay.status).toBe(201);
    expect(repay.body.data.remainingAmount).toBe("1500000.00");
    expect(repay.body.data.status).toBe("PARTIAL");

    // Lend 300,000 from GoPay
    const createRec = await request(app)
      .post("/api/v1/receivables")
      .set("Authorization", `Bearer ${accessToken}`)
      .send({
        debtorName: "Siti",
        principalAmount: 300000,
        accountId: walletAccountId,
      });
    expect(createRec.status).toBe(201);
    receivableId = createRec.body.data.id;

    // Collect full 300,000 principal + 10,000 interest
    const collect = await request(app)
      .post(`/api/v1/receivables/${receivableId}/collections`)
      .set("Authorization", `Bearer ${accessToken}`)
      .send({
        accountId: walletAccountId,
        principalCollected: 300000,
        interestCollected: 10000,
      });
    expect(collect.status).toBe(201);
    expect(collect.body.data.remainingAmount).toBe("0.00");
    expect(collect.body.data.status).toBe("SETTLED");
  });

  it("queues Voice & Email inputs as PENDING candidates and allocates cleanly", async () => {
    const voiceRes = await request(app)
      .post("/api/v1/voice/transcript")
      .set("Authorization", `Bearer ${accessToken}`)
      .send({
        transcript: "Beli kopi kenangan 25 ribu",
      });
    expect(voiceRes.status).toBe(201);
    expect(voiceRes.body.data.candidate.status).toBe("PENDING");
    expect(voiceRes.body.data.candidate.amount).toBe("25000.00");
    voiceCandidateId = voiceRes.body.data.candidate.id;

    // Allocate voice candidate into official transaction
    const allocRes = await request(app)
      .post(`/api/v1/candidates/${voiceCandidateId}/allocate`)
      .set("Authorization", `Bearer ${accessToken}`)
      .send({
        transactionType: "EXPENSE",
        accountId: walletAccountId,
        categoryId: foodCategoryId,
      });
    expect(allocRes.status).toBe(200);
    expect(allocRes.body.data.candidate.status).toBe("ALLOCATED");
    expect(allocRes.body.data.transaction.source).toBe("VOICE");

    // Email detection with duplicate check
    const emailRes = await request(app)
      .post("/api/v1/email-integration/detect")
      .set("Authorization", `Bearer ${accessToken}`)
      .send({
        messages: [
          {
            externalId: "gmail-msg-001",
            sender: "noreply@tokopedia.com",
            subject: "Pembayaran berhasil Rp 100.000",
          },
          {
            externalId: "gmail-msg-001",
            sender: "noreply@tokopedia.com",
            subject: "Pembayaran berhasil Rp 100.000",
          },
        ],
      });
    expect(emailRes.status).toBe(201);
    expect(emailRes.body.data.candidatesCreated).toBe(1);
    expect(emailRes.body.data.duplicatesSkipped).toBe(1);
  });

  it("computes Dashboard and Monthly Report accurately", async () => {
    const now = new Date();
    const month = now.getUTCMonth() + 1;
    const year = now.getUTCFullYear();

    const dash = await request(app)
      .get(`/api/v1/dashboard?year=${year}&month=${month}`)
      .set("Authorization", `Bearer ${accessToken}`);
    expect(dash.status).toBe(200);
    // Income: 5,000,000 salary + 10,000 interest = 5,010,000.00
    expect(dash.body.data.financialSummary.totalIncome).toBe("5010000.00");
    // Expense: (600,000 - 200,000 refund) + 2,500 transfer fee + 50,000 loan interest + 25,000 coffee = 477,500.00
    expect(dash.body.data.financialSummary.totalExpense).toBe("477500.00");

    const monthly = await request(app)
      .get(`/api/v1/reports/monthly?year=${year}&month=${month}`)
      .set("Authorization", `Bearer ${accessToken}`);
    expect(monthly.status).toBe(200);
    expect(monthly.body.data.totalIncome).toBe("5010000.00");
    expect(monthly.body.data.totalExpense).toBe("477500.00");
    expect(monthly.body.data.netCashFlow).toBe("4532500.00");
  });
});
