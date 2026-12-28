import { CategoryType } from "../../../generated/prisma/enums";
import { DbClient } from "../prisma";

export interface DefaultCategoryNode {
  name: string;
  type: CategoryType;
  subcategories?: string[];
}

export const DEFAULT_CATEGORIES: DefaultCategoryNode[] = [
  // INCOME
  { name: "Salary", type: CategoryType.INCOME },
  { name: "Business", type: CategoryType.INCOME },
  { name: "Freelance", type: CategoryType.INCOME },
  { name: "Bonus", type: CategoryType.INCOME },
  { name: "Investment Return", type: CategoryType.INCOME },
  {
    name: "Other Income",
    type: CategoryType.INCOME,
    subcategories: ["Interest Income", "Gift"],
  },

  // EXPENSE
  {
    name: "Food",
    type: CategoryType.EXPENSE,
    subcategories: ["Breakfast", "Lunch", "Dinner", "Snacks"],
  },
  {
    name: "Transportation",
    type: CategoryType.EXPENSE,
    subcategories: ["Fuel", "Parking", "Public Transport", "Vehicle Maintenance"],
  },
  {
    name: "Household",
    type: CategoryType.EXPENSE,
    subcategories: ["Electricity", "Water", "Internet"],
  },
  { name: "Shopping", type: CategoryType.EXPENSE },
  {
    name: "Health",
    type: CategoryType.EXPENSE,
    subcategories: ["Medicine", "Medical Treatment"],
  },
  { name: "Education", type: CategoryType.EXPENSE },
  { name: "Entertainment", type: CategoryType.EXPENSE },
  {
    name: "Bills",
    type: CategoryType.EXPENSE,
    subcategories: ["Administration Fee", "Loan Interest"],
  },
  { name: "Installment", type: CategoryType.EXPENSE },
  { name: "Other Expense", type: CategoryType.EXPENSE },
];

export async function seedDefaultCategoriesForUser(db: DbClient, userId: string): Promise<void> {
  const existing = await db.category.findMany({
    where: { userId, deletedAt: null },
    select: { id: true, name: true, type: true, parentId: true },
  });

  const parentByKey = new Map<string, string>();
  for (const cat of existing) {
    if (!cat.parentId) {
      parentByKey.set(`${cat.type}:${cat.name.toLowerCase()}`, cat.id);
    }
  }

  const childKeys = new Set<string>();
  for (const cat of existing) {
    if (cat.parentId) {
      childKeys.add(`${cat.parentId}:${cat.name.toLowerCase()}`);
    }
  }

  for (const node of DEFAULT_CATEGORIES) {
    const parentKey = `${node.type}:${node.name.toLowerCase()}`;
    let parentId = parentByKey.get(parentKey);

    if (!parentId) {
      const createdParent = await db.category.create({
        data: {
          userId,
          name: node.name,
          type: node.type,
          isSystem: true,
          isActive: true,
        },
        select: { id: true },
      });
      parentId = createdParent.id;
      parentByKey.set(parentKey, parentId);
    }

    if (node.subcategories && node.subcategories.length > 0) {
      for (const subName of node.subcategories) {
        const childKey = `${parentId}:${subName.toLowerCase()}`;
        if (!childKeys.has(childKey)) {
          await db.category.create({
            data: {
              userId,
              parentId,
              name: subName,
              type: node.type,
              isSystem: true,
              isActive: true,
            },
          });
          childKeys.add(childKey);
        }
      }
    }
  }
}

export async function seedMasterCategories(db: DbClient): Promise<void> {
  const existing = await db.masterCategory.findMany({
    select: { id: true, name: true, type: true, parentId: true },
  });

  const parentByKey = new Map<string, string>();
  const childKeys = new Set<string>();

  for (const cat of existing) {
    if (!cat.parentId) {
      parentByKey.set(`${cat.type}:${cat.name.toLowerCase()}`, cat.id);
    } else {
      childKeys.add(`${cat.parentId}:${cat.name.toLowerCase()}`);
    }
  }

  let sortOrder = 0;
  for (const node of DEFAULT_CATEGORIES) {
    sortOrder += 1;
    const parentKey = `${node.type}:${node.name.toLowerCase()}`;
    let parentId = parentByKey.get(parentKey);

    if (!parentId) {
      const createdParent = await db.masterCategory.create({
        data: {
          name: node.name,
          type: node.type,
          isActive: true,
          sortOrder,
        },
        select: { id: true },
      });
      parentId = createdParent.id;
      parentByKey.set(parentKey, parentId);
    }

    if (node.subcategories && node.subcategories.length > 0) {
      let subOrder = 0;
      for (const subName of node.subcategories) {
        subOrder += 1;
        const childKey = `${parentId}:${subName.toLowerCase()}`;
        if (!childKeys.has(childKey)) {
          await db.masterCategory.create({
            data: {
              parentId,
              name: subName,
              type: node.type,
              isActive: true,
              sortOrder: subOrder,
            },
          });
          childKeys.add(childKey);
        }
      }
    }
  }
}
