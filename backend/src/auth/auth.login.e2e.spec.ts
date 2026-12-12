import { Controller, Get, UseGuards } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { AddressInfo } from 'node:net';
import { createHmac } from 'node:crypto';
import { AppModule } from '../app.module';
import { configureApp } from '../configure-app';
import { InMemoryUserRepository } from './in-memory-user.repository';
import { USER_REPOSITORY } from './auth.service';
import { PrismaService } from '../prisma/prisma.service';
import { JwtAuthGuard } from './jwt-auth.guard';

@Controller('test')
class ProtectedTestController {
  @Get('protected')
  @UseGuards(JwtAuthGuard)
  getProtected(): { ok: true } {
    return { ok: true };
  }
}

describe('POST /api/auth/login', () => {
  let app: Awaited<ReturnType<TestingModule['createNestApplication']>>;
  let registerEndpoint: string;
  let loginEndpoint: string;
  let protectedEndpoint: string;

  beforeAll(async () => {
    const testingModule: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
      controllers: [ProtectedTestController],
      providers: [JwtAuthGuard],
    })
      .overrideProvider(USER_REPOSITORY)
      .useClass(InMemoryUserRepository)
      .overrideProvider(PrismaService)
      .useValue({})
      .compile();

    app = testingModule.createNestApplication();
    configureApp(app);
    await app.listen(0);

    const address = app.getHttpServer().address() as AddressInfo;
    const baseUrl = `http://127.0.0.1:${address.port}`;
    registerEndpoint = `${baseUrl}/api/auth/register`;
    loginEndpoint = `${baseUrl}/api/auth/login`;
    protectedEndpoint = `${baseUrl}/api/test/protected`;
  });

  afterAll(async () => {
    await app.close();
  });

  async function post(url: string, input: unknown): Promise<Response> {
    return fetch(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(input),
    });
  }

  async function responseBody(response: Response): Promise<Record<string, unknown>> {
    const text = await response.text();
    return text ? (JSON.parse(text) as Record<string, unknown>) : {};
  }

  async function createAccount(email: string, password: string) {
    const response = await post(registerEndpoint, { email, password });
    const body = await responseBody(response);
    expect(response.status).toBe(201);
    return body;
  }

  async function login(email: string, password: string): Promise<Response> {
    return post(loginEndpoint, { email, password });
  }

  function jwtSecret(): string {
    const secret = process.env.JWT_SECRET;
    if (!secret) {
      throw new Error('JWT_SECRET must be provided through the environment');
    }
    return secret;
  }

  function signToken(payload: Record<string, unknown>): string {
    const encodedHeader = Buffer.from(
      JSON.stringify({ alg: 'HS256', typ: 'JWT' }),
    ).toString('base64url');
    const encodedPayload = Buffer.from(JSON.stringify(payload)).toString(
      'base64url',
    );
    const signingInput = `${encodedHeader}.${encodedPayload}`;
    const signature = createHmac('sha256', jwtSecret())
      .update(signingInput)
      .digest('base64url');
    return `${signingInput}.${signature}`;
  }

  async function protectedRequest(token?: string): Promise<Response> {
    return fetch(protectedEndpoint, {
      headers: token ? { authorization: `Bearer ${token}` } : {},
    });
  }

  it('returns a JWT containing the registered user id and role', async () => {
    const email = 'login-valid@example.com';
    const user = await createAccount(email, 'correct-horse-battery');
    const response = await login(email, 'correct-horse-battery');
    const body = await responseBody(response);

    expect(response.status).toBe(200);
    expect(typeof body.accessToken).toBe('string');
    const tokenParts = (body.accessToken as string).split('.');
    expect(tokenParts).toHaveLength(3);
    const encodedPayload = tokenParts[1];
    if (!encodedPayload) {
      throw new Error('JWT payload is missing');
    }
    const payload = JSON.parse(
      Buffer.from(encodedPayload, 'base64url').toString('utf8'),
    ) as Record<string, unknown>;
    expect(payload.sub).toBe(user.id);
    expect(payload.role).toBe('USER');
  });

  it('matches email addresses without regard to letter case', async () => {
    const email = 'CaseSensitive@example.com';
    await createAccount(email, 'correct-horse-battery');
    const response = await login('CASESENSITIVE@EXAMPLE.COM', 'correct-horse-battery');
    const body = await responseBody(response);

    expect(response.status).toBe(200);
    expect(typeof body.accessToken).toBe('string');
  });

  it('returns the same 401 message for a wrong password and unknown email', async () => {
    await createAccount('login-known@example.com', 'correct-horse-battery');
    const wrongPassword = await login('login-known@example.com', 'wrong-password');
    const unknownEmail = await login('login-unknown@example.com', 'wrong-password');
    const wrongPasswordBody = await responseBody(wrongPassword);
    const unknownEmailBody = await responseBody(unknownEmail);

    expect(wrongPassword.status).toBe(401);
    expect(unknownEmail.status).toBe(401);
    expect(wrongPasswordBody.message).toBe('Invalid email or password');
    expect(unknownEmailBody.message).toBe(wrongPasswordBody.message);
  });

  it('rejects invalid email and passwords shorter than eight characters', async () => {
    const invalidEmail = await post(loginEndpoint, {
      email: 'not-an-email',
      password: 'correct-horse-battery',
    });
    const shortPassword = await post(loginEndpoint, {
      email: 'login-valid@example.com',
      password: 'short7',
    });

    expect(invalidEmail.status).toBe(400);
    expect(shortPassword.status).toBe(400);
  });

  it('rejects missing, tampered, and expired JWTs on the protected test route', async () => {
    const validToken = signToken({ sub: 'user-id', role: 'USER' });
    const [header, payload, signature] = validToken.split('.');
    if (!header || !payload || !signature) {
      throw new Error('JWT fixture is malformed');
    }
    const tamperedSignature = `${signature.slice(0, -1)}${signature.endsWith('a') ? 'b' : 'a'}`;
    const tamperedToken = `${header}.${payload}.${tamperedSignature}`;
    const expiredToken = signToken({
      sub: 'user-id',
      role: 'USER',
      exp: Math.floor(Date.now() / 1000) - 60,
    });

    const missing = await protectedRequest();
    const tampered = await protectedRequest(tamperedToken);
    const expired = await protectedRequest(expiredToken);

    expect(missing.status).toBe(401);
    expect(tampered.status).toBe(401);
    expect(expired.status).toBe(401);
  });
});