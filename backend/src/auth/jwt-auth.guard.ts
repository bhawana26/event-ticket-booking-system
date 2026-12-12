import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtTokenService } from './jwt-token.service';

interface AuthenticatedRequest {
  headers: Record<string, string | string[] | undefined>;
  user?: { sub: string; role: 'USER' | 'ADMIN' };
}

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(private readonly jwtTokens: JwtTokenService) {}

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const authorization = request.headers.authorization;
    if (typeof authorization !== 'string' || !authorization.startsWith('Bearer ')) {
      throw new UnauthorizedException();
    }

    try {
      request.user = this.jwtTokens.verify(authorization.slice(7));
      return true;
    } catch {
      throw new UnauthorizedException();
    }
  }
}