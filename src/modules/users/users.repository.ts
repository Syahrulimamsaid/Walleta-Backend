import { PrismaClient } from "../../../generated/prisma/client";
import { DbClient } from "../../database/prisma";
import { UserProfileDto } from "./users.interface";

const USER_PROFILE_SELECT = {
  id: true,
  name: true,
  email: true,
  role: true,
  plan: true,
  defaultCurrency: true,
  isActive: true,
  createdAt: true,
  updatedAt: true,
} as const;

export class UsersRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async findById(userId: string, db: DbClient = this.prisma): Promise<UserProfileDto | null> {
    return db.user.findUnique({
      where: { id: userId },
      select: USER_PROFILE_SELECT,
    });
  }

  async findByIdWithPassword(userId: string, db: DbClient = this.prisma) {
    return db.user.findUnique({
      where: { id: userId },
      select: {
        ...USER_PROFILE_SELECT,
        password: true,
      },
    });
  }

  async findByEmail(email: string, db: DbClient = this.prisma) {
    return db.user.findUnique({
      where: { email: email.toLowerCase() },
      select: {
        ...USER_PROFILE_SELECT,
        password: true,
      },
    });
  }

  async create(
    data: { name: string; email: string; password: string; defaultCurrency?: string },
    db: DbClient = this.prisma,
  ): Promise<UserProfileDto> {
    return db.user.create({
      data: {
        name: data.name,
        email: data.email.toLowerCase(),
        password: data.password,
        defaultCurrency: data.defaultCurrency ?? "IDR",
      },
      select: USER_PROFILE_SELECT,
    });
  }

  async updateProfile(
    userId: string,
    data: { name?: string; defaultCurrency?: string },
    db: DbClient = this.prisma,
  ): Promise<UserProfileDto> {
    return db.user.update({
      where: { id: userId },
      data,
      select: USER_PROFILE_SELECT,
    });
  }

  async updatePassword(
    userId: string,
    hashedPassword: string,
    db: DbClient = this.prisma,
  ): Promise<void> {
    await db.user.update({
      where: { id: userId },
      data: { password: hashedPassword },
    });
  }
}
