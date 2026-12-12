import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { AddressInfo } from 'node:net';
import { createHmac, randomUUID } from 'node:crypto';
import { AppModule } from '../app.module';
import { configureApp } from '../configure-app';
import { PrismaService } from '../prisma/prisma.service';

describe('Bookings API with PostgreSQL', () => {
  let app: INestApplication | undefined;
  let endpoint: string;
  let prisma: PrismaService;
  let userIds: [string, string];
  let eventId: string;

  beforeAll(async () => {
    const databaseUrl = process.env.BOOKING_TEST_DATABASE_URL;
    if (!databaseUrl) {
      throw new Error(
        'BOOKING_TEST_DATABASE_URL must point to a dedicated PostgreSQL test database',
      );
    }
    if (!new URL(databaseUrl).pathname.slice(1).endsWith('_test')) {
      throw new Error('The PostgreSQL test database name must end with _test');
    }
    process.env.DATABASE_URL = databaseUrl;

    const testingModule: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = testingModule.createNestApplication();
    configureApp(app);
    await app.listen(0);

    const address = app.getHttpServer().address() as AddressInfo;
    endpoint = `http://127.0.0.1:${address.port}/api`;
    prisma = app.get(PrismaService);
  });

  afterAll(async () => {
    if (app) {
      await cleanFixtures();
      await app.close();
    }
  });

  beforeEach(async () => {
    await cleanFixtures();
    userIds = [randomUUID(), randomUUID()];
    eventId = randomUUID();
    await prisma.user.createMany({
      data: userIds.map((id) => ({
        id,
        email: `booking-concurrency-${id}@example.test`,
        passwordHash: 'unused-test-hash',
        role: 'USER',
      })),
    });
    await prisma.event.create({
      data: {
        id: eventId,
        code: `BOOK-${eventId.slice(0, 8)}`,
        name: 'Concurrency Test Event',
        venue: 'Test Hall',
        category: 'Test',
        ticketPrice: 75.25,
        availableSeats: 1,
        startsAt: new Date(Date.now() + 60 * 60 * 1000),
      },
    });
  });

  async function cleanFixtures(): Promise<void> {
    if (!prisma || !userIds || !eventId) {
      return;
    }
    await prisma.booking.deleteMany({
      where: {
        OR: [{ eventId }, { userId: { in: userIds } }],
      },
    });
    await prisma.event.deleteMany({ where: { id: eventId } });
    await prisma.user.deleteMany({ where: { id: { in: userIds } } });
  }

  function jwtSecret(): string {
    const secret = process.env.JWT_SECRET;
    if (!secret) {
      throw new Error('JWT_SECRET must be provided through the environment');
    }
    return secret;
  }

  function token(userId: string): string {
    const header = Buffer.from(
      JSON.stringify({ alg: 'HS256', typ: 'JWT' }),
    ).toString('base64url');
    const payload = Buffer.from(
      JSON.stringify({
        sub: userId,
        role: 'USER',
        exp: Math.floor(Date.now() / 1000) + 300,
      }),
    ).toString('base64url');
    const signingInput = `${header}.${payload}`;
    const signature = createHmac('sha256', jwtSecret())
      .update(signingInput)
      .digest('base64url');
    return `${signingInput}.${signature}`;
  }

  async function request(
    path: string,
    userId: string,
    options: { method?: string; body?: unknown } = {},
  ): Promise<Response> {
    const headers: Record<string, string> = {
      authorization: `Bearer ${token(userId)}`,
    };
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

  it('does not oversell the last seat under concurrent PostgreSQL transactions', async () => {
    const responses = await Promise.all(
      userIds.map((userId) =>
        request(`/events/${eventId}/book`, userId, {
          method: 'POST',
          body: { tickets: 1 },
        }),
      ),
    );

    const successfulResponses = responses.filter(isSuccessful);
    expect(successfulResponses).toHaveLength(1);
    const successfulBooking = successfulResponses[0];
    if (!successfulBooking) {
      throw new Error('Expected one successful booking response');
    }
    const createdBooking = (await successfulBooking.json()) as {
      id: string;
      event: {
        name: string;
        venue: string;
        category: string;
        startsAt: string;
      };
    };
    const persistedEvent = await prisma.event.findUniqueOrThrow({
      where: { id: eventId },
    });
    expect(createdBooking.event).toEqual({
      name: persistedEvent.name,
      venue: persistedEvent.venue,
      category: persistedEvent.category,
      startsAt: persistedEvent.startsAt.toISOString(),
    });

    const myBookings = await request('/bookings/me', userIds[0]);
    const bookings = (await myBookings.json()) as Array<{
      id: string;
      event: typeof createdBooking.event;
    }>;
    expect(myBookings.status).toBe(200);
    const myBooking = bookings[0];
    if (!myBooking) {
      throw new Error('Expected the current user booking in the response');
    }
    expect(myBooking).toEqual(
      expect.objectContaining({
        id: createdBooking.id,
        event: createdBooking.event,
      }),
    );
    expect(await prisma.booking.count({ where: { eventId } })).toBe(1);
    expect(
      (await prisma.event.findUniqueOrThrow({ where: { id: eventId } }))
        .availableSeats,
    ).toBe(0);
  });

  it('cancels once and restores seats once under concurrent PostgreSQL transactions', async () => {
    const created = await request(`/events/${eventId}/book`, userIds[0], {
      method: 'POST',
      body: { tickets: 1 },
    });
    expect(created.status).toBe(201);
    const booking = (await created.json()) as {
      id: string;
      event: { name: string; venue: string; category: string; startsAt: string };
    };
    expect(booking.event).toEqual(
      expect.objectContaining({
        name: 'Concurrency Test Event',
        venue: 'Test Hall',
        category: 'Test',
        startsAt: expect.any(String),
      }),
    );

    const cancellations = await Promise.all([
      request(`/bookings/${booking.id}/cancel`, userIds[0], {
        method: 'POST',
      }),
      request(`/bookings/${booking.id}/cancel`, userIds[0], {
        method: 'POST',
      }),
    ]);

    expect(cancellations.filter(isSuccessful)).toHaveLength(1);
    const successfulCancellation = cancellations.find(isSuccessful);
    if (!successfulCancellation) {
      throw new Error('Expected one successful cancellation response');
    }
    const cancelledBooking = (await successfulCancellation.json()) as {
      event: typeof booking.event;
    };
    expect(cancelledBooking.event).toEqual(booking.event);
    expect(
      (await prisma.event.findUniqueOrThrow({ where: { id: eventId } }))
        .availableSeats,
    ).toBe(1);
    expect(
      (await prisma.booking.findUniqueOrThrow({ where: { id: booking.id } }))
        .status,
    ).toBe('CANCELLED');
  });
});

function isSuccessful(response: Response): boolean {
  return response.status >= 200 && response.status < 300;
}
