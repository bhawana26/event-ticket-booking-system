import 'dotenv/config';
import { PrismaService } from '../src/prisma/prisma.service';

const istOffsetMilliseconds = 330 * 60 * 1000;

function daysFromNowAtIst(days: number, hour: number, minute: number): Date {
  const indiaNow = new Date(Date.now() + istOffsetMilliseconds);
  const localTimeAsUtc = Date.UTC(
    indiaNow.getUTCFullYear(),
    indiaNow.getUTCMonth(),
    indiaNow.getUTCDate() + days,
    hour,
    minute,
  );
  return new Date(localTimeAsUtc - istOffsetMilliseconds);
}

const sampleEvents = [
  {
    code: 'DEMO-JAZZ-001',
    name: 'Winter Jazz at the Atrium',
    venue: 'Copper Room',
    category: 'Music',
    ticketPrice: 42.5,
    availableSeats: 120,
    startsAt: daysFromNowAtIst(6, 19, 15),
  },
  {
    code: 'DEMO-COMEDY-001',
    name: 'Laugh Track: Late Set',
    venue: 'The Lantern',
    category: 'Comedy',
    ticketPrice: 28,
    availableSeats: 4,
    startsAt: daysFromNowAtIst(12, 20, 0),
  },
  {
    code: 'DEMO-FOOD-001',
    name: 'Sunday Table: A Tasting',
    venue: 'Market House',
    category: 'Food & Drink',
    ticketPrice: 64.75,
    availableSeats: 0,
    startsAt: daysFromNowAtIst(18, 18, 30),
  },
  {
    code: 'DEMO-FILM-001',
    name: 'Indie Lens: New Voices',
    venue: 'Northside Cinema',
    category: 'Film',
    ticketPrice: 16.25,
    availableSeats: 55,
    startsAt: daysFromNowAtIst(25, 19, 45),
  },
];

async function seedEvents(): Promise<void> {
  const prisma = new PrismaService();
  try {
    await prisma.$connect();
    const result = await prisma.event.createMany({
      data: sampleEvents,
      skipDuplicates: true,
    });
    const skipped = sampleEvents.length - result.count;
    const timeUpdates = await prisma.$transaction(
      sampleEvents.map((event) =>
        prisma.event.updateMany({
          where: {
            code: event.code,
            name: event.name,
            venue: event.venue,
            category: event.category,
            startsAt: { not: event.startsAt },
          },
          data: { startsAt: event.startsAt },
        }),
      ),
    );
    const updated = timeUpdates.reduce((total, update) => total + update.count, 0);
    console.log(
      `Created ${result.count} sample event(s); skipped ${skipped} existing event code(s); updated ${updated} seeded event time(s) to IST.`,
    );
  } finally {
    await prisma.$disconnect();
  }
}

void seedEvents().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : 'Event seeding failed');
  process.exitCode = 1;
});
