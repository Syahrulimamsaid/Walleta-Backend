import crypto from "node:crypto";
import bcrypt from "bcrypt";
import jwt, { SignOptions } from "jsonwebtoken";
import { PrismaClient } from "../../../generated/prisma/client";
import {
  ConflictException,
  UnauthorizedException,
} from "../../common/exceptions/app.exception";
import { sha256 } from "../../common/utils/crypto.util";
import { env } from "../../config/env";
import { DbClient } from "../../database/prisma";
import { seedDefaultCategoriesForUser } from "../../database/seeds/default-categories.seed";
import { UserProfileDto } from "../users/users.interface";
import { UsersRepository } from "../users/users.repository";
import {
  AuthResponseDto,
  AuthTokensDto,
  LoginInput,
  RegisterInput,
  TokenMetadata,
} from "./auth.interface";
import { AuthRepository } from "./auth.repository";

function parseDurationMs(duration: string): number {
  const match = /^(\d+)([smhd])$/.exec(duration.trim());
  if (!match) return 7 * 24 * 60 * 60 * 1000;
  const amount = Number(match[1]);
  const unit = match[2];
  const multipliers: Record<string, number> = {
    s: 1000,
    m: 60 * 1000,
    h: 60 * 60 * 1000,
    d: 24 * 60 * 60 * 1000,
  };
  return amount * multipliers[unit];
}

export class AuthService {
  constructor(
    private readonly authRepository: AuthRepository,
    private readonly usersRepository: UsersRepository,
    private readonly prisma: PrismaClient,
  ) {}

  async register(input: RegisterInput, meta: TokenMetadata = {}): Promise<AuthResponseDto> {
    const existing = await this.usersRepository.findByEmail(input.email);
    if (existing) {
      throw new ConflictException("Email is already registered");
    }

    const hashedPassword = await bcrypt.hash(input.password, 12);

    const result = await this.prisma.$transaction(async (tx) => {
      const user = await this.usersRepository.create(
        {
          name: input.name,
          email: input.email,
          password: hashedPassword,
          defaultCurrency: input.defaultCurrency,
        },
        tx,
      );

      await seedDefaultCategoriesForUser(tx, user.id);

      const tokens = await this.issueTokenPair(user, crypto.randomUUID(), meta, tx);
      return { user, tokens };
    });

    return result;
  }

  async login(input: LoginInput, meta: TokenMetadata = {}): Promise<AuthResponseDto> {
    const user = await this.usersRepository.findByEmail(input.email);
    if (!user || !user.isActive) {
      throw new UnauthorizedException("Invalid email or password");
    }

    const valid = await bcrypt.compare(input.password, user.password);
    if (!valid) {
      throw new UnauthorizedException("Invalid email or password");
    }

    const safeUser: UserProfileDto = {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      plan: user.plan,
      defaultCurrency: user.defaultCurrency,
      isActive: user.isActive,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
    };

    const tokens = await this.issueTokenPair(safeUser, crypto.randomUUID(), meta);

    return {
      user: safeUser,
      tokens,
    };
  }

  async refresh(refreshToken: string, meta: TokenMetadata = {}): Promise<AuthResponseDto> {
    let decoded: { id: string; familyId?: string; tokenType?: string };
    try {
      decoded = jwt.verify(refreshToken, env.JWT_REFRESH_SECRET) as {
        id: string;
        familyId?: string;
        tokenType?: string;
      };
    } catch {
      throw new UnauthorizedException("Invalid or expired refresh token");
    }

    if (decoded.tokenType && decoded.tokenType !== "refresh") {
      throw new UnauthorizedException("Invalid refresh token");
    }

    const tokenHash = sha256(refreshToken);
    const stored = await this.authRepository.findRefreshTokenByHash(tokenHash);

    if (!stored) {
      throw new UnauthorizedException("Refresh token not recognized");
    }

    if (stored.isRevoked) {
      // Reuse detection: revoke entire token family
      await this.authRepository.revokeFamily(stored.familyId);
      throw new UnauthorizedException("Refresh token reuse detected. Please log in again.");
    }

    if (stored.expiresAt < new Date()) {
      await this.authRepository.revokeToken(stored.id);
      throw new UnauthorizedException("Refresh token expired");
    }

    if (!stored.user.isActive) {
      throw new UnauthorizedException("User account is inactive");
    }

    const tokens = await this.prisma.$transaction(async (tx) => {
      const nextTokenId = crypto.randomUUID();
      await this.authRepository.revokeToken(stored.id, nextTokenId, tx);
      return this.issueTokenPair(
        stored.user,
        stored.familyId,
        meta,
        tx,
        nextTokenId,
      );
    });

    return {
      user: stored.user,
      tokens,
    };
  }

  async logout(
    userId: string,
    options: { refreshToken?: string; allDevices?: boolean } = {},
  ): Promise<void> {
    if (options.allDevices || !options.refreshToken) {
      await this.authRepository.revokeAllForUser(userId);
      return;
    }

    const tokenHash = sha256(options.refreshToken);
    const stored = await this.authRepository.findRefreshTokenByHash(tokenHash);
    if (stored && stored.userId === userId) {
      await this.authRepository.revokeFamily(stored.familyId);
    }
  }

  private async issueTokenPair(
    user: UserProfileDto,
    familyId: string,
    meta: TokenMetadata,
    db: DbClient = this.prisma,
    tokenRecordId?: string,
  ): Promise<AuthTokensDto> {
    const accessToken = jwt.sign(
      {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
        plan: user.plan,
        tokenType: "access",
      },
      env.JWT_SECRET,
      { expiresIn: env.JWT_EXPIRES_IN } as SignOptions,
    );

    const refreshToken = jwt.sign(
      {
        id: user.id,
        familyId,
        jti: crypto.randomUUID(),
        tokenType: "refresh",
      },
      env.JWT_REFRESH_SECRET,
      { expiresIn: env.JWT_REFRESH_EXPIRES_IN } as SignOptions,
    );

    const expiresAt = new Date(Date.now() + parseDurationMs(env.JWT_REFRESH_EXPIRES_IN));

    await this.authRepository.createRefreshToken(
      {
        id: tokenRecordId ?? crypto.randomUUID(),
        userId: user.id,
        tokenHash: sha256(refreshToken),
        familyId,
        expiresAt,
        userAgent: meta.userAgent,
        ipAddress: meta.ipAddress,
      },
      db,
    );

    return {
      accessToken,
      refreshToken,
      tokenType: "Bearer",
      expiresIn: env.JWT_EXPIRES_IN,
    };
  }
}
