import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { AddressInfo } from 'node:net';
import { AppModule } from '../app.module';
import { configureApp } from '../configure-app';
import { AuthService, USER_REPOSITORY } from './auth.service';
import { PrismaService } from '../prisma/prisma.service';
import { InMemoryUserRepository } from './in-memory-user.repository';

describe('POST /api/auth/register', () => {
  let app: INestApplication;
  let endpoint: string;

  beforeAll(async () => {
    const testingModule: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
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
    endpoint = `http://127.0.0.1:${address.port}/api/auth/register`;
  });

  afterAll(async () => {
    await app.close();
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  async function register(input: unknown): Promise<Response> {
    return fetch(endpoint, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(input),
    });
  }

  async function responseBody(response: Response): Promise<Record<string, unknown>> {
    const text = await response.text();
    return text ? (JSON.parse(text) as Record<string, unknown>) : {};
  }

  it('does not expose passwordHash in the registration response', async () => {
    const email = 'reader@example.com';
    jest.spyOn(app.get(AuthService), 'register').mockResolvedValue({
      id: 'user-id',
      email,
      passwordHash: 'stored-hash',
      role: 'USER',
    });
    const response = await register({ email, password: 'correct-horse-battery' });
    const body = await responseBody(response);

    expect(response.status).toBe(201);
    expect(body).not.toHaveProperty('passwordHash');
    expect(body).toHaveProperty('email', email);
  });

  it('returns 409 for a duplicate email regardless of letter case', async () => {
    await register({ email: 'reader@example.com', password: 'correct-horse-battery' });
    const response = await register({
      email: 'Reader@Example.com',
      password: 'another-password',
    });

    expect(response.status).toBe(409);
  });

  it('rejects invalid email addresses and passwords shorter than eight characters', async () => {
    const invalidEmail = await register({
      email: 'not-an-email',
      password: 'correct-horse-battery',
    });
    const shortPassword = await register({
      email: 'reader@example.com',
      password: 'short7',
    });

    expect(invalidEmail.status).toBe(400);
    expect(shortPassword.status).toBe(400);
  });

  it('always assigns USER even when the client requests ADMIN', async () => {
    const response = await register({
      email: 'reader@example.com',
      password: 'correct-horse-battery',
      role: 'ADMIN',
    });
    const body = await responseBody(response);

    expect(body).toHaveProperty('role', 'USER');
  });
});