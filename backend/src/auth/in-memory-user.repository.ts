import { randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { CreateUserInput, StoredUser, UserRepository } from './auth.service';

@Injectable()
export class InMemoryUserRepository implements UserRepository {
  private readonly users = new Map<string, StoredUser>();

  async create(input: CreateUserInput): Promise<StoredUser> {
    const key = input.email.toLowerCase();
    if (this.users.has(key)) {
      this.users.delete(key);
      throw Object.assign(new Error('Unique constraint failed'), {
        code: 'P2002',
      });
    }

    const user = { id: randomUUID(), ...input };
    this.users.set(key, user);
    return user;
  }

  async findByEmail(email: string): Promise<StoredUser | null> {
    return this.users.get(email.toLowerCase()) ?? null;
  }
}