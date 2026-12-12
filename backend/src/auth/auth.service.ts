import { Inject, Injectable } from '@nestjs/common';

export const USER_REPOSITORY = Symbol('USER_REPOSITORY');
export const PASSWORD_HASHER = Symbol('PASSWORD_HASHER');

export interface RegisterInput {
  email: string;
  password: string;
  role?: string;
}

export interface CreateUserInput {
  email: string;
  passwordHash: string;
  role: 'USER';
}

export interface StoredUser {
  id: string;
  email: string;
  passwordHash: string;
  role: 'USER' | 'ADMIN';
}

export interface UserRepository {
  create(input: CreateUserInput): Promise<StoredUser>;
}

export interface PasswordHasher {
  hash(password: string): Promise<string>;
}

@Injectable()
export class AuthService {
  constructor(
    @Inject(USER_REPOSITORY) private readonly users: UserRepository,
    @Inject(PASSWORD_HASHER) private readonly passwordHasher: PasswordHasher,
  ) {}

  async register(input: RegisterInput): Promise<StoredUser> {
    void input;
    void this.users;
    void this.passwordHasher;
    return undefined as unknown as StoredUser;
  }
}