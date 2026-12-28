import { Response } from "express";
import { sendPaginated, sendSuccess } from "../../common/helpers/response.helper";
import { AuthenticatedRequest } from "../../common/interfaces/auth-user.interface";
import { ValidatedRequest } from "../../common/middleware/validate.middleware";
import { CandidateFilterQuery } from "./candidates.interface";
import { CandidatesService } from "./candidates.service";

export class CandidatesController {
  constructor(private readonly candidatesService: CandidatesService) {}

  findAll = async (
    req: AuthenticatedRequest & ValidatedRequest,
    res: Response,
  ): Promise<void> => {
    const query = (req.validated?.query ?? req.query) as CandidateFilterQuery;
    const result = await this.candidatesService.findAll(req.user!.id, query);
    sendPaginated(
      res,
      result.items,
      result.page,
      result.limit,
      result.total,
      "Candidates retrieved successfully",
    );
  };

  findById = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const candidate = await this.candidatesService.findById(
      req.user!.id,
      String(req.params.id),
    );
    sendSuccess(res, candidate, "Candidate retrieved successfully");
  };

  allocate = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const result = await this.candidatesService.allocate(
      req.user!.id,
      String(req.params.id),
      req.body,
    );
    sendSuccess(res, result, "Candidate allocated to official transaction successfully");
  };

  ignore = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const candidate = await this.candidatesService.ignore(
      req.user!.id,
      String(req.params.id),
    );
    sendSuccess(res, candidate, "Candidate marked as ignored");
  };

  remove = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    await this.candidatesService.remove(req.user!.id, String(req.params.id));
    sendSuccess(res, null, "Candidate deleted successfully");
  };
}
