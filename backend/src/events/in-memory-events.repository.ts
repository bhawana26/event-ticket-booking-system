import { randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { CreateEventDto, SearchEventsDto } from './event.dto';
import { EventRepository, EventView } from './events.repository';

@Injectable()
export class InMemoryEventsRepository implements EventRepository {
  private readonly events = new Map<string, EventView>();
  private readonly bookingCounts = new Map<string, number>();

  reset(): void {
    this.events.clear();
    this.bookingCounts.clear();
  }

  seed(event: EventView, bookingCount = 0): void {
    this.events.set(event.id, event);
    this.bookingCounts.set(event.id, bookingCount);
  }

  async create(input: CreateEventDto): Promise<EventView> {
    if ([...this.events.values()].some((event) => event.code === input.code)) {
      throw Object.assign(new Error('Unique constraint failed'), {
        code: 'P2002',
      });
    }

    const event: EventView = {
      id: randomUUID(),
      ...input,
      startsAt: new Date(input.startsAt).toISOString(),
    };
    this.seed(event);
    return event;
  }

  async update(id: string, input: CreateEventDto): Promise<EventView> {
    const current = this.events.get(id);
    if (!current) {
      throw Object.assign(new Error('Record not found'), { code: 'P2025' });
    }

    if (
      [...this.events.values()].some(
        (event) => event.id !== id && event.code === input.code,
      )
    ) {
      throw Object.assign(new Error('Unique constraint failed'), {
        code: 'P2002',
      });
    }

    const updated = {
      ...current,
      ...input,
      startsAt: new Date(input.startsAt).toISOString(),
    };
    this.events.set(id, updated);
    return updated;
  }

  async delete(id: string): Promise<void> {
    if (!this.events.has(id)) {
      throw Object.assign(new Error('Record not found'), { code: 'P2025' });
    }
    if ((this.bookingCounts.get(id) ?? 0) > 0) {
      throw Object.assign(new Error('Foreign key constraint failed'), {
        code: 'P2003',
      });
    }
    this.events.delete(id);
    this.bookingCounts.delete(id);
  }

  async findUpcoming(): Promise<EventView[]> {
    return [...this.events.values()]
      .filter((event) => new Date(event.startsAt).getTime() > Date.now())
      .sort((left, right) => left.startsAt.localeCompare(right.startsAt));
  }

  async search(query: SearchEventsDto): Promise<EventView[]> {
    return [...this.events.values()]
      .filter((event) => {
        const startsAt = new Date(event.startsAt).getTime();
        return (
          (!query.name || contains(event.name, query.name)) &&
          (!query.venue || contains(event.venue, query.venue)) &&
          (!query.category || contains(event.category, query.category)) &&
          (!query.startDate || startsAt >= new Date(query.startDate).getTime()) &&
          (!query.endDate || startsAt <= new Date(query.endDate).getTime()) &&
          (query.minPrice === undefined || event.ticketPrice >= query.minPrice) &&
          (query.maxPrice === undefined || event.ticketPrice <= query.maxPrice)
        );
      })
      .sort((left, right) => left.startsAt.localeCompare(right.startsAt));
  }

  async findById(id: string): Promise<EventView | null> {
    return this.events.get(id) ?? null;
  }
}

function contains(value: string, query: string): boolean {
  return value.toLocaleLowerCase().includes(query.toLocaleLowerCase());
}