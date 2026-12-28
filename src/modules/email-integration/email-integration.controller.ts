import { Response } from "express";
import { sendCreated, sendSuccess } from "../../common/helpers/response.helper";
import { AuthenticatedRequest } from "../../common/interfaces/auth-user.interface";
import { EmailIntegrationService } from "./email-integration.service";

export class EmailIntegrationController {
  constructor(private readonly emailService: EmailIntegrationService) {}

  listAccounts = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const accounts = await this.emailService.listAccounts(req.user!.id);
    sendSuccess(res, accounts, "Email accounts retrieved successfully");
  };

  connectAccount = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const account = await this.emailService.connectAccount(req.user!.id, req.body);
    sendCreated(res, account, "Email account registered successfully");
  };

  updateOAuth = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const account = await this.emailService.updateOAuthStatus(
      req.user!.id,
      String(req.params.id),
      req.body,
    );
    sendSuccess(res, account, "Email OAuth connection status updated");
  };

  removeAccount = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    await this.emailService.removeAccount(req.user!.id, String(req.params.id));
    sendSuccess(res, null, "Email account disconnected successfully");
  };

  getSyncHistory = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const logs = await this.emailService.getSyncHistory(req.user!.id);
    sendSuccess(res, logs, "Email synchronization history retrieved successfully");
  };

  detect = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const result = await this.emailService.detectAndQueueCandidates(
      req.user!.id,
      req.body,
    );
    sendCreated(res, result, "Email detection completed and pending candidates created");
  };
}
