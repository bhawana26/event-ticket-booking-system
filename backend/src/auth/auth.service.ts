import {
  ConflictException,
  Inject,
  Injectable,
  Logger,
  Optional,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtTokenService } from './jwt-token.service';

export const USER_REPOSITORY = Symbol('USER_REPOSITORY');
export const PASSWORD_HASHER = Symbol('PASSWORD_HASHER');

export interface RegisterInput {
  email: string;
  password: string;
}

export interface LoginInput {
  email: string;
  password: string;
}

export interface LoginResult {
  accessToken: string;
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
  findByEmail(email: string): Promise<StoredUser | null>;
}

export interface PasswordHasher {
  hash(password: string): Promise<string>;
  compare(password: string, passwordHash: string): Promise<boolean>;
}

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    @Inject(USER_REPOSITORY) private readonly users: UserRepository,
    @Inject(PASSWORD_HASHER) private readonly passwordHasher: PasswordHasher,
    @Optional() private readonly jwtTokens?: JwtTokenService,
  ) {}

  async register(input: RegisterInput): Promise<StoredUser> {
    const email = input.email.trim().toLowerCase();

    try {
      const passwordHash = await this.passwordHasher.hash(input.password);
      return await this.users.create({ email, passwordHash, role: 'USER' });
    } catch (error) {
      const code = getErrorCode(error);

      if (code === 'P2002') {
        throw new ConflictException('Email is already registered');
      }

      this.logger.error(
        `Unexpected user registration failure${code ? ` (${code})` : ''}`,
      );
      throw error;
    }
  }

  async login(input: LoginInput): Promise<LoginResult> {
    const user = await this.users.findByEmail(input.email.trim().toLowerCase());
    const passwordMatches = user
      ? await this.passwordHasher.compare(input.password, user.passwordHash)
      : false;

    if (!user || !passwordMatches) {
      throw new UnauthorizedException('Invalid email or password');
    }

    if (!this.jwtTokens) {
      throw new Error('JWT token service is not configured');
    }

    return {
      accessToken: this.jwtTokens.sign({ id: user.id, role: user.role }),
    };
  }
}

function getErrorCode(error: unknown): string | undefined {
  if (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    typeof error.code === 'string'
  ) {
    return error.code;
  }

  return undefined;
}