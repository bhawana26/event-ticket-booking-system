import {
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { CreateEventDto, SearchEventsDto } from './event.dto';
import { EVENT_REPOSITORY, EventRepository, EventView } from './events.repository';

@Injectable()
export class EventsService {
  constructor(
    @Inject(EVENT_REPOSITORY) private readonly events: EventRepository,
  ) {}

  async create(input: CreateEventDto): Promise<EventView> {
    try {
      return await this.events.create(input);
    } catch (error) {
      if (getPrismaCode(error) === 'P2002') {
        throw new ConflictException('Event code already exists');
      }
      throw error;
    }
  }

  async update(id: string, input: CreateEventDto): Promise<EventView> {
    try {
      return await this.events.update(id, input);
    } catch (error) {
      const code = getPrismaCode(error);
      if (code === 'P2002') {
        throw new ConflictException('Event code already exists');
      }
      if (code === 'P2025') {
        throw new NotFoundException('Event not found');
      }
      throw error;
    }
  }

  async delete(id: string): Promise<void> {
    try {
      await this.events.delete(id);
    } catch (error) {
      const code = getPrismaCode(error);
      if (code === 'P2003') {
        throw new ConflictException('Event has bookings and cannot be deleted');
      }
      if (code === 'P2025') {
        throw new NotFoundException('Event not found');
      }
      throw error;
    }
  }

  findUpcoming(): Promise<EventView[]> {
    return this.events.findUpcoming();
  }

  search(query: SearchEventsDto): Promise<EventView[]> {
    return this.events.search(query);
  }

  async findById(id: string): Promise<EventView> {
    const event = await this.events.findById(id);
    if (!event) {
      throw new NotFoundException('Event not found');
    }
    return event;
  }
}

function getPrismaCode(error: unknown): string | undefined {
  if (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    typeof error.code === 'string'
  ) {
    return error.code;
  }
  return undefined;
}