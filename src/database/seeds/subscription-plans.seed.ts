import { SubscriptionPlan } from "../../../generated/prisma/enums";
import { DbClient } from "../prisma";

export interface DefaultSubscriptionPlanSeed {
  code: SubscriptionPlan;
  name: string;
  description: string;
  priceMonthly: string;
  maxAccounts: number | null;
  maxTransactionsPerMonth: number | null;
  hasVoiceAssistant: boolean;
  hasReceiptScanner: boolean;
  hasEmailIntegration: boolean;
  sortOrder: number;
}

export const DEFAULT_SUBSCRIPTION_PLANS: DefaultSubscriptionPlanSeed[] = [
  {
    code: SubscriptionPlan.FREE,
    name: "Free",
    description: "Paket dasar untuk pencatatan keuangan pribadi",
    priceMonthly: "0.00",
    maxAccounts: 3,
    maxTransactionsPerMonth: 100,
    hasVoiceAssistant: false,
    hasReceiptScanner: false,
    hasEmailIntegration: false,
    sortOrder: 1,
  },
  {
    code: SubscriptionPlan.PRO,
    name: "Pro",
    description: "Paket lengkap dengan voice assistant, scan struk, dan integrasi email",
    priceMonthly: "49000.00",
    maxAccounts: 20,
    maxTransactionsPerMonth: 2000,
    hasVoiceAssistant: true,
    hasReceiptScanner: true,
    hasEmailIntegration: true,
    sortOrder: 2,
  },
  {
    code: SubscriptionPlan.ENTERPRISE,
    name: "Enterprise",
    description: "Paket tanpa batas untuk kebutuhan bisnis dan pemilik SaaS",
    priceMonthly: "199000.00",
    maxAccounts: null,
    maxTransactionsPerMonth: null,
    hasVoiceAssistant: true,
    hasReceiptScanner: true,
    hasEmailIntegration: true,
    sortOrder: 3,
  },
];

export async function seedSubscriptionPlans(db: DbClient): Promise<void> {
  for (const plan of DEFAULT_SUBSCRIPTION_PLANS) {
    await db.subscriptionPlanConfig.upsert({
      where: { code: plan.code },
      update: {
        name: plan.name,
        description: plan.description,
        priceMonthly: plan.priceMonthly,
        maxAccounts: plan.maxAccounts,
        maxTransactionsPerMonth: plan.maxTransactionsPerMonth,
        hasVoiceAssistant: plan.hasVoiceAssistant,
        hasReceiptScanner: plan.hasReceiptScanner,
        hasEmailIntegration: plan.hasEmailIntegration,
        sortOrder: plan.sortOrder,
        isActive: true,
      },
      create: {
        code: plan.code,
        name: plan.name,
        description: plan.description,
        priceMonthly: plan.priceMonthly,
        maxAccounts: plan.maxAccounts,
        maxTransactionsPerMonth: plan.maxTransactionsPerMonth,
        hasVoiceAssistant: plan.hasVoiceAssistant,
        hasReceiptScanner: plan.hasReceiptScanner,
        hasEmailIntegration: plan.hasEmailIntegration,
        sortOrder: plan.sortOrder,
        isActive: true,
      },
    });
  }
}
