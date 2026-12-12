import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { AddressInfo } from 'node:net';
import { createHmac } from 'node:crypto';
import { AppModule } from '../app.module';
import { configureApp } from '../configure-app';
import { PrismaService } from '../prisma/prisma.service';
import { USER_REPOSITORY } from '../auth/auth.service';
import { InMemoryUserRepository } from '../auth/in-memory-user.repository';
import { BOOKINGS_REPOSITORY } from './bookings.repository';
import { InMemoryBookingsRepository } from './in-memory-bookings.repository';
import { EVENT_REPOSITORY, EventView } from '../events/events.repository';
import { InMemoryEventsRepository } from '../events/in-memory-events.repository';

describe('Bookings API', () => {
  let app: INestApplication;
  let endpoint: string;
  let eventsRepository: InMemoryEventsRepository;
  let bookingsRepository: InMemoryBookingsRepository;

  const firstUserId = '00000000-0000-4000-8000-000000000001';
  const secondUserId = '00000000-0000-4000-8000-000000000002';
  const firstEventId = '00000000-0000-4000-8000-000000000101';
  const secondEventId = '00000000-0000-4000-8000-000000000102';
  const bookingId = '00000000-0000-4000-8000-000000000201';

  beforeAll(async () => {
    const testingModule: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(USER_REPOSITORY)
      .useClass(InMemoryUserRepository)
      .overrideProvider(EVENT_REPOSITORY)
      .useClass(InMemoryEventsRepository)
      .overrideProvider(BOOKINGS_REPOSITORY)
      .useClass(InMemoryBookingsRepository)
      .overrideProvider(PrismaService)
      .useValue({})
      .compile();

    app = testingModule.createNestApplication();
    configureApp(app);
    await app.listen(0);

    const address = app.getHttpServer().address() as AddressInfo;
    endpoint = `http://127.0.0.1:${address.port}/api`;
    eventsRepository = app.get(EVENT_REPOSITORY) as InMemoryEventsRepository;
    bookingsRepository = app.get(
      BOOKINGS_REPOSITORY,
    ) as InMemoryBookingsRepository;
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(() => {
    eventsRepository.reset();
    bookingsRepository.reset();
  });

  function jwtSecret(): string {
    const secret = process.env.JWT_SECRET;
    if (!secret) {
      throw new Error('JWT_SECRET must be provided through the environment');
    }
    return secret;
  }

  function token(role: 'ADMIN' | 'USER', userId = firstUserId): string {
    const header = Buffer.from(
      JSON.stringify({ alg: 'HS256', typ: 'JWT' }),
    ).toString('base64url');
    const payload = Buffer.from(
      JSON.stringify({
        sub: userId,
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

  function testEvent(
    id: string,
    overrides: Partial<EventView> = {},
  ): EventView {
    return {
      id,
      code: `EVT-${id.slice(-3)}`,
      name: 'Jazz Evening',
      venue: 'Grand Hall',
      category: 'Music',
      ticketPrice: 75,
      availableSeats: 5,
      startsAt: '2099-05-10T18:00:00.000Z',
      ...overrides,
    };
  }

  async function request(
    path: string,
    options: {
      method?: string;
      role?: 'ADMIN' | 'USER';
      userId?: string;
      body?: unknown;
      auth?: boolean;
    } = {},
  ): Promise<Response> {
    const headers: Record<string, string> = {};
    if (options.auth !== false) {
      headers.authorization = `Bearer ${token(
        options.role ?? 'USER',
        options.userId,
      )}`;
    }
    if (options.body !== undefined) {
      headers['content-type'] = 'application/json';
    }

    return fetch(`${endpoint}${path}`, {
      method: options.method ?? 'GET',
      headers,
      body:
        options.body === undefined ? undefined : JSON.stringify(options.body),
    });
  }

  async function responseBody(response: Response): Promise<unknown> {
    const text = await response.text();
    return text ? JSON.parse(text) : null;
  }

  async function availableSeats(eventId: string): Promise<number> {
    const event = await eventsRepository.findById(eventId);
    if (!event) {
      throw new Error(`Test event ${eventId} was not found`);
    }
    return event.availableSeats;
  }

  async function book(
    eventId: string,
    tickets: number,
    userId = firstUserId,
  ): Promise<Response> {
    return request(`/events/${eventId}/book`, {
      method: 'POST',
      userId,
      body: { tickets },
    });
  }

  function succeeded(response: Response): boolean {
    return response.status >= 200 && response.status < 300;
  }

  it('requires a valid JWT for each booking route', async () => {
    eventsRepository.seed(testEvent(firstEventId));
    const responses = await Promise.all([
      request(`/events/${firstEventId}/book`, {
        method: 'POST',
        body: { tickets: 1 },
        auth: false,
      }),
      request('/bookings/me', { auth: false }),
      request(`/bookings/${bookingId}/cancel`, {
        method: 'POST',
        auth: false,
      }),
      request(`/events/${firstEventId}/add-seats`, {
        method: 'POST',
        body: { seats: 1 },
        auth: false,
      }),
    ]);

    expect(responses.map((response) => response.status)).toEqual([
      401, 401, 401, 401,
    ]);
  });

  it('rejects invalid ticket counts without changing available seats', async () => {
    eventsRepository.seed(testEvent(firstEventId, { availableSeats: 3 }));
    const responses = await Promise.all(
      [0, -1, 1.5, 4].map((tickets) => book(firstEventId, tickets)),
    );

    expect(responses.some((response) => response.status === 404)).toBe(false);
    expect(responses.every((response) => !succeeded(response))).toBe(true);
    expect(await availableSeats(firstEventId)).toBe(3);
  });

  it('does not allow booking a past event', async () => {
    eventsRepository.seed(
      testEvent(firstEventId, { startsAt: '2000-05-10T18:00:00.000Z' }),
    );

    const response = await book(firstEventId, 1);

    expect(response.status).not.toBe(404);
    expect(succeeded(response)).toBe(false);
    expect(await availableSeats(firstEventId)).toBe(5);
  });

  it('stores the booking-time total price and CONFIRMED status', async () => {
    eventsRepository.seed(testEvent(firstEventId, { ticketPrice: 19.99 }));
    const created = await book(firstEventId, 3);
    const booking = (await responseBody(created)) as {
      id: string;
      totalPrice: number | string;
      status: string;
    };

    expect(created.status).toBe(201);
    expect(Number(booking.totalPrice)).toBe(59.97);
    expect(booking.status).toBe('CONFIRMED');

    const updatedEvent = await request(`/events/${firstEventId}`, {
      method: 'PUT',
      role: 'ADMIN',
      body: {
        ...testEvent(firstEventId),
        ticketPrice: 100,
      },
    });
    expect(updatedEvent.status).toBe(200);
    const response = await request('/bookings/me');
    const bookings = (await responseBody(response)) as Array<{
      id: string;
      totalPrice: number | string;
      status: string;
    }>;
    const storedBooking = bookings.find(({ id }) => id === booking.id);

    expect(response.status).toBe(200);
    expect(storedBooking).toEqual(
      expect.objectContaining({
        totalPrice: expect.anything(),
        status: 'CONFIRMED',
      }),
    );
    expect(Number(storedBooking?.totalPrice)).toBe(59.97);
  });

  it('includes event details in created and current-user booking responses', async () => {
    eventsRepository.seed(
      testEvent(firstEventId, {
        name: 'Jazz Evening',
        venue: 'Grand Hall',
        category: 'Music',
        startsAt: '2099-05-10T18:00:00.000Z',
      }),
    );

    const created = await book(firstEventId, 2);
    const booking = (await responseBody(created)) as {
      id: string;
      event?: {
        name: string;
        venue: string;
        category: string;
        startsAt: string;
      };
    };
    const expectedEvent = {
      name: 'Jazz Evening',
      venue: 'Grand Hall',
      category: 'Music',
      startsAt: '2099-05-10T18:00:00.000Z',
    };

    expect(created.status).toBe(201);
    expect(booking.event).toEqual(expectedEvent);

    const response = await request('/bookings/me');
    const bookings = (await responseBody(response)) as Array<{
      id: string;
      event?: typeof expectedEvent;
    }>;

    expect(response.status).toBe(200);
    expect(bookings.find(({ id }) => id === booking.id)?.event).toEqual(
      expectedEvent,
    );
  });

  it('allows only one of two simultaneous bookings for the last seat', async () => {
    eventsRepository.seed(testEvent(firstEventId, { availableSeats: 1 }));

    const responses = await Promise.all([
      book(firstEventId, 1, firstUserId),
      book(firstEventId, 1, secondUserId),
    ]);

    expect(responses.filter(succeeded)).toHaveLength(1);
    expect(await availableSeats(firstEventId)).toBe(0);
  });

  it("returns only the authenticated user's bookings from GET /api/bookings/me", async () => {
    eventsRepository.seed(testEvent(firstEventId));
    eventsRepository.seed(testEvent(secondEventId));
    const firstBookingResponse = await book(firstEventId, 1, firstUserId);
    const secondBookingResponse = await book(secondEventId, 1, secondUserId);
    expect(firstBookingResponse.status).toBe(201);
    expect(secondBookingResponse.status).toBe(201);
    const firstBooking = (await responseBody(firstBookingResponse)) as {
      id: string;
    };
    const secondBooking = (await responseBody(secondBookingResponse)) as {
      id: string;
    };

    const response = await request('/bookings/me', {
      userId: firstUserId,
    });
    const bookings = (await responseBody(response)) as Array<{ id: string }>;

    expect(response.status).toBe(200);
    expect(Array.isArray(bookings)).toBe(true);
    expect(bookings.map(({ id }) => id)).toEqual([firstBooking.id]);
    expect(bookings.map(({ id }) => id)).not.toContain(secondBooking.id);
  });

  it('allows only the booking owner to cancel', async () => {
    eventsRepository.seed(testEvent(firstEventId));
    const created = await book(firstEventId, 1, firstUserId);
    expect(created.status).toBe(201);
    const booking = (await responseBody(created)) as { id: string };

    const otherUserCancellation = await request(
      `/bookings/${booking.id}/cancel`,
      { method: 'POST', userId: secondUserId },
    );

    expect(succeeded(otherUserCancellation)).toBe(false);
    expect(await availableSeats(firstEventId)).toBe(4);

    const ownerCancellation = await request(`/bookings/${booking.id}/cancel`, {
      method: 'POST',
      userId: firstUserId,
    });
    expect(succeeded(ownerCancellation)).toBe(true);
    expect(await availableSeats(firstEventId)).toBe(5);
  });

  it('does not allow cancelling a booking after the event starts', async () => {
    eventsRepository.seed(testEvent(firstEventId));
    const created = await book(firstEventId, 1);
    expect(created.status).toBe(201);
    const booking = (await responseBody(created)) as { id: string };
    const updatedEvent = await request(`/events/${firstEventId}`, {
      method: 'PUT',
      role: 'ADMIN',
      body: {
        ...testEvent(firstEventId),
        availableSeats: 4,
        startsAt: '2000-05-10T18:00:00.000Z',
      },
    });
    expect(updatedEvent.status).toBe(200);

    const cancellation = await request(`/bookings/${booking.id}/cancel`, {
      method: 'POST',
    });

    expect(succeeded(cancellation)).toBe(false);
    expect(await availableSeats(firstEventId)).toBe(4);
  });

  it('restores seats once when cancellation requests arrive simultaneously', async () => {
    eventsRepository.seed(testEvent(firstEventId));
    const created = await book(firstEventId, 1);
    expect(created.status).toBe(201);
    const booking = (await responseBody(created)) as { id: string };
    const cancel = () =>
      request(`/bookings/${booking.id}/cancel`, { method: 'POST' });

    const cancellations = await Promise.all([cancel(), cancel()]);

    expect(cancellations.filter(succeeded)).toHaveLength(1);
    expect(await availableSeats(firstEventId)).toBe(5);
    expect(succeeded(await cancel())).toBe(false);
    expect(await availableSeats(firstEventId)).toBe(5);
  });

  it('allows only ADMIN to add a positive whole number of seats', async () => {
    eventsRepository.seed(testEvent(firstEventId));
    const userResponse = await request(`/events/${firstEventId}/add-seats`, {
      method: 'POST',
      role: 'USER',
      body: { seats: 2 },
    });
    const invalidResponses = await Promise.all(
      [0, -1, 1.5].map((seats) =>
        request(`/events/${firstEventId}/add-seats`, {
          method: 'POST',
          role: 'ADMIN',
          body: { seats },
        }),
      ),
    );

    expect(userResponse.status).toBe(403);
    expect(invalidResponses.some((response) => response.status === 404)).toBe(
      false,
    );
    expect(invalidResponses.every((response) => !succeeded(response))).toBe(
      true,
    );
    expect(await availableSeats(firstEventId)).toBe(5);

    const addedSeats = await request(`/events/${firstEventId}/add-seats`, {
      method: 'POST',
      role: 'ADMIN',
      body: { seats: 2 },
    });

    expect(succeeded(addedSeats)).toBe(true);
    expect(await availableSeats(firstEventId)).toBe(7);
  });
});
