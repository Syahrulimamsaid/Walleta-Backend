import { CategoryType, SubscriptionPlan, UserRole } from "../../../generated/prisma/enums";
import { BadRequestException, NotFoundException } from "../../common/exceptions/app.exception";
import { parsePagination } from "../../common/helpers/pagination.helper";
import { AdminRepository } from "./admin.repository";

export class AdminService {
  constructor(private readonly adminRepository: AdminRepository) {}

  async getOverview() {
    return this.adminRepository.getSaasOverview();
  }

  async listUsers(query: {
    role?: UserRole;
    plan?: SubscriptionPlan;
    isActive?: boolean;
    page?: number;
    limit?: number;
  }) {
    const { page, limit, skip } = parsePagination(query.page, query.limit);
    const { items, total } = await this.adminRepository.findUsers(
      { role: query.role, plan: query.plan, isActive: query.isActive },
      { skip, limit },
    );
    return { items, total, page, limit };
  }

  async updateUser(
    adminUserId: string,
    targetUserId: string,
    input: { role?: UserRole; plan?: SubscriptionPlan; isActive?: boolean },
  ) {
    const target = await this.adminRepository.findUserById(targetUserId);
    if (!target) {
      throw new NotFoundException("User not found");
    }

    if (adminUserId === targetUserId) {
      if (input.isActive === false) {
        throw new BadRequestException("Admin cannot deactivate their own account");
      }
      if (input.role && input.role !== UserRole.ADMIN) {
        throw new BadRequestException("Admin cannot downgrade their own role");
      }
    }

    return this.adminRepository.updateUser(targetUserId, input);
  }

  async listMasterCategories() {
    return this.adminRepository.findMasterCategories();
  }

  async createMasterCategory(input: {
    name: string;
    type: CategoryType;
    parentId?: string | null;
    sortOrder?: number;
  }) {
    if (input.parentId) {
      const parent = await this.adminRepository.findMasterCategoryById(input.parentId);
      if (!parent) {
        throw new NotFoundException("Parent master category not found");
      }
      if (parent.type !== input.type) {
        throw new BadRequestException("Subcategory type must match parent master category type");
      }
    }
    return this.adminRepository.createMasterCategory(input);
  }

  async deleteMasterCategory(id: string) {
    const existing = await this.adminRepository.findMasterCategoryById(id);
    if (!existing) {
      throw new NotFoundException("Master category not found");
    }
    await this.adminRepository.deleteMasterCategory(id);
  }
}
