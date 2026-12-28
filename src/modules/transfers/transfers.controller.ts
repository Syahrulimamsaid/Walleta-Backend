import { Response } from "express";
import {
  sendCreated,
  sendPaginated,
  sendSuccess,
} from "../../common/helpers/response.helper";
import { AuthenticatedRequest } from "../../common/interfaces/auth-user.interface";
import { ValidatedRequest } from "../../common/middleware/validate.middleware";
import { TransfersService } from "./transfers.service";

export class TransfersController {
  constructor(private readonly transfersService: TransfersService) {}

  create = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const transfer = await this.transfersService.create(req.user!.id, req.body);
    sendCreated(res, transfer, "Transfer completed successfully");
  };

  findAll = async (
    req: AuthenticatedRequest & ValidatedRequest,
    res: Response,
  ): Promise<void> => {
    const query = (req.validated?.query ?? req.query) as {
      accountId?: string;
      startDate?: Date;
      endDate?: Date;
      page?: number;
      limit?: number;
    };
    const result = await this.transfersService.findAll(req.user!.id, query);
    sendPaginated(
      res,
      result.items,
      result.page,
      result.limit,
      result.total,
      "Transfers retrieved successfully",
    );
  };

  findById = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const transfer = await this.transfersService.findById(
      req.user!.id,
      String(req.params.id),
    );
    sendSuccess(res, transfer, "Transfer retrieved successfully");
  };

  remove = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    await this.transfersService.remove(req.user!.id, String(req.params.id));
    sendSuccess(res, null, "Transfer deleted and balances reversed successfully");
  };
}
