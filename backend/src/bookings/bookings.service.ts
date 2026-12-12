import { Inject, Injectable } from '@nestjs/common';
import {
  BOOKINGS_REPOSITORY,
  BookingView,
  BookingsRepository,
} from './bookings.repository';
import { EventView } from '../events/events.repository';

@Injectable()
export class BookingsService {
  constructor(
    @Inject(BOOKINGS_REPOSITORY)
    private readonly bookings: BookingsRepository,
  ) {}

  create(
    userId: string,
    eventId: string,
    tickets: number,
  ): Promise<BookingView> {
    return this.bookings.create(userId, eventId, tickets);
  }

  findForUser(userId: string): Promise<BookingView[]> {
    return this.bookings.findForUser(userId);
  }

  cancel(bookingId: string, userId: string): Promise<BookingView> {
    return this.bookings.cancel(bookingId, userId);
  }

  addSeats(eventId: string, seats: number): Promise<EventView> {
    return this.bookings.addSeats(eventId, seats);
  }
}
