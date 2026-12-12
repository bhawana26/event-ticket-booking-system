import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Put,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { AddSeatsDto, CreateBookingDto } from '../bookings/booking.dto';
import { BookingView } from '../bookings/bookings.repository';
import { BookingsService } from '../bookings/bookings.service';
import { AdminOnlyGuard } from './admin-only.guard';
import { CreateEventDto, SearchEventsDto } from './event.dto';
import { EventView } from './events.repository';
import { EventsService } from './events.service';

interface AuthenticatedRequest {
  user: { sub: string };
}

@Controller('events')
@UseGuards(JwtAuthGuard)
export class EventsController {
  constructor(
    private readonly events: EventsService,
    private readonly bookings: BookingsService,
  ) {}

  @Post()
  @UseGuards(AdminOnlyGuard)
  create(@Body() input: CreateEventDto): Promise<EventView> {
    return this.events.create(input);
  }

  @Put(':id')
  @UseGuards(AdminOnlyGuard)
  update(
    @Param('id') id: string,
    @Body() input: CreateEventDto,
  ): Promise<EventView> {
    return this.events.update(id, input);
  }

  @Delete(':id')
  @UseGuards(AdminOnlyGuard)
  async delete(@Param('id') id: string): Promise<void> {
    await this.events.delete(id);
  }

  @Post(':id/book')
  book(
    @Param('id') id: string,
    @Body() input: CreateBookingDto,
    @Req() request: AuthenticatedRequest,
  ): Promise<BookingView> {
    return this.bookings.create(request.user.sub, id, input.tickets);
  }

  @Post(':id/add-seats')
  @UseGuards(AdminOnlyGuard)
  addSeats(
    @Param('id') id: string,
    @Body() input: AddSeatsDto,
  ): Promise<EventView> {
    return this.bookings.addSeats(id, input.seats);
  }

  @Get('search')
  search(@Query() query: SearchEventsDto): Promise<EventView[]> {
    return this.events.search(query);
  }

  @Get()
  findUpcoming(): Promise<EventView[]> {
    return this.events.findUpcoming();
  }

  @Get(':id')
  findById(@Param('id') id: string): Promise<EventView> {
    return this.events.findById(id);
  }
}
