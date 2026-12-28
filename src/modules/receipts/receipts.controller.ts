import { Response } from "express";
import { sendCreated, sendSuccess } from "../../common/helpers/response.helper";
import { AuthenticatedRequest } from "../../common/interfaces/auth-user.interface";
import { ReceiptsService } from "./receipts.service";

export class ReceiptsController {
  constructor(private readonly receiptsService: ReceiptsService) {}

  upload = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const result = await this.receiptsService.upload(req.user!.id, req.file, req.body);
    sendCreated(res, result, "Receipt uploaded and pending candidate created");
  };

  findAll = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const receipts = await this.receiptsService.findAll(req.user!.id);
    sendSuccess(res, receipts, "Receipts retrieved successfully");
  };

  findById = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const receipt = await this.receiptsService.findById(req.user!.id, String(req.params.id));
    sendSuccess(res, receipt, "Receipt retrieved successfully");
  };

  remove = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    await this.receiptsService.remove(req.user!.id, String(req.params.id));
    sendSuccess(res, null, "Receipt deleted successfully");
  };
}
