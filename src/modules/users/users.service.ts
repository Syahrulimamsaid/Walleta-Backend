import bcrypt from "bcrypt";
import { PrismaClient } from "../../../generated/prisma/client";
import { BadRequestException, NotFoundException } from "../../common/exceptions/app.exception";
import { ChangePasswordInput, UpdateProfileInput, UserProfileDto } from "./users.interface";
import { UsersRepository } from "./users.repository";

export class UsersService {
  constructor(
    private readonly usersRepository: UsersRepository,
    private readonly prisma: PrismaClient,
  ) {}

  async getProfile(userId: string): Promise<UserProfileDto> {
    const user = await this.usersRepository.findById(userId);
    if (!user) {
      throw new NotFoundException("User not found");
    }
    return user;
  }

  async updateProfile(userId: string, input: UpdateProfileInput): Promise<UserProfileDto> {
    const existing = await this.usersRepository.findById(userId);
    if (!existing) {
      throw new NotFoundException("User not found");
    }
    return this.usersRepository.updateProfile(userId, input);
  }

  async changePassword(userId: string, input: ChangePasswordInput): Promise<void> {
    const user = await this.usersRepository.findByIdWithPassword(userId);
    if (!user) {
      throw new NotFoundException("User not found");
    }

    const isMatch = await bcrypt.compare(input.currentPassword, user.password);
    if (!isMatch) {
      throw new BadRequestException("Current password is incorrect");
    }

    const hashedPassword = await bcrypt.hash(input.newPassword, 12);

    await this.prisma.$transaction(async (tx) => {
      await this.usersRepository.updatePassword(userId, hashedPassword, tx);
      await tx.refreshToken.updateMany({
        where: { userId, isRevoked: false },
        data: { isRevoked: true },
      });
    });
  }
}
