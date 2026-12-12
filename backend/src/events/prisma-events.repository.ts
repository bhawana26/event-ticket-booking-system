import { Injectable } from '@nestjs/common';
import { Event as PrismaEvent, Prisma } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreateEventDto, SearchEventsDto } from './event.dto';
import { EventRepository, EventView } from './events.repository';

@Injectable()
export class PrismaEventsRepository implements EventRepository {
  constructor(private readonly prisma: PrismaService) {}

  async create(input: CreateEventDto): Promise<EventView> {
    const event = await this.prisma.event.create({
      data: { ...input, startsAt: new Date(input.startsAt) },
    });
    return toEventView(event);
  }

  async update(id: string, input: CreateEventDto): Promise<EventView> {
    const event = await this.prisma.event.update({
      where: { id },
      data: { ...input, startsAt: new Date(input.startsAt) },
    });
    return toEventView(event);
  }

  async delete(id: string): Promise<void> {
    await this.prisma.event.delete({ where: { id } });
  }

  async findUpcoming(): Promise<EventView[]> {
    const events = await this.prisma.event.findMany({
      where: { startsAt: { gt: new Date() } },
      orderBy: { startsAt: 'asc' },
    });
    return events.map(toEventView);
  }

  async search(query: SearchEventsDto): Promise<EventView[]> {
    const where: Prisma.EventWhereInput = {};
    if (query.name) where.name = { contains: query.name, mode: 'insensitive' };
    if (query.venue) where.venue = { contains: query.venue, mode: 'insensitive' };
    if (query.category) {
      where.category = { contains: query.category, mode: 'insensitive' };
    }

    if (query.startDate || query.endDate) {
      where.startsAt = {
        ...(query.startDate ? { gte: new Date(query.startDate) } : {}),
        ...(query.endDate ? { lte: new Date(query.endDate) } : {}),
      };
    }

    if (query.minPrice !== undefined || query.maxPrice !== undefined) {
      where.ticketPrice = {
        ...(query.minPrice !== undefined ? { gte: query.minPrice } : {}),
        ...(query.maxPrice !== undefined ? { lte: query.maxPrice } : {}),
      };
    }

    const events = await this.prisma.event.findMany({
      where,
      orderBy: { startsAt: 'asc' },
    });
    return events.map(toEventView);
  }

  async findById(id: string): Promise<EventView | null> {
    const event = await this.prisma.event.findUnique({ where: { id } });
    return event ? toEventView(event) : null;
  }
}

function toEventView(event: PrismaEvent): EventView {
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