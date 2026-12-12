import { Injectable } from '@nestjs/common';
import jwt, { JwtPayload } from 'jsonwebtoken';

export interface AuthTokenClaims {
  sub: string;
  role: 'USER' | 'ADMIN';
}

@Injectable()
export class JwtTokenService {
  private readonly secret: string;

  constructor() {
    const secret = process.env.JWT_SECRET;
    if (!secret) {
      throw new Error('JWT_SECRET must be set in the environment');
    }
    this.secret = secret;
  }

  sign(user: { id: string; role: 'USER' | 'ADMIN' }): string {
    return jwt.sign(
      { role: user.role },
      this.secret,
      {
        algorithm: 'HS256',
        subject: user.id,
        expiresIn: '1h',
      },
    );
  }

  verify(token: string): AuthTokenClaims {
    const payload = jwt.verify(token, this.secret, {
      algorithms: ['HS256'],
    }) as JwtPayload;

    if (
      typeof payload.sub !== 'string' ||
      (payload.role !== 'USER' && payload.role !== 'ADMIN')
    ) {
      throw new Error('Invalid JWT claims');
    }

    return { sub: payload.sub, role: payload.role };
  }
}