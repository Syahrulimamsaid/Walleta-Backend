import { Response } from "express";
import { sendCreated, sendSuccess } from "../../common/helpers/response.helper";
import { AuthenticatedRequest } from "../../common/interfaces/auth-user.interface";
import { VoiceService } from "./voice.service";

export class VoiceController {
  constructor(private readonly voiceService: VoiceService) {}

  submitTranscript = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const result = await this.voiceService.submitTranscript(req.user!.id, req.body);
    sendCreated(res, result, "Voice transcript stored as pending candidate");
  };

  submitExtraction = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const result = await this.voiceService.submitExtraction(req.user!.id, req.body);
    sendCreated(res, result, "Voice extraction stored as pending candidate");
  };

  confirmCandidate = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const result = await this.voiceService.confirmCandidate(
      req.user!.id,
      String(req.params.candidateId),
      req.body,
    );
    sendSuccess(res, result, "Voice candidate confirmed and transaction created");
  };

  findAll = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const items = await this.voiceService.findAll(req.user!.id);
    sendSuccess(res, items, "Voice inputs retrieved successfully");
  };
}
