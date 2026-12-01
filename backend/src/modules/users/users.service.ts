import { ConflictException, Injectable } from '@nestjs/common';
import { paginate } from '../../common/dto/paginated-response.js';
import { hashPassword } from '../../common/utils/password.util.js';
import type { Prisma } from '../../generated/prisma/client.js';
import { UserStatus } from '../../generated/prisma/enums.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { toPublicUser } from '../auth/auth.service.js';
import type {
  CreateUserDto,
  ListUsersQueryDto,
  UpdateUserStatusDto,
} from './dto/users.dto.js';

const publicSelect = {
  id: true,
  email: true,
  fullName: true,
  role: true,
  status: true,
  mustChangePassword: true,
  createdAt: true,
  updatedAt: true,
} satisfies Prisma.UserSelect;

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  async list(query: ListUsersQueryDto) {
    const where: Prisma.UserWhereInput = {
      role: query.role,
      status: query.status,
      ...(query.q && {
        OR: [
          { email: { contains: query.q, mode: 'insensitive' } },
          { fullName: { contains: query.q, mode: 'insensitive' } },
        ],
      }),
    };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.user.findMany({
        where,
        select: publicSelect,
        orderBy: { createdAt: 'desc' },
        skip: query.skip,
        take: query.limit,
      }),
      this.prisma.user.count({ where }),
    ]);
    return paginate(items, total, query.page, query.limit);
  }

  async create(dto: CreateUserDto) {
    const email = dto.email.toLowerCase();
    if (await this.prisma.user.findUnique({ where: { email } })) {
      throw new ConflictException('Email đã được sử dụng');
    }
    const user = await this.prisma.user.create({
      data: {
        email,
        fullName: dto.fullName,
        role: dto.role,
        status: UserStatus.ACTIVE,
        mustChangePassword: true,
        passwordHash: await hashPassword(dto.temporaryPassword),
      },
    });
    return toPublicUser(user);
  }

  updateStatus(id: string, dto: UpdateUserStatusDto) {
    return this.prisma.user.update({
      where: { id },
      data: { status: dto.status },
      select: publicSelect,
    });
  }
}
