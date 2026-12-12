import { EventView } from '../events/events.repository';

export const BOOKINGS_REPOSITORY = Symbol('BOOKINGS_REPOSITORY');

export interface BookingEventView {
  name: string;
  venue: string;
  category: string;
  startsAt: string;
}

export interface BookingView {
  id: string;
  userId: string;
  eventId: string;
  event: BookingEventView;
  ticketCount: number;
  totalPrice: string;
  bookedAt: string;
  status: 'CONFIRMED' | 'CANCELLED';
}

export interface BookingsRepository {
  create(
    userId: string,
    eventId: string,
    tickets: number,
  ): Promise<BookingView>;
  findForUser(userId: string): Promise<BookingView[]>;
  cancel(bookingId: string, userId: string): Promise<BookingView>;
  addSeats(eventId: string, seats: number): Promise<EventView>;
}
