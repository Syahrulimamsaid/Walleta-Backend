import { Response } from "express";
import { sendSuccess } from "../../common/helpers/response.helper";
import { AuthenticatedRequest } from "../../common/interfaces/auth-user.interface";
import { UsersService } from "./users.service";

export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  getMe = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const profile = await this.usersService.getProfile(req.user!.id);
    sendSuccess(res, profile, "User profile retrieved successfully");
  };

  updateMe = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const updated = await this.usersService.updateProfile(req.user!.id, req.body);
    sendSuccess(res, updated, "User profile updated successfully");
  };

  changePassword = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    await this.usersService.changePassword(req.user!.id, req.body);
    sendSuccess(res, null, "Password changed successfully");
  };
}
