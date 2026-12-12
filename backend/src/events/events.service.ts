import { Injectable } from '@nestjs/common';
import { CreateEventDto, SearchEventsDto } from './event.dto';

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

@Injectable()
export class EventsService {
  create(input: CreateEventDto): Promise<EventView> {
    void input;
    return undefined as unknown as Promise<EventView>;
  }

  update(id: string, input: CreateEventDto): Promise<EventView> {
    void id;
    void input;
    return undefined as unknown as Promise<EventView>;
  }

  delete(id: string): Promise<void> {
    void id;
    return undefined as unknown as Promise<void>;
  }

  findUpcoming(): Promise<EventView[]> {
    return undefined as unknown as Promise<EventView[]>;
  }

  search(query: SearchEventsDto): Promise<EventView[]> {
    void query;
    return undefined as unknown as Promise<EventView[]>;
  }

  findById(id: string): Promise<EventView> {
    void id;
    return undefined as unknown as Promise<EventView>;
  }
}