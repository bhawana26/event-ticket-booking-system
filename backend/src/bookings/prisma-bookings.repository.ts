import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Booking as PrismaBooking } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { EventView } from '../events/events.repository';
import { BookingsRepository, BookingView } from './bookings.repository';

@Injectable()
export class PrismaBookingsRepository implements BookingsRepository {
  constructor(private readonly prisma: PrismaService) {}

  async create(
    userId: string,
    eventId: string,
    tickets: number,
  ): Promise<BookingView> {
    return this.prisma.$transaction(async (transaction) => {
      const now = new Date();
      const seatUpdate = await transaction.event.updateMany({
        where: {
          id: eventId,
          availableSeats: { gte: tickets },
          startsAt: { gt: now },
        },
        data: { availableSeats: { decrement: tickets } },
      });

      if (seatUpdate.count !== 1) {
        const event = await transaction.event.findUnique({
          where: { id: eventId },
          select: { startsAt: true },
        });
        if (!event) {
          throw new NotFoundException('Event not found');
        }
        if (event.startsAt.getTime() <= Date.now()) {
          throw new BadRequestException('Past events cannot be booked');
        }
        throw new ConflictException('Not enough available seats');
      }

      const event = await transaction.event.findUniqueOrThrow({
        where: { id: eventId },
        select: {
          ticketPrice: true,
          name: true,
          venue: true,
          category: true,
          startsAt: true,
        },
      });
      const totalPrice = event.ticketPrice.mul(tickets);
      const booking = await transaction.booking.create({
        data: {
          userId,
          eventId,
          ticketCount: tickets,
          totalPrice,
          status: 'CONFIRMED',
        },
      });

      return toBookingView(booking, event);
    });
  }

  async findForUser(userId: string): Promise<BookingView[]> {
    const bookings = await this.prisma.booking.findMany({
      where: { userId },
      orderBy: { bookedAt: 'desc' },
      include: {
        event: {
          select: {
            name: true,
            venue: true,
            category: true,
            startsAt: true,
          },
        },
      },
    });
    return bookings.map((booking) => toBookingView(booking, booking.event));
  }

  async cancel(bookingId: string, userId: string): Promise<BookingView> {
    return this.prisma.$transaction(async (transaction) => {
      const booking = await transaction.booking.findUnique({
        where: { id: bookingId },
        include: { event: { select: { startsAt: true } } },
      });
      if (!booking) {
        throw new NotFoundException('Booking not found');
      }
      if (booking.userId !== userId) {
        throw new ForbiddenException('Only the booking owner can cancel it');
      }
      if (booking.status !== 'CONFIRMED') {
        throw new ConflictException('Booking is already cancelled');
      }
      if (booking.event.startsAt.getTime() <= Date.now()) {
        throw new BadRequestException(
          'Bookings cannot be cancelled after the event starts',
        );
      }

      const cancellation = await transaction.booking.updateMany({
        where: {
          id: bookingId,
          userId,
          status: 'CONFIRMED',
        },
        data: { status: 'CANCELLED' },
      });
      if (cancellation.count !== 1) {
        throw new ConflictException('Booking is already cancelled');
      }

      const seatUpdate = await transaction.event.updateMany({
        where: { id: booking.eventId },
        data: { availableSeats: { increment: booking.ticketCount } },
      });
      if (seatUpdate.count !== 1) {
        throw new NotFoundException('Event not found');
      }

      const cancelledBooking = await transaction.booking.findUniqueOrThrow({
        where: { id: bookingId },
        include: {
          event: {
            select: {
              name: true,
              venue: true,
              category: true,
              startsAt: true,
            },
          },
        },
      });
      return toBookingView(cancelledBooking, cancelledBooking.event);
    });
  }

  async addSeats(eventId: string, seats: number): Promise<EventView> {
    const update = await this.prisma.event.updateMany({
      where: { id: eventId },
      data: { availableSeats: { increment: seats } },
    });
    if (update.count !== 1) {
      throw new NotFoundException('Event not found');
    }

    const event = await this.prisma.event.findUniqueOrThrow({
      where: { id: eventId },
    });
    return {
      id: event.id,
      code: event.code,
      name: event.name,
      venue: event.venue,
      category: event.category,
      ticketPrice: event.ticketPrice.toNumber(),
      availableSeats: event.availableSeats,
      startsAt: event.startsAt.toISOString(),
    };
  }
}

function toBookingView(
  booking: PrismaBooking,
  event: {
    name: string;
    venue: string;
    category: string;
    startsAt: Date;
  },
): BookingView {
  return {
    id: booking.id,
    userId: booking.userId,
    eventId: booking.eventId,
    event: {
      name: event.name,
      venue: event.venue,
      category: event.category,
      startsAt: event.startsAt.toISOString(),
    },
    ticketCount: booking.ticketCount,
    totalPrice: booking.totalPrice.toFixed(2),
    bookedAt: booking.bookedAt.toISOString(),
    status: booking.status,
  };
}
