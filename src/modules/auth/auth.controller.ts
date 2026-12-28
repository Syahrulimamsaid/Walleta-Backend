import { Request, Response } from "express";
import { UnauthorizedException } from "../../common/exceptions/app.exception";
import {
  clearAuthCookies,
  REFRESH_TOKEN_COOKIE,
  setAuthCookies,
} from "../../common/helpers/cookie.helper";
import { sendCreated, sendSuccess } from "../../common/helpers/response.helper";
import { AuthenticatedRequest } from "../../common/interfaces/auth-user.interface";
import { UsersService } from "../users/users.service";
import { AuthService } from "./auth.service";

export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly usersService: UsersService,
  ) {}

  register = async (req: Request, res: Response): Promise<void> => {
    const result = await this.authService.register(req.body, {
      userAgent: req.headers["user-agent"],
      ipAddress: req.ip,
    });
    setAuthCookies(res, result.tokens.accessToken, result.tokens.refreshToken);
    sendCreated(res, result, "User registered successfully");
  };

  login = async (req: Request, res: Response): Promise<void> => {
    const result = await this.authService.login(req.body, {
      userAgent: req.headers["user-agent"],
      ipAddress: req.ip,
    });
    setAuthCookies(res, result.tokens.accessToken, result.tokens.refreshToken);
    sendSuccess(res, result, "Login successful");
  };

  refresh = async (req: Request, res: Response): Promise<void> => {
    const refreshToken =
      (req.cookies?.[REFRESH_TOKEN_COOKIE] as string | undefined) ||
      (req.body?.refreshToken as string | undefined);

    if (!refreshToken) {
      throw new UnauthorizedException("Refresh token is required");
    }

    const result = await this.authService.refresh(refreshToken, {
      userAgent: req.headers["user-agent"],
      ipAddress: req.ip,
    });
    setAuthCookies(res, result.tokens.accessToken, result.tokens.refreshToken);
    sendSuccess(res, result, "Token refreshed successfully");
  };

  logout = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const refreshToken =
      (req.cookies?.[REFRESH_TOKEN_COOKIE] as string | undefined) ||
      (req.body?.refreshToken as string | undefined);

    await this.authService.logout(req.user!.id, {
      refreshToken,
      allDevices: req.body?.allDevices,
    });
    clearAuthCookies(res);
    sendSuccess(res, null, "Logged out successfully");
  };

  me = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const user = await this.usersService.getProfile(req.user!.id);
    sendSuccess(res, user, "Current user retrieved successfully");
  };

  updateProfile = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const user = await this.usersService.updateProfile(req.user!.id, req.body);
    sendSuccess(res, user, "Profile updated successfully");
  };

  changePassword = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    await this.usersService.changePassword(req.user!.id, req.body);
    clearAuthCookies(res);
    sendSuccess(res, null, "Password changed successfully");
  };
}
