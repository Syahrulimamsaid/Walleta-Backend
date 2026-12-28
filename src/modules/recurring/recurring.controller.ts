import { Response } from "express";
import { RecurringFrequency } from "../../../generated/prisma/enums";
import { sendCreated, sendSuccess } from "../../common/helpers/response.helper";
import { AuthenticatedRequest } from "../../common/interfaces/auth-user.interface";
import { ValidatedRequest } from "../../common/middleware/validate.middleware";
import { RecurringService } from "./recurring.service";

export class RecurringController {
  constructor(private readonly recurringService: RecurringService) {}

  create = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const rule = await this.recurringService.create(req.user!.id, req.body);
    sendCreated(res, rule, "Recurring rule created successfully");
  };

  findAll = async (
    req: AuthenticatedRequest & ValidatedRequest,
    res: Response,
  ): Promise<void> => {
    const query = (req.validated?.query ?? req.query) as {
      isActive?: boolean;
      frequency?: RecurringFrequency;
    };
    const rules = await this.recurringService.findAll(req.user!.id, query);
    sendSuccess(res, rules, "Recurring rules retrieved successfully");
  };

  findById = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const rule = await this.recurringService.findById(req.user!.id, String(req.params.id));
    sendSuccess(res, rule, "Recurring rule retrieved successfully");
  };

  update = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const rule = await this.recurringService.update(
      req.user!.id,
      String(req.params.id),
      req.body,
    );
    sendSuccess(res, rule, "Recurring rule updated successfully");
  };

  pause = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const rule = await this.recurringService.pause(req.user!.id, String(req.params.id));
    sendSuccess(res, rule, "Recurring rule paused successfully");
  };

  resume = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const rule = await this.recurringService.resume(req.user!.id, String(req.params.id));
    sendSuccess(res, rule, "Recurring rule resumed successfully");
  };

  remove = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    await this.recurringService.remove(req.user!.id, String(req.params.id));
    sendSuccess(res, null, "Recurring rule deleted successfully");
  };

  execute = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const result = await this.recurringService.generateTransaction(
      req.user!.id,
      String(req.params.id),
      req.body?.executionDate,
    );
    sendCreated(res, result, "Recurring transaction generated successfully");
  };

  processDue = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const summary = await this.recurringService.processDueRules(req.user!.id);
    sendSuccess(res, summary, "Due recurring rules processed successfully");
  };

  getExecutions = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const executions = await this.recurringService.getExecutions(
      req.user!.id,
      String(req.params.id),
    );
    sendSuccess(res, executions, "Recurring execution history retrieved successfully");
  };
}
