import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { AddressInfo } from 'node:net';
import { createHmac } from 'node:crypto';
import { AppModule } from '../app.module';
import { configureApp } from '../configure-app';
import { PrismaService } from '../prisma/prisma.service';
import { USER_REPOSITORY } from '../auth/auth.service';
import { InMemoryUserRepository } from '../auth/in-memory-user.repository';
import { EVENT_REPOSITORY, EventView } from './events.repository';
import { InMemoryEventsRepository } from './in-memory-events.repository';

describe('Events API', () => {
  let app: INestApplication;
  let endpoint: string;

  beforeAll(async () => {
    const testingModule: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(USER_REPOSITORY)
      .useClass(InMemoryUserRepository)
      .overrideProvider(EVENT_REPOSITORY)
      .useClass(InMemoryEventsRepository)
      .overrideProvider(PrismaService)
      .useValue({})
      .compile();

    app = testingModule.createNestApplication();
    configureApp(app);
    await app.listen(0);

    const address = app.getHttpServer().address() as AddressInfo;
    endpoint = `http://127.0.0.1:${address.port}/api/events`;
    eventsRepository = app.get(EVENT_REPOSITORY) as InMemoryEventsRepository;
  });

  let eventsRepository: InMemoryEventsRepository;

  afterAll(async () => {
    await app.close();
  });

  beforeEach(() => {
    eventsRepository.reset();
  });

  function jwtSecret(): string {
    const secret = process.env.JWT_SECRET;
    if (!secret) {
      throw new Error('JWT_SECRET must be provided through the environment');
    }
    return secret;
  }

  function token(role: 'ADMIN' | 'USER'): string {
    const header = Buffer.from(
      JSON.stringify({ alg: 'HS256', typ: 'JWT' }),
    ).toString('base64url');
    const payload = Buffer.from(
      JSON.stringify({
        sub: `events-test-${role.toLowerCase()}`,
        role,
        exp: Math.floor(Date.now() / 1000) + 300,
      }),
    ).toString('base64url');
    const signingInput = `${header}.${payload}`;
    const signature = createHmac('sha256', jwtSecret())
      .update(signingInput)
      .digest('base64url');
    return `${signingInput}.${signature}`;
  }

  const validEvent = {
    code: 'EVT-100',
    name: 'Jazz Evening',
    venue: 'Grand Hall',
    category: 'Music',
    ticketPrice: 75,
    availableSeats: 80,
    startsAt: '2099-05-10T18:00:00.000Z',
  };

  async function request(
    path: string,
    options: { method?: string; role?: 'ADMIN' | 'USER'; body?: unknown; auth?: boolean } = {},
  ): Promise<Response> {
    const headers: Record<string, string> = {};
    if (options.auth !== false) {
      headers.authorization = `Bearer ${token(options.role ?? 'ADMIN')}`;
    }
    if (options.body !== undefined) {
      headers['content-type'] = 'application/json';
    }

    return fetch(`${endpoint}${path}`, {
      method: options.method ?? 'GET',
      headers,
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
    });
  }

  async function responseBody(response: Response): Promise<unknown> {
    const text = await response.text();
    return text ? JSON.parse(text) : null;
  }

  it('requires a valid JWT for every event route', async () => {
    const responses = await Promise.all([
      request('', { auth: false }),
      request('/search', { auth: false }),
      request('/missing-event', { auth: false }),
      request('', { method: 'POST', body: validEvent, auth: false }),
      request('/event-id', { method: 'PUT', body: validEvent, auth: false }),
      request('/event-id', { method: 'DELETE', auth: false }),
    ]);

    expect(responses.map((response) => response.status)).toEqual([
      401, 401, 401, 401, 401, 401,
    ]);
  });

  it('allows only ADMIN to create, update, and delete events', async () => {
    const responses = await Promise.all([
      request('', { method: 'POST', role: 'USER', body: validEvent }),
      request('/event-id', { method: 'PUT', role: 'USER', body: validEvent }),
      request('/event-id', { method: 'DELETE', role: 'USER' }),
    ]);

    expect(responses.map((response) => response.status)).toEqual([
      403, 403, 403,
    ]);
  });

  it('returns 409 when creating a duplicate event code', async () => {
    await request('', { method: 'POST', body: validEvent });
    const duplicateCreate = await request('', {
      method: 'POST',
      body: validEvent,
    });

    expect(duplicateCreate.status).toBe(409);
  });

  it('returns 409 when updating an event to another event code', async () => {
    const firstResponse = await request('', {
      method: 'POST',
      body: validEvent,
    });
    const firstBody = (await responseBody(firstResponse)) as
      | { id?: string }
      | null;
    const secondResponse = await request('', {
      method: 'POST',
      body: { ...validEvent, code: 'EVT-101' },
    });
    const duplicateUpdate = await request(`/${firstBody?.id ?? 'missing-id'}`, {
      method: 'PUT',
      body: { ...validEvent, code: 'EVT-101' },
    });

    expect(firstResponse.status).toBe(201);
    expect(secondResponse.status).toBe(201);
    expect(duplicateUpdate.status).toBe(409);
  });

  it('rejects negative prices, negative seats, and decimal seats', async () => {
    const invalidEvents = [
      { ...validEvent, ticketPrice: -1 },
      { ...validEvent, availableSeats: -1 },
      { ...validEvent, availableSeats: 1.5 },
    ];
    const responses = await Promise.all(
      invalidEvents.map((body) => request('', { method: 'POST', body })),
    );

    expect(responses.map((response) => response.status)).toEqual([
      400, 400, 400,
    ]);
  });

  it('returns only upcoming events from GET /api/events', async () => {
    eventsRepository.seed(testEvent('upcoming-event-id'));
    const response = await request('');
    const events = await responseBody(response);

    expect(response.status).toBe(200);
    expect(Array.isArray(events)).toBe(true);
    expect(events).not.toHaveLength(0);
    expect((events as Array<{ startsAt: string }>).every(
      (event) => new Date(event.startsAt).getTime() > Date.now(),
    )).toBe(true);
  });

  it.each([
    ['name', '?name=Jazz'],
    ['venue', '?venue=Grand%20Hall'],
    ['category', '?category=Music'],
    ['date range', '?startDate=2099-05-01T00%3A00%3A00.000Z&endDate=2099-05-31T23%3A59%3A59.000Z'],
    ['price range', '?minPrice=50&maxPrice=100'],
    [
      'combined filters',
      '?name=Jazz&venue=Grand%20Hall&category=Music&startDate=2099-05-01T00%3A00%3A00.000Z&endDate=2099-05-31T23%3A59%3A59.000Z&minPrice=50&maxPrice=100',
    ],
  ])('search filters by %s', async (_label, query) => {
    eventsRepository.seed(testEvent('search-event-id'));
    const response = await request(`/search${query}`);
    const events = await responseBody(response);

    expect(response.status).toBe(200);
    expect(events).toEqual([
      expect.objectContaining({
        name: 'Jazz Evening',
        venue: 'Grand Hall',
        category: 'Music',
        ticketPrice: 75,
      }),
    ]);
  });

  it('returns 404 when an event does not exist', async () => {
    const response = await request('/00000000-0000-4000-8000-000000000001');

    expect(response.status).toBe(404);
  });

  it('returns 409 when deleting an event that has bookings', async () => {
    eventsRepository.seed(testEvent('00000000-0000-4000-8000-000000000002'), 1);
    const response = await request('/00000000-0000-4000-8000-000000000002', {
      method: 'DELETE',
    });

    expect(response.status).toBe(409);
  });

  function testEvent(id: string): EventView {
    return { id, ...validEvent };
  }
});