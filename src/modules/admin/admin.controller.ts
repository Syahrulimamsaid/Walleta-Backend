import { Response } from "express";
import { SubscriptionPlan, UserRole } from "../../../generated/prisma/enums";
import {
  sendCreated,
  sendPaginated,
  sendSuccess,
} from "../../common/helpers/response.helper";
import { AuthenticatedRequest } from "../../common/interfaces/auth-user.interface";
import { ValidatedRequest } from "../../common/middleware/validate.middleware";
import { AdminService } from "./admin.service";

export class AdminController {
  constructor(private readonly adminService: AdminService) {}

  getOverview = async (_req: AuthenticatedRequest, res: Response): Promise<void> => {
    const overview = await this.adminService.getOverview();
    sendSuccess(res, overview, "SaaS overview retrieved successfully");
  };

  listUsers = async (
    req: AuthenticatedRequest & ValidatedRequest,
    res: Response,
  ): Promise<void> => {
    const query = (req.validated?.query ?? req.query) as {
      role?: UserRole;
      plan?: SubscriptionPlan;
      isActive?: boolean;
      page?: number;
      limit?: number;
    };
    const result = await this.adminService.listUsers(query);
    sendPaginated(
      res,
      result.items,
      result.page,
      result.limit,
      result.total,
      "Users retrieved successfully",
    );
  };

  updateUser = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const updated = await this.adminService.updateUser(
      req.user!.id,
      String(req.params.id),
      req.body,
    );
    sendSuccess(res, updated, "User updated successfully");
  };

  listMasterCategories = async (
    _req: AuthenticatedRequest,
    res: Response,
  ): Promise<void> => {
    const items = await this.adminService.listMasterCategories();
    sendSuccess(res, items, "Master categories retrieved successfully");
  };

  createMasterCategory = async (
    req: AuthenticatedRequest,
    res: Response,
  ): Promise<void> => {
    const created = await this.adminService.createMasterCategory(req.body);
    sendCreated(res, created, "Master category created successfully");
  };

  deleteMasterCategory = async (
    req: AuthenticatedRequest,
    res: Response,
  ): Promise<void> => {
    await this.adminService.deleteMasterCategory(String(req.params.id));
    sendSuccess(res, null, "Master category deleted successfully");
  };
}
