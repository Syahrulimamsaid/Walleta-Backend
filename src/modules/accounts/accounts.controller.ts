import { Response } from "express";
import { AccountType, TransactionStatus } from "../../../generated/prisma/enums";
import {
  sendCreated,
  sendPaginated,
  sendSuccess,
} from "../../common/helpers/response.helper";
import { AuthenticatedRequest } from "../../common/interfaces/auth-user.interface";
import { ValidatedRequest } from "../../common/middleware/validate.middleware";
import { AccountsService } from "./accounts.service";

export class AccountsController {
  constructor(private readonly accountsService: AccountsService) {}

  create = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const account = await this.accountsService.create(req.user!.id, req.body);
    sendCreated(res, account, "Account created successfully");
  };

  findAll = async (
    req: AuthenticatedRequest & ValidatedRequest,
    res: Response,
  ): Promise<void> => {
    const query = (req.validated?.query ?? req.query) as {
      accountType?: AccountType;
      isActive?: boolean;
    };
    const accounts = await this.accountsService.findAll(req.user!.id, query);
    sendSuccess(res, accounts, "Accounts retrieved successfully");
  };

  findById = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const account = await this.accountsService.findById(req.user!.id, String(req.params.id));
    sendSuccess(res, account, "Account retrieved successfully");
  };

  update = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const account = await this.accountsService.update(
      req.user!.id,
      String(req.params.id),
      req.body,
    );
    sendSuccess(res, account, "Account updated successfully");
  };

  remove = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const result = await this.accountsService.remove(req.user!.id, String(req.params.id));
    sendSuccess(
      res,
      result,
      result.deactivated
        ? "Account has transaction history and was deactivated"
        : "Account deleted successfully",
    );
  };

  getBalance = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const balance = await this.accountsService.getBalance(req.user!.id, String(req.params.id));
    sendSuccess(res, balance, "Account balance retrieved successfully");
  };

  getTransactions = async (
    req: AuthenticatedRequest & ValidatedRequest,
    res: Response,
  ): Promise<void> => {
    const query = (req.validated?.query ?? req.query) as {
      page?: number;
      limit?: number;
      status?: TransactionStatus;
    };
    const result = await this.accountsService.getTransactionHistory(
      req.user!.id,
      String(req.params.id),
      query,
    );
    sendPaginated(
      res,
      result.items,
      result.page,
      result.limit,
      result.total,
      "Account transaction history retrieved successfully",
    );
  };

  getSummary = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const summary = await this.accountsService.getSummary(req.user!.id);
    sendSuccess(res, summary, "Account summary retrieved successfully");
  };

  getTotalAssets = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const assets = await this.accountsService.getTotalAssets(req.user!.id);
    sendSuccess(res, assets, "Total assets retrieved successfully");
  };

  getTotalLiabilities = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const liabilities = await this.accountsService.getTotalLiabilities(req.user!.id);
    sendSuccess(res, liabilities, "Total liabilities retrieved successfully");
  };

  getAvailableCreditLimit = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const accountId = req.params.id ? String(req.params.id) : undefined;
    const data = await this.accountsService.getAvailableCreditLimit(req.user!.id, accountId);
    sendSuccess(res, data, "Available credit limit retrieved successfully");
  };
}
