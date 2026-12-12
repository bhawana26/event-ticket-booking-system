import { CreateEventDto, SearchEventsDto } from './event.dto';

export const EVENT_REPOSITORY = Symbol('EVENT_REPOSITORY');

export interface EventView {
  id: string;
  code: string;
  name: string;
  venue: string;
  category: string;
  ticketPrice: number;
  availableSeats: number;
  startsAt: string;
}

export interface EventRepository {
  create(input: CreateEventDto): Promise<EventView>;
  update(id: string, input: CreateEventDto): Promise<EventView>;
  delete(id: string): Promise<void>;
  findUpcoming(): Promise<EventView[]>;
  search(query: SearchEventsDto): Promise<EventView[]>;
  findById(id: string): Promise<EventView | null>;
}