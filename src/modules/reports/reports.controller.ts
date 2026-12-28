import { Response } from "express";
import { sendSuccess } from "../../common/helpers/response.helper";
import { AuthenticatedRequest } from "../../common/interfaces/auth-user.interface";
import { ValidatedRequest } from "../../common/middleware/validate.middleware";
import {
  DateRangeReportQuery,
  MonthlyReportQuery,
  YearlyReportQuery,
} from "./reports.interface";
import { ReportsService } from "./reports.service";

export class ReportsController {
  constructor(private readonly reportsService: ReportsService) {}

  monthly = async (
    req: AuthenticatedRequest & ValidatedRequest,
    res: Response,
  ): Promise<void> => {
    const query = (req.validated?.query ?? req.query) as MonthlyReportQuery;
    const report = await this.reportsService.getMonthlyReport(req.user!.id, query);
    sendSuccess(res, report, "Monthly report retrieved successfully");
  };

  yearly = async (
    req: AuthenticatedRequest & ValidatedRequest,
    res: Response,
  ): Promise<void> => {
    const query = (req.validated?.query ?? req.query) as YearlyReportQuery;
    const report = await this.reportsService.getYearlyReport(req.user!.id, query);
    sendSuccess(res, report, "Yearly report retrieved successfully");
  };

  cashFlow = async (
    req: AuthenticatedRequest & ValidatedRequest,
    res: Response,
  ): Promise<void> => {
    const query = (req.validated?.query ?? req.query) as DateRangeReportQuery;
    const report = await this.reportsService.getCashFlowReport(req.user!.id, query);
    sendSuccess(res, report, "Cash flow report retrieved successfully");
  };

  accounts = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const report = await this.reportsService.getAccountsBalanceReport(req.user!.id);
    sendSuccess(res, report, "Account balance report retrieved successfully");
  };

  debts = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const report = await this.reportsService.getDebtsReport(req.user!.id);
    sendSuccess(res, report, "Debt report retrieved successfully");
  };

  receivables = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const report = await this.reportsService.getReceivablesReport(req.user!.id);
    sendSuccess(res, report, "Receivable report retrieved successfully");
  };

  creditCards = async (
    req: AuthenticatedRequest & ValidatedRequest,
    res: Response,
  ): Promise<void> => {
    const query = (req.validated?.query ?? req.query) as DateRangeReportQuery;
    const report = await this.reportsService.getCreditCardsReport(req.user!.id, query);
    sendSuccess(res, report, "Credit card report retrieved successfully");
  };

  transfers = async (
    req: AuthenticatedRequest & ValidatedRequest,
    res: Response,
  ): Promise<void> => {
    const query = (req.validated?.query ?? req.query) as DateRangeReportQuery;
    const report = await this.reportsService.getTransfersReport(req.user!.id, query);
    sendSuccess(res, report, "Transfer report retrieved successfully");
  };
}
