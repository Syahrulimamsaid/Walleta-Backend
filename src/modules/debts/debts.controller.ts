import { Response } from "express";
import { DebtStatus, ReceivableStatus } from "../../../generated/prisma/enums";
import {
  sendCreated,
  sendPaginated,
  sendSuccess,
} from "../../common/helpers/response.helper";
import { AuthenticatedRequest } from "../../common/interfaces/auth-user.interface";
import { ValidatedRequest } from "../../common/middleware/validate.middleware";
import { DebtsService } from "./debts.service";

export class DebtsController {
  constructor(private readonly debtsService: DebtsService) {}

  // Debts
  createDebt = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const debt = await this.debtsService.createDebt(req.user!.id, req.body);
    sendCreated(res, debt, "Debt created successfully");
  };

  findAllDebts = async (
    req: AuthenticatedRequest & ValidatedRequest,
    res: Response,
  ): Promise<void> => {
    const query = (req.validated?.query ?? req.query) as {
      status?: DebtStatus;
      overdueOnly?: boolean;
      page?: number;
      limit?: number;
    };
    const result = await this.debtsService.findAllDebts(req.user!.id, query);
    sendPaginated(
      res,
      result.items,
      result.page,
      result.limit,
      result.total,
      "Debts retrieved successfully",
    );
  };

  getDebtSummary = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const summary = await this.debtsService.getDebtSummary(req.user!.id);
    sendSuccess(res, summary, "Debt summary retrieved successfully");
  };

  findDebtById = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const debt = await this.debtsService.findDebtById(req.user!.id, String(req.params.id));
    sendSuccess(res, debt, "Debt retrieved successfully");
  };

  updateDebt = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const debt = await this.debtsService.updateDebt(
      req.user!.id,
      String(req.params.id),
      req.body,
    );
    sendSuccess(res, debt, "Debt updated successfully");
  };

  deleteDebt = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    await this.debtsService.deleteDebt(req.user!.id, String(req.params.id));
    sendSuccess(res, null, "Debt deleted successfully");
  };

  recordRepayment = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const debt = await this.debtsService.recordDebtRepayment(
      req.user!.id,
      String(req.params.id),
      req.body,
    );
    sendCreated(res, debt, "Debt repayment recorded successfully");
  };

  getDebtPayments = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const payments = await this.debtsService.getDebtPayments(
      req.user!.id,
      String(req.params.id),
    );
    sendSuccess(res, payments, "Debt payment history retrieved successfully");
  };

  // Receivables
  createReceivable = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const rec = await this.debtsService.createReceivable(req.user!.id, req.body);
    sendCreated(res, rec, "Receivable created successfully");
  };

  findAllReceivables = async (
    req: AuthenticatedRequest & ValidatedRequest,
    res: Response,
  ): Promise<void> => {
    const query = (req.validated?.query ?? req.query) as {
      status?: ReceivableStatus;
      overdueOnly?: boolean;
      page?: number;
      limit?: number;
    };
    const result = await this.debtsService.findAllReceivables(req.user!.id, query);
    sendPaginated(
      res,
      result.items,
      result.page,
      result.limit,
      result.total,
      "Receivables retrieved successfully",
    );
  };

  getReceivableSummary = async (
    req: AuthenticatedRequest,
    res: Response,
  ): Promise<void> => {
    const summary = await this.debtsService.getReceivableSummary(req.user!.id);
    sendSuccess(res, summary, "Receivable summary retrieved successfully");
  };

  findReceivableById = async (
    req: AuthenticatedRequest,
    res: Response,
  ): Promise<void> => {
    const rec = await this.debtsService.findReceivableById(
      req.user!.id,
      String(req.params.id),
    );
    sendSuccess(res, rec, "Receivable retrieved successfully");
  };

  updateReceivable = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const rec = await this.debtsService.updateReceivable(
      req.user!.id,
      String(req.params.id),
      req.body,
    );
    sendSuccess(res, rec, "Receivable updated successfully");
  };

  deleteReceivable = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    await this.debtsService.deleteReceivable(req.user!.id, String(req.params.id));
    sendSuccess(res, null, "Receivable deleted successfully");
  };

  recordCollection = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const rec = await this.debtsService.recordReceivableCollection(
      req.user!.id,
      String(req.params.id),
      req.body,
    );
    sendCreated(res, rec, "Receivable collection recorded successfully");
  };

  getReceivableCollections = async (
    req: AuthenticatedRequest,
    res: Response,
  ): Promise<void> => {
    const collections = await this.debtsService.getReceivableCollections(
      req.user!.id,
      String(req.params.id),
    );
    sendSuccess(res, collections, "Receivable collection history retrieved successfully");
  };
}
