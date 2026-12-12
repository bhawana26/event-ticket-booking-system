import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { AdminOnlyGuard } from './admin-only.guard';
import { CreateEventDto, SearchEventsDto } from './event.dto';
import { EventView } from './events.repository';
import { EventsService } from './events.service';

@Controller('events')
@UseGuards(JwtAuthGuard)
export class EventsController {
  constructor(private readonly events: EventsService) {}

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