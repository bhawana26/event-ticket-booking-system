import { Injectable } from '@nestjs/common';
import { CreateUserInput, StoredUser, UserRepository } from './auth.service';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class PrismaUserRepository implements UserRepository {
  constructor(private readonly prisma: PrismaService) {}

  create(input: CreateUserInput): Promise<StoredUser> {
    return this.prisma.user.create({ data: input });
  }

  findByEmail(email: string): Promise<StoredUser | null> {
    return this.prisma.user.findFirst({
      where: { email: { equals: email, mode: 'insensitive' } },
    });
  }
}