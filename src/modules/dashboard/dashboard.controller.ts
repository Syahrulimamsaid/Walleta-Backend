import { Response } from "express";
import { sendSuccess } from "../../common/helpers/response.helper";
import { AuthenticatedRequest } from "../../common/interfaces/auth-user.interface";
import { ValidatedRequest } from "../../common/middleware/validate.middleware";
import { DashboardPeriodQuery } from "./dashboard.interface";
import { DashboardService } from "./dashboard.service";

export class DashboardController {
  constructor(private readonly dashboardService: DashboardService) {}

  getDashboard = async (
    req: AuthenticatedRequest & ValidatedRequest,
    res: Response,
  ): Promise<void> => {
    const query = (req.validated?.query ?? req.query) as DashboardPeriodQuery;
    const data = await this.dashboardService.getDashboard(req.user!.id, query);
    sendSuccess(res, data, "Dashboard data retrieved successfully");
  };
}
