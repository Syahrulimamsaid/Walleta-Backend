import { Response } from "express";
import {
  sendCreated,
  sendPaginated,
  sendSuccess,
} from "../../common/helpers/response.helper";
import { AuthenticatedRequest } from "../../common/interfaces/auth-user.interface";
import { ValidatedRequest } from "../../common/middleware/validate.middleware";
import { TransactionFilterQuery } from "./transactions.interface";
import { TransactionsService } from "./transactions.service";

export class TransactionsController {
  constructor(private readonly transactionsService: TransactionsService) {}

  create = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const tx = await this.transactionsService.create(req.user!.id, req.body);
    sendCreated(res, tx, "Transaction created successfully");
  };

  findAll = async (
    req: AuthenticatedRequest & ValidatedRequest,
    res: Response,
  ): Promise<void> => {
    const query = (req.validated?.query ?? req.query) as TransactionFilterQuery;
    const result = await this.transactionsService.findAll(req.user!.id, query);
    sendPaginated(
      res,
      result.items,
      result.page,
      result.limit,
      result.total,
      "Transactions retrieved successfully",
    );
  };

  findById = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const tx = await this.transactionsService.findById(req.user!.id, String(req.params.id));
    sendSuccess(res, tx, "Transaction retrieved successfully");
  };

  update = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const tx = await this.transactionsService.update(
      req.user!.id,
      String(req.params.id),
      req.body,
    );
    sendSuccess(res, tx, "Transaction updated successfully");
  };

  confirm = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const tx = await this.transactionsService.confirm(req.user!.id, String(req.params.id));
    sendSuccess(res, tx, "Transaction confirmed successfully");
  };

  cancel = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const tx = await this.transactionsService.cancel(req.user!.id, String(req.params.id));
    sendSuccess(res, tx, "Transaction cancelled successfully");
  };

  remove = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    await this.transactionsService.remove(req.user!.id, String(req.params.id));
    sendSuccess(res, null, "Transaction deleted successfully");
  };
}
