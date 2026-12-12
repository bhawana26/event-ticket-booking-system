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
    void email;
    return undefined as unknown as Promise<StoredUser | null>;
  }
}