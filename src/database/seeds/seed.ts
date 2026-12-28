import bcrypt from "bcrypt";
import { SubscriptionPlan, UserRole } from "../../../generated/prisma/enums";
import { logger } from "../../config/logger";
import { prismaClient } from "../prisma";
import {
  seedDefaultCategoriesForUser,
  seedMasterCategories,
} from "./default-categories.seed";
import { seedSubscriptionPlans } from "./subscription-plans.seed";

async function runSeed() {
  // 0. Seed Subscription Plans (FREE, PRO, ENTERPRISE)
  await seedSubscriptionPlans(prismaClient);
  logger.info("Subscription plans seeded successfully.");

  // 1. Seed Master Categories (SaaS global master template)
  await seedMasterCategories(prismaClient);
  logger.info("Master categories seeded successfully.");

  // 2. Seed Owner / Admin account
  const adminEmail = process.env.SEED_ADMIN_EMAIL ?? "admin@walleta.app";
  const adminPassword = process.env.SEED_ADMIN_PASSWORD ?? "AdminPass123!";

  let adminUser = await prismaClient.user.findUnique({
    where: { email: adminEmail },
  });

  if (!adminUser) {
    const hashedPassword = await bcrypt.hash(adminPassword, 12);
    adminUser = await prismaClient.user.create({
      data: {
        name: "Walleta Owner (Admin)",
        email: adminEmail,
        password: hashedPassword,
        role: UserRole.ADMIN,
        plan: SubscriptionPlan.ENTERPRISE,
        defaultCurrency: "IDR",
      },
    });
    logger.info(`Created ADMIN user: ${adminEmail}`);
  }

  // 3. Seed Standard User / Pemakai account
  const demoEmail = process.env.SEED_DEMO_EMAIL ?? "demo@walleta.app";
  const demoPassword = process.env.SEED_DEMO_PASSWORD ?? "DemoPass123!";

  let demoUser = await prismaClient.user.findUnique({
    where: { email: demoEmail },
  });

  if (!demoUser) {
    const hashedPassword = await bcrypt.hash(demoPassword, 12);
    demoUser = await prismaClient.user.create({
      data: {
        name: "Walleta Demo User",
        email: demoEmail,
        password: hashedPassword,
        role: UserRole.USER,
        plan: SubscriptionPlan.FREE,
        defaultCurrency: "IDR",
      },
    });
    logger.info(`Created USER account: ${demoEmail}`);
  }

  // 4. Seed per-user default categories for all users
  const users = await prismaClient.user.findMany({ select: { id: true } });
  for (const u of users) {
    await seedDefaultCategoriesForUser(prismaClient, u.id);
  }

  logger.info("Master & per-user seed completed successfully.");
}

runSeed()
  .then(async () => {
    await prismaClient.$disconnect();
    process.exit(0);
  })
  .catch(async (error) => {
    logger.error("Seed failed", { error });
    await prismaClient.$disconnect();
    process.exit(1);
  });
