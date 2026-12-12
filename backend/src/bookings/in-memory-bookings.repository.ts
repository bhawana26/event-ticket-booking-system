import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import {
  EVENT_REPOSITORY,
  EventRepository,
  EventView,
} from '../events/events.repository';
import { BookingsRepository, BookingView } from './bookings.repository';

@Injectable()
export class InMemoryBookingsRepository implements BookingsRepository {
  private readonly bookings = new Map<string, BookingView>();

  constructor(
    @Inject(EVENT_REPOSITORY) private readonly events: EventRepository,
  ) {}

  reset(): void {
    this.bookings.clear();
  }

  async create(
    userId: string,
    eventId: string,
    tickets: number,
  ): Promise<BookingView> {
    const event = await this.findEvent(eventId);
    if (new Date(event.startsAt).getTime() <= Date.now()) {
      throw new BadRequestException('Past events cannot be booked');
    }
    if (!Number.isInteger(tickets) || tickets < 1) {
      throw new BadRequestException('Tickets must be a positive whole number');
    }
    if (event.availableSeats < tickets) {
      throw new ConflictException('Not enough available seats');
    }

    event.availableSeats -= tickets;
    const booking: BookingView = {
      id: randomUUID(),
      userId,
      eventId,
      event: {
        name: event.name,
        venue: event.venue,
        category: event.category,
        startsAt: event.startsAt,
      },
      ticketCount: tickets,
      totalPrice: (event.ticketPrice * tickets).toFixed(2),
      bookedAt: new Date().toISOString(),
      status: 'CONFIRMED',
    };
    this.bookings.set(booking.id, booking);
    return { ...booking };
  }

  async findForUser(userId: string): Promise<BookingView[]> {
    return [...this.bookings.values()]
      .filter((booking) => booking.userId === userId)
      .map((booking) => ({ ...booking }));
  }

  async cancel(bookingId: string, userId: string): Promise<BookingView> {
    const booking = this.bookings.get(bookingId);
    if (!booking) {
      throw new NotFoundException('Booking not found');
    }
    if (booking.userId !== userId) {
      throw new ForbiddenException('Only the booking owner can cancel it');
    }
    if (booking.status !== 'CONFIRMED') {
      throw new ConflictException('Booking is already cancelled');
    }

    const event = await this.findEvent(booking.eventId);
    if (booking.status !== 'CONFIRMED') {
      throw new ConflictException('Booking is already cancelled');
    }
    if (new Date(event.startsAt).getTime() <= Date.now()) {
      throw new BadRequestException(
        'Bookings cannot be cancelled after the event starts',
      );
    }

    booking.status = 'CANCELLED';
    event.availableSeats += booking.ticketCount;
    return { ...booking };
  }

  async addSeats(eventId: string, seats: number): Promise<EventView> {
    if (!Number.isInteger(seats) || seats < 1) {
      throw new BadRequestException('Seats must be a positive whole number');
    }
    const event = await this.findEvent(eventId);
    event.availableSeats += seats;
    return { ...event };
  }

  private async findEvent(eventId: string): Promise<EventView> {
    const event = await this.events.findById(eventId);
    if (!event) {
      throw new NotFoundException('Event not found');
    }
    return event;
  }
}
