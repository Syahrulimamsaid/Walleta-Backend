import { Response } from "express";
import {
  sendCreated,
  sendPaginated,
  sendSuccess,
} from "../../common/helpers/response.helper";
import { AuthenticatedRequest } from "../../common/interfaces/auth-user.interface";
import { ValidatedRequest } from "../../common/middleware/validate.middleware";
import { RefundsService } from "./refunds.service";

export class RefundsController {
  constructor(private readonly refundsService: RefundsService) {}

  create = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const refund = await this.refundsService.create(req.user!.id, req.body);
    sendCreated(res, refund, "Refund recorded successfully");
  };

  findAll = async (
    req: AuthenticatedRequest & ValidatedRequest,
    res: Response,
  ): Promise<void> => {
    const query = (req.validated?.query ?? req.query) as {
      originalTransactionId?: string;
      accountId?: string;
      page?: number;
      limit?: number;
    };
    const result = await this.refundsService.findAll(req.user!.id, query);
    sendPaginated(
      res,
      result.items,
      result.page,
      result.limit,
      result.total,
      "Refunds retrieved successfully",
    );
  };

  findById = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const refund = await this.refundsService.findById(req.user!.id, String(req.params.id));
    sendSuccess(res, refund, "Refund retrieved successfully");
  };

  remove = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    await this.refundsService.remove(req.user!.id, String(req.params.id));
    sendSuccess(res, null, "Refund deleted and balance reversed successfully");
  };
}
