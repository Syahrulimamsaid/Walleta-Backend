import { Request } from "express";
import { SubscriptionPlan, UserRole } from "../../../generated/prisma/enums";

export interface AuthUserPayload {
  id: string;
  email: string;
  name?: string;
  role: UserRole;
  plan?: SubscriptionPlan;
}

export interface AuthenticatedRequest extends Request {
  user?: AuthUserPayload;
}
