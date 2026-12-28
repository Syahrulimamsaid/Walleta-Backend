import { SubscriptionPlan, UserRole } from "../../../generated/prisma/enums";

export interface UserProfileDto {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  plan: SubscriptionPlan;
  defaultCurrency: string;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface UpdateProfileInput {
  name?: string;
  defaultCurrency?: string;
}

export interface ChangePasswordInput {
  currentPassword: string;
  newPassword: string;
}
