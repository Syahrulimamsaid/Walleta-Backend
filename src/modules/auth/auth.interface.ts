import { UserProfileDto } from "../users/users.interface";

export interface RegisterInput {
  name: string;
  email: string;
  password: string;
  defaultCurrency?: string;
}

export interface LoginInput {
  email: string;
  password: string;
}

export interface AuthTokensDto {
  accessToken: string;
  refreshToken: string;
  tokenType: "Bearer";
  expiresIn: string;
}

export interface AuthResponseDto {
  user: UserProfileDto;
  tokens: AuthTokensDto;
}

export interface TokenMetadata {
  userAgent?: string;
  ipAddress?: string;
}
